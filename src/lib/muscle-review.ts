import { MUSCLE_PARTS } from './symptoms';
import type { Intensity, SymptomEntry } from './types';

export function normalizeMuscleAreas(areas: string[]): string[] {
  return [...new Set(areas)].filter((id) => MUSCLE_PARTS.some((part) => part.id === id));
}

export function reviewedMuscleEntries(review: Record<string, Intensity | null>): SymptomEntry[] {
  return normalizeMuscleAreas(Object.keys(review)).flatMap((id) => {
    const intensity = review[id];
    return intensity ? [{ key: `body.muscle.${id}`, category: 'body', intensity }] : [];
  });
}