use super::monitor_dsp::{MonitorDspState, MonitorResampleState, write_monitor_output};
use super::ring_buffer::SpscRing;
use crate::dsp::pitch_yin::detect_pitch_yin;
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use serde::Serialize;
use std::collections::VecDeque;
use std::f32::consts::PI;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, AtomicU8, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};

const RING_CAPACITY: usize = 2048;
const REC_RING_CAPACITY: usize = 1 << 17; // 131072 samples (~2.7s @ 48kHz), power of 2
const MONITOR_RING_CAPACITY: usize = 1 << 14; // 16384 samples (~85ms @ 192kHz / ~340ms @ 48kHz), power of 2

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioDeviceEntry {
    pub device_id: String,
    pub label: String,
    pub is_default: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeMeterFrame {
    pub rms: f32,
    pub peak: f32,
    pub clipping: bool,
    pub pitch_hz: Option<f32>,
    pub confidence: f32,
    pub sample_rate: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordedPcmPayload {
    pub samples: Vec<f32>,
    pub sample_rate: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WasapiStatsSnapshot {
    pub capture_sample_rate: u32,
    pub monitor_sample_rate: u32,
    pub sample_rate_matched: bool,
    pub requested_buffer_frames: u32,
    pub capture_overruns: u64,
    pub monitor_overruns: u64,
    pub monitor_underruns: u64,
}

struct CaptureShared {
    ring: Mutex<VecDeque<f32>>,
    ring_capacity: usize,
    rec_ring: SpscRing,
    monitor_ring: SpscRing,
    pre_buffer: Mutex<VecDeque<f32>>,
    recorded_samples: Mutex<Vec<f32>>,
    sample_rate: u32,
    stop_flag: AtomicBool,
    recording: AtomicBool,
    pre_record_enabled: Arc<AtomicBool>,
    monitor_enabled: Arc<AtomicBool>,
    channel_mode: Arc<AtomicU8>,
}

pub struct WasapiEngine {
    capture_thread: Mutex<Option<JoinHandle<()>>>,
    capture_shared: Mutex<Option<Arc<CaptureShared>>>,
    monitor_thread: Mutex<Option<JoinHandle<()>>>,
    monitor_stop_flag: Mutex<Option<Arc<AtomicBool>>>,
    monitor_output_device: Mutex<Option<String>>,
    monitor_enabled: Arc<AtomicBool>,
    monitor_gain_bits: Arc<AtomicU32>,
    monitor_eq_enabled: Arc<AtomicBool>,
    monitor_reverb_mix_bits: Arc<AtomicU32>,
    channel_mode: Arc<AtomicU8>,
    buffer_frames: AtomicU32,
    pre_record_enabled: Arc<AtomicBool>,
    monitor_sample_rate: Arc<AtomicU32>,
    monitor_underruns: Arc<AtomicU64>,
}

impl Default for WasapiEngine {
    fn default() -> Self {
        Self {
            capture_thread: Mutex::new(None),
            capture_shared: Mutex::new(None),
            monitor_thread: Mutex::new(None),
            monitor_stop_flag: Mutex::new(None),
            monitor_output_device: Mutex::new(None),
            monitor_enabled: Arc::new(AtomicBool::new(false)),
            monitor_gain_bits: Arc::new(AtomicU32::new(1.0f32.to_bits())),
            monitor_eq_enabled: Arc::new(AtomicBool::new(true)),
            monitor_reverb_mix_bits: Arc::new(AtomicU32::new(0.14f32.to_bits())),
            channel_mode: Arc::new(AtomicU8::new(0)),
            buffer_frames: AtomicU32::new(0),
            pre_record_enabled: Arc::new(AtomicBool::new(false)),
            monitor_sample_rate: Arc::new(AtomicU32::new(0)),
            monitor_underruns: Arc::new(AtomicU64::new(0)),
        }
    }
}

impl Drop for WasapiEngine {
    fn drop(&mut self) {
        self.stop_capture();
        self.stop_monitor_output();
    }
}

impl WasapiEngine {
    pub fn list_input_devices(&self) -> Result<Vec<AudioDeviceEntry>, String> {
        let host = cpal::default_host();
        let default_name = host.default_input_device().and_then(|d| d.name().ok());
        let devices = host.input_devices().map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for (idx, dev) in devices.enumerate() {
            let name = dev.name().unwrap_or_else(|_| format!("Input {}", idx + 1));
            let is_default = default_name.as_deref() == Some(name.as_str());
            out.push(AudioDeviceEntry {
                device_id: name.clone(),
                label: name,
                is_default,
            });
        }
        Ok(out)
    }

    pub fn list_output_devices(&self) -> Result<Vec<AudioDeviceEntry>, String> {
        let host = cpal::default_host();
        let default_name = host.default_output_device().and_then(|d| d.name().ok());
        let devices = host.output_devices().map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for (idx, dev) in devices.enumerate() {
            let name = dev.name().unwrap_or_else(|_| format!("Output {}", idx + 1));
            let is_default = default_name.as_deref() == Some(name.as_str());
            out.push(AudioDeviceEntry {
                device_id: name.clone(),
                label: name,
                is_default,
            });
        }
        Ok(out)
    }

    pub fn start_capture(&self, device_name: Option<String>) -> Result<u32, String> {
        self.stop_capture();

        let host = cpal::default_host();
        let device = if let Some(ref target) = device_name {
            let norm = normalize_device_query(target);
            if norm.is_empty() {
                host.default_input_device()
            } else {
                find_best_matching_device(host.input_devices().ok(), &norm)
                    .or_else(|| host.default_input_device())
            }
        } else {
            host.default_input_device()
        }
        .ok_or_else(|| "未找到可用的 WASAPI 音频输入设备".to_string())?;

        let config = device.default_input_config().map_err(|e| e.to_string())?;
        let sample_rate = config.sample_rate().0;
        let channels = config.channels() as usize;
        let sample_format = config.sample_format();
        let mut stream_config: cpal::StreamConfig = config.into();
        let req_frames = self.buffer_frames.load(Ordering::Relaxed);
        stream_config.buffer_size = if req_frames > 0 {
            cpal::BufferSize::Fixed(req_frames)
        } else {
            cpal::BufferSize::Default
        };

        let ring_capacity = ((sample_rate as usize * 43) / 1000).clamp(RING_CAPACITY, 8192);
        let shared = Arc::new(CaptureShared {
            ring: Mutex::new(VecDeque::with_capacity(ring_capacity)),
            ring_capacity,
            rec_ring: SpscRing::new(REC_RING_CAPACITY),
            monitor_ring: SpscRing::new(MONITOR_RING_CAPACITY),
            pre_buffer: Mutex::new(VecDeque::with_capacity(sample_rate as usize * 2)),
            recorded_samples: Mutex::new(Vec::with_capacity(sample_rate as usize * 10)),
            sample_rate,
            stop_flag: AtomicBool::new(false),
            recording: AtomicBool::new(false),
            pre_record_enabled: Arc::clone(&self.pre_record_enabled),
            monitor_enabled: Arc::clone(&self.monitor_enabled),
            channel_mode: Arc::clone(&self.channel_mode),
        });

        let (ready_tx, ready_rx) = std::sync::mpsc::channel::<Result<(), String>>();
        let shared_thread = Arc::clone(&shared);

        let handle = thread::spawn(move || {
            boost_audio_thread_priority();
            let err_fn = |err| {
                let msg = format!("input stream error: {err}");
                eprintln!("[HarpStudio WASAPI] {msg}");
                crate::push_runtime_log("ERROR", "wasapi", &msg);
            };
            let shared_cb = Arc::clone(&shared_thread);

            let stream_res = match sample_format {
                cpal::SampleFormat::F32 => device.build_input_stream(
                    &stream_config,
                    move |data: &[f32], _| {
                        push_mono_samples(&shared_cb, data, channels, |s| s);
                    },
                    err_fn,
                    None,
                ),
                cpal::SampleFormat::I16 => device.build_input_stream(
                    &stream_config,
                    move |data: &[i16], _| {
                        push_mono_samples(&shared_cb, data, channels, |s| {
                            s as f32 / i16::MAX as f32
                        });
                    },
                    err_fn,
                    None,
                ),
                cpal::SampleFormat::U16 => device.build_input_stream(
                    &stream_config,
                    move |data: &[u16], _| {
                        push_mono_samples(&shared_cb, data, channels, |s| {
                            (s as f32 / u16::MAX as f32) * 2.0 - 1.0
                        });
                    },
                    err_fn,
                    None,
                ),
                other => {
                    let _ = ready_tx.send(Err(format!("不支持的采样格式: {other:?}")));
                    return;
                }
            };

            let stream = match stream_res {
                Ok(s) => s,
                Err(e) => {
                    let _ = ready_tx.send(Err(e.to_string()));
                    return;
                }
            };

            if let Err(e) = stream.play() {
                let _ = ready_tx.send(Err(e.to_string()));
                return;
            }

            let _ = ready_tx.send(Ok(()));

            let mut tmp_drain = Vec::with_capacity(4096);
            let pre_cap = shared_thread.sample_rate as usize * 2;
            while !shared_thread.stop_flag.load(Ordering::Relaxed) {
                if !shared_thread.rec_ring.is_empty() {
                    if shared_thread.recording.load(Ordering::Acquire) {
                        if let Ok(mut rec) = shared_thread.recorded_samples.lock() {
                            shared_thread.rec_ring.drain_into(&mut rec);
                        }
                    } else if shared_thread.pre_record_enabled.load(Ordering::Relaxed) {
                        tmp_drain.clear();
                        shared_thread.rec_ring.drain_into(&mut tmp_drain);
                        if let Ok(mut pre) = shared_thread.pre_buffer.lock() {
                            for &s in &tmp_drain {
                                if pre.len() >= pre_cap {
                                    pre.pop_front();
                                }
                                pre.push_back(s);
                            }
                        }
                    } else {
                        shared_thread.rec_ring.clear();
                    }
                }
                thread::sleep(std::time::Duration::from_millis(8));
            }
            drop(stream);
        });

        match ready_rx.recv() {
            Ok(Ok(())) => {
                *self
                    .capture_shared
                    .lock()
                    .unwrap_or_else(|e| e.into_inner()) = Some(Arc::clone(&shared));
                *self
                    .capture_thread
                    .lock()
                    .unwrap_or_else(|e| e.into_inner()) = Some(handle);
                if self.monitor_enabled.load(Ordering::Relaxed) {
                    if let Err(err) = self.start_monitor_output(shared) {
                        let msg = format!("auto monitor start failed: {err}");
                        eprintln!("[HarpStudio WASAPI] {msg}");
                        crate::push_runtime_log("ERROR", "wasapi", &msg);
                    }
                }
                Ok(sample_rate)
            }
            Ok(Err(e)) => {
                let _ = handle.join();
                Err(e)
            }
            Err(e) => {
                let _ = handle.join();
                Err(e.to_string())
            }
        }
    }

    pub fn stop_capture(&self) {
        self.stop_monitor_output();
        if let Some(shared) = self
            .capture_shared
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .take()
        {
            shared.stop_flag.store(true, Ordering::Relaxed);
        }
        if let Some(handle) = self
            .capture_thread
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .take()
        {
            let _ = handle.join();
        }
    }

    pub fn set_input_channel_mode(&self, mode: &str) {
        let code = match mode {
            "ch2" => 1,
            "mix" => 2,
            _ => 0,
        };
        self.channel_mode.store(code, Ordering::Relaxed);
    }

    pub fn set_buffer_frames(&self, frames: u32) {
        self.buffer_frames.store(frames, Ordering::Relaxed);
    }

    pub fn get_stats(&self) -> WasapiStatsSnapshot {
        let (capture_sample_rate, capture_overruns, monitor_overruns) = {
            let guard = self
                .capture_shared
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            if let Some(s) = guard.as_ref() {
                (
                    s.sample_rate,
                    s.rec_ring.overrun_count(),
                    s.monitor_ring.overrun_count(),
                )
            } else {
                (0, 0, 0)
            }
        };
        let monitor_sample_rate = self.monitor_sample_rate.load(Ordering::Relaxed);
        let sample_rate_matched = capture_sample_rate > 0
            && (monitor_sample_rate == 0 || monitor_sample_rate == capture_sample_rate);
        WasapiStatsSnapshot {
            capture_sample_rate,
            monitor_sample_rate,
            sample_rate_matched,
            requested_buffer_frames: self.buffer_frames.load(Ordering::Relaxed),
            capture_overruns,
            monitor_overruns,
            monitor_underruns: self.monitor_underruns.load(Ordering::Relaxed),
        }
    }

    pub fn set_pre_record_enabled(&self, enabled: bool) {
        self.pre_record_enabled.store(enabled, Ordering::Relaxed);
        if !enabled {
            if let Ok(guard) = self.capture_shared.lock() {
                if let Some(shared) = guard.as_ref() {
                    if let Ok(mut pre) = shared.pre_buffer.lock() {
                        pre.clear();
                    }
                }
            }
        }
    }

    pub fn set_monitor_enabled(&self, enabled: bool) -> Result<(), String> {
        self.monitor_enabled.store(enabled, Ordering::Relaxed);
        if enabled {
            let shared = self
                .capture_shared
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .clone();
            if let Some(s) = shared {
                self.start_monitor_output(s)?;
            }
        } else {
            self.stop_monitor_output();
        }
        Ok(())
    }

    pub fn set_monitor_volume(&self, volume: f32) {
        let clamped = volume.clamp(0.0, 1.5);
        self.monitor_gain_bits
            .store(clamped.to_bits(), Ordering::Relaxed);
    }

    pub fn set_monitor_fx(&self, eq_enabled: bool, reverb_mix: f32) {
        self.monitor_eq_enabled
            .store(eq_enabled, Ordering::Relaxed);
        let clamped = reverb_mix.clamp(0.0, 0.45);
        self.monitor_reverb_mix_bits
            .store(clamped.to_bits(), Ordering::Relaxed);
    }

    pub fn set_monitor_output_device(&self, device_name: Option<String>) -> Result<bool, String> {
        let host = cpal::default_host();
        let (resolved_name, matched) = match device_name {
            Some(ref raw) => {
                let norm = normalize_device_query(raw);
                if norm.is_empty() {
                    (None, true)
                } else if let Some(dev) = find_best_matching_device(host.output_devices().ok(), &norm) {
                    (dev.name().ok(), true)
                } else {
                    (None, false)
                }
            }
            None => (None, true),
        };
        *self
            .monitor_output_device
            .lock()
            .unwrap_or_else(|e| e.into_inner()) = resolved_name;
        if self.monitor_enabled.load(Ordering::Relaxed) {
            let shared = self
                .capture_shared
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .clone();
            if let Some(s) = shared {
                self.start_monitor_output(s)?;
            }
        }
        Ok(matched)
    }

    fn stop_monitor_output(&self) {
        self.monitor_sample_rate.store(0, Ordering::Relaxed);
        if let Some(flag) = self
            .monitor_stop_flag
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .take()
        {
            flag.store(true, Ordering::Relaxed);
        }
        if let Some(handle) = self
            .monitor_thread
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .take()
        {
            let _ = handle.join();
        }
    }

    fn start_monitor_output(&self, shared: Arc<CaptureShared>) -> Result<(), String> {
        self.stop_monitor_output();
        shared.monitor_ring.clear();
        shared.monitor_ring.reset_overruns();
        self.monitor_underruns.store(0, Ordering::Relaxed);

        let host = cpal::default_host();
        let target_name = self
            .monitor_output_device
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone();
        let device = if let Some(ref target) = target_name {
            let norm = normalize_device_query(target);
            if norm.is_empty() {
                host.default_output_device()
            } else {
                find_best_matching_device(host.output_devices().ok(), &norm)
                    .or_else(|| host.default_output_device())
            }
        } else {
            host.default_output_device()
        }
        .ok_or_else(|| "未找到可用的 WASAPI 音频输出设备".to_string())?;

        let in_sr = shared.sample_rate.max(1);
        let config = pick_matching_output_config(&device, in_sr)
            .or_else(|| device.default_output_config().ok())
            .ok_or_else(|| "无法获取 WASAPI 输出设备配置".to_string())?;
        let out_sr = config.sample_rate().0;
        self.monitor_sample_rate.store(out_sr, Ordering::Relaxed);
        let channels = config.channels() as usize;
        let sample_format = config.sample_format();
        let base_config: cpal::StreamConfig = config.into();
        let req_frames = self.buffer_frames.load(Ordering::Relaxed);
        let mut preferred_config = base_config.clone();
        preferred_config.buffer_size = if req_frames > 0 {
            cpal::BufferSize::Fixed(req_frames)
        } else {
            cpal::BufferSize::Default
        };

        let stop_flag = Arc::new(AtomicBool::new(false));
        let stop_flag_thread = Arc::clone(&stop_flag);
        let gain_bits = Arc::clone(&self.monitor_gain_bits);
        let eq_flag = Arc::clone(&self.monitor_eq_enabled);
        let reverb_bits = Arc::clone(&self.monitor_reverb_mix_bits);
        let underruns = Arc::clone(&self.monitor_underruns);
        let (ready_tx, ready_rx) = std::sync::mpsc::channel::<Result<(), String>>();

        let handle = thread::spawn(move || {
            boost_audio_thread_priority();
            let err_fn = |err| {
                let msg = format!("monitor output error: {err}");
                eprintln!("[HarpStudio WASAPI] {msg}");
                crate::push_runtime_log("ERROR", "wasapi", &msg);
            };
            let mut state = MonitorResampleState {
                in_sr,
                out_sr,
                pos: 0.0,
                prev: 0.0,
                curr: 0.0,
                initialized: false,
                max_keep_samples: ((in_sr as usize) / 25).max((req_frames as usize).max(256) * 2),
                gain_bits: Arc::clone(&gain_bits),
                eq_flag: Arc::clone(&eq_flag),
                reverb_bits: Arc::clone(&reverb_bits),
                underrun_count: Arc::clone(&underruns),
                had_signal: false,
                last_raw: 0.0,
                dsp: MonitorDspState::new(out_sr),
            };

            let build_for_cfg = |cfg: &cpal::StreamConfig, st: &mut MonitorResampleState| {
                let mut local_state = st.clone();
                let shared_cb = Arc::clone(&shared);
                match sample_format {
                    cpal::SampleFormat::F32 => device.build_output_stream(
                        cfg,
                        move |data: &mut [f32], _| {
                            write_monitor_output(
                                data,
                                channels,
                                &shared_cb.monitor_ring,
                                &mut local_state,
                                |v| v,
                            );
                        },
                        err_fn,
                        None,
                    ),
                    cpal::SampleFormat::I16 => device.build_output_stream(
                        cfg,
                        move |data: &mut [i16], _| {
                            write_monitor_output(
                                data,
                                channels,
                                &shared_cb.monitor_ring,
                                &mut local_state,
                                |v| (v * i16::MAX as f32) as i16,
                            );
                        },
                        err_fn,
                        None,
                    ),
                    cpal::SampleFormat::U16 => device.build_output_stream(
                        cfg,
                        move |data: &mut [u16], _| {
                            write_monitor_output(
                                data,
                                channels,
                                &shared_cb.monitor_ring,
                                &mut local_state,
                                |v| ((v * 0.5 + 0.5) * u16::MAX as f32) as u16,
                            );
                        },
                        err_fn,
                        None,
                    ),
                    _other => Err(cpal::BuildStreamError::StreamConfigNotSupported),
                }
            };

            let stream_res = match build_for_cfg(&preferred_config, &mut state) {
                Ok(s) => Ok(s),
                Err(_) if req_frames > 0 => build_for_cfg(&base_config, &mut state),
                Err(e) => Err(e),
            };

            let stream = match stream_res {
                Ok(s) => s,
                Err(e) => {
                    let _ = ready_tx.send(Err(e.to_string()));
                    return;
                }
            };

            if let Err(e) = stream.play() {
                let _ = ready_tx.send(Err(e.to_string()));
                return;
            }

            let _ = ready_tx.send(Ok(()));

            while !stop_flag_thread.load(Ordering::Relaxed) {
                thread::sleep(std::time::Duration::from_millis(12));
            }
            drop(stream);
        });

        match ready_rx.recv() {
            Ok(Ok(())) => {
                *self
                    .monitor_stop_flag
                    .lock()
                    .unwrap_or_else(|e| e.into_inner()) = Some(stop_flag);
                *self
                    .monitor_thread
                    .lock()
                    .unwrap_or_else(|e| e.into_inner()) = Some(handle);
                Ok(())
            }
            Ok(Err(e)) => {
                let _ = handle.join();
                Err(e)
            }
            Err(e) => {
                let _ = handle.join();
                Err(e.to_string())
            }
        }
    }

    pub fn start_recording(&self) -> Result<(), String> {
        let guard = self
            .capture_shared
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let Some(shared) = guard.as_ref() else {
            return Err("WASAPI 采集未启动".to_string());
        };
        shared.recording.store(false, Ordering::Release);
        shared.rec_ring.clear();
        let mut rec = shared
            .recorded_samples
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        rec.clear();
        if shared.pre_record_enabled.load(Ordering::Relaxed) {
            if let Ok(mut pre) = shared.pre_buffer.lock() {
                rec.extend(pre.iter().copied());
                pre.clear();
            }
        }
        drop(rec);
        shared.recording.store(true, Ordering::Release);
        Ok(())
    }

    pub fn stop_recording(&self) -> Result<RecordedPcmPayload, String> {
        let shared = {
            let guard = self
                .capture_shared
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            let Some(s) = guard.as_ref() else {
                return Err("WASAPI 采集未启动".to_string());
            };
            Arc::clone(s)
        };
        shared.recording.store(false, Ordering::Release);
        // 等待后台线程将 rec_ring 中残余采样全部排空
        for _ in 0..10 {
            if shared.rec_ring.is_empty() {
                break;
            }
            thread::sleep(std::time::Duration::from_millis(6));
        }
        let samples = std::mem::take(
            &mut *shared
                .recorded_samples
                .lock()
                .unwrap_or_else(|e| e.into_inner()),
        );
        Ok(RecordedPcmPayload {
            samples,
            sample_rate: shared.sample_rate,
        })
    }

    pub fn poll_meter_frame(&self) -> NativeMeterFrame {
        let guard = self
            .capture_shared
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let Some(shared) = guard.as_ref() else {
            return NativeMeterFrame {
                rms: 0.0,
                peak: 0.0,
                clipping: false,
                pitch_hz: None,
                confidence: 0.0,
                sample_rate: 48000,
            };
        };

        let samples: Vec<f32> = {
            let ring = shared.ring.lock().unwrap_or_else(|e| e.into_inner());
            ring.iter().copied().collect()
        };
        let sr = shared.sample_rate;
        drop(guard);

        if samples.is_empty() {
            return NativeMeterFrame {
                rms: 0.0,
                peak: 0.0,
                clipping: false,
                pitch_hz: None,
                confidence: 0.0,
                sample_rate: sr,
            };
        }

        let mut sum_sq = 0.0f32;
        let mut peak = 0.0f32;
        for &v in &samples {
            let av = v.abs();
            sum_sq += av * av;
            if av > peak {
                peak = av;
            }
        }
        let rms = (sum_sq / samples.len() as f32).sqrt();
        let clipping = peak >= 0.98;
        let yin = detect_pitch_yin(&samples, sr as f32, 0.15);

        match yin {
            Some(y) if y.confidence >= 0.78 => NativeMeterFrame {
                rms,
                peak,
                clipping,
                pitch_hz: Some(y.frequency),
                confidence: y.confidence,
                sample_rate: sr,
            },
            _ => NativeMeterFrame {
                rms,
                peak,
                clipping,
                pitch_hz: None,
                confidence: 0.0,
                sample_rate: sr,
            },
        }
    }

    pub fn play_test_tone(&self) -> Result<(), String> {
        let host = cpal::default_host();
        let device = host
            .default_output_device()
            .ok_or_else(|| "未找到可用的 WASAPI 音频输出设备".to_string())?;
        let config = device.default_output_config().map_err(|e| e.to_string())?;
        let sr = config.sample_rate().0 as f32;
        let channels = config.channels() as usize;

        thread::spawn(move || {
            let mut sample_idx = 0usize;

            let err_fn = |err| {
                let msg = format!("output error: {err}");
                eprintln!("[HarpStudio WASAPI] {msg}");
                crate::push_runtime_log("ERROR", "wasapi", &msg);
            };
            let stream = match config.sample_format() {
                cpal::SampleFormat::F32 => device.build_output_stream(
                    &config.into(),
                    move |data: &mut [f32], _| {
                        write_test_tone(data, channels, &mut sample_idx, sr, |v| v);
                    },
                    err_fn,
                    None,
                ),
                cpal::SampleFormat::I16 => device.build_output_stream(
                    &config.into(),
                    move |data: &mut [i16], _| {
                        write_test_tone(data, channels, &mut sample_idx, sr, |v| {
                            (v * i16::MAX as f32) as i16
                        });
                    },
                    err_fn,
                    None,
                ),
                cpal::SampleFormat::U16 => device.build_output_stream(
                    &config.into(),
                    move |data: &mut [u16], _| {
                        write_test_tone(data, channels, &mut sample_idx, sr, |v| {
                            ((v * 0.5 + 0.5) * u16::MAX as f32) as u16
                        });
                    },
                    err_fn,
                    None,
                ),
                _ => return,
            };

            if let Ok(s) = stream {
                if s.play().is_ok() {
                    thread::sleep(std::time::Duration::from_millis(420));
                }
            }
        });

        Ok(())
    }
}

fn write_test_tone<T: Copy>(
    data: &mut [T],
    channels: usize,
    sample_idx: &mut usize,
    sr: f32,
    convert: impl Fn(f32) -> T,
) {
    let total_samples = (sr * 0.38) as usize;
    let switch_sample = (sr * 0.14) as usize;
    for frame in data.chunks_mut(channels.max(1)) {
        let val = if *sample_idx < total_samples {
            let freq = if *sample_idx < switch_sample {
                523.25
            } else {
                659.25
            };
            let t = *sample_idx as f32 / sr;
            let env = (1.0 - (*sample_idx as f32 / total_samples as f32)).max(0.0);
            (2.0 * PI * freq * t).sin() * 0.18 * env
        } else {
            0.0
        };
        *sample_idx = sample_idx.saturating_add(1);
        let out = convert(val);
        for s in frame.iter_mut() {
            *s = out;
        }
    }
}

fn push_mono_samples<T: Copy>(
    shared: &CaptureShared,
    data: &[T],
    channels: usize,
    convert: impl Fn(T) -> f32,
) {
    let ch = channels.max(1);
    let is_rec = shared.recording.load(Ordering::Acquire)
        || shared.pre_record_enabled.load(Ordering::Relaxed);
    let is_mon = shared.monitor_enabled.load(Ordering::Relaxed);
    let ch_mode = shared.channel_mode.load(Ordering::Relaxed);
    let mut ring_guard = shared.ring.try_lock().ok();

    for frame in data.chunks(ch) {
        let mono = match ch_mode {
            1 => {
                if frame.len() > 1 {
                    convert(frame[1])
                } else {
                    convert(frame[0])
                }
            }
            2 if frame.len() > 1 => {
                let mut sum = 0.0f32;
                for &s in frame {
                    sum += convert(s);
                }
                sum / frame.len() as f32
            }
            _ => convert(frame[0]),
        };

        if let Some(ref mut ring) = ring_guard {
            if ring.len() >= shared.ring_capacity {
                ring.pop_front();
            }
            ring.push_back(mono);
        }
        if is_rec {
            shared.rec_ring.push(mono);
        }
        if is_mon {
            shared.monitor_ring.push(mono);
        }
    }
}

fn boost_audio_thread_priority() {
    #[cfg(target_os = "windows")]
    unsafe {
        use windows::Win32::System::Threading::{
            GetCurrentThread, SetThreadPriority, THREAD_PRIORITY_HIGHEST,
        };
        let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_HIGHEST);
    }
}

/// 优先为耳返输出流协商与输入流一致的采样率（避免 44.1k<->48k 实时线性重采样损耗与漂移）
fn pick_matching_output_config(
    device: &cpal::Device,
    target_sr: u32,
) -> Option<cpal::SupportedStreamConfig> {
    let ranges = device.supported_output_configs().ok()?;
    let target = cpal::SampleRate(target_sr);
    let mut best: Option<(u8, cpal::SupportedStreamConfig)> = None;

    for range in ranges {
        if range.min_sample_rate().0 <= target_sr && target_sr <= range.max_sample_rate().0 {
            let fmt_score: u8 = match range.sample_format() {
                cpal::SampleFormat::F32 => 4,
                cpal::SampleFormat::I16 => 2,
                cpal::SampleFormat::U16 => 1,
                _ => 0,
            };
            let ch_score: u8 = if range.channels() == 2 { 2 } else { 0 };
            let score = fmt_score + ch_score;
            if best.as_ref().is_none_or(|(s, _)| score > *s) {
                best = Some((score, range.with_sample_rate(target)));
            }
        }
    }
    best.map(|(_, cfg)| cfg)
}

/// 标准化浏览器 / WebView2 传入的设备名称（剥离 "Default - " / "Communications - " 等前缀）
fn normalize_device_query(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let lower = trimmed.to_lowercase();
    if lower == "default" || lower == "communications" {
        return String::new();
    }
    for prefix in ["default - ", "communications - ", "默认 - ", "通信 - "] {
        if let Some(rest) = lower.strip_prefix(prefix) {
            return rest.trim().to_string();
        }
    }
    lower
}

/// 在 cpal 设备列表中按「忽略大小写精确匹配 > 包含匹配」查找最佳设备
fn find_best_matching_device<I>(devices: Option<I>, target_norm: &str) -> Option<cpal::Device>
where
    I: IntoIterator<Item = cpal::Device>,
{
    let devs = devices?;
    let mut best_contains: Option<cpal::Device> = None;
    for dev in devs {
        let Ok(name) = dev.name() else {
            continue;
        };
        let name_lower = name.trim().to_lowercase();
        if name_lower == target_norm {
            return Some(dev);
        }
        if best_contains.is_none()
            && (name_lower.contains(target_norm) || target_norm.contains(&name_lower))
        {
            best_contains = Some(dev);
        }
    }
    best_contains
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_device_query_strips_browser_prefixes() {
        assert_eq!(normalize_device_query(""), "");
        assert_eq!(normalize_device_query("Default"), "");
        assert_eq!(normalize_device_query("Communications"), "");
        assert_eq!(
            normalize_device_query("Default - Headphones (Realtek Audio)"),
            "headphones (realtek audio)"
        );
        assert_eq!(
            normalize_device_query("默认 - 扬声器 (Yamaha AG06MK2)"),
            "扬声器 (yamaha ag06mk2)"
        );
    }

    #[test]
    fn default_wasapi_stats_reports_zero_xruns() {
        let engine = WasapiEngine::default();
        let stats = engine.get_stats();
        assert_eq!(stats.capture_sample_rate, 0);
        assert_eq!(stats.monitor_sample_rate, 0);
        assert!(!stats.sample_rate_matched);
        assert_eq!(stats.capture_overruns, 0);
        assert_eq!(stats.monitor_overruns, 0);
        assert_eq!(stats.monitor_underruns, 0);
    }

    #[test]
    fn wasapi_engine_drop_is_safe_when_idle() {
        let engine = WasapiEngine::default();
        drop(engine);
    }
}
