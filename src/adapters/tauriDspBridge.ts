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
  const chCount = Math.min(2, channels.length);
  const frames = chCount > 0 ? channels[0].length : 0;
  if (chCount === 0 || frames === 0) {
    return new Uint8Array(0);
  }
  const reqBuf = new ArrayBuffer(12 + chCount * frames * 4);
  const view = new DataView(reqBuf);
  view.setUint32(0, chCount, true);
  view.setUint32(4, frames, true);
  view.setUint32(8, Math.max(8000, Math.round(sampleRate)), true);

  let byteOffset = 12;
  for (let c = 0; c < chCount; c++) {
    const src = channels[c];
    const dst = new Float32Array(reqBuf, byteOffset, frames);
    dst.set(src.length === frames ? src : src.subarray(0, frames));
    byteOffset += frames * 4;
  }

  const respBuf = await invoke<ArrayBuffer>('dsp_encode_flac', new Uint8Array(reqBuf));
  return new Uint8Array(respBuf);
}

export async function dspProcessBackingPitchTempoRust(
  channels: Float32Array[],
  sampleRate: number,
  tempoRate: number,
  pitchSemitones: number,
  jobId: number
): Promise<Float32Array[] | null> {
  if (!isTauriRuntime() || channels.length === 0) return null;
  const chCount = Math.min(2, channels.length);
  const frames = channels[0].length;
  if (frames === 0) return channels.slice(0, chCount);

  const reqBuf = new ArrayBuffer(24 + chCount * frames * 4);
  const view = new DataView(reqBuf);
  view.setUint32(0, chCount, true);
  view.setUint32(4, frames, true);
  view.setUint32(8, Math.max(8000, Math.round(sampleRate)), true);
  view.setFloat32(12, tempoRate, true);
  view.setFloat32(16, pitchSemitones, true);
  view.setUint32(20, jobId >>> 0, true);

  let byteOffset = 24;
  for (let c = 0; c < chCount; c++) {
    const src = channels[c];
    const dst = new Float32Array(reqBuf, byteOffset, frames);
    dst.set(src.length === frames ? src : src.subarray(0, frames));
    byteOffset += frames * 4;
  }

  try {
    const respBuf = await invoke<ArrayBuffer>(
      'dsp_process_backing_pitch_tempo',
      new Uint8Array(reqBuf)
    );
    if (!(respBuf instanceof ArrayBuffer) || respBuf.byteLength < 12) {
      throw new Error('Invalid stretch response buffer');
    }
    const respView = new DataView(respBuf);
    const outCh = respView.getUint32(0, true);
    const outFrames = respView.getUint32(4, true);
    const respJobId = respView.getUint32(8, true);
    if (respJobId !== (jobId >>> 0)) {
      return null;
    }
    const expectedLen = 12 + outCh * outFrames * 4;
    if (respBuf.byteLength < expectedLen || outCh === 0) {
      throw new Error('Truncated stretch response buffer');
    }
    const outChannels: Float32Array[] = [];
    let readOffset = 12;
    for (let c = 0; c < outCh; c++) {
      const slice = new Float32Array(respBuf, readOffset, outFrames);
      outChannels.push(new Float32Array(slice));
      readOffset += outFrames * 4;
    }
    return outChannels;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('CANCELED')) {
      return null;
    }
    throw err;
  }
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

export interface WasapiStatsSnapshot {
  captureSampleRate: number;
  monitorSampleRate: number;
  sampleRateMatched: boolean;
  requestedBufferFrames: number;
  captureOverruns: number;
  monitorOverruns: number;
  monitorUnderruns: number;
}

export async function wasapiGetStats(): Promise<WasapiStatsSnapshot | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await invoke<WasapiStatsSnapshot>('audio_get_stats');
  } catch {
    return null;
  }
}

export interface NativeDiagnosticsSnapshot {
  appVersion: string;
  os: string;
  arch: string;
  logDir: string;
  wasapiInputs: WasapiDeviceEntry[];
  wasapiOutputs: WasapiDeviceEntry[];
  wasapiStats?: WasapiStatsSnapshot;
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
