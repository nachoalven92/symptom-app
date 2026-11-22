/**
 * Local-only storage layer. Designed so it can be replaced
 * by a Supabase-backed implementation later without touching UI.
 */
import type { AppData, DailyLog, UserProfile } from "./types";

const ROOT = "symptom.data";
const SESSION = "symptom.session";

function emptyData(profile: UserProfile): AppData {
  return { profile, logs: {} };
}

function key(email: string) {
  return `${ROOT}:${email.toLowerCase()}`;
}

export function getSessionEmail(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(SESSION);
}

export function setSessionEmail(email: string | null) {
  if (typeof window === "undefined") return;
  if (email) localStorage.setItem(SESSION, email.toLowerCase());
  else localStorage.removeItem(SESSION);
}

export function loadData(email: string): AppData | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(key(email));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AppData;
  } catch {
    return null;
  }
}

export function saveData(data: AppData) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key(data.profile.email), JSON.stringify(data));
}

export function createUser(email: string): AppData {
  const profile: UserProfile = {
    email: email.toLowerCase(),
    name: "",
    lang: "es",
    meds: [],
    reminders: { dailyEnabled: false, dailyTime: "20:00", days: "all" },
    pinEnabled: false,
    onboarded: true,
    createdAt: Date.now(),
  };
  const data = emptyData(profile);
  saveData(data);
  return data;
}

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function upsertLog(data: AppData, log: DailyLog): AppData {
  return { ...data, logs: { ...data.logs, [log.date]: log } };
}

export function deleteLog(data: AppData, date: string): AppData {
  const logs = { ...data.logs };
  delete logs[date];
  return { ...data, logs };
}

export function computeStreak(logs: Record<string, DailyLog>, today = new Date()): number {
  let streak = 0;
  const d = new Date(today);
  while (true) {
    const k = todayKey(d);
    if (logs[k]) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else break;
  }
  return streak;
}

/** Very simple non-cryptographic hash for PIN (good enough locally). */
export function hashPin(pin: string): string {
  let h = 0;
  for (let i = 0; i < pin.length; i++) {
    h = (h * 31 + pin.charCodeAt(i)) | 0;
  }
  return `h${h}`;
}
