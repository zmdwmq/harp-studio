use super::ring_buffer::SpscRing;
use std::f32::consts::PI;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::Arc;

/// 预分配的零堆分配实时耳返 DSP（90Hz 高通防喷 + 轻微清晰度提升 + 6.8kHz 防刺耳柔化 + 4-Comb/2-Allpass 短混响）
#[derive(Clone)]
pub(crate) struct MonitorDspState {
    hp_alpha: f32,
    hp_prev_in: f32,
    hp_prev_out: f32,
    pres_lp_alpha: f32,
    pres_lp_prev: f32,
    deharsh_lp_alpha: f32,
    deharsh_lp_prev: f32,
    comb_bufs: [Vec<f32>; 4],
    comb_idx: [usize; 4],
    comb_lp: [f32; 4],
    ap_bufs: [Vec<f32>; 2],
    ap_idx: [usize; 2],
}

impl MonitorDspState {
    pub(crate) fn new(sample_rate: u32) -> Self {
        let sr = sample_rate.max(8000) as f32;
        let rc_hp = 1.0 / (2.0 * PI * 90.0);
        let dt = 1.0 / sr;
        let hp_alpha = rc_hp / (rc_hp + dt);

        let rc_pres = 1.0 / (2.0 * PI * 1800.0);
        let pres_lp_alpha = dt / (rc_pres + dt);

        let rc_deharsh = 1.0 / (2.0 * PI * 6800.0);
        let deharsh_lp_alpha = (dt / (rc_deharsh + dt)).clamp(0.05, 0.98);

        let scale = sr / 48_000.0;
        let comb_lens = [
            ((823.0 * scale) as usize).max(32),
            ((997.0 * scale) as usize).max(32),
            ((1213.0 * scale) as usize).max(32),
            ((1451.0 * scale) as usize).max(32),
        ];
        let ap_lens = [
            ((211.0 * scale) as usize).max(16),
            ((307.0 * scale) as usize).max(16),
        ];

        Self {
            hp_alpha,
            hp_prev_in: 0.0,
            hp_prev_out: 0.0,
            pres_lp_alpha,
            pres_lp_prev: 0.0,
            deharsh_lp_alpha,
            deharsh_lp_prev: 0.0,
            comb_bufs: [
                vec![0.0; comb_lens[0]],
                vec![0.0; comb_lens[1]],
                vec![0.0; comb_lens[2]],
                vec![0.0; comb_lens[3]],
            ],
            comb_idx: [0; 4],
            comb_lp: [0.0; 4],
            ap_bufs: [vec![0.0; ap_lens[0]], vec![0.0; ap_lens[1]]],
            ap_idx: [0; 2],
        }
    }

    #[inline]
    pub(crate) fn process_sample(&mut self, input: f32, eq_enabled: bool, reverb_mix: f32) -> f32 {
        let mut sig = input;
        if eq_enabled {
            let hp = self.hp_alpha * (self.hp_prev_out + sig - self.hp_prev_in);
            self.hp_prev_in = sig;
            self.hp_prev_out = hp;
            self.pres_lp_prev += self.pres_lp_alpha * (hp - self.pres_lp_prev);
            let bright = hp + 0.16 * (hp - self.pres_lp_prev);
            self.deharsh_lp_prev += self.deharsh_lp_alpha * (bright - self.deharsh_lp_prev);
            sig = self.deharsh_lp_prev;
        }

        if reverb_mix <= 0.001 {
            return sig;
        }

        let mut wet = 0.0f32;
        for c in 0..4 {
            let idx = self.comb_idx[c];
            let buf = &mut self.comb_bufs[c];
            let delayed = buf[idx];
            self.comb_lp[c] = delayed * 0.72 + self.comb_lp[c] * 0.28;
            buf[idx] = sig * 0.25 + self.comb_lp[c] * 0.72;
            self.comb_idx[c] = if idx + 1 >= buf.len() { 0 } else { idx + 1 };
            wet += delayed;
        }
        wet *= 0.28;

        for a in 0..2 {
            let idx = self.ap_idx[a];
            let buf = &mut self.ap_bufs[a];
            let buf_out = buf[idx];
            let next_in = wet + buf_out * 0.5;
            buf[idx] = next_in;
            self.ap_idx[a] = if idx + 1 >= buf.len() { 0 } else { idx + 1 };
            wet = buf_out - wet * 0.5;
        }

        sig * (1.0 - reverb_mix * 0.45) + wet * reverb_mix
    }
}

