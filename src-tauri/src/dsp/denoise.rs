use std::f32::consts::PI;

pub const FFT_SIZE: usize = 1024;
pub const HOP_SIZE: usize = 256;
pub const NUM_BINS: usize = FFT_SIZE / 2 + 1;

fn hann_window() -> Vec<f32> {
    (0..FFT_SIZE)
        .map(|i| 0.5 * (1.0 - ((2.0 * PI * i as f32) / (FFT_SIZE - 1) as f32).cos()))
        .collect()
}

fn fft_in_place(re: &mut [f32], im: &mut [f32], inverse: bool) {
    let n = re.len();
    let mut j = 0usize;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j ^= bit;
        if i < j {
            re.swap(i, j);
            im.swap(i, j);
        }
    }

    let sign = if inverse { 1.0f32 } else { -1.0f32 };
    let mut len = 2usize;
    while len <= n {
        let half = len >> 1;
        let angle = sign * 2.0 * PI / len as f32;
        let w_step_re = angle.cos();
        let w_step_im = angle.sin();
        let mut i = 0usize;
        while i < n {
            let mut w_re = 1.0f32;
            let mut w_im = 0.0f32;
            for k in 0..half {
                let u_re = re[i + k];
                let u_im = im[i + k];
                let t_re = re[i + k + half];
                let t_im = im[i + k + half];
                let v_re = t_re * w_re - t_im * w_im;
                let v_im = t_re * w_im + t_im * w_re;
                re[i + k] = u_re + v_re;
                im[i + k] = u_im + v_im;
                re[i + k + half] = u_re - v_re;
                im[i + k + half] = u_im - v_im;
                let next_w_re = w_re * w_step_re - w_im * w_step_im;
                w_im = w_re * w_step_im + w_im * w_step_re;
                w_re = next_w_re;
            }
            i += len;
        }
        len <<= 1;
    }

    if inverse {
        let inv_n = 1.0 / n as f32;
        for i in 0..n {
            re[i] *= inv_n;
            im[i] *= inv_n;
        }
    }
}

pub fn estimate_noise_profile(noise_samples: &[f32]) -> Vec<f32> {
    let mut profile = vec![0.0f32; NUM_BINS];
    if noise_samples.len() < FFT_SIZE {
        return profile;
    }

    let win = hann_window();
    let mut re = vec![0.0f32; FFT_SIZE];
    let mut im = vec![0.0f32; FFT_SIZE];
    let mut frame_count = 0usize;

    let mut offset = 0usize;
    while offset + FFT_SIZE <= noise_samples.len() {
        for i in 0..FFT_SIZE {
            re[i] = noise_samples[offset + i] * win[i];
            im[i] = 0.0;
        }
        fft_in_place(&mut re, &mut im, false);
        for k in 0..NUM_BINS {
            profile[k] += re[k].hypot(im[k]);
        }
        frame_count += 1;
        offset += HOP_SIZE;
    }

    if frame_count > 0 {
        let inv = 1.0 / frame_count as f32;
        for p in &mut profile {
            *p *= inv;
        }
    }
    profile
}

pub fn estimate_noise_profile_auto(samples: &[f32]) -> Vec<f32> {
    let mut profile = vec![0.0f32; NUM_BINS];
    if samples.len() < FFT_SIZE {
        return profile;
    }

    let mut frames: Vec<(usize, f32)> = Vec::new();
    let mut offset = 0usize;
    while offset + FFT_SIZE <= samples.len() {
        let e: f32 = samples[offset..offset + FFT_SIZE]
            .iter()
            .map(|&v| v * v)
            .sum();
        frames.push((offset, e));
        offset += HOP_SIZE;
    }
    if frames.is_empty() {
        return profile;
    }

    frames.sort_by(|a, b| a.1.partial_cmp(&b.1).unwrap_or(std::cmp::Ordering::Equal));
    let keep_count = ((frames.len() as f32 * 0.15).floor() as usize).max(1);
    let win = hann_window();
    let mut re = vec![0.0f32; FFT_SIZE];
    let mut im = vec![0.0f32; FFT_SIZE];

    for &(off, _) in frames.iter().take(keep_count) {
        for i in 0..FFT_SIZE {
            re[i] = samples[off + i] * win[i];
            im[i] = 0.0;
        }
        fft_in_place(&mut re, &mut im, false);
        for k in 0..NUM_BINS {
            profile[k] += re[k].hypot(im[k]);
        }
    }

    let inv = 1.0 / keep_count as f32;
    for p in &mut profile {
        *p *= inv;
    }
    profile
}

