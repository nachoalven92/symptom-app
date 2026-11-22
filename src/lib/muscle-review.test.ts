import { describe, expect, it } from 'vitest';
import { normalizeMuscleAreas, reviewedMuscleEntries } from './muscle-review';
import { upsertLog } from './storage';
import type { AppData, DailyLog } from './types';

describe('reviewed muscle areas', () => {
  it('does not save suggestions before the user chooses intensity', () => {
    expect(reviewedMuscleEntries({ lumbar: null, legs: null })).toEqual([]);
  });
  it('keeps exactly the explicit chosen intensity', () => {
    expect(reviewedMuscleEntries({ lumbar: 'mid', legs: 'high', neck: null })).toEqual([
      { key: 'body.muscle.lumbar', category: 'body', intensity: 'mid' },
      { key: 'body.muscle.legs', category: 'body', intensity: 'high' },
    ]);
  });
  it('discards unknown areas and duplicates suggested by a model', () => {
    expect(normalizeMuscleAreas(['legs', 'unknown', 'lumbar', 'legs'])).toEqual(['legs', 'lumbar']);
  });
});

it('saves a retrospective entry to the selected date, not today', () => {
  const data = { profile: {}, logs: {} } as AppData;
  const log: DailyLog = { date: '2026-10-27', wellbeing: 4, symptoms: [], medsTaken: {}, createdAt: 1, updatedAt: 1 };
  const next = upsertLog(data, log);
  expect(Object.keys(next.logs)).toEqual(['2026-10-27']);
  expect(next.logs['2026-10-27'].wellbeing).toBe(4);
});