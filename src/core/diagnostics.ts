import {
  collectNativeDiagnostics,
  isTauriRuntime,
  logNativeEvent,
  NativeDiagnosticsSnapshot,
  saveDiagnosticsJsonFile,
} from '../adapters/tauriDspBridge';
import type { AudioMemoryStats } from '../audio/AudioEngine';
import { APP_VERSION } from './version';
import { safeGetJson } from './safeStorage';
import { getLocalStatsSummary, isLocalStatsOptIn, LocalStatsSummary } from './feedbackAndStats';

export interface DiagnosticEventEntry {
  at: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  source: string;
  message: string;
}

export interface SlowOperationEntry {
  at: string;
  op: string;
  durationMs: number;
  detail?: string;
}

export interface SchemaMigrationEntry {
  at: string;
  kind: 'harpproj' | 'harppack' | 'settings';
  warnings: string[];
}

export interface ExportOutcomeEntry {
  at: string;
  kind: 'audio' | 'jam' | 'project' | 'harppack' | 'video';
  format: string;
  status: 'ok' | 'canceled' | 'error';
  durationMs: number;
  bytes?: number;
  detail?: string;
}

export interface DiagnosticsRuntimeContext {
  audioBackend?: string;
  sampleRate?: number;
  bufferFrames?: number;
  measuredRoundTripMs?: number | null;
  micActive?: boolean;
  monitorEnabled?: boolean;
  monitorFxMode?: string;
  harmonicaType?: string;
  harmonicaKey?: string;
  locale?: string;
  audioMemory?: AudioMemoryStats;
  projectHub?: {
    rootDir: string;
    usingFallback: boolean;
    fallbackReason: string | null;
    projectCount: number;
  } | null;
}

const MAX_FRONTEND_LOG_ENTRIES = 150;
const MAX_SLOW_OPS = 30;
const MAX_SCHEMA_MIGRATIONS = 20;
const MAX_EXPORT_OUTCOMES = 12;
const frontendEventBuffer: DiagnosticEventEntry[] = [];
const slowOpBuffer: SlowOperationEntry[] = [];
const schemaMigrationBuffer: SchemaMigrationEntry[] = [];
const exportOutcomeBuffer: ExportOutcomeEntry[] = [];
let latestContextSnapshot: DiagnosticsRuntimeContext = {};
let errorCaptureInstalled = false;

export function recordDiagnosticEvent(
  level: 'INFO' | 'WARN' | 'ERROR',
  source: string,
  message: string,
): void {
  const entry: DiagnosticEventEntry = {
    at: new Date().toISOString(),
    level,
    source,
    message: message.slice(0, 1200),
  };
  if (frontendEventBuffer.length >= MAX_FRONTEND_LOG_ENTRIES) {
    frontendEventBuffer.shift();
  }
  frontendEventBuffer.push(entry);

  if (level !== 'INFO') {
    void logNativeEvent(level, source, entry.message);
  }
}

export function getDiagnosticEvents(): DiagnosticEventEntry[] {
  return [...frontendEventBuffer];
}

export function recordSlowOperation(
  op: string,
  durationMs: number,
  detail?: string,
  thresholdMs = 250,
): void {
  if (durationMs < thresholdMs) return;
  if (slowOpBuffer.length >= MAX_SLOW_OPS) {
    slowOpBuffer.shift();
  }
  slowOpBuffer.push({
    at: new Date().toISOString(),
    op,
    durationMs: Math.round(durationMs),
    detail: detail?.slice(0, 240),
  });
}

export function getSlowOperations(): SlowOperationEntry[] {
  return [...slowOpBuffer];
}

export function recordSchemaMigration(
  kind: SchemaMigrationEntry['kind'],
  warnings: string[],
): void {
  if (warnings.length === 0) return;
  if (schemaMigrationBuffer.length >= MAX_SCHEMA_MIGRATIONS) {
    schemaMigrationBuffer.shift();
  }
  schemaMigrationBuffer.push({
    at: new Date().toISOString(),
    kind,
    warnings: [...warnings],
  });
}

