import { describe, expect, it } from 'vitest';
import type { PluginTabSong } from '../pluginSystem';
import { assessSongDifficulty } from '../songDifficulty';

function makeSong(overrides: Partial<PluginTabSong>): PluginTabSong {
  return {
    id: 'test_song',
    title: 'Test Song',
    bpm: 80,
    harmonicaType: 'diatonic10',
    key: 'C',
    notation: '1 1 5 5 | 6 6 5(2)',
    ...overrides,
  };
}

describe('assessSongDifficulty', () => {
  it('classifies simple mid-range diatonic songs as beginner', () => {
    const res = assessSongDifficulty(makeSong({}), 'diatonic10', 'C');
    expect(res.level).toBe('beginner');
    expect(res.label).toBe('入门');
  });

  it('classifies songs with bends or faster BPM as intermediate or challenge', () => {
    // Low 4 (F4 on C diatonic) requires 2-draw bend or 3-draw bend; 3_ in C diatonic: let's use 4, (F4? no, 6, is A4 = 3-'' bend!)
    const bendSong = makeSong({
      bpm: 132,
      notation: '6, 6, 7, 1 | 6, 6, 7, 1',
    });
    const res = assessSongDifficulty(bendSong, 'diatonic10', 'C');
    expect(res.level).toBe('challenge');
    expect(res.label).toBe('挑战');
  });

  it('honors explicit song.difficulty override', () => {
    const res = assessSongDifficulty(
      makeSong({ difficulty: 'intermediate' }),
      'diatonic10',
      'C'
    );
    expect(res.level).toBe('intermediate');
    expect(res.label).toBe('进阶');
  });
});
