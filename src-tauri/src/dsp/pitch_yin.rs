use serde::Serialize;

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct YinResult {
    pub frequency: f32,
    pub confidence: f32,
}

/// YIN pitch detection for 90 Hz - 3500 Hz harmonica single notes and bends.
pub fn detect_pitch_yin(buffer: &[f32], sample_rate: f32, threshold: f32) -> Option<YinResult> {
    let half_len = buffer.len() / 2;
    if half_len < 64 || sample_rate <= 0.0 {
        return None;
    }

    let min_tau = ((sample_rate / 3500.0).floor() as usize).max(2);
    let max_tau = ((sample_rate / 90.0).floor() as usize).min(half_len.saturating_sub(2));
    if min_tau >= max_tau {
        return None;
    }

    let rms_sq = buffer.iter().map(|&x| x * x).sum::<f32>() / buffer.len() as f32;
    if rms_sq.sqrt() < 0.008 {
        return None;
    }

    let calc_len = (max_tau + 2).min(half_len);
    let mut yin_buffer = vec![0.0f32; calc_len];
    for (tau, slot) in yin_buffer.iter_mut().enumerate() {
        let mut sum = 0.0f32;
        for i in 0..half_len {
            let delta = buffer[i] - buffer[i + tau];
            sum += delta * delta;
        }
        *slot = sum;
    }

    yin_buffer[0] = 1.0;
    let mut running_sum = 0.0f32;
    for (tau, slot) in yin_buffer.iter_mut().enumerate().skip(1) {
        running_sum += *slot;
        *slot = if running_sum > 0.0 {
            (*slot * tau as f32) / running_sum
        } else {
            1.0
        };
    }

    let mut tau_estimate: Option<usize> = None;
    let mut tau = min_tau;
    while tau < max_tau {
        if yin_buffer[tau] < threshold {
            while tau + 1 < max_tau && yin_buffer[tau + 1] < yin_buffer[tau] {
                tau += 1;
            }
            tau_estimate = Some(tau);
            break;
        }
        tau += 1;
    }

    let tau_est = tau_estimate?;
    let x0 = if tau_est > 0 { tau_est - 1 } else { tau_est };
    let x2 = if tau_est + 1 < calc_len {
        tau_est + 1
    } else {
        tau_est
    };
    let mut better_tau = tau_est as f32;

    if x0 != tau_est && x2 != tau_est {
        let s0 = yin_buffer[x0];
        let s1 = yin_buffer[tau_est];
        let s2 = yin_buffer[x2];
        let denom = 2.0 * (2.0 * s1 - s2 - s0);
        if denom.abs() > 1e-6 {
            better_tau = tau_est as f32 + (s2 - s0) / denom;
        }
    }

    let frequency = sample_rate / better_tau;
    let confidence = (1.0 - yin_buffer[tau_est]).clamp(0.0, 1.0);
    Some(YinResult {
        frequency,
        confidence,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f32::consts::PI;

    #[test]
    fn detects_440hz_sine() {
        let sr = 48000.0f32;
        let buf: Vec<f32> = (0..2048)
            .map(|i| 0.5 * (2.0 * PI * 440.0 * i as f32 / sr).sin())
            .collect();
        let res = detect_pitch_yin(&buf, sr, 0.15).expect("should detect 440Hz");
        assert!((res.frequency - 440.0).abs() < 2.5, "got {}", res.frequency);
        assert!(res.confidence > 0.9);
    }

    #[test]
    fn ignores_silence() {
        let buf = vec![0.0f32; 2048];
        assert!(detect_pitch_yin(&buf, 48000.0, 0.15).is_none());
    }
}
