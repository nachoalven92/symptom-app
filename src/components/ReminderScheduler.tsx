import { useEffect } from "react";
import { useApp } from "@/lib/app-context";
import { isHourlyDue, isReminderDay, showReminder } from "@/lib/reminders";
import { todayKey } from "@/lib/storage";
import { scheduleNativeReminder } from "@/lib/mobile";

const hhmmNow = (now: Date) =>
  `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

/** Fires daily-log and medication reminders while the app is open or in background. */
export function ReminderScheduler() {
  const { profile, data } = useApp();
  useEffect(() => {
    if (!profile) return;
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
          void showReminder(es ? "💊 Hora de tu medicación" : "💊 Medication time",
            profile.meds.map((x) => x.name).join(", ") || (es ? "Recuerda tomar tus medicamentos." : "Remember to take your medication."));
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
    // Schedule native background notifications for Android
    if (r.dailyEnabled && r.dailyTime) {
      const [h, m] = r.dailyTime.split(":").map(Number);
      if (!isNaN(h) && !isNaN(m)) {
        void scheduleNativeReminder({
          id: 101,
          title: "SYMPTOM",
          body: es ? "¿Cómo te encuentras hoy? Toca para registrar tu día." : "How are you today? Tap to log your day.",
          hour: h,
          minute: m,
        });
      }
    }
    const mRem = profile.medReminders;
    if (mRem?.enabled && mRem.time) {
      const [h, mVal] = mRem.time.split(":").map(Number);
      if (!isNaN(h) && !isNaN(mVal)) {
        void scheduleNativeReminder({
          id: 102,
          title: es ? "💊 Hora de tu medicación" : "💊 Medication time",
          body: profile.meds.map((x) => x.name).join(", ") || (es ? "Recuerda tomar tus medicamentos." : "Remember to take your medication."),
          hour: h,
          minute: mVal,
        });
      }
    }

    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, [profile, data?.logs]);
  return null;
}
