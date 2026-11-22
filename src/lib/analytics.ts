/** Analytics helpers across logs */
import type { DailyLog, SleepLevel, StressLevel, Wellbeing } from "./types";
import { SYMPTOMS, symptomLabel } from "./symptoms";

export function dateRange(from: Date, to: Date): string[] {
  const out: string[] = [];
  const d = new Date(from);
  d.setHours(12, 0, 0, 0);
  const end = new Date(to);
  end.setHours(12, 0, 0, 0);
  while (d <= end) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    out.push(`${y}-${m}-${day}`);
    d.setDate(d.getDate() + 1);
  }
  return out;
}

export function lastNDates(n: number): string[] {
  const today = new Date();
  const from = new Date(today);
  from.setDate(from.getDate() - (n - 1));
  return dateRange(from, today);
}

export function logsInRange(
  logs: Record<string, DailyLog>,
  dates: string[]
): DailyLog[] {
  return dates.map((d) => logs[d]).filter(Boolean) as DailyLog[];
}

export function topSymptoms(logs: DailyLog[], t?: (k: string) => string): { key: string; label: string; emoji: string; days: number; avgIntensity: number; trend: "up" | "down" | "flat" }[] {
  const map = new Map<string, { label: string; emoji: string; intensities: number[]; firstHalf: number; secondHalf: number }>();
  const half = Math.floor(logs.length / 2);
  const intensityNum = (i: string) => (i === "low" ? 1 : i === "mid" ? 2 : 3);

  const tr = t ?? ((k: string) => k);
  logs.forEach((log, idx) => {
    log.symptoms.forEach((s) => {
      const def = SYMPTOMS.find((x) => x.key === s.key);
      const label = symptomLabel(s.key, s.customLabel, tr);
      const emoji = def?.emoji ?? "📝";
      const cur = map.get(s.key) ?? { label, emoji, intensities: [], firstHalf: 0, secondHalf: 0 };
      cur.intensities.push(intensityNum(s.intensity));
      if (idx < half) cur.firstHalf++;
      else cur.secondHalf++;
      map.set(s.key, cur);
    });
  });

  return Array.from(map.entries())
    .map(([key, v]) => {
      const days = v.intensities.length;
      const avg = v.intensities.reduce((a, b) => a + b, 0) / Math.max(1, days);
      const trend: "up" | "down" | "flat" =
        v.secondHalf > v.firstHalf + 1
          ? "up"
          : v.firstHalf > v.secondHalf + 1
          ? "down"
          : "flat";
      return { key, label: v.label, emoji: v.emoji, days, avgIntensity: avg, trend };
    })
    .sort((a, b) => b.days - a.days);
}

export function wellbeingTrend(logs: Record<string, DailyLog>, dates: string[]): { date: string; wellbeing: number | null }[] {
  return dates.map((d) => ({
    date: d,
    wellbeing: logs[d] ? logs[d].wellbeing : null,
  }));
}

export function sleepNum(s?: SleepLevel) {
  return s === "low" ? 1 : s === "normal" ? 2 : s === "high" ? 3 : null;
}
export function stressNum(s?: StressLevel) {
  return s === "calm" ? 1 : s === "normal" ? 2 : s === "stressed" ? 3 : null;
}

export function trendLabel(logs: DailyLog[]): "improving" | "stable" | "worse" {
  if (logs.length < 4) return "stable";
  const half = Math.floor(logs.length / 2);
  const a = logs.slice(0, half).map((l) => l.wellbeing);
  const b = logs.slice(half).map((l) => l.wellbeing);
  const avgA = a.reduce((x, y) => x + y, 0) / a.length;
  const avgB = b.reduce((x, y) => x + y, 0) / b.length;
  if (avgB - avgA > 0.4) return "improving";
  if (avgA - avgB > 0.4) return "worse";
  return "stable";
}

export function wellbeingLabel(w: Wellbeing | undefined, t: (k: string) => string): string {
  if (!w) return t("no_record");
  return t(`wb_${w}`);
}

export function avgWellbeing(logs: DailyLog[]) {
  if (!logs.length) return null;
  return logs.reduce((s, l) => s + l.wellbeing, 0) / logs.length;
}

export function bestDay(logs: DailyLog[]): DailyLog | null {
  if (!logs.length) return null;
  return logs.reduce((b, l) => (l.wellbeing > (b?.wellbeing ?? 0) ? l : b), logs[0]);
}
