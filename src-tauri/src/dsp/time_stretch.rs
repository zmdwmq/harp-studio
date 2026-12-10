use std::f32::consts::PI;

const FFT_SIZE: usize = 2048;
const HOP_SYNTH: usize = 512; // 75% overlap
const NUM_BINS: usize = FFT_SIZE / 2 + 1;
const TWO_PI: f32 = 2.0 * PI;

struct FftPlan {
    bit_rev: Vec<usize>,
    twiddles: Vec<Vec<(f32, f32)>>,
    inv_twiddles: Vec<Vec<(f32, f32)>>,
    window: Vec<f32>,
}

impl FftPlan {
    fn new() -> Self {
        let log_n = FFT_SIZE.trailing_zeros() as usize;
        let mut bit_rev = vec![0usize; FFT_SIZE];
        for (i, slot) in bit_rev.iter_mut().enumerate() {
            let mut x = i;
            let mut rev = 0usize;
            for _ in 0..log_n {
                rev = (rev << 1) | (x & 1);
                x >>= 1;
            }
            *slot = rev;
        }

        let mut twiddles = Vec::with_capacity(log_n);
        let mut inv_twiddles = Vec::with_capacity(log_n);
        for stage in 0..log_n {
            let len = 1usize << (stage + 1);
            let half = len >> 1;
            let mut fwd = Vec::with_capacity(half);
            let mut inv = Vec::with_capacity(half);
            for k in 0..half {
                let ang = -TWO_PI * (k as f32) / (len as f32);
                fwd.push((ang.cos(), ang.sin()));
                inv.push((ang.cos(), -ang.sin()));
            }
            twiddles.push(fwd);
            inv_twiddles.push(inv);
        }

        // Periodic Hann window (COLA-friendly for 75% overlap)
        let window: Vec<f32> = (0..FFT_SIZE)
            .map(|i| 0.5 * (1.0 - (TWO_PI * (i as f32) / (FFT_SIZE as f32)).cos()))
            .collect();

        Self {
            bit_rev,
            twiddles,
            inv_twiddles,
            window,
        }
    }

    fn fft(&self, re: &mut [f32], im: &mut [f32], inverse: bool) {
        for (i, &j) in self.bit_rev.iter().enumerate() {
            if i < j {
                re.swap(i, j);
                im.swap(i, j);
            }
        }

        let stages = if inverse {
            &self.inv_twiddles
        } else {
            &self.twiddles
        };

        for (stage_idx, tw) in stages.iter().enumerate() {
            let half = 1usize << stage_idx;
            let len = half << 1;
            let mut i = 0usize;
            while i < FFT_SIZE {
                for (k, &(w_re, w_im)) in tw.iter().enumerate() {
                    let idx1 = i + k;
                    let idx2 = idx1 + half;
                    let u_re = re[idx1];
                    let u_im = im[idx1];
                    let t_re = re[idx2];
                    let t_im = im[idx2];
                    let v_re = t_re * w_re - t_im * w_im;
                    let v_im = t_re * w_im + t_im * w_re;
                    re[idx1] = u_re + v_re;
                    im[idx1] = u_im + v_im;
                    re[idx2] = u_re - v_re;
                    im[idx2] = u_im - v_im;
                }
                i += len;
            }
        }

        if inverse {
            let inv_n = 1.0 / (FFT_SIZE as f32);
            for i in 0..FFT_SIZE {
                re[i] *= inv_n;
                im[i] *= inv_n;
            }
        }
    }
}

#[inline]
fn princarg(phase: f32) -> f32 {
    let mut p = (phase + PI).rem_euclid(TWO_PI) - PI;
    if p <= -PI {
        p += TWO_PI;
    }
    p
}

#[inline]
fn sinc(x: f64) -> f64 {
    if x.abs() < 1e-8 {
        1.0
    } else {
        let px = std::f64::consts::PI * x;
        px.sin() / px
    }
}

