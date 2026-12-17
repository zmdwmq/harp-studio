import { isPlainObject, safeGetJson } from '../../core/safeStorage';

export const PB_STORAGE_KEY = 'harpstudio_practice_pb_v1';

export interface PracticePbRecord {
  bestScore: number;
  bestGrade: 'S' | 'A' | 'B' | 'C';
  playCount: number;
  lastScores: number[];
}

function isPracticePbMap(value: unknown): value is Record<string, PracticePbRecord> {
  return isPlainObject(value);
}

export function loadPracticePbMap(): Record<string, PracticePbRecord> {
  return safeGetJson<Record<string, PracticePbRecord>>(PB_STORAGE_KEY, {}, isPracticePbMap);
}
