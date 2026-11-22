import type { DailyLog } from "./types";

const intensityScores = { low: 1, mid: 2, high: 3 } as const;

export function symptomTrends(
  logs: Record<string, DailyLog>,
  dates: string[],
  symptomKey?: string,
) {
  return dates.map((date) => {
    const log = logs[date];
    if (!log) return { date, count: null, intensity: null };
    const symptoms = log.symptoms.filter((entry) => !symptomKey || entry.key === symptomKey);
    const count = new Set(symptoms.map((entry) => entry.key)).size;
    const intensity = symptoms.length
      ? symptoms.reduce((sum, entry) => sum + intensityScores[entry.intensity], 0) / symptoms.length
      : null;
    return { date, count, intensity };
  });
}
