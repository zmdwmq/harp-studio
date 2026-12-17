import { safeGetItem, safeSetItem } from './safeStorage';
import { STORAGE_KEYS } from './storageKeys';

export type LatencyCalibrationMethod = 'loopback' | 'tap' | 'manual';

export interface DeviceLatencyProfile {
  fingerprint: string;
  backend: 'webaudio' | 'wasapi';
  inputLabel: string;
  outputLabel: string;
  sampleRate: number;
  latencyMs: number;
  method: LatencyCalibrationMethod;
  updatedAt: number;
}

export interface DeviceFingerprintInput {
  backend: 'webaudio' | 'wasapi';
  inputLabel?: string;
  outputLabel?: string;
  sampleRate?: number;
}

const MAX_PROFILES = 20;

/**
 * 规范化音频设备名称：剥离浏览器默认设备前缀与临时 GUID 噪音，保证跨会话指纹稳定。
 */
export function normalizeAudioDeviceLabel(label?: string): string {
  if (!label) return '';
  return label
    .toLowerCase()
    .trim()
    .replace(/^(default|communications|默认|通信)\s*[-–—:]\s*/i, '')
    .replace(/\{[0-9a-f-]{8,}\}/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 基于后端模式、规范化输入/输出设备名称与采样率生成稳定硬件指纹。
 */
export function buildAudioDeviceFingerprint(input: DeviceFingerprintInput): string {
  const inNorm = normalizeAudioDeviceLabel(input.inputLabel) || 'default';
  const outNorm = normalizeAudioDeviceLabel(input.outputLabel) || 'default';
  const sr =
    typeof input.sampleRate === 'number' && Number.isFinite(input.sampleRate) && input.sampleRate > 0
      ? Math.round(input.sampleRate)
      : 48000;
  return `${input.backend}|in:${inNorm}|out:${outNorm}|sr:${sr}`;
}

export function loadDeviceLatencyProfiles(): DeviceLatencyProfile[] {
  const raw = safeGetItem(STORAGE_KEYS.deviceLatencyProfiles);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DeviceLatencyProfile =>
        Boolean(item) &&
        typeof item.fingerprint === 'string' &&
        typeof item.latencyMs === 'number' &&
        Number.isFinite(item.latencyMs)
    );
  } catch {
    return [];
  }
}

export function lookupDeviceLatencyProfile(
  input: DeviceFingerprintInput
): DeviceLatencyProfile | null {
  const fp = buildAudioDeviceFingerprint(input);
  const profiles = loadDeviceLatencyProfiles();
  return profiles.find((p) => p.fingerprint === fp) ?? null;
}

export function saveDeviceLatencyProfile(
  input: DeviceFingerprintInput,
  latencyMs: number,
  method: LatencyCalibrationMethod = 'loopback'
): DeviceLatencyProfile {
  const fp = buildAudioDeviceFingerprint(input);
  const clampedLatency = Math.max(0, Math.min(500, Math.round(latencyMs)));
  const sr =
    typeof input.sampleRate === 'number' && Number.isFinite(input.sampleRate) && input.sampleRate > 0
      ? Math.round(input.sampleRate)
      : 48000;
  const entry: DeviceLatencyProfile = {
    fingerprint: fp,
    backend: input.backend,
    inputLabel: normalizeAudioDeviceLabel(input.inputLabel) || 'default',
    outputLabel: normalizeAudioDeviceLabel(input.outputLabel) || 'default',
    sampleRate: sr,
    latencyMs: clampedLatency,
    method,
    updatedAt: Date.now(),
  };

  const existing = loadDeviceLatencyProfiles().filter((p) => p.fingerprint !== fp);
  const next = [entry, ...existing].slice(0, MAX_PROFILES);
  safeSetItem(STORAGE_KEYS.deviceLatencyProfiles, JSON.stringify(next));
  return entry;
}
