import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { recordDiagnosticEvent } from '../../core/diagnostics';

interface PanelErrorBoundaryProps {
  panelName: string;
  fallbackHint?: string;
  onReset?: () => void;
  children: React.ReactNode;
}

interface PanelErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * 面板级错误边界：将渲染异常隔离在单个面板卡片内，
 * 避免局部故障连累整页白屏，并支持一键重置恢复。
 */
export class PanelErrorBoundary extends React.Component<
  PanelErrorBoundaryProps,
  PanelErrorBoundaryState
> {
  state: PanelErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): PanelErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || String(error),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const stackLine = info?.componentStack?.split('\n')[1]?.trim() ?? '';
    recordDiagnosticEvent(
      'ERROR',
      'panel_boundary',
      `[${this.props.panelName}] ${error?.message || String(error)}${stackLine ? ` (${stackLine})` : ''}`,
    );
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="rounded-hs-card border border-rose-500/40 bg-hs-panel p-4 text-hs-sm shadow-hs-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>「{this.props.panelName}」面板遇到异常已隔离保护</span>
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-1.5 rounded-hs-control border border-rose-400/40 bg-rose-500/15 px-2.5 py-1 text-hs-xs font-semibold text-rose-200 hover:bg-rose-500/25 transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>重新加载此面板</span>
          </button>
        </div>
        <p className="mt-1.5 text-hs-xs text-hs-muted">
          {this.props.fallbackHint ??
            '其余功能面板与已录制音频不受影响。你可以点击右侧「重新加载此面板」恢复。'}
        </p>
        {this.state.errorMessage && (
          <div className="mt-2 truncate rounded bg-hs-bg px-2 py-1 font-mono text-[11px] text-rose-300/90">
            {this.state.errorMessage}
          </div>
        )}
      </div>
    );
  }
}
