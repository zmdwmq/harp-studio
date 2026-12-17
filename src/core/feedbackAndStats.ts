import { safeGetItem, safeGetJson, safeRemoveItem, safeSetItem } from './safeStorage';
import { STORAGE_KEYS } from './storageKeys';
import { APP_VERSION } from './version';

export type LocalStatMetric =
  | 'practice_sessions'
  | 'recordings_created'
  | 'exports_completed'
  | 'scores_imported';

export interface LocalStatsSummary {
  optIn: boolean;
  counters: Record<LocalStatMetric, number>;
  updatedAt: string | null;
}

export function isLocalStatsOptIn(): boolean {
  return safeGetItem(STORAGE_KEYS.localTelemetryOptIn) === '1';
}

export function setLocalStatsOptIn(enabled: boolean): void {
  safeSetItem(STORAGE_KEYS.localTelemetryOptIn, enabled ? '1' : '0');
}

export function getLocalStatsSummary(): LocalStatsSummary {
  const optIn = isLocalStatsOptIn();
  const raw = safeGetJson<{ counters?: Partial<Record<LocalStatMetric, number>>; updatedAt?: string }>(
    STORAGE_KEYS.localTelemetryCounters,
    {}
  );
  const c = raw?.counters ?? {};
  return {
    optIn,
    counters: {
      practice_sessions: Math.max(0, Number(c.practice_sessions ?? 0) || 0),
      recordings_created: Math.max(0, Number(c.recordings_created ?? 0) || 0),
      exports_completed: Math.max(0, Number(c.exports_completed ?? 0) || 0),
      scores_imported: Math.max(0, Number(c.scores_imported ?? 0) || 0),
    },
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

/**
 * 仅在用户显式开启 Opt-in 本地统计时累加纯本机计数（绝不上传网络）。
 */
export function recordLocalStatEvent(metric: LocalStatMetric): void {
  if (!isLocalStatsOptIn()) return;
  const current = getLocalStatsSummary();
  const nextCounters = {
    ...current.counters,
    [metric]: (current.counters[metric] ?? 0) + 1,
  };
  safeSetItem(
    STORAGE_KEYS.localTelemetryCounters,
    JSON.stringify({
      counters: nextCounters,
      updatedAt: new Date().toISOString(),
    })
  );
}

export function resetLocalStats(): void {
  safeRemoveItem(STORAGE_KEYS.localTelemetryCounters);
}

/**
 * 脱敏文本中的本机绝对路径与用户名，防止反馈模板泄漏个人目录结构。
 */
export function sanitizeDiagnosticText(text: string): string {
  return text
    .replace(/[A-Za-z]:\\Users\\[^\\\s/]+/gi, '<USER_HOME>')
    .replace(/\/Users\/[^/\s]+/g, '<USER_HOME>')
    .replace(/\/home\/[^/\s]+/g, '<USER_HOME>')
    .replace(/[A-Za-z]:\\[^\s"'<>|]+/g, (match) => {
      const base = match.split('\\').pop() ?? 'file';
      return `<WIN_PATH>\\${base}`;
    });
}

export interface FeedbackIssueDraftInput {
  category?: 'bug' | 'audio' | 'feature';
  summary?: string;
  steps?: string;
  runtime?: 'tauri' | 'web';
  audioBackend?: string;
  sampleRate?: number;
  recentWarnings?: string[];
}

/**
 * 生成结构化、脱敏后的 GitHub Issue / 问题反馈 Markdown 模板。
 */
export function buildFeedbackIssueDraft(input: FeedbackIssueDraftInput = {}): string {
  const categoryLabel =
    input.category === 'audio'
      ? '音频/设备问题'
      : input.category === 'feature'
        ? '功能建议'
        : 'Bug 反馈';
  const summary = sanitizeDiagnosticText(
    input.summary?.trim() || '请简述遇到的问题或期望改进'
  );
  const steps = sanitizeDiagnosticText(
    input.steps?.trim() || '1. 打开功能...\n2. 执行操作...\n3. 观察到现象...'
  );
  const warnings = (input.recentWarnings ?? [])
    .slice(-5)
    .map((w) => `- ${sanitizeDiagnosticText(w)}`);

  const lines = [
    `### [${categoryLabel}] ${summary}`,
    '',
    '#### 环境信息',
    `- **应用版本**: HarpStudio v${APP_VERSION}`,
    `- **运行环境**: ${input.runtime ?? 'desktop'}`,
    `- **音频后端**: ${input.audioBackend ?? 'unknown'}${input.sampleRate ? ` (${input.sampleRate} Hz)` : ''}`,
    '',
    '#### 复现步骤',
    steps,
  ];

  if (warnings.length > 0) {
    lines.push('', '#### 脱敏诊断摘要', ...warnings);
  }

  return lines.join('\n');
}
