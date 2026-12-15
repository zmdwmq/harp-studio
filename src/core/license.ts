import React from 'react';
import { invokeTauriCommand, isTauriRuntime } from '../adapters/platformAdapter';

export type ProFeatureKey =
  | 'follow_full_library'
  | 'custom_score_import'
  | 'chromatic_12_keys'
  | 'ear_training_drill'
  | 'rank_exam'
  | 'jam_band_accompaniment'
  | 'backing_ab_loop_pitch_tempo'
  | 'multitrack_dsp_reverb'
  | 'video_export'
  | 'live_tab_transcriber'
  | 'metronome_trainer_ext'
  | 'flac_export';

export interface LicenseStatus {
  isPro: boolean;
  requestCode: string;
  note?: string | null;
  issuedAt?: number | null;
  error?: string | null;
  isPreviewMode?: boolean;
}

export interface ProVaultPayload {
  version: number;
  entitlements: ProFeatureKey[];
  proCurriculumUnlocked?: boolean;
  proChromaticSongsUnlocked?: boolean;
  proBluesCrossHarpUnlocked?: boolean;
}

export interface ProUpgradeRequest {
  feature?: ProFeatureKey;
  featureLabel?: string;
}

export const FREE_FOLLOW_SONG_LIMIT = 5;

const DEFAULT_STATUS: LicenseStatus = {
  isPro: false,
  requestCode: 'HSREQ-0000-0000-0000',
  note: null,
  issuedAt: null,
  error: null,
  isPreviewMode: !isTauriRuntime(),
};

let currentStatus: LicenseStatus = { ...DEFAULT_STATUS };
let currentVault: ProVaultPayload | null = null;
const listeners = new Set<() => void>();
const upgradeListeners = new Set<(req: ProUpgradeRequest) => void>();

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getLicenseSnapshot(): LicenseStatus {
  return currentStatus;
}

export function getProVaultSnapshot(): ProVaultPayload | null {
  return currentVault;
}

export function isProUnlocked(): boolean {
  return currentStatus.isPro;
}

export function hasProEntitlement(feature: ProFeatureKey): boolean {
  if (!currentStatus.isPro) return false;
  if (!currentVault) return true;
  return currentVault.entitlements.includes(feature);
}

export function subscribeLicense(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function onProUpgradeRequested(listener: (req: ProUpgradeRequest) => void): () => void {
  upgradeListeners.add(listener);
  return () => {
    upgradeListeners.delete(listener);
  };
}

export function requestProUpgrade(feature?: ProFeatureKey, featureLabel?: string): void {
  for (const listener of upgradeListeners) {
    listener({ feature, featureLabel });
  }
}

async function syncVaultIfPro(status: LicenseStatus): Promise<void> {
  if (!status.isPro || !isTauriRuntime()) {
    currentVault = null;
    return;
  }
  try {
    currentVault = await invokeTauriCommand<ProVaultPayload>('pro_unlock_vault');
  } catch {
    currentVault = null;
  }
}

export async function refreshLicenseStatus(): Promise<LicenseStatus> {
  if (!isTauriRuntime()) {
    currentStatus = {
      ...currentStatus,
      isPreviewMode: true,
    };
    notify();
    return currentStatus;
  }
  try {
    const next = await invokeTauriCommand<LicenseStatus>('license_get_status');
    currentStatus = { ...next, isPreviewMode: false };
    await syncVaultIfPro(currentStatus);
  } catch (err) {
    currentStatus = {
      ...currentStatus,
      isPro: false,
      error: err instanceof Error ? err.message : String(err),
      isPreviewMode: false,
    };
    currentVault = null;
  }
  notify();
  return currentStatus;
}

export async function activateProLicense(input: string): Promise<LicenseStatus> {
  if (!isTauriRuntime()) {
    throw new Error('Desktop runtime required for offline license activation');
  }
  const next = await invokeTauriCommand<LicenseStatus>('license_activate', { input });
  currentStatus = { ...next, isPreviewMode: false };
  await syncVaultIfPro(currentStatus);
  notify();
  return currentStatus;
}

export async function deactivateProLicenseLocal(): Promise<LicenseStatus> {
  if (!isTauriRuntime()) {
    currentStatus = { ...DEFAULT_STATUS, isPreviewMode: true };
    currentVault = null;
    notify();
    return currentStatus;
  }
  const next = await invokeTauriCommand<LicenseStatus>('license_deactivate_local');
  currentStatus = { ...next, isPreviewMode: false };
  currentVault = null;
  notify();
  return currentStatus;
}

/** Test-only helper for simulating Free/Pro states in Vitest without Tauri IPC. */
export function __setLicenseStatusForTest(status: Partial<LicenseStatus>, vault?: ProVaultPayload | null): void {
  currentStatus = { ...DEFAULT_STATUS, ...status };
  currentVault = vault ?? null;
  notify();
}

export function useLicense(): LicenseStatus & {
  vault: ProVaultPayload | null;
  refresh: () => Promise<LicenseStatus>;
} {
  const status = React.useSyncExternalStore(subscribeLicense, getLicenseSnapshot, getLicenseSnapshot);
  return {
    ...status,
    vault: currentVault,
    refresh: refreshLicenseStatus,
  };
}
