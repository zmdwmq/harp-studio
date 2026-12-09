use crate::dsp::pitch_yin::detect_pitch_yin;
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use serde::Serialize;
use std::cell::UnsafeCell;
use std::collections::VecDeque;
use std::f32::consts::PI;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU8, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};

const RING_CAPACITY: usize = 2048;
const REC_RING_CAPACITY: usize = 1 << 17; // 131072 samples (~2.7s @ 48kHz), power of 2
const MONITOR_RING_CAPACITY: usize = 1 << 13; // 8192 samples (~170ms @ 48kHz), power of 2

/// 单生产者单消费者无锁环形缓冲（音频回调线程零锁零分配写入，后台线程消费）
struct SpscRing {
    buf: Box<[UnsafeCell<f32>]>,
    mask: usize,
    head: AtomicUsize,
    tail: AtomicUsize,
}

unsafe impl Sync for SpscRing {}
unsafe impl Send for SpscRing {}

impl SpscRing {
    fn new(capacity_pow2: usize) -> Self {
        debug_assert!(capacity_pow2.is_power_of_two());
        let mut vec = Vec::with_capacity(capacity_pow2);
        for _ in 0..capacity_pow2 {
            vec.push(UnsafeCell::new(0.0));
        }
        Self {
            buf: vec.into_boxed_slice(),
            mask: capacity_pow2 - 1,
            head: AtomicUsize::new(0),
            tail: AtomicUsize::new(0),
        }
    }

    #[inline]
    fn push(&self, val: f32) {
        let tail = self.tail.load(Ordering::Relaxed);
        let head = self.head.load(Ordering::Acquire);
        if tail.wrapping_sub(head) > self.mask {
            return; // buffer full, drop rather than block audio thread
        }
        unsafe {
            *self.buf[tail & self.mask].get() = val;
        }
        self.tail.store(tail.wrapping_add(1), Ordering::Release);
    }

    fn drain_into(&self, out: &mut Vec<f32>) {
        let mut head = self.head.load(Ordering::Relaxed);
        let tail = self.tail.load(Ordering::Acquire);
        let avail = tail.wrapping_sub(head);
        if avail == 0 {
            return;
        }
        out.reserve(avail);
        while head != tail {
            let val = unsafe { *self.buf[head & self.mask].get() };
            out.push(val);
            head = head.wrapping_add(1);
        }
        self.head.store(head, Ordering::Release);
    }

    fn is_empty(&self) -> bool {
        self.head.load(Ordering::Acquire) == self.tail.load(Ordering::Acquire)
    }

    fn clear(&self) {
        let tail = self.tail.load(Ordering::Acquire);
        self.head.store(tail, Ordering::Release);
    }

    #[inline]
    fn pop(&self) -> Option<f32> {
        let head = self.head.load(Ordering::Relaxed);
        let tail = self.tail.load(Ordering::Acquire);
        if head == tail {
            return None;
        }
        let val = unsafe { *self.buf[head & self.mask].get() };
        self.head.store(head.wrapping_add(1), Ordering::Release);
        Some(val)
    }

    /// 若缓冲积压超过 max_keep 采样，则快进丢弃旧样本，防止耳返延迟随时间漂移
    #[inline]
    fn skip_to_max(&self, max_keep: usize) {
        let head = self.head.load(Ordering::Relaxed);
        let tail = self.tail.load(Ordering::Acquire);
        let avail = tail.wrapping_sub(head);
        if avail > max_keep {
            self.head
                .store(tail.wrapping_sub(max_keep), Ordering::Release);
        }
    }
}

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

