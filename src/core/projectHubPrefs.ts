import type { SongProjectSummary } from '../adapters/projectHubStorage';
import { getLatestSongTechniqueEntry, type TechniqueHistoryEntry } from './techniqueHistory';

export type ProjectHubSortKey = 'updated_desc' | 'title_asc' | 'key_asc' | 'score_desc';

export const PROJECT_HUB_FAVORITES_KEY = 'harpstudio_hub_favorites_v1';

export function loadFavoriteProjectIds(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PROJECT_HUB_FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((item): item is string => typeof item === 'string' && item.length > 0)));
  } catch {
    return [];
  }
}

export function saveFavoriteProjectIds(ids: string[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const unique = Array.from(new Set(ids.filter((item) => typeof item === 'string' && item.length > 0)));
    localStorage.setItem(PROJECT_HUB_FAVORITES_KEY, JSON.stringify(unique));
  } catch {
    // ignore storage quota errors
  }
}

export function toggleFavoriteProjectId(id: string, existing?: string[]): string[] {
  const base = existing ?? loadFavoriteProjectIds();
  const exists = base.includes(id);
  const next = exists ? base.filter((item) => item !== id) : [id, ...base];
  saveFavoriteProjectIds(next);
  return next;
}

export function sortHubProjects(
  projects: SongProjectSummary[],
  sortKey: ProjectHubSortKey,
  favoriteIds: string[],
  techniqueHistory: TechniqueHistoryEntry[] = []
): SongProjectSummary[] {
  const favSet = new Set(favoriteIds);
  const scoreMap = new Map<string, number>();
  if (sortKey === 'score_desc') {
    for (const p of projects) {
      const entry = getLatestSongTechniqueEntry(techniqueHistory, p.id, p.title);
      scoreMap.set(p.id, entry ? entry.overallScore : -1);
    }
  }

  return [...projects].sort((a, b) => {
    const aFav = favSet.has(a.id) ? 1 : 0;
    const bFav = favSet.has(b.id) ? 1 : 0;
    if (aFav !== bFav) return bFav - aFav;

    if (sortKey === 'title_asc') {
      const titleCmp = a.title.localeCompare(b.title, 'zh-Hans-CN');
      if (titleCmp !== 0) return titleCmp;
    } else if (sortKey === 'key_asc') {
      const keyCmp = a.harmonicaKey.localeCompare(b.harmonicaKey);
      if (keyCmp !== 0) return keyCmp;
    } else if (sortKey === 'score_desc') {
      const sa = scoreMap.get(a.id) ?? -1;
      const sb = scoreMap.get(b.id) ?? -1;
      if (sa !== sb) return sb - sa;
    }

    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function summarizeProjectHub(
  projects: SongProjectSummary[],
  favoriteIds: string[]
): {
  totalCount: number;
  favoriteCount: number;
  masteredCount: number;
  totalBytes: number;
} {
  const favSet = new Set(favoriteIds);
  let favoriteCount = 0;
  let masteredCount = 0;
  let totalBytes = 0;
  for (const p of projects) {
    if (favSet.has(p.id)) favoriteCount++;
    if (p.mastery === 'mastered') masteredCount++;
    totalBytes += Math.max(0, p.fileBytes || 0);
  }
  return {
    totalCount: projects.length,
    favoriteCount,
    masteredCount,
    totalBytes,
  };
}

export function buildProjectHubCatalogJson(
  projects: SongProjectSummary[],
  favoriteIds: string[],
  techniqueHistory: TechniqueHistoryEntry[] = []
): string {
  const favSet = new Set(favoriteIds);
  const summary = summarizeProjectHub(projects, favoriteIds);
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'HarpStudio',
      summary,
      projects: projects.map((p) => {
        const latest = getLatestSongTechniqueEntry(techniqueHistory, p.id, p.title);
        return {
          ...p,
          favorite: favSet.has(p.id),
          latestTechniqueScore: latest
            ? {
                overallScore: latest.overallScore,
                grade: latest.grade,
                vibratoScore: latest.vibratoScore,
                bendScore: latest.hasBend ? latest.bendScore : null,
                articulationScore: latest.articulationScore,
                timestamp: latest.timestamp,
              }
            : null,
        };
      }),
    },
    null,
    2
  );
}
