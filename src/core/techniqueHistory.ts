import type { HarmonicaKey, HarmonicaType } from './harmonicaMap';
import type { TechniqueCoachReport } from './techniqueCoach';

export const TECHNIQUE_HISTORY_STORAGE_KEY = 'harpstudio_technique_history_v1';
export const MAX_TECHNIQUE_HISTORY_ITEMS = 60;

export interface TechniqueHistoryEntry {
  id: string;
  timestamp: string;
  songId?: string | null;
  songTitle: string;
  trackName: string;
  harmonicaType: HarmonicaType;
  harmonicaKey: HarmonicaKey;
  overallScore: number;
  grade: 'S' | 'A' | 'B' | 'C';
  vibratoScore: number;
  bendScore: number;
  hasBend: boolean;
  articulationScore: number;
  weakHoles: string[];
}

export interface TechniqueScoreDelta {
  previousEntry: TechniqueHistoryEntry;
  sameSong: boolean;
  overallDelta: number;
  vibratoDelta: number;
  bendDelta: number | null;
  articulationDelta: number;
}

function normalizeSongTitle(title: string | null | undefined): string {
  return (title ?? '').replace(/\s+/g, '').trim().toLowerCase();
}

function isValidEntry(raw: unknown): raw is TechniqueHistoryEntry {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.timestamp === 'string' &&
    typeof obj.songTitle === 'string' &&
    typeof obj.trackName === 'string' &&
    typeof obj.overallScore === 'number' &&
    typeof obj.vibratoScore === 'number' &&
    typeof obj.bendScore === 'number' &&
    typeof obj.articulationScore === 'number' &&
    (obj.grade === 'S' || obj.grade === 'A' || obj.grade === 'B' || obj.grade === 'C')
  );
}

export function createTechniqueHistoryEntry(
  report: TechniqueCoachReport,
  meta: {
    songId?: string | null;
    songTitle: string;
    trackName: string;
    harmonicaType: HarmonicaType;
    harmonicaKey: HarmonicaKey;
  },
): TechniqueHistoryEntry {
  const cleanTitle = meta.songTitle.trim() || meta.trackName.trim() || '单轨练习';
  const weakHoles = [...report.weakHoleStats]
    .sort((a, b) => a.avgCents - b.avgCents || b.frames - a.frames)
    .slice(0, 3)
    .map((s) => s.label)
    .filter(Boolean);

  return {
    id: `tech_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    songId: meta.songId ?? null,
    songTitle: cleanTitle,
    trackName: meta.trackName || '录音轨',
    harmonicaType: meta.harmonicaType,
    harmonicaKey: meta.harmonicaKey,
    overallScore: Math.round(report.overallScore),
    grade: report.grade,
    vibratoScore: Math.round(report.vibrato.score),
    bendScore: Math.round(report.bend.score),
    hasBend: report.bend.detectedCount > 0,
    articulationScore: Math.round(report.articulation.score),
    weakHoles,
  };
}

export function loadTechniqueHistory(): TechniqueHistoryEntry[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(TECHNIQUE_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidEntry).slice(0, MAX_TECHNIQUE_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function saveTechniqueHistory(entries: TechniqueHistoryEntry[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      TECHNIQUE_HISTORY_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_TECHNIQUE_HISTORY_ITEMS)),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function recordTechniqueHistoryEntry(
  entry: TechniqueHistoryEntry,
  existing?: TechniqueHistoryEntry[],
): TechniqueHistoryEntry[] {
  const base = existing ?? loadTechniqueHistory();
  const next = [entry, ...base.filter((item) => item.id !== entry.id)].slice(
    0,
    MAX_TECHNIQUE_HISTORY_ITEMS,
  );
  saveTechniqueHistory(next);
  return next;
}

export function getLatestSongTechniqueEntry(
  history: TechniqueHistoryEntry[],
  songId?: string | null,
  songTitle?: string | null,
): TechniqueHistoryEntry | null {
  if (!history.length) return null;
  if (songId) {
    const byId = history.find((item) => item.songId && item.songId === songId);
    if (byId) return byId;
  }
  const normalizedTarget = normalizeSongTitle(songTitle);
  if (normalizedTarget) {
    const byTitle = history.find((item) => normalizeSongTitle(item.songTitle) === normalizedTarget);
    if (byTitle) return byTitle;
  }
  return null;
}

export function computeTechniqueDelta(
  history: TechniqueHistoryEntry[],
  current: TechniqueHistoryEntry,
): TechniqueScoreDelta | null {
  const candidates = history.filter((item) => item.id !== current.id);
  if (candidates.length === 0) return null;

  const currentNormTitle = normalizeSongTitle(current.songTitle);
  let sameSongMatch: TechniqueHistoryEntry | undefined;
  if (current.songId) {
    sameSongMatch = candidates.find((item) => item.songId && item.songId === current.songId);
  }
  if (!sameSongMatch && currentNormTitle) {
    sameSongMatch = candidates.find(
      (item) => normalizeSongTitle(item.songTitle) === currentNormTitle,
    );
  }

  const previousEntry = sameSongMatch ?? candidates[0];
  const sameSong = Boolean(sameSongMatch);

  return {
    previousEntry,
    sameSong,
    overallDelta: current.overallScore - previousEntry.overallScore,
    vibratoDelta: current.vibratoScore - previousEntry.vibratoScore,
    bendDelta:
      current.hasBend && previousEntry.hasBend
        ? current.bendScore - previousEntry.bendScore
        : null,
    articulationDelta: current.articulationScore - previousEntry.articulationScore,
  };
}

export function clearTechniqueHistory(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(TECHNIQUE_HISTORY_STORAGE_KEY);
  } catch {
    // ignore
  }
}