#[derive(Clone)]
pub(crate) struct MonitorResampleState {
    pub(crate) in_sr: u32,
    pub(crate) out_sr: u32,
    pub(crate) pos: f64,
    pub(crate) prev: f32,
    pub(crate) curr: f32,
    pub(crate) initialized: bool,
    pub(crate) max_keep_samples: usize,
    pub(crate) gain_bits: Arc<AtomicU32>,
    pub(crate) eq_flag: Arc<AtomicBool>,
    pub(crate) reverb_bits: Arc<AtomicU32>,
    pub(crate) underrun_count: Arc<AtomicU64>,
    pub(crate) had_signal: bool,
    pub(crate) last_raw: f32,
    pub(crate) dsp: MonitorDspState,
}

#[inline]
fn pop_monitor_sample_or_conceal(
    monitor_ring: &SpscRing,
    state: &mut MonitorResampleState,
    underrun_recorded: &mut bool,
) -> f32 {
    if let Some(v) = monitor_ring.pop() {
        state.had_signal = true;
        state.last_raw = v;
        v
    } else {
        if state.had_signal && !*underrun_recorded {
            state.underrun_count.fetch_add(1, Ordering::Relaxed);
            *underrun_recorded = true;
        }
        state.last_raw *= 0.92;
        if state.last_raw.abs() < 1e-5 {
            state.last_raw = 0.0;
        }
        state.last_raw
    }
}