struct CaptureShared {
    ring: Mutex<VecDeque<f32>>,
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
        }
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

        let shared = Arc::new(CaptureShared {
            ring: Mutex::new(VecDeque::with_capacity(RING_CAPACITY)),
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
            let err_fn = |err| {
                eprintln!("[HarpStudio WASAPI] input stream error: {err}");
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
                        eprintln!("[HarpStudio WASAPI] auto monitor start failed: {err}");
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

        let config = device.default_output_config().map_err(|e| e.to_string())?;
        let out_sr = config.sample_rate().0;
        let in_sr = shared.sample_rate.max(1);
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
        let (ready_tx, ready_rx) = std::sync::mpsc::channel::<Result<(), String>>();

        let handle = thread::spawn(move || {
            let err_fn = |err| eprintln!("[HarpStudio WASAPI] monitor output error: {err}");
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
                                &shared_cb,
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
                                &shared_cb,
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
                                &shared_cb,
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

            let err_fn = |err| eprintln!("[HarpStudio WASAPI] output error: {err}");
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
            if ring.len() >= RING_CAPACITY {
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

/// 预分配的零堆分配实时耳返 DSP（90Hz 高通防喷 + 轻微清晰度提升 + 4-Comb/2-Allpass 房间短混响）
#[derive(Clone)]
struct MonitorDspState {
    hp_alpha: f32,
    hp_prev_in: f32,
    hp_prev_out: f32,
    pres_lp_alpha: f32,
    pres_lp_prev: f32,
    comb_bufs: [Vec<f32>; 4],
    comb_idx: [usize; 4],
    comb_lp: [f32; 4],
    ap_bufs: [Vec<f32>; 2],
    ap_idx: [usize; 2],
}

impl MonitorDspState {
    fn new(sample_rate: u32) -> Self {
        let sr = sample_rate.max(8000) as f32;
        let rc_hp = 1.0 / (2.0 * PI * 90.0);
        let dt = 1.0 / sr;
        let hp_alpha = rc_hp / (rc_hp + dt);

        let rc_pres = 1.0 / (2.0 * PI * 1800.0);
        let pres_lp_alpha = dt / (rc_pres + dt);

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
    fn process_sample(&mut self, input: f32, eq_enabled: bool, reverb_mix: f32) -> f32 {
        let mut sig = input;
        if eq_enabled {
            let hp = self.hp_alpha * (self.hp_prev_out + sig - self.hp_prev_in);
            self.hp_prev_in = sig;
            self.hp_prev_out = hp;
            self.pres_lp_prev += self.pres_lp_alpha * (hp - self.pres_lp_prev);
            sig = hp + 0.16 * (hp - self.pres_lp_prev);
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
struct MonitorResampleState {
    in_sr: u32,
    out_sr: u32,
    pos: f64,
    prev: f32,
    curr: f32,
    initialized: bool,
    max_keep_samples: usize,
    gain_bits: Arc<AtomicU32>,
    eq_flag: Arc<AtomicBool>,
    reverb_bits: Arc<AtomicU32>,
    dsp: MonitorDspState,
}

fn write_monitor_output<T: Copy>(
    data: &mut [T],
    channels: usize,
    shared: &CaptureShared,
    state: &mut MonitorResampleState,
    convert: impl Fn(f32) -> T,
) {
    shared.monitor_ring.skip_to_max(state.max_keep_samples);
    let gain = f32::from_bits(state.gain_bits.load(Ordering::Relaxed));
    let eq_enabled = state.eq_flag.load(Ordering::Relaxed);
    let reverb_mix = f32::from_bits(state.reverb_bits.load(Ordering::Relaxed));
    let ch = channels.max(1);

    if state.in_sr == state.out_sr {
        for frame in data.chunks_mut(ch) {
            let raw = shared.monitor_ring.pop().unwrap_or(0.0);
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
            state.prev = shared.monitor_ring.pop().unwrap_or(0.0);
            state.curr = shared.monitor_ring.pop().unwrap_or(state.prev);
            state.initialized = true;
        }
        while state.pos >= 1.0 {
            state.pos -= 1.0;
            state.prev = state.curr;
            state.curr = shared.monitor_ring.pop().unwrap_or(0.0);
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

    fn make_test_shared(sample_rate: u32) -> CaptureShared {
        CaptureShared {
            ring: Mutex::new(VecDeque::with_capacity(RING_CAPACITY)),
            rec_ring: SpscRing::new(64),
            monitor_ring: SpscRing::new(1024),
            pre_buffer: Mutex::new(VecDeque::new()),
            recorded_samples: Mutex::new(Vec::new()),
            sample_rate,
            stop_flag: AtomicBool::new(false),
            recording: AtomicBool::new(false),
            pre_record_enabled: Arc::new(AtomicBool::new(false)),
            monitor_enabled: Arc::new(AtomicBool::new(true)),
            channel_mode: Arc::new(AtomicU8::new(0)),
        }
    }

    #[test]
    fn spsc_ring_fifo_wrap_and_skip_to_max() {
        let ring = SpscRing::new(8);
        for i in 1..=8 {
            ring.push(i as f32);
        }
        // Buffer full (capacity = 8), 9th item is dropped rather than blocking
        ring.push(99.0);
        assert_eq!(ring.pop(), Some(1.0));
        assert_eq!(ring.pop(), Some(2.0));

        // Wrap around
        ring.push(9.0);
        ring.push(10.0);
        let mut drained = Vec::new();
        ring.drain_into(&mut drained);
        assert_eq!(drained, vec![3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 10.0]);
        assert!(ring.is_empty());

        // skip_to_max trims oldest stale samples
        for i in 1..=6 {
            ring.push(i as f32);
        }
        ring.skip_to_max(2);
        assert_eq!(ring.pop(), Some(5.0));
        assert_eq!(ring.pop(), Some(6.0));
        assert_eq!(ring.pop(), None);
    }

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
    fn write_monitor_output_passthrough_gain_clamp_and_resample() {
        let shared = make_test_shared(48_000);
        shared.monitor_ring.push(0.25);
        shared.monitor_ring.push(0.90);
        let gain_bits = Arc::new(AtomicU32::new(1.5f32.to_bits()));
        let eq_off = Arc::new(AtomicBool::new(false));
        let rev_zero = Arc::new(AtomicU32::new(0.0f32.to_bits()));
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
            dsp: MonitorDspState::new(48_000),
        };
        let mut out = vec![0.0f32; 6]; // 3 stereo frames
        write_monitor_output(&mut out, 2, &shared, &mut state, |v| v);
        assert!((out[0] - 0.375).abs() < 1e-6);
        assert_eq!(out[0], out[1]);
        // 0.90 * 1.5 = 1.35 -> clamped to 0.98
        assert!((out[2] - 0.98).abs() < 1e-6);
        // Underrun outputs silence 0.0
        assert_eq!(out[4], 0.0);

        // Resampling 48k -> 24k (step = 2.0) consumes ~2 samples per output frame
        for i in 0..10 {
            shared.monitor_ring.push(i as f32 * 0.1);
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
            dsp: MonitorDspState::new(24_000),
        };
        let mut out_rs = vec![0.0f32; 4]; // 4 mono frames
        write_monitor_output(&mut out_rs, 1, &shared, &mut resamp_state, |v| v);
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