export function getSchemaMigrations(): SchemaMigrationEntry[] {
  return [...schemaMigrationBuffer];
}

export function recordExportOutcome(entry: Omit<ExportOutcomeEntry, 'at'>): void {
  if (exportOutcomeBuffer.length >= MAX_EXPORT_OUTCOMES) {
    exportOutcomeBuffer.shift();
  }
  exportOutcomeBuffer.push({
    at: new Date().toISOString(),
    ...entry,
    durationMs: Math.max(0, Math.round(entry.durationMs)),
    detail: entry.detail?.slice(0, 240),
  });
}

export function getExportOutcomes(): ExportOutcomeEntry[] {
  return [...exportOutcomeBuffer];
}

export function setDiagnosticsContextSnapshot(patch: Partial<DiagnosticsRuntimeContext>): void {
  latestContextSnapshot = { ...latestContextSnapshot, ...patch };
}

export function getDiagnosticsContextSnapshot(): DiagnosticsRuntimeContext {
  return { ...latestContextSnapshot };
}

export function installGlobalErrorCapture(): void {
  if (errorCaptureInstalled || typeof window === 'undefined') return;
  errorCaptureInstalled = true;

  window.addEventListener('error', (event) => {
    const loc = event.filename ? ` (${event.filename}:${event.lineno}:${event.colno})` : '';
    recordDiagnosticEvent('ERROR', 'window.error', `${event.message || 'Unknown error'}${loc}`);
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason =
      event.reason instanceof Error
        ? `${event.reason.name}: ${event.reason.message}`
        : String(event.reason);
    recordDiagnosticEvent('ERROR', 'unhandledrejection', reason);
  });

  recordDiagnosticEvent('INFO', 'boot', `Diagnostics capture initialized (${APP_VERSION})`);
}

function readSettingsSchemaSnapshot(): unknown {
  return safeGetJson<unknown>('harpstudio_settings_schema_v1', null);
}

export interface DiagnosticsBundle {
  generatedAt: string;
  appVersion: string;
  runtime: 'tauri' | 'web';
  userAgent: string;
  settingsMigration: unknown;
  schemaMigrations: SchemaMigrationEntry[];
  recentSlowOps: SlowOperationEntry[];
  recentExports: ExportOutcomeEntry[];
  audioContext: DiagnosticsRuntimeContext;
  frontendEvents: DiagnosticEventEntry[];
  native: NativeDiagnosticsSnapshot | null;
  localStats?: LocalStatsSummary;
}

export async function buildDiagnosticsBundle(
  context: DiagnosticsRuntimeContext = {},
): Promise<DiagnosticsBundle> {
  const native = await collectNativeDiagnostics();
  return {
    generatedAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    runtime: isTauriRuntime() ? 'tauri' : 'web',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'node',
    settingsMigration: readSettingsSchemaSnapshot(),
    schemaMigrations: getSchemaMigrations(),
    recentSlowOps: getSlowOperations(),
    recentExports: getExportOutcomes(),
    audioContext: { ...latestContextSnapshot, ...context },
    frontendEvents: getDiagnosticEvents(),
    native,
    ...(isLocalStatsOptIn() ? { localStats: getLocalStatsSummary() } : {}),
  };
}

export async function exportDiagnosticsReport(
  context: DiagnosticsRuntimeContext = {},
): Promise<{ saved: boolean; filePath?: string | null }> {
  const bundle = await buildDiagnosticsBundle(context);
  const json = JSON.stringify(bundle, null, 2);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `HarpStudio_Diagnostics_${APP_VERSION}_${stamp}.json`;

  if (isTauriRuntime()) {
    return saveDiagnosticsJsonFile(filename, json);
  }

  if (typeof document !== 'undefined') {
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return { saved: true, filePath: filename };
  }

  return { saved: false };
}
