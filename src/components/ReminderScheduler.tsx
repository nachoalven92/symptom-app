import { useEffect } from "react";
import { useApp } from "@/lib/app-context";
import { isHourlyDue, isReminderDay, showReminder } from "@/lib/reminders";
import { todayKey } from "@/lib/storage";
import { isNative, syncNativeReminders } from "@/lib/mobile";

const hhmmNow = (now: Date) =>
  `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

/**
 * Schedules native Android AlarmManager notifications (work when app is closed)
 * and runs in-app web Notification checks on browser.
 */
export function ReminderScheduler() {
  const { profile, data } = useApp();

  // Sync native Android reminders whenever profile settings/meds change
  useEffect(() => {
    if (!isNative || !profile) return;
    void syncNativeReminders(profile);
  }, [profile]);

  // Web browser fallback while tab is open
  useEffect(() => {
    if (isNative || !profile) return;
    const es = profile.lang === "es";
    const r = profile.reminders;
    if (!r) return;
    const check = () => {
      const now = new Date();
      const hhmm = hhmmNow(now);
      const today = todayKey(now);
      const hourly = (kind: string, start: string, every: number | undefined) => {
        const k = `symptom.${kind}Hourly:${profile.email}`;
        const last = Number(localStorage.getItem(k)) || null;
        if (!isHourlyDue(start, every ?? 4, now, last)) return false;
        localStorage.setItem(k, String(now.getTime()));
        return true;
      };
      if (r.dailyEnabled && r.days === "hours") {
        if (hourly("daily", r.dailyTime, r.everyHours))
          void showReminder("SYMPTOM", es ? "¿Cómo te encuentras? Toca para registrar." : "How are you? Tap to log.");
      } else if (r.dailyEnabled && hhmm >= r.dailyTime && isReminderDay(r, now) && !data?.logs[today]) {
        const k = `symptom.reminded:${profile.email}`;
        if (localStorage.getItem(k) !== today) {
          localStorage.setItem(k, today);
          void showReminder("SYMPTOM", es ? "¿Cómo te encuentras hoy? Toca para registrar tu día." : "How are you today? Tap to log your day.");
        }
      }
      const m = profile.medReminders;
      if (m?.enabled && m.days === "hours") {
        if (hourly("med", m.time, m.everyHours))
          void showReminder(
            es ? "💊 Hora de tu medicación" : "💊 Medication time",
            profile.meds.map((x) => x.name).join(", ") || (es ? "Recuerda tomar tus medicamentos." : "Remember to take your medication.")
          );
      } else if (m?.enabled && hhmm >= m.time && isReminderDay(m, now)) {
        const k = `symptom.medReminded:${profile.email}`;
        if (localStorage.getItem(k) !== today) {
          localStorage.setItem(k, today);
          const names = profile.meds.map((x) => x.name).join(", ");
          void showReminder(
            es ? "💊 Hora de tu medicación" : "💊 Medication time",
            names || (es ? "Recuerda tomar tus medicamentos." : "Remember to take your medication.")
          );
        }
      }
    };

    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, [profile, data?.logs]);

  return null;
}