/// High-quality 8-tap Lanczos-4 resampler to reach exact `out_len`
fn resample_lanczos4(input: &[f32], out_len: usize) -> Vec<f32> {
    if input.is_empty() || out_len == 0 {
        return Vec::new();
    }
    if input.len() == out_len {
        return input.to_vec();
    }
    let in_len = input.len();
    let step = (in_len as f64) / (out_len as f64);
    let a = 4.0f64;
    let mut out = Vec::with_capacity(out_len);

    for i in 0..out_len {
        let pos = (i as f64) * step;
        let center = pos.floor() as isize;
        let mut sum = 0.0f64;
        let mut weight_sum = 0.0f64;
        let start = center - 3;
        let end = center + 4;
        for k in start..=end {
            let idx = k.clamp(0, (in_len - 1) as isize) as usize;
            let dx = pos - (k as f64);
            let w = if dx.abs() < a {
                sinc(dx) * sinc(dx / a)
            } else {
                0.0
            };
            sum += (input[idx] as f64) * w;
            weight_sum += w;
        }
        let sample = if weight_sum.abs() > 1e-9 {
            (sum / weight_sum) as f32
        } else {
            input[center.clamp(0, (in_len - 1) as isize) as usize]
        };
        out.push(sample.clamp(-0.999, 0.999));
    }
    out
}

/// Phase-locked phase vocoder with transient phase reset for a single mono channel
fn time_stretch_channel_pv(
    input: &[f32],
    stretch_ratio: f64,
    plan: &FftPlan,
    is_canceled: &(dyn Fn() -> bool + Sync),
) -> Result<Vec<f32>, String> {
    if input.is_empty() {
        return Ok(Vec::new());
    }
    let target_len = ((input.len() as f64) * stretch_ratio).round().max(1.0) as usize;
    if (stretch_ratio - 1.0).abs() < 0.002 {
        return Ok(input.to_vec());
    }

    let pad_left = FFT_SIZE / 2;
    let pad_right = FFT_SIZE * 2;
    let mut padded = Vec::with_capacity(pad_left + input.len() + pad_right);
    padded.resize(pad_left, 0.0);
    padded.extend_from_slice(input);
    padded.resize(pad_left + input.len() + pad_right, 0.0);

    let out_alloc = target_len + FFT_SIZE * 2;
    let mut out_buf = vec![0.0f32; out_alloc];
    let mut win_sum = vec![0.0f32; out_alloc];

    let mut re = vec![0.0f32; FFT_SIZE];
    let mut im = vec![0.0f32; FFT_SIZE];
    let mut mag = vec![0.0f32; NUM_BINS];
    let mut phase = vec![0.0f32; NUM_BINS];
    let mut prev_mag = vec![0.0f32; NUM_BINS];
    let mut prev_phase = vec![0.0f32; NUM_BINS];
    let mut prev_synth_phase = vec![0.0f32; NUM_BINS];
    let mut synth_phase = vec![0.0f32; NUM_BINS];
    let mut peaks: Vec<usize> = Vec::with_capacity(256);

    let an_step = (HOP_SYNTH as f64) / stretch_ratio;
    let total_synth_frames = ((target_len + pad_left) / HOP_SYNTH) + 3;

    let mut an_pos_f = 0.0f64;
    let mut prev_an_pos = 0isize;
    let mut flux_ema = 0.08f32;
    let mut frames_since_transient = 10usize;

    for frame_idx in 0..total_synth_frames {
        if (frame_idx & 63) == 0 && is_canceled() {
            return Err("CANCELED".to_string());
        }

        let an_pos = an_pos_f.round() as isize;
        let max_start = (padded.len() - FFT_SIZE) as isize;
        if an_pos > max_start {
            break;
        }
        let an_start = an_pos.max(0) as usize;
        let synth_start = frame_idx * HOP_SYNTH;
        if synth_start + FFT_SIZE > out_alloc {
            break;
        }

        for i in 0..FFT_SIZE {
            re[i] = padded[an_start + i] * plan.window[i];
            im[i] = 0.0;
        }
        plan.fft(&mut re, &mut im, false);

        for k in 0..NUM_BINS {
            mag[k] = re[k].hypot(im[k]);
            phase[k] = im[k].atan2(re[k]);
        }

        if frame_idx == 0 {
            synth_phase.copy_from_slice(&phase);
        } else {
            let ha = ((an_pos - prev_an_pos) as f32).max(1.0);

            // Spectral flux transient detector (ignore lowest 8 DC/rumble bins)
            let mut pos_flux = 0.0f32;
            let mut total_mag = 1e-6f32;
            for k in 8..NUM_BINS {
                let diff = mag[k] - prev_mag[k];
                if diff > 0.0 {
                    pos_flux += diff;
                }
                total_mag += mag[k];
            }
            let flux = pos_flux / total_mag;
            let transient_thresh = (flux_ema * 2.1).max(0.28);
            let is_transient = flux > transient_thresh && frames_since_transient >= 3;
            flux_ema = flux_ema * 0.88 + flux * 0.12;

            if is_transient {
                frames_since_transient = 0;
                synth_phase.copy_from_slice(&phase);
            } else {
                frames_since_transient += 1;
                peaks.clear();
                for k in 1..(NUM_BINS - 1) {
                    if mag[k] >= mag[k - 1] && mag[k] >= mag[k + 1] && mag[k] > 1e-7 {
                        peaks.push(k);
                    }
                }

                if peaks.is_empty() {
                    let bin_step = TWO_PI / (FFT_SIZE as f32);
                    for k in 0..NUM_BINS {
                        let exp_adv = (k as f32) * bin_step * ha;
                        let delta = princarg(phase[k] - prev_phase[k] - exp_adv);
                        let omega = (k as f32) * bin_step + delta / ha;
                        synth_phase[k] = princarg(prev_synth_phase[k] + omega * (HOP_SYNTH as f32));
                    }
                } else {
                    let bin_step = TWO_PI / (FFT_SIZE as f32);
                    for (idx, &p) in peaks.iter().enumerate() {
                        let exp_adv = (p as f32) * bin_step * ha;
                        let delta = princarg(phase[p] - prev_phase[p] - exp_adv);
                        let omega = (p as f32) * bin_step + delta / ha;
                        let new_peak_synth =
                            princarg(prev_synth_phase[p] + omega * (HOP_SYNTH as f32));
                        let rot = new_peak_synth - phase[p];

                        let lo = if idx == 0 {
                            0
                        } else {
                            (peaks[idx - 1] + p).div_ceil(2)
                        };
                        let hi = if idx + 1 >= peaks.len() {
                            NUM_BINS
                        } else {
                            (p + peaks[idx + 1]).div_ceil(2)
                        };
                        for k in lo..hi {
                            synth_phase[k] = phase[k] + rot;
                        }
                    }
                }
            }
        }

        // Reconstruct Hermitian symmetric spectrum
        re[0] = mag[0] * synth_phase[0].cos();
        im[0] = 0.0;
        for k in 1..(NUM_BINS - 1) {
            let (s, c) = synth_phase[k].sin_cos();
            let r = mag[k] * c;
            let imag = mag[k] * s;
            re[k] = r;
            im[k] = imag;
            re[FFT_SIZE - k] = r;
            im[FFT_SIZE - k] = -imag;
        }
        re[NUM_BINS - 1] = mag[NUM_BINS - 1] * synth_phase[NUM_BINS - 1].cos();
        im[NUM_BINS - 1] = 0.0;

        plan.fft(&mut re, &mut im, true);

        for i in 0..FFT_SIZE {
            let w = plan.window[i];
            out_buf[synth_start + i] += re[i] * w;
            win_sum[synth_start + i] += w * w;
        }

        prev_mag.copy_from_slice(&mag);
        prev_phase.copy_from_slice(&phase);
        prev_synth_phase.copy_from_slice(&synth_phase);
        prev_an_pos = an_pos;
        an_pos_f += an_step;
    }

    let mut result = Vec::with_capacity(target_len);
    for i in 0..target_len {
        let idx = pad_left + i;
        let denom = if idx < win_sum.len() {
            win_sum[idx].max(1e-5)
        } else {
            1.0
        };
        let v = if idx < out_buf.len() {
            out_buf[idx] / denom
        } else {
            0.0
        };
        result.push(if v.is_finite() {
            v.clamp(-0.999, 0.999)
        } else {
            0.0
        });
    }
    Ok(result)
}

