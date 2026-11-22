import { describe, it, expect } from "vitest";
import { groupSymptoms, INTENSITY_DOTS } from "./symptoms";

describe("groupSymptoms", () => {
  it("nests muscle areas under Dolor muscular", () => {
    const g = groupSymptoms([
      { key: "body.muscle.neck", intensity: "low" },
      { key: "body.fatigue", intensity: "mid" },
      { key: "body.muscle.back", intensity: "high" },
    ]);
    expect(g).toHaveLength(2);
    expect(g[0].baseKey).toBe("body.muscle");
    expect(g[0].parts.map((p) => p.partId)).toEqual(["neck", "back"]);
    expect(g[1].main?.key).toBe("body.fatigue");
  });
  it("maps Poca/Bastante/Mucha to 1/2/3 dots", () => {
    expect(INTENSITY_DOTS).toEqual({ low: 1, mid: 2, high: 3 });
  });
});
