use serde::Serialize;
use std::f64::consts::PI;

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LufsMeasureResult {
    pub lufs: f64,
    pub peak_db: f64,
}

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoudnessNormalizeResult {
    pub before_lufs: f64,
    pub after_lufs: f64,
    pub gain_db: f64,
    pub peak_db: f64,
}

fn round2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

/// Measure integrated LUFS and peak dBFS across channels (matches EBU R128 gating).
pub fn measure_integrated_lufs(channels: &[Vec<f32>], sample_rate: f64) -> LufsMeasureResult {
    if channels.is_empty() || channels[0].is_empty() || sample_rate <= 0.0 {
        return LufsMeasureResult {
            lufs: -70.0,
            peak_db: -99.0,
        };
    }

    let len = channels[0].len();
    let mut peak = 0.0f64;
    for ch in channels {
        for &s in ch.iter().take(len) {
            let a = (s as f64).abs();
            if a > peak {
                peak = a;
            }
        }
    }
    let peak_db = if peak > 1e-6 {
        20.0 * peak.log10()
    } else {
        -99.0
    };

    let block_len = ((sample_rate * 0.4).floor() as usize).max(1);
    let hop = ((sample_rate * 0.1).floor() as usize).max(1);
    let hp_alpha = (-2.0 * PI * 100.0 / sample_rate).exp();

    let filtered: Vec<Vec<f64>> = channels
        .iter()
        .map(|ch| {
            let mut out = Vec::with_capacity(len);
            let mut prev_in = 0.0f64;
            let mut prev_out = 0.0f64;
            for &s in ch.iter().take(len) {
                let cur = s as f64;
                let y = hp_alpha * (prev_out + cur - prev_in);
                prev_in = cur;
                prev_out = y;
                out.push(y);
            }
            out
        })
        .collect();

    let mut block_means = Vec::new();
    let mut block_lufs = Vec::new();

    let mut start = 0usize;
    while start + block_len <= len {
        let mut block_sum = 0.0f64;
        for fch in &filtered {
            let ch_sum: f64 = fch[start..start + block_len].iter().map(|&v| v * v).sum();
            block_sum += ch_sum / block_len as f64;
        }
        let l = if block_sum > 1e-12 {
            -0.691 + 10.0 * block_sum.log10()
        } else {
            -99.0
        };
        if l > -70.0 {
            block_means.push(block_sum);
            block_lufs.push(l);
        }
        start += hop;
    }

    if block_means.is_empty() {
        let mut total_mean = 0.0f64;
        for fch in &filtered {
            let s: f64 = fch.iter().map(|&v| v * v).sum();
            total_mean += s / len as f64;
        }
        let lufs = if total_mean > 1e-12 {
            -0.691 + 10.0 * total_mean.log10()
        } else {
            -70.0
        };
        return LufsMeasureResult {
            lufs: round2(lufs),
            peak_db: round2(peak_db),
        };
    }

    let abs_mean = block_means.iter().sum::<f64>() / block_means.len() as f64;
    let rel_threshold = -0.691 + 10.0 * abs_mean.log10() - 10.0;

    let mut gated_sum = 0.0f64;
    let mut gated_count = 0usize;
    for (&mean, &l) in block_means.iter().zip(block_lufs.iter()) {
        if l >= rel_threshold {
            gated_sum += mean;
            gated_count += 1;
        }
    }

    let final_mean = if gated_count > 0 {
        gated_sum / gated_count as f64
    } else {
        abs_mean
    };
    let lufs = if final_mean > 1e-12 {
        -0.691 + 10.0 * final_mean.log10()
    } else {
        -70.0
    };
    LufsMeasureResult {
        lufs: round2(lufs),
        peak_db: round2(peak_db),
    }
}

/// Normalize channels in-place to target LUFS (default -14) with soft-knee ceiling (default -1.0 dBFS).
pub fn normalize_audio_channels_to_lufs(
    channels: &mut [Vec<f32>],
    sample_rate: f64,
    target_lufs: f64,
    max_peak_db: f64,
) -> LoudnessNormalizeResult {
    let before = measure_integrated_lufs(channels, sample_rate);
    if before.lufs <= -65.0 || channels.is_empty() || channels[0].is_empty() {
        return LoudnessNormalizeResult {
            before_lufs: before.lufs,
            after_lufs: before.lufs,
            gain_db: 0.0,
            peak_db: before.peak_db,
        };
    }

    let desired_gain_db = (target_lufs - before.lufs).clamp(-18.0, 18.0);
    let desired_gain = 10.0f64.powf(desired_gain_db / 20.0) as f32;
    let ceiling = 10.0f64.powf(max_peak_db / 20.0) as f32;

    let len = channels[0].len();
    for ch in channels.iter_mut() {
        for s_ref in ch.iter_mut().take(len) {
            let mut s = *s_ref * desired_gain;
            if s > ceiling {
                s = ceiling * (s / ceiling).tanh();
            } else if s < -ceiling {
                s = -ceiling * (-s / ceiling).tanh();
            }
            *s_ref = s;
        }
    }

    let after = measure_integrated_lufs(channels, sample_rate);
    LoudnessNormalizeResult {
        before_lufs: before.lufs,
        after_lufs: after.lufs,
        gain_db: round2(desired_gain_db),
        peak_db: after.peak_db,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f32::consts::PI;

    #[test]
    fn normalizes_quiet_signal_toward_minus_14_lufs() {
        let sr = 48000usize;
        let len = sr; // 1 second
        let ch: Vec<f32> = (0..len)
            .map(|i| 0.05 * (2.0 * PI * 440.0 * i as f32 / sr as f32).sin())
            .collect();
        let mut channels = vec![ch.clone(), ch];
        let res = normalize_audio_channels_to_lufs(&mut channels, sr as f64, -14.0, -1.0);
        assert!(res.after_lufs > res.before_lufs);
        assert!(res.peak_db <= -0.95);
    }
}
