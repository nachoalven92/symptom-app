import type { UserProfile } from "./types";
import { isNative, requestNativeReminderPermission } from "./mobile";

export type PermResult = "granted" | "denied" | "unsupported" | "iframe";

export async function requestReminderPermission(): Promise<PermResult> {
  if (isNative) {
    return requestNativeReminderPermission();
  }
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  if (window.top !== window.self) return "iframe";
  const p = await Notification.requestPermission();
  return p === "granted" ? "granted" : "denied";
}

/** Whether a reminder should fire on the given date for these settings. */
export function isReminderDay(r: Pick<UserProfile["reminders"], "days" | "customDays">, d: Date): boolean {
  const dow = d.getDay();
  if (r.days === "custom") return (r.customDays ?? []).includes(dow);
  return true;
}

export async function showReminder(title: string, body: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg) {
      await reg.showNotification(title, { body, icon: "/favicon.png", tag: "symptom-daily" });
      return;
    }
  } catch {
    /* fall back */
  }
  try {
    new Notification(title, { body, icon: "/favicon.png", tag: "symptom-daily" });
  } catch {
    /* ignore */
  }
}

/** For "every N hours" mode: due once start time passed and N hours since last fire. */
export function isHourlyDue(startHHMM: string, everyHours: number, now: Date, lastFired: number | null): boolean {
  const [h, m] = startHHMM.split(":").map(Number);
  const start = new Date(now); start.setHours(h, m, 0, 0);
  if (now < start) return false;
  const gap = Math.max(1, everyHours) * 3600_000;
  if (lastFired == null || lastFired < start.getTime()) return true;
  return now.getTime() - lastFired >= gap;
}
