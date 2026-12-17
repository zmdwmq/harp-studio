import { describe, expect, it } from 'vitest';
import { CURRENT_PROJECT_SCHEMA_VERSION, migrateProjectData } from '../projectSerializer';
import {
  LEGACY_UNVERSIONED_PROJECT_FIXTURE,
  V1_PROJECT_FIXTURE,
  V2_COMPLETE_PROJECT_FIXTURE,
} from './fixtures/projectFixtures';

describe('projectMigrationRegression', () => {
  it('migrates v0 unversioned legacy project fixtures cleanly and skips empty tracks', () => {
    const res = migrateProjectData(LEGACY_UNVERSIONED_PROJECT_FIXTURE);
    expect(res.project.version).toBe(CURRENT_PROJECT_SCHEMA_VERSION);
    expect(res.project.harmonicaType).toBe('diatonic10');
    expect(res.project.harmonicaKey).toBe('C');
    expect(res.project.tracks).toHaveLength(1);
    expect(res.project.tracks[0].id).toBe('trk-legacy-1');
    expect(res.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('migrates v1 project fixtures cleanly while preserving backingParams and tracks', () => {
    const res = migrateProjectData(V1_PROJECT_FIXTURE);
    expect(res.project.version).toBe(CURRENT_PROJECT_SCHEMA_VERSION);
    expect(res.project.harmonicaType).toBe('chromatic12');
    expect(res.project.a4Hz).toBe(442);
    expect(res.project.backingParams.tempoRate).toBe(0.9);
    expect(res.project.backingParams.pitchSemitones).toBe(2);
    expect(res.project.tracks[0].offsetMs).toBe(-25);
    expect(res.warnings).toContain('Migrated project schema v1 -> v2');
  });

  it('preserves v2 complete project fixtures with zero warnings', () => {
    const res = migrateProjectData(V2_COMPLETE_PROJECT_FIXTURE);
    expect(res.warnings).toEqual([]);
    expect(res.project.version).toBe(2);
    expect(res.project.backingParams.harpPocketMode).toBe('gentle');
    expect(res.project.songMeta?.mastery).toBe('practicing');
    expect(res.project.linkedScore?.key).toBe('D');
    expect(res.project.jamConfig?.styleId).toBe('blues_shuffle');
    expect(res.project.tracks[0].pitchTrack).toHaveLength(1);
  });

  it('rejects unsupported future schema versions and non-object roots', () => {
    expect(() => migrateProjectData({ version: 99 })).toThrow(/newer schema/i);
    expect(() => migrateProjectData({ version: 0 })).toThrow(/Unsupported project version/i);
    expect(() => migrateProjectData(null)).toThrow(/Invalid project root/i);
    expect(() => migrateProjectData([])).toThrow(/Invalid project root/i);
  });
});
