import { invoke } from '@tauri-apps/api/core';
import { isTauriRuntime } from './platformAdapter';
export { isTauriRuntime };
import type { YinResult } from '../core/pitchYin';
import type { LoudnessNormalizeResult } from '../core/loudnessNormalizer';

export interface WasapiDeviceEntry {
  deviceId: string;
  label: string;
  isDefault: boolean;
}

export interface NativeMeterFrame {
  rms: number;
  peak: number;
  clipping: boolean;
  pitchHz: number | null;
  confidence: number;
  sampleRate: number;
}

export async function dspDetectPitchYinRust(
  samples: Float32Array,
  sampleRate: number,
  threshold = 0.15
): Promise<YinResult | null> {
  if (!isTauriRuntime()) return null;
  return invoke<YinResult | null>('dsp_detect_pitch_yin', {
    samples: Array.from(samples),
    sampleRate,
    threshold,
  });
}

export async function dspEstimateNoiseProfileRust(
  samples: Float32Array
): Promise<Float32Array> {
  const arr = await invoke<number[]>('dsp_estimate_noise_profile', {
    samples: Array.from(samples),
  });
  return new Float32Array(arr);
}

export async function dspEstimateNoiseProfileAutoRust(
  samples: Float32Array
): Promise<Float32Array> {
  const arr = await invoke<number[]>('dsp_estimate_noise_profile_auto', {
    samples: Array.from(samples),
  });
  return new Float32Array(arr);
}

export async function dspDenoiseChannelRust(
  samples: Float32Array,
  noiseProfile: Float32Array,
  reductionDb = 14,
  sensitivity = 1.45
): Promise<Float32Array> {
  const arr = await invoke<number[]>('dsp_denoise_channel', {
    samples: Array.from(samples),
    noiseProfile: Array.from(noiseProfile),
    reductionDb,
    sensitivity,
  });
  return new Float32Array(arr);
}

export async function dspNormalizeLufsRust(
  channels: Float32Array[],
  sampleRate: number,
  targetLufs = -14,
  maxPeakDb = -1.0
): Promise<{ channels: Float32Array[]; result: LoudnessNormalizeResult }> {
  const res = await invoke<{ channels: number[][]; result: LoudnessNormalizeResult }>(
    'dsp_normalize_lufs',
    {
      channels: channels.map((ch) => Array.from(ch)),
      sampleRate,
      targetLufs,
      maxPeakDb,
    }
  );
  return {
    channels: res.channels.map((ch) => new Float32Array(ch)),
    result: res.result,
  };
}

export async function dspEncodeFlacRust(
  channels: Float32Array[],
  sampleRate: number
): Promise<Uint8Array> {
  const bytes = await invoke<number[]>('dsp_encode_flac', {
    channels: channels.map((ch) => Array.from(ch)),
    sampleRate,
  });
  return new Uint8Array(bytes);
}

export async function wasapiListInputDevices(): Promise<WasapiDeviceEntry[]> {
  if (!isTauriRuntime()) return [];
  return invoke<WasapiDeviceEntry[]>('audio_list_input_devices');
}

export async function wasapiListOutputDevices(): Promise<WasapiDeviceEntry[]> {
  if (!isTauriRuntime()) return [];
  return invoke<WasapiDeviceEntry[]>('audio_list_output_devices');
}

export async function wasapiStartCapture(deviceName?: string): Promise<number> {
  return invoke<number>('audio_start_capture', { deviceName: deviceName ?? null });
}

export async function wasapiStopCapture(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>('audio_stop_capture');
}

export interface RecordedPcmPayload {
  samples: number[];
  sampleRate: number;
}

export async function wasapiStartRecording(): Promise<void> {
  await invoke<void>('audio_start_recording');
}

export async function wasapiStopRecording(): Promise<RecordedPcmPayload> {
  return invoke<RecordedPcmPayload>('audio_stop_recording');
}

export async function wasapiPollMeterFrame(): Promise<NativeMeterFrame> {
  return invoke<NativeMeterFrame>('audio_poll_meter_frame');
}

export async function wasapiPlayTestTone(): Promise<void> {
  await invoke<void>('audio_play_test_tone');
}

export async function wasapiSetInputChannelMode(mode: 'ch1' | 'ch2' | 'mix'): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>('audio_set_input_channel_mode', { mode });
}

export async function wasapiSetBufferFrames(frames: number): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>('audio_set_buffer_frames', { frames });
}

export async function wasapiSetPreRecordEnabled(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>('audio_set_pre_record_enabled', { enabled });
}

export async function wasapiSetMonitorEnabled(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>('audio_set_monitor_enabled', { enabled });
}

export async function wasapiSetMonitorVolume(volume: number): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>('audio_set_monitor_volume', { volume });
}

export async function wasapiSetMonitorOutputDevice(deviceName?: string): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  return invoke<boolean>('audio_set_monitor_output_device', {
    deviceName: deviceName || null,
  });
}

export async function wasapiSetMonitorFx(eqEnabled: boolean, reverbMix: number): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>('audio_set_monitor_fx', { eqEnabled, reverbMix });
}

export interface NativeDiagnosticsSnapshot {
  appVersion: string;
  os: string;
  arch: string;
  logDir: string;
  wasapiInputs: WasapiDeviceEntry[];
  wasapiOutputs: WasapiDeviceEntry[];
  recentLogs: string[];
  lastPanic: string | null;
}

export async function logNativeEvent(
  level: 'INFO' | 'WARN' | 'ERROR',
  source: string,
  message: string,
): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke<void>('app_log_event', { level, source, message });
  } catch {
    // ignore logging failure
  }
}

export async function collectNativeDiagnostics(): Promise<NativeDiagnosticsSnapshot | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await invoke<NativeDiagnosticsSnapshot>('collect_diagnostics');
  } catch {
    return null;
  }
}

export async function saveDiagnosticsJsonFile(
  filename: string,
  content: string,
): Promise<{ saved: boolean; filePath?: string | null }> {
  if (!isTauriRuntime()) {
    return { saved: false };
  }
  return invoke<{ saved: boolean; filePath?: string | null }>('save_diagnostics_file', {
    filename,
    content,
  });
}
