export const PB_STORAGE_KEY = 'harpstudio_practice_pb_v1';

export interface PracticePbRecord {
  bestScore: number;
  bestGrade: 'S' | 'A' | 'B' | 'C';
  playCount: number;
  lastScores: number[];
}

export function loadPracticePbMap(): Record<string, PracticePbRecord> {
  try {
    const raw = localStorage.getItem(PB_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, PracticePbRecord>) : {};
  } catch {
    return {};
  }
}
