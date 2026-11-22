import { describe, expect, it } from "vitest";
import { symptomTrends } from "./symptom-trends";
import type { DailyLog } from "./types";

const logs: Record<string, DailyLog> = {
  "2026-10-28": {
    date: "2026-10-28",
    wellbeing: 3,
    symptoms: [
      { key: "body.muscle.legs", category: "body", intensity: "low" },
      { key: "head.headache", category: "head", intensity: "high" },
    ],
    medsTaken: {},
    createdAt: 1,
    updatedAt: 1,
  },
  "2026-10-30": {
    date: "2026-10-30",
    wellbeing: 5,
    symptoms: [],
    medsTaken: {},
    createdAt: 1,
    updatedAt: 1,
  },
};
describe("real symptom trend values", () => {
  it("counts symptoms and averages recorded intensity as low=1 mid=2 high=3", () => {
    expect(symptomTrends(logs, ["2026-10-28"])).toEqual([
      { date: "2026-10-28", count: 2, intensity: 2 },
    ]);
  });
  it("leaves unrecorded days as gaps, not zero symptoms", () => {
    expect(symptomTrends(logs, ["2026-10-29"])).toEqual([
      { date: "2026-10-29", count: null, intensity: null },
    ]);
  });
  it("records symptom-free days as zero count but no intensity", () => {
    expect(symptomTrends(logs, ["2026-10-30"])).toEqual([
      { date: "2026-10-30", count: 0, intensity: null },
    ]);
  });
  it("filters both metrics to the selected symptom", () => {
    expect(symptomTrends(logs, ["2026-10-28"], "body.muscle.legs")).toEqual([
      { date: "2026-10-28", count: 1, intensity: 1 },
    ]);
  });
});
