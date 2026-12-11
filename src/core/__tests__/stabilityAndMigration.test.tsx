import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  runSettingsMigrations,
  SETTINGS_SCHEMA_VERSION,
} from '../storageMigration';
import { migrateProjectData, CURRENT_PROJECT_SCHEMA_VERSION } from '../projectSerializer';
import { ErrorBoundary } from '../../components/ErrorBoundary';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
  };
}

describe('v1.0 stability: storageMigration & ErrorBoundary', () => {
  it('migrates legacy v1 settings, backs up corrupt JSON, and clamps invalid numeric/enum keys', () => {
    const storage = createMemoryStorage({
      harpstudio_settings_schema_v1: JSON.stringify({ version: 1 }),
      harpstudio_practice_log_v1: '{broken-json',
      harpstudio_custom_presets_v1: JSON.stringify([{ id: 'p1', name: 'Warm' }]),
      harpstudio_a4_hz: '999',
      harpstudio_latency_ms_v1: '-9999',
      harpstudio_noisegate_db_v1: '10',
      harpstudio_wasapi_buf_v1: '999',
      harpstudio_ui_scale_v1: 'giant',
      harpstudio_input_ch_v1: 'ch2',
    });

    const report = runSettingsMigrations(storage);

    expect(report.previousVersion).toBe(1);
    expect(report.currentVersion).toBe(SETTINGS_SCHEMA_VERSION);
    expect(report.repairedKeys).toContain('harpstudio_practice_log_v1');
    expect(report.repairedKeys).toContain('harpstudio_a4_hz');
    expect(report.repairedKeys).toContain('harpstudio_latency_ms_v1');
    expect(report.repairedKeys).toContain('harpstudio_noisegate_db_v1');
    expect(report.repairedKeys).toContain('harpstudio_wasapi_buf_v1');
    expect(report.repairedKeys).toContain('harpstudio_ui_scale_v1');
    expect(report.repairedKeys).not.toContain('harpstudio_custom_presets_v1');
    expect(report.repairedKeys).not.toContain('harpstudio_input_ch_v1');

    // Corrupt backup preserved & bad key removed
    expect(storage.getItem('harpstudio_practice_log_v1__corrupt_backup')).toBe('{broken-json');
    expect(storage.getItem('harpstudio_practice_log_v1')).toBeNull();

    // Clamped / fallback values
    expect(storage.getItem('harpstudio_a4_hz')).toBe('440');
    expect(storage.getItem('harpstudio_latency_ms_v1')).toBe('0');
    expect(storage.getItem('harpstudio_noisegate_db_v1')).toBe('-45');
    expect(storage.getItem('harpstudio_wasapi_buf_v1')).toBe('0');
    expect(storage.getItem('harpstudio_ui_scale_v1')).toBe('standard');
    expect(storage.getItem('harpstudio_input_ch_v1')).toBe('ch2');
  });

  it('migrates legacy v1 .harpproj safely with warnings and defaults', () => {
    const { project, warnings } = migrateProjectData({
      version: 1,
      harmonicaType: 'unknown_harp',
      harmonicaKey: 'C',
      a4Hz: 300,
      tracks: [
        {
          id: 't1',
          name: 'Take 1',
          presetId: 'nonexistent_preset',
          volume: 5,
          muted: false,
          solo: false,
          durationSec: 3.5,
          wavBase64: 'UklGRg==',
        },
      ],
    });

    expect(project.version).toBe(CURRENT_PROJECT_SCHEMA_VERSION);
    expect(project.harmonicaType).toBe('diatonic10');
    expect(project.a4Hz).toBe(415);
    expect(project.tracks).toHaveLength(1);
    expect(project.tracks[0].volume).toBe(2);
    expect(warnings.length).toBeGreaterThan(0);
  });

  it('renders children normally inside ErrorBoundary', () => {
    const html = renderToStaticMarkup(
      <ErrorBoundary>
        <div>HarpStudio OK</div>
      </ErrorBoundary>,
    );
    expect(html).toContain('HarpStudio OK');
  });
});
