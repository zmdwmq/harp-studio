use crate::dsp::pitch_yin::detect_pitch_yin;
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use serde::Serialize;
use std::collections::VecDeque;
use std::f32::consts::PI;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};

const RING_CAPACITY: usize = 2048;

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
    recorded_samples: Mutex<Vec<f32>>,
    sample_rate: u32,
    stop_flag: AtomicBool,
    recording: AtomicBool,
}

pub struct WasapiEngine {
    capture_thread: Mutex<Option<JoinHandle<()>>>,
    capture_shared: Mutex<Option<Arc<CaptureShared>>>,
}

impl Default for WasapiEngine {
    fn default() -> Self {
        Self {
            capture_thread: Mutex::new(None),
            capture_shared: Mutex::new(None),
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
            let mut found = None;
            if let Ok(devs) = host.input_devices() {
                for d in devs {
                    if d.name().ok().as_deref() == Some(target.as_str()) {
                        found = Some(d);
                        break;
                    }
                }
            }
            found.or_else(|| host.default_input_device())
        } else {
            host.default_input_device()
        }
        .ok_or_else(|| "未找到可用的 WASAPI 音频输入设备".to_string())?;

        let config = device.default_input_config().map_err(|e| e.to_string())?;
        let sample_rate = config.sample_rate().0;
        let channels = config.channels() as usize;

        let shared = Arc::new(CaptureShared {
            ring: Mutex::new(VecDeque::with_capacity(RING_CAPACITY)),
            recorded_samples: Mutex::new(Vec::new()),
            sample_rate,
            stop_flag: AtomicBool::new(false),
            recording: AtomicBool::new(false),
        });

        let (ready_tx, ready_rx) = std::sync::mpsc::channel::<Result<(), String>>();
        let shared_thread = Arc::clone(&shared);

        let handle = thread::spawn(move || {
            let err_fn = |err| {
                eprintln!("[HarpStudio WASAPI] input stream error: {err}");
            };
            let shared_cb = Arc::clone(&shared_thread);

            let stream_res = match config.sample_format() {
                cpal::SampleFormat::F32 => device.build_input_stream(
                    &config.into(),
                    move |data: &[f32], _| {
                        push_mono_samples(&shared_cb, data, channels, |s| s);
                    },
                    err_fn,
                    None,
                ),
                cpal::SampleFormat::I16 => device.build_input_stream(
                    &config.into(),
                    move |data: &[i16], _| {
                        push_mono_samples(&shared_cb, data, channels, |s| {
                            s as f32 / i16::MAX as f32
                        });
                    },
                    err_fn,
                    None,
                ),
                cpal::SampleFormat::U16 => device.build_input_stream(
                    &config.into(),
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

            while !shared_thread.stop_flag.load(Ordering::Relaxed) {
                thread::sleep(std::time::Duration::from_millis(20));
            }
            drop(stream);
        });

        match ready_rx.recv() {
            Ok(Ok(())) => {
                *self
                    .capture_shared
                    .lock()
                    .unwrap_or_else(|e| e.into_inner()) = Some(shared);
                *self
                    .capture_thread
                    .lock()
                    .unwrap_or_else(|e| e.into_inner()) = Some(handle);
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

    pub fn start_recording(&self) -> Result<(), String> {
        let guard = self
            .capture_shared
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let Some(shared) = guard.as_ref() else {
            return Err("WASAPI 采集未启动".to_string());
        };
        shared
            .recorded_samples
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clear();
        shared.recording.store(true, Ordering::Relaxed);
        Ok(())
    }

    pub fn stop_recording(&self) -> Result<RecordedPcmPayload, String> {
        let guard = self
            .capture_shared
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let Some(shared) = guard.as_ref() else {
            return Err("WASAPI 采集未启动".to_string());
        };
        shared.recording.store(false, Ordering::Relaxed);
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
    let is_rec = shared.recording.load(Ordering::Relaxed);
    let Ok(mut ring) = shared.ring.try_lock() else {
        return;
    };
    let mut rec_guard = if is_rec {
        shared.recorded_samples.try_lock().ok()
    } else {
        None
    };
    for frame in data.chunks(ch) {
        let mut sum = 0.0f32;
        for &s in frame {
            sum += convert(s);
        }
        let mono = sum / frame.len() as f32;
        if ring.len() >= RING_CAPACITY {
            ring.pop_front();
        }
        ring.push_back(mono);
        if let Some(ref mut rec) = rec_guard {
            rec.push(mono);
        }
    }
}
