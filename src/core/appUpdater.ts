import { isTauriRuntime } from '../adapters/platformAdapter';
import { recordDiagnosticEvent } from './diagnostics';

export interface AppUpdateCheckResult {
  supported: boolean;
  available: boolean;
  version?: string;
  body?: string;
  date?: string;
  error?: string;
  install?: (onProgress?: (percent: number | null) => void) => Promise<void>;
}

/**
 * 检查是否有可用的应用内更新（基于 Tauri Updater + GitHub Releases latest.json）。
 * 在 Web 模式下或尚未发布签名更新清单时安全返回，不抛出未捕获异常。
 */
export async function checkForAppUpdate(): Promise<AppUpdateCheckResult> {
  if (!isTauriRuntime()) {
    return { supported: false, available: false };
  }

  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const update = await check();
    if (!update) {
      return { supported: true, available: false };
    }

    return {
      supported: true,
      available: true,
      version: update.version,
      body: update.body,
      date: update.date,
      install: async (onProgress) => {
        let downloaded = 0;
        let totalLength = 0;
        await update.downloadAndInstall((event) => {
          if (event.event === 'Started') {
            totalLength = event.data.contentLength ?? 0;
            onProgress?.(totalLength > 0 ? 0 : null);
          } else if (event.event === 'Progress') {
            downloaded += event.data.chunkLength;
            if (totalLength > 0) {
              onProgress?.(Math.min(100, Math.round((downloaded / totalLength) * 100)));
            }
          } else if (event.event === 'Finished') {
            onProgress?.(100);
          }
        });
        const { relaunch } = await import('@tauri-apps/plugin-process');
        await relaunch();
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    recordDiagnosticEvent('WARN', 'updater', `Update check failed: ${msg}`);
    return {
      supported: true,
      available: false,
      error: msg,
    };
  }
}