fn process_single_channel(
    input: &[f32],
    tempo_rate: f64,
    pitch_ratio: f64,
    out_len: usize,
    plan: &FftPlan,
    is_canceled: &(dyn Fn() -> bool + Sync),
) -> Result<Vec<f32>, String> {
    let stretch_ratio = pitch_ratio / tempo_rate;
    let stretched = if (stretch_ratio - 1.0).abs() >= 0.002 {
        time_stretch_channel_pv(input, stretch_ratio, plan, is_canceled)?
    } else {
        input.to_vec()
    };

    if is_canceled() {
        return Err("CANCELED".to_string());
    }

    if (pitch_ratio - 1.0).abs() < 0.0005 && stretched.len() == out_len {
        return Ok(stretched);
    }
    Ok(resample_lanczos4(&stretched, out_len))
}

/// High-quality decoupled backing pitch & tempo processor:
/// - `tempo_rate`: clamped to `0.5..=1.5`
/// - `pitch_semitones`: clamped to `-12.0..=12.0`
pub fn process_backing_pitch_tempo(
    channels: &[Vec<f32>],
    tempo_rate: f32,
    pitch_semitones: f32,
    is_canceled: &(dyn Fn() -> bool + Sync),
) -> Result<Vec<Vec<f32>>, String> {
    if channels.is_empty() || channels[0].is_empty() {
        return Ok(channels.to_vec());
    }
    let safe_tempo = (tempo_rate as f64).clamp(0.5, 1.5);
    let safe_semitones = (pitch_semitones as f64).clamp(-12.0, 12.0);
    if (safe_tempo - 1.0).abs() < 0.001 && safe_semitones.abs() < 0.01 {
        return Ok(channels.to_vec());
    }

    let in_len = channels[0].len();
    let out_len = ((in_len as f64) / safe_tempo).round().max(1.0) as usize;
    let pitch_ratio = 2.0f64.powf(safe_semitones / 12.0);
    let plan = FftPlan::new();

    if channels.len() == 2 {
        let (r0, r1) = std::thread::scope(|s| {
            let h0 = s.spawn(|| {
                process_single_channel(
                    &channels[0],
                    safe_tempo,
                    pitch_ratio,
                    out_len,
                    &plan,
                    is_canceled,
                )
            });
            let h1 = s.spawn(|| {
                process_single_channel(
                    &channels[1],
                    safe_tempo,
                    pitch_ratio,
                    out_len,
                    &plan,
                    is_canceled,
                )
            });
            let res0 = h0
                .join()
                .map_err(|_| "Thread panicked during left channel stretch".to_string())
                .and_then(|v| v);
            let res1 = h1
                .join()
                .map_err(|_| "Thread panicked during right channel stretch".to_string())
                .and_then(|v| v);
            (res0, res1)
        });
        return Ok(vec![r0?, r1?]);
    }

    let mut out = Vec::with_capacity(channels.len());
    for ch in channels {
        out.push(process_single_channel(
            ch,
            safe_tempo,
            pitch_ratio,
            out_len,
            &plan,
            is_canceled,
        )?);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::pitch_yin::detect_pitch_yin;

    fn make_sine(freq_hz: f32, sample_rate: usize, seconds: f32) -> Vec<f32> {
        let len = (sample_rate as f32 * seconds) as usize;
        (0..len)
            .map(|i| 0.45 * (TWO_PI * freq_hz * (i as f32) / (sample_rate as f32)).sin())
            .collect()
    }

    #[test]
    fn identity_passthrough_preserves_samples() {
        let sine = make_sine(440.0, 48_000, 0.5);
        let res = process_backing_pitch_tempo(std::slice::from_ref(&sine), 1.0, 0.0, &|| false)
            .unwrap();
        assert_eq!(res.len(), 1);
        assert_eq!(res[0], sine);
    }

    #[test]
    fn tempo_stretch_matches_expected_duration_and_preserves_pitch() {
        let sr = 48_000usize;
        let sine = make_sine(440.0, sr, 0.8);
        let tempo = 0.75f32;
        let res = process_backing_pitch_tempo(std::slice::from_ref(&sine), tempo, 0.0, &|| false)
            .unwrap();
        let expected_len = ((sine.len() as f64) / (tempo as f64)).round() as usize;
        assert!(res[0].len().abs_diff(expected_len) <= 2);

        let mid = &res[0][sr / 4..sr / 4 + 4096];
        let pitch = detect_pitch_yin(mid, sr as f32, 0.15).expect("expected 440Hz pitch");
        assert!(
            (pitch.frequency - 440.0).abs() < 8.0,
            "got {} Hz",
            pitch.frequency
        );
    }

    #[test]
    fn pitch_shift_up_five_semitones_preserves_duration_and_shifts_freq() {
        let sr = 48_000usize;
        let sine = make_sine(440.0, sr, 0.8);
        let res =
            process_backing_pitch_tempo(std::slice::from_ref(&sine), 1.0, 5.0, &|| false).unwrap();
        assert_eq!(res[0].len(), sine.len());

        let expected_freq = 440.0 * 2.0f32.powf(5.0 / 12.0);
        let mid = &res[0][sr / 4..sr / 4 + 4096];
        let pitch = detect_pitch_yin(mid, sr as f32, 0.15).expect("expected shifted pitch");
        assert!(
            (pitch.frequency - expected_freq).abs() < 12.0,
            "expected ~{expected_freq} Hz, got {} Hz",
            pitch.frequency
        );
    }

    #[test]
    fn cancellation_aborts_cleanly() {
        let sine = make_sine(440.0, 48_000, 1.0);
        let res = process_backing_pitch_tempo(&[sine], 0.8, 3.0, &|| true);
        assert_eq!(res, Err("CANCELED".to_string()));
    }
}
