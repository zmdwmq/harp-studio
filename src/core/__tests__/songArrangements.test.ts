import { describe, expect, it } from 'vitest';
import { BLUES_CROSS_HARP_SONGS } from '../bluesCrossHarpCourse';
import { CHROMATIC_GRADED_SONGS } from '../chromaticSongLibrary';
import { parseChordText } from '../jamStyles';
import { BUILTIN_FOLLOW_ALONG_PLUGIN } from '../pluginSystem';
import { generateSongAccompaniment } from '../songAccompaniment';
import { CURATED_SONG_ARRANGEMENTS, findCuratedArrangement } from '../songArrangements';
import { parseJianpuTab } from '../tabParser';

describe('songArrangements coverage & bar alignment', () => {
  it('validates every curated arrangement has parseable chords', () => {
    for (const arr of CURATED_SONG_ARRANGEMENTS) {
      const parsed = parseChordText(arr.chordsC);
      expect(parsed.error, `${arr.songId}: ${parsed.error}`).toBeNull();
      expect(parsed.bars.length).toBeGreaterThan(0);
    }
  });

  it('covers all 6 follow-along builtin songs with matching bar counts and distinct styles', () => {
    const tabs = BUILTIN_FOLLOW_ALONG_PLUGIN.tabs ?? [];
    expect(tabs.length).toBe(6);

    for (const song of tabs) {
      const arr = findCuratedArrangement(song.id, song.title);
      expect(arr, `missing arrangement for ${song.id}`).not.toBeNull();

      const notes = parseJianpuTab(song.notation, song.harmonicaType ?? 'diatonic10', 'C');
      const maxMeasure = notes.reduce((acc, n) => Math.max(acc, n.measureIndex || 0), 0);
      const expectedBars = maxMeasure + 1;

      const plan = generateSongAccompaniment(notes, 'G', {
        bpm: song.bpm,
        harmonicaType: song.harmonicaType,
        songId: song.id,
        title: song.title,
      });
      expect(plan.totalBars).toBe(expectedBars);
      expect(plan.barChords).toHaveLength(expectedBars);
      expect(parseChordText(plan.customText).error).toBeNull();
    }

    expect(findCuratedArrangement('tab_canon_theme')?.styleId).toBe('baroque_canon');
    expect(findCuratedArrangement('tab_jasmine_flower')?.styleId).toBe('chinese_folk_guzheng');
    expect(findCuratedArrangement('tab_farewell_song')?.styleId).toBe('acoustic_folk_finger');
    expect(findCuratedArrangement('tab_ode_to_joy')?.styleId).toBe('classical_march');
    expect(findCuratedArrangement('tab_twinkle_star')?.styleId).toBe('classical_piano_arp');
  });

  it('covers all 36 chromatic graded songs with exact bar counts and valid transposition', () => {
    expect(CHROMATIC_GRADED_SONGS.length).toBe(36);
    for (const song of CHROMATIC_GRADED_SONGS) {
      const arr = findCuratedArrangement(song.id, song.title);
      expect(arr, `missing arrangement for ${song.id}`).not.toBeNull();

      const notes = parseJianpuTab(song.notation, 'chromatic12', song.key);
      const maxMeasure = notes.reduce((acc, n) => Math.max(acc, n.measureIndex || 0), 0);
      const expectedBars = maxMeasure + 1;

      const plan = generateSongAccompaniment(notes, song.key, {
        bpm: song.bpm,
        harmonicaType: 'chromatic12',
        songId: song.id,
        title: song.title,
      });
      expect(plan.source).toBe('curated_arrangement');
      expect(plan.totalBars).toBe(expectedBars);
      expect(plan.barChords).toHaveLength(expectedBars);
      expect(parseChordText(plan.customText).error).toBeNull();
    }
  });

  it('covers all 6 blues cross harp songs', () => {
    expect(BLUES_CROSS_HARP_SONGS.length).toBe(6);
    for (const song of BLUES_CROSS_HARP_SONGS) {
      const arr = findCuratedArrangement(song.id, song.title);
      expect(arr, `missing arrangement for ${song.id}`).not.toBeNull();
      const notes = parseJianpuTab(song.notation, 'diatonic10', song.key);
      const plan = generateSongAccompaniment(notes, song.key, {
        bpm: song.bpm,
        harmonicaType: 'diatonic10',
        songId: song.id,
        title: song.title,
      });
      expect(plan.barChords.length).toBeGreaterThan(0);
      expect(parseChordText(plan.customText).error).toBeNull();
    }
  });
});
