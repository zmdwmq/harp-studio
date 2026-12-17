import { describe, expect, it } from 'vitest';
import { parseJianpuTab } from '../tabParser';
import {
  buildPrintableTabSheetHtml,
  computeMeasureNoteLayout,
  formatHoleNotation,
  formatTabNoteToken,
  formatTabSheetText,
  groupNotesByMeasure,
  inferBeatsPerMeasure,
} from '../tabSheetExporter';
import {
  BACKUP_FORMAT_ID,
  createUserDataBackup,
  parseAndValidateUserBackup,
  restoreUserDataBackup,
} from '../userDataBackup';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('tabSheetExporter', () => {
  it('formats blow, draw, bend, and chromatic slide hole notations accurately', () => {
    expect(formatHoleNotation({ hole: 4, holeLabel: '4', action: 'blow', bendDepth: 0 }).text).toBe('4+');
    expect(formatHoleNotation({ hole: 4, holeLabel: '4', action: 'draw', bendDepth: 0 }).text).toBe('4-');
    expect(formatHoleNotation({ hole: 3, holeLabel: '3', action: 'draw_bend', bendDepth: 2 }).text).toBe("3-''");
    expect(formatHoleNotation({ hole: 5, holeLabel: '5', action: 'slide_blow', bendDepth: 0 }).text).toBe('⇥5+');
    expect(formatHoleNotation({ hole: 6, holeLabel: '6', action: 'slide_draw', bendDepth: 0 }).text).toBe('⇥6-');
  });

  it('groups notes by measure and builds aligned plain-text & A4 printable HTML', () => {
    const notes = parseJianpuTab(
      '1 2 3 4 | 5 #4 3 1 | 6 5 4 3 | 2 1 5, 1',
      'chromatic12',
      'C',
      'richter',
      'solo',
    );
    const measures = groupNotesByMeasure(notes);
    expect(measures.length).toBe(4);
    expect(inferBeatsPerMeasure(notes)).toBe(4);

    const waltzNotes = parseJianpuTab('1 2 3 | 4 5 6 | 5(2) 3 | 1(3)', 'diatonic10', 'C');
    expect(inferBeatsPerMeasure(waltzNotes)).toBe(3);

    // Standard Jianpu rhythm notation tokens (dotted, half-beat underline, extension dash)
    const odeBar4 = parseJianpuTab('3(1.5) 2(0.5) 2(2)', 'diatonic10', 'C');
    const tkDotted = formatTabNoteToken(odeBar4[0], 'movable');
    const tkEighth = formatTabNoteToken(odeBar4[1], 'movable');
    const tkHalf = formatTabNoteToken(odeBar4[2], 'movable');
    expect(tkDotted.hasDot).toBe(true);
    expect(tkEighth.underlineCount).toBe(1);
    expect(tkHalf.dashCount).toBe(1);

    const txt = formatTabSheetText(notes, {
      title: '测试曲目',
      bpm: 96,
      beatsPerMeasure: 4,
      harmonicaType: 'chromatic12',
      harpKey: 'C',
      songKey: 'C',
      notationMode: 'fixed',
      measuresPerRow: 2,
    });
    expect(txt).toContain('测试曲目');
    expect(txt).toContain('[M1  |  M2]');
    expect(txt).toContain('⇥');
    expect(txt).toContain('Holes');

    const html = buildPrintableTabSheetHtml(notes, {
      title: '测试曲目',
      bpm: 96,
      beatsPerMeasure: 4,
      harmonicaType: 'chromatic12',
      harpKey: 'C',
      songKey: 'C',
      notationMode: 'fixed',
      measuresPerRow: 4,
      paperTheme: 'warm_paper',
    });
    expect(html).toContain('@page { size: A4 portrait;');
    expect(html).toContain('#fdf8ee');
    expect(html).toContain('M4');
  });

  it('prevents note & hole pill overlap in dense measures (Ode to Joy M4/M10/M11 & 8-note bars)', () => {
    // 4-measures-per-row A4 cell inner width: ((1240 - 128 - 54) / 4) - 24 = 240.5 px
    const innerW = 240.5;
    const odeM4 = parseJianpuTab('3(1.5) 2(0.5) 2(2)', 'diatonic10', 'C').map((n) =>
      formatTabNoteToken(n, 'movable'),
    );
    const odeM10 = parseJianpuTab('2 3(0.5) 4(0.5) 3 1', 'diatonic10', 'C').map((n) =>
      formatTabNoteToken(n, 'movable'),
    );
    const dense8 = parseJianpuTab('1(0.5) 2(0.5) 3(0.5) 4(0.5) 5(0.5) 6(0.5) 7(0.5) 1\'(0.5)', 'chromatic12', 'C').map((n) =>
      formatTabNoteToken(n, 'fixed'),
    );

    for (const tokens of [odeM4, odeM10, dense8]) {
      const layout = computeMeasureNoteLayout(tokens, innerW, 12);
      expect(layout.slots.length).toBe(tokens.length);
      for (let i = 0; i < layout.slots.length; i += 1) {
        const cur = layout.slots[i];
        // Pill stays inside measure bounds
        expect(cur.cx - cur.pillW / 2).toBeGreaterThanOrEqual(12);
        expect(cur.cx + cur.pillW / 2).toBeLessThanOrEqual(12 + innerW + 0.5);
        if (i > 0) {
          const prev = layout.slots[i - 1];
          // No horizontal overlap between adjacent hole pills
          const gap = (cur.cx - cur.pillW / 2) - (prev.cx + prev.pillW / 2);
          expect(gap).toBeGreaterThanOrEqual(2);
          // Minimum spacing between note centers relative to font size
          expect(cur.cx - prev.cx).toBeGreaterThanOrEqual(layout.jianpuFontSize * 0.9);
        }
      }
    }
  });

  it('toggles lyrics, chords, and hole legend visibility in printable HTML output', () => {
    const notes = parseJianpuTab('[C] 1 2 3 4', 'diatonic10', 'C').map((n, i) => ({
      ...n,
      lyric: i === 0 ? '唱词' : undefined,
    }));
    const withAll = buildPrintableTabSheetHtml(notes, {
      title: '开关联动测试',
      bpm: 90,
      beatsPerMeasure: 4,
      harmonicaType: 'diatonic10',
      harpKey: 'C',
      songKey: 'C',
      notationMode: 'movable',
      showLyrics: true,
      showChords: true,
      showHoleLegend: true,
    });
    expect(withAll).toContain('唱词');
    expect(withAll).toContain('class="chord">C<');
    expect(withAll).toContain('class="legend"');

    const withNone = buildPrintableTabSheetHtml(notes, {
      title: '开关联动测试',
      bpm: 90,
      beatsPerMeasure: 4,
      harmonicaType: 'diatonic10',
      harpKey: 'C',
      songKey: 'C',
      notationMode: 'movable',
      showLyrics: false,
      showChords: false,
      showHoleLegend: false,
    });
    expect(withNone).not.toContain('唱词');
    expect(withNone).not.toContain('class="chord">C<');
    expect(withNone).not.toContain('class="legend"');
  });
});

