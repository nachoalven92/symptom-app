/**
 * Toggle logic for custom weekday buttons in reminder schedules.
 * Rule: at least one day must stay selected — unselecting the last
 * remaining day is ignored.
 */
export function toggleCustomDay(days: number[] | undefined, day: number): number[] {
  const sel = days ?? [];
  if (sel.includes(day)) {
    if (sel.length <= 1) return sel;
    return sel.filter((d) => d !== day);
  }
  return [...sel, day];
}