pub(crate) fn write_monitor_output<T: Copy>(
    data: &mut [T],
    channels: usize,
    monitor_ring: &SpscRing,
    state: &mut MonitorResampleState,
    convert: impl Fn(f32) -> T,
) {
    monitor_ring.skip_to_max(state.max_keep_samples);
    let gain = f32::from_bits(state.gain_bits.load(Ordering::Relaxed));
    let eq_enabled = state.eq_flag.load(Ordering::Relaxed);
    let reverb_mix = f32::from_bits(state.reverb_bits.load(Ordering::Relaxed));
    let ch = channels.max(1);
    let mut underrun_recorded = false;

    if state.in_sr == state.out_sr {
        for frame in data.chunks_mut(ch) {
            let raw = pop_monitor_sample_or_conceal(monitor_ring, state, &mut underrun_recorded);
            let proc_s = state.dsp.process_sample(raw, eq_enabled, reverb_mix);
            let out = convert((proc_s * gain).clamp(-0.98, 0.98));
            for slot in frame.iter_mut() {
                *slot = out;
            }
        }
        return;
    }

    let step = state.in_sr as f64 / state.out_sr.max(1) as f64;
    for frame in data.chunks_mut(ch) {
        if !state.initialized {
            state.prev = pop_monitor_sample_or_conceal(monitor_ring, state, &mut underrun_recorded);
            state.curr = pop_monitor_sample_or_conceal(monitor_ring, state, &mut underrun_recorded);
            state.initialized = true;
        }
        while state.pos >= 1.0 {
            state.pos -= 1.0;
            state.prev = state.curr;
            state.curr = pop_monitor_sample_or_conceal(monitor_ring, state, &mut underrun_recorded);
        }
        let frac = state.pos as f32;
        let interp = state.prev + (state.curr - state.prev) * frac;
        state.pos += step;
        let proc_s = state.dsp.process_sample(interp, eq_enabled, reverb_mix);
        let out = convert((proc_s * gain).clamp(-0.98, 0.98));
        for slot in frame.iter_mut() {
            *slot = out;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn write_monitor_output_passthrough_gain_clamp_and_resample() {
        let ring = SpscRing::new(1024);
        ring.push(0.25);
        ring.push(0.90);
        let gain_bits = Arc::new(AtomicU32::new(1.5f32.to_bits()));
        let eq_off = Arc::new(AtomicBool::new(false));
        let rev_zero = Arc::new(AtomicU32::new(0.0f32.to_bits()));
        let underruns = Arc::new(AtomicU64::new(0));
        let mut state = MonitorResampleState {
            in_sr: 48_000,
            out_sr: 48_000,
            pos: 0.0,
            prev: 0.0,
            curr: 0.0,
            initialized: false,
            max_keep_samples: 512,
            gain_bits,
            eq_flag: Arc::clone(&eq_off),
            reverb_bits: Arc::clone(&rev_zero),
            underrun_count: Arc::clone(&underruns),
            had_signal: false,
            last_raw: 0.0,
            dsp: MonitorDspState::new(48_000),
        };
        let mut out = vec![0.0f32; 6]; // 3 stereo frames
        write_monitor_output(&mut out, 2, &ring, &mut state, |v| v);
        assert!((out[0] - 0.375).abs() < 1e-6);
        assert_eq!(out[0], out[1]);
        // 0.90 * 1.5 = 1.35 -> clamped to 0.98
        assert!((out[2] - 0.98).abs() < 1e-6);
        // Underrun smoothly decays last_raw (0.90 * 0.92 * 1.5 -> clamped 0.98) and records underrun
        assert_eq!(underruns.load(Ordering::Relaxed), 1);
        assert!(out[4] > 0.0);

        // Resampling 48k -> 24k (step = 2.0) consumes ~2 samples per output frame
        for i in 0..10 {
            ring.push(i as f32 * 0.1);
        }
        let gain_unity = Arc::new(AtomicU32::new(1.0f32.to_bits()));
        let mut resamp_state = MonitorResampleState {
            in_sr: 48_000,
            out_sr: 24_000,
            pos: 0.0,
            prev: 0.0,
            curr: 0.0,
            initialized: false,
            max_keep_samples: 512,
            gain_bits: gain_unity,
            eq_flag: eq_off,
            reverb_bits: rev_zero,
            underrun_count: Arc::new(AtomicU64::new(0)),
            had_signal: false,
            last_raw: 0.0,
            dsp: MonitorDspState::new(24_000),
        };
        let mut out_rs = vec![0.0f32; 4]; // 4 mono frames
        write_monitor_output(&mut out_rs, 1, &ring, &mut resamp_state, |v| v);
        assert!((out_rs[0] - 0.0).abs() < 1e-6);
        assert!((out_rs[1] - 0.2).abs() < 1e-6);
        assert!((out_rs[2] - 0.4).abs() < 1e-6);
        assert!((out_rs[3] - 0.6).abs() < 1e-6);
    }

    #[test]
    fn monitor_dsp_attenuates_dc_and_generates_clean_reverb_tail() {
        let mut dsp = MonitorDspState::new(48_000);
        let mut dc_out = 0.0f32;
        for _ in 0..4800 {
            dc_out = dsp.process_sample(0.5, true, 0.0);
        }
        assert!(dc_out.abs() < 0.01);

        let mut dsp_rev = MonitorDspState::new(48_000);
        let mut tail_energy = 0.0f32;
        for i in 0..3000 {
            let inp = if i == 0 { 0.8 } else { 0.0 };
            let y = dsp_rev.process_sample(inp, true, 0.25);
            assert!(y.is_finite());
            if i > 800 {
                tail_energy += y * y;
            }
        }
        assert!(tail_energy > 1e-5);
    }
}
