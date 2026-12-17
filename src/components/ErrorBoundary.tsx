import React from 'react';
import { exportDiagnosticsReport, recordDiagnosticEvent } from '../core/diagnostics';
import { APP_VERSION } from '../core/version';
import { safeGetItem } from '../core/safeStorage';
import { STORAGE_KEYS } from '../core/storageKeys';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  componentStack: string;
  copied: boolean;
  exportedPath: string | null;
}

type FallbackLocale = 'zh' | 'en' | 'ja';

function detectFallbackLocale(): FallbackLocale {
  const saved = safeGetItem(STORAGE_KEYS.locale) ?? safeGetItem(STORAGE_KEYS.localeLegacy);
  if (saved === 'en' || saved === 'ja' || saved === 'zh') return saved;
  try {
    const nav = navigator.language?.toLowerCase() ?? '';
    if (nav.startsWith('ja')) return 'ja';
    if (nav.startsWith('en')) return 'en';
  } catch {
    // ignore navigator access errors
  }
  return 'zh';
}

const COPY_TEXT: Record<
  FallbackLocale,
  {
    title: string;
    subtitle: string;
    reload: string;
    exportDiag: string;
    copyErr: string;
    copied: string;
    exported: string;
  }
> = {
  zh: {
    title: '界面渲染出现异常',
    subtitle: '应用遇到了意外错误。你可以重新加载界面，或导出诊断报告以便排查。',
    reload: '重新加载应用',
    exportDiag: '导出诊断报告 (JSON)',
    copyErr: '复制错误信息',
    copied: '✓ 已复制',
    exported: '✓ 已导出：',
  },
  en: {
    title: 'Something went wrong',
    subtitle: 'The interface encountered an unexpected error. Reload the app or export a diagnostics bundle.',
    reload: 'Reload App',
    exportDiag: 'Export Diagnostics (JSON)',
    copyErr: 'Copy Error Details',
    copied: '✓ Copied',
    exported: '✓ Saved: ',
  },
  ja: {
    title: '画面の表示中にエラーが発生しました',
    subtitle: '予期しないエラーが発生しました。アプリを再読み込みするか、診断レポートを書き出してください。',
    reload: 'アプリを再読み込み',
    exportDiag: '診断レポートを書き出す (JSON)',
    copyErr: 'エラー詳細をコピー',
    copied: '✓ コピーしました',
    exported: '✓ 保存完了: ',
  },
};

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      componentStack: '',
      copied: false,
      exportedPath: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const stack = info.componentStack ?? '';
    this.setState({ componentStack: stack });
    recordDiagnosticEvent(
      'ERROR',
      'ErrorBoundary',
      `${error.name}: ${error.message}\n${error.stack ?? ''}\n${stack}`.slice(0, 1200),
    );
  }

  private handleCopy = async () => {
    const { error, componentStack } = this.state;
    const text = [
      `HarpStudio ${APP_VERSION}`,
      error ? `${error.name}: ${error.message}` : 'Unknown error',
      error?.stack ?? '',
      componentStack,
    ]
      .filter(Boolean)
      .join('\n\n');
    try {
      await navigator.clipboard?.writeText(text);
      this.setState({ copied: true });
    } catch {
      // ignore clipboard failure
    }
  };

  private handleExportDiagnostics = async () => {
    try {
      const res = await exportDiagnosticsReport({ locale: detectFallbackLocale() });
      if (res.saved) {
        this.setState({ exportedPath: res.filePath ?? 'diagnostics.json' });
      }
    } catch {
      // ignore export failure
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const locale = detectFallbackLocale();
    const copy = COPY_TEXT[locale];
    const message = this.state.error
      ? `${this.state.error.name}: ${this.state.error.message}`
      : 'Unknown error';

    return (
      <div
        role="alert"
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: '#0f172a',
          color: '#e2e8f0',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '560px',
            width: '100%',
            background: '#1e293b',
            border: '1px solid #334155',
            borderRadius: '14px',
            padding: '24px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
          }}
        >
          <div style={{ fontSize: '18px', fontWeight: 700, marginBottom: '8px' }}>
            ⚠️ {copy.title}
          </div>
          <p style={{ fontSize: '13px', color: '#94a3b8', margin: '0 0 16px', lineHeight: 1.5 }}>
            {copy.subtitle}
          </p>
          <pre
            style={{
              margin: '0 0 16px',
              padding: '12px',
              borderRadius: '8px',
              background: '#0f172a',
              border: '1px solid #334155',
              color: '#fca5a5',
              fontSize: '12px',
              maxHeight: '180px',
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {message}
          </pre>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#38bdf8',
                color: '#0f172a',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              {copy.reload}
            </button>
            <button
              type="button"
              onClick={() => void this.handleExportDiagnostics()}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid #475569',
                background: '#0f172a',
                color: '#e2e8f0',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              {copy.exportDiag}
            </button>
            <button
              type="button"
              onClick={() => void this.handleCopy()}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid #475569',
                background: '#0f172a',
                color: '#e2e8f0',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              {this.state.copied ? copy.copied : copy.copyErr}
            </button>
          </div>
          {this.state.exportedPath && (
            <div style={{ marginTop: '10px', fontSize: '12px', color: '#86efac' }}>
              {copy.exported}
              {this.state.exportedPath}
            </div>
          )}
        </div>
      </div>
    );
  }
}