pub fn apply_spectral_noise_reduction(
    samples: &[f32],
    noise_profile: &[f32],
    reduction_db: f32,
    sensitivity: f32,
) -> Vec<f32> {
    let n = samples.len();
    if n < FFT_SIZE || noise_profile.len() < NUM_BINS {
        return samples.to_vec();
    }

    let win = hann_window();
    let floor_gain = 10.0f32.powf(-reduction_db.max(3.0) / 20.0);
    let mut out = vec![0.0f32; n];
    let mut norm = vec![0.0f32; n];
    let mut re = vec![0.0f32; FFT_SIZE];
    let mut im = vec![0.0f32; FFT_SIZE];
    let mut raw_gains = vec![0.0f32; NUM_BINS];
    let mut smooth_gains = vec![0.0f32; NUM_BINS];

    let mut offset = 0usize;
    while offset + FFT_SIZE <= n {
        for i in 0..FFT_SIZE {
            re[i] = samples[offset + i] * win[i];
            im[i] = 0.0;
        }
        fft_in_place(&mut re, &mut im, false);

        for k in 0..NUM_BINS {
            let mag = re[k].hypot(im[k]);
            let thresh = noise_profile[k] * sensitivity;
            if thresh <= 1e-8 || mag >= thresh * 2.2 {
                raw_gains[k] = 1.0;
            } else if mag <= thresh * 0.6 {
                raw_gains[k] = floor_gain;
            } else {
                let t = (mag - thresh * 0.6) / (thresh * 1.6);
                raw_gains[k] = floor_gain + (1.0 - floor_gain) * t * t;
            }
        }

        for k in 0..NUM_BINS {
            let prev = raw_gains[k.saturating_sub(1)];
            let cur = raw_gains[k];
            let next = raw_gains[(k + 1).min(NUM_BINS - 1)];
            smooth_gains[k] = 0.25 * prev + 0.5 * cur + 0.25 * next;
        }

        for k in 0..NUM_BINS {
            let g = smooth_gains[k];
            re[k] *= g;
            im[k] *= g;
            if k > 0 && k < FFT_SIZE / 2 {
                re[FFT_SIZE - k] *= g;
                im[FFT_SIZE - k] *= g;
            }
        }

        fft_in_place(&mut re, &mut im, true);
        for i in 0..FFT_SIZE {
            let w = win[i];
            out[offset + i] += re[i] * w;
            norm[offset + i] += w * w;
        }
        offset += HOP_SIZE;
    }

    for i in 0..n {
        if norm[i] > 1e-6 {
            out[i] /= norm[i];
        } else {
            out[i] = samples[i];
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spectral_denoise_attenuates_steady_noise() {
        let noise: Vec<f32> = (0..4096)
            .map(|i| 0.04 * ((i as f32 * 0.7).sin() + (i as f32 * 1.9).cos()))
            .collect();
        let profile = estimate_noise_profile(&noise);
        let denoised = apply_spectral_noise_reduction(&noise, &profile, 14.0, 1.45);
        let in_rms = (noise.iter().map(|&x| x * x).sum::<f32>() / noise.len() as f32).sqrt();
        let out_rms = (denoised.iter().map(|&x| x * x).sum::<f32>() / denoised.len() as f32).sqrt();
        assert!(out_rms < in_rms * 0.5, "in={} out={}", in_rms, out_rms);
    }
}
