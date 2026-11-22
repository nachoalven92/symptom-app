import { describe, expect, it } from "vitest";
import { toggleCustomDay } from "./custom-days";

describe("toggleCustomDay", () => {
  it("selects a day that is not selected", () => {
    expect(toggleCustomDay([1], 3)).toEqual([1, 3]);
  });

  it("unselects a selected day when others remain", () => {
    expect(toggleCustomDay([1, 3], 1)).toEqual([3]);
  });

  it("ignores unselecting the last remaining day", () => {
    expect(toggleCustomDay([1], 1)).toEqual([1]);
    expect(toggleCustomDay([5], 5)).toEqual([5]);
  });

  it("starts from an empty selection when days is undefined", () => {
    expect(toggleCustomDay(undefined, 2)).toEqual([2]);
  });

  it("never produces an empty selection from a single toggle", () => {
    expect(toggleCustomDay([1, 2], 1)).not.toEqual([]);
    expect(toggleCustomDay([1, 2], 2)).not.toEqual([]);
  });

  it("allows selecting all seven days", () => {
    let days: number[] = [];
    for (const d of [0, 1, 2, 3, 4, 5, 6]) days = toggleCustomDay(days, d);
    expect(days).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("returns the identical array when the last day would be removed", () => {
    const days = [3];
    expect(toggleCustomDay(days, 3)).toBe(days);
  });
});
