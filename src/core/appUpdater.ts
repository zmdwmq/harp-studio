import { isTauriRuntime } from '../adapters/platformAdapter';
import { recordDiagnosticEvent } from './diagnostics';

export function formatFriendlyUpdateError(
  rawMsg: string,
  locale: 'zh' | 'en' | 'ja' = 'zh'
): string {
  const lower = rawMsg.toLowerCase();

  if (
    lower.includes('could not fetch a valid release json') ||
    lower.includes('error sending request') ||
    lower.includes('network') ||
    lower.includes('dns') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('connection') ||
    lower.includes('404') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504')
  ) {
    if (locale === 'en') {
      return 'Unable to reach the update server. Please check your network connection or download the latest release manually from GitHub.';
    }
    if (locale === 'ja') {
      return '更新サーバーに接続できませんでした。ネットワークを確認するか、GitHub Releases から手動で最新版をダウンロードしてください。';
    }
    return '暂时无法连接到更新服务器（可能受网络或 GitHub 访问限制），请检查网络后重试，或前往 GitHub Releases 手动下载最新版本。';
  }

  if (
    lower.includes('signature') ||
    lower.includes('minisign') ||
    lower.includes('pubkey') ||
    lower.includes('verify')
  ) {
    if (locale === 'en') {
      return 'Update signature verification failed. Please download the latest release manually from GitHub.';
    }
    if (locale === 'ja') {
      return '更新パッケージの署名検証に失敗しました。GitHub Releases から手動でダウンロードしてください。';
    }
    return '更新包安全校验未通过，为保障安全已取消更新，请前往 GitHub Releases 手动下载。';
  }

  if (
    lower.includes('permission') ||
    lower.includes('denied') ||
    lower.includes('not allowed')
  ) {
    if (locale === 'en') {
      return 'Automatic update permission denied. Please run with appropriate permissions or install manually.';
    }
    if (locale === 'ja') {
      return '自動更新の権限がありません。管理者権限で実行するか手動でインストールしてください。';
    }
    return '当前运行环境没有自动更新权限，请尝试以管理员身份运行或手动下载安装包。';
  }

  if (locale === 'en') {
    return 'Update check failed. Please try again later (details saved to diagnostic log).';
  }
  if (locale === 'ja') {
    return '更新の確認に失敗しました。しばらくしてから再度お試しください（詳細は診断ログに記録されました）。';
  }
  return '检查更新失败，请稍后重试（详细原因已记录到诊断日志）。';
}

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