describe('userDataBackup', () => {
  it('exports allowed keys, excludes license keys, and validates checksum', () => {
    const storage = createMemoryStorage({
      harpstudio_practice_log_v1: JSON.stringify({ '2026-12-15': 300 }),
      harpstudio_imported_jianpu_v1: JSON.stringify([{ id: 's1', title: 'Test' }]),
      harpstudio_custom_presets_v1: JSON.stringify([{ id: 'p1', name: 'Warm' }]),
      harpstudio_license_cache_v1: 'SECRET_LICENSE_DO_NOT_EXPORT',
      unrelated_key: 'ignored',
    });

    const backup = createUserDataBackup(storage);
    expect(backup.format).toBe(BACKUP_FORMAT_ID);
    expect(backup.summary.practiceDays).toBe(1);
    expect(backup.summary.customSongsCount).toBe(1);
    expect(backup.summary.customPresetsCount).toBe(1);
    expect(backup.entries['harpstudio_license_cache_v1']).toBeUndefined();
    expect(backup.entries['unrelated_key']).toBeUndefined();

    const ok = parseAndValidateUserBackup(JSON.stringify(backup));
    expect(ok.ok).toBe(true);

    const tampered = {
      ...backup,
      entries: { ...backup.entries, harpstudio_practice_log_v1: '{}' },
    };
    const bad = parseAndValidateUserBackup(JSON.stringify(tampered));
    expect(bad.ok).toBe(false);
  });

  it('restores backup in merge and overwrite modes without removing existing non-backup keys', () => {
    const srcStorage = createMemoryStorage({
      harpstudio_practice_log_v1: JSON.stringify({ '2026-12-14': 120, '2026-12-15': 240 }),
      harpstudio_locale_v1: 'ja',
    });
    const backup = createUserDataBackup(srcStorage);

    const targetMerge = createMemoryStorage({
      harpstudio_locale_v1: 'zh',
      unrelated_flag: 'keep',
    });
    const mergeReport = restoreUserDataBackup(backup, 'merge', targetMerge);
    expect(mergeReport.restoredKeys).toBe(1);
    expect(mergeReport.skippedKeys).toBe(1);
    expect(targetMerge.getItem('harpstudio_locale_v1')).toBe('zh');
    expect(targetMerge.getItem('harpstudio_practice_log_v1')).toContain('2026-12-15');
    expect(targetMerge.getItem('unrelated_flag')).toBe('keep');

    const overwriteReport = restoreUserDataBackup(backup, 'overwrite', targetMerge);
    expect(overwriteReport.restoredKeys).toBe(2);
    expect(targetMerge.getItem('harpstudio_locale_v1')).toBe('ja');
    expect(targetMerge.getItem('unrelated_flag')).toBe('keep');
  });
});
