import React from 'react';
import { invokeTauriCommand, isTauriRuntime } from '../adapters/platformAdapter';
import type { AppLocale } from './i18n';

export const PRO_PURCHASE_INFO = {
  priceZh: '¥68（早鸟一次性买断，永久有效）',
  priceEn: '$9.9 (Early-bird one-time lifetime license)',
  priceJa: '¥1,500 / $9.9（買い切り永久ライセンス）',
  contactEmail: 'support@harpstudio.app',
  channelLabelZh: '官方邮箱 support@harpstudio.app（邮件标题注明 HarpStudio Pro 购买）',
  channelLabelEn: 'Email support@harpstudio.app (Subject: HarpStudio Pro License)',
  channelLabelJa: '連絡先メール support@harpstudio.app（件名：HarpStudio Pro 購入）',
} as const;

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
  | 'flac_export'
  | 'soundfont_gs'
  | 'tab_sheet_export';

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

export function formatLicenseError(rawError: string, locale: AppLocale): string {
  const msg = (rawError || '').trim();
  const lower = msg.toLowerCase();

  if (lower.includes('desktop runtime required')) {
    return locale === 'en'
      ? 'Offline license activation only runs in the Windows desktop app (not browser preview).'
      : locale === 'ja'
        ? 'オフライン認証は Windows デスクトップ版でのみ利用できます。'
        : '离线签名激活仅支持在 Windows 桌面端（HarpStudio 客户端）中运行，浏览器预览模式无法绑定本机。';
  }
  if (lower.includes('different machine request code')) {
    return locale === 'en'
      ? 'This license belongs to another machine request code. Please copy your current Request Code above and request a matching key.'
      : locale === 'ja'
        ? 'このライセンスは別の端末リクエストコードに紐付いています。上部のコードをご確認のうえ再発行をご依頼ください。'
        : '该激活码绑定的是另一台电脑的请求码，与当前机器码不匹配。请复制上方的「本机请求码」联系作者重新签发。';
  }
  if (lower.includes('signature verification failed') || lower.includes('signature')) {
    return locale === 'en'
      ? 'Signature verification failed. Make sure the full HSPRO1... code or .hslic file was not truncated.'
      : locale === 'ja'
        ? '署名検証に失敗しました。HSPRO1... コードや .hslic ファイルが途中で切れていないかご確認ください。'
        : '签名校验未通过：请检查粘贴的 HSPRO1... 激活码是否完整（勿漏掉末尾字符），或直接拖入完整的 .hslic 授权文件。';
  }
  if (lower.includes('empty')) {
    return locale === 'en'
      ? 'Please paste your HSPRO1... activation code or drop a .hslic file first.'
      : locale === 'ja'
        ? 'HSPRO1... コードを貼り付けるか .hslic ファイルをドロップしてください。'
        : '请先粘贴 HSPRO1... 激活码，或拖入/导入 .hslic 授权文件。';
  }
  if (
    lower.includes('malformed') ||
    lower.includes('invalid license') ||
    lower.includes('invalid .hslic') ||
    lower.includes('does not match harpstudio pro')
  ) {
    return locale === 'en'
      ? 'Unrecognized license format. Expected a valid HSPRO1... token or .hslic file for HarpStudio Pro.'
      : locale === 'ja'
        ? 'ライセンス形式が正しくありません。HarpStudio Pro 用の HSPRO1... または .hslic を指定してください。'
        : '无法识别授权文件或激活码格式，请确认使用的是 HarpStudio Pro 专属的 HSPRO1... 激活码或 .hslic 文件。';
  }
  return msg;
}

export function buildLicenseRequestMessage(
  requestCode: string,
  appVersion: string,
  locale: AppLocale
): string {
  if (locale === 'en') {
    return `HarpStudio Pro License Request\nVersion: ${appVersion}\nRequest Code: ${requestCode}`;
  }
  if (locale === 'ja') {
    return `HarpStudio Pro ライセンス申請\nバージョン: ${appVersion}\nリクエストコード: ${requestCode}`;
  }
  return `HarpStudio Pro 买断版授权申请\n版本：${appVersion}\n本机请求码：${requestCode}`;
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
