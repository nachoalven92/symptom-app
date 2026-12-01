import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { loadData, saveData } from "./storage";
import type {
  AppData,
  DailyLog,
  Lang,
  Medication,
  SleepLevel,
  StressLevel,
  SymptomEntry,
  UserProfile,
} from "./types";

type ProfileRow = Database["public"]["Tables"]["symptom_profiles"]["Row"];
type LogRow = Database["public"]["Tables"]["symptom_daily_logs"]["Row"];

interface PendingSync {
  profileDirty?: boolean;
  upserts: Record<string, DailyLog>;
  deletes: string[];
}

const PENDING_KEY = (userId: string) => `symptom.pendingSync:${userId}`;

function readPending(userId: string): PendingSync {
  if (typeof window === "undefined") return { upserts: {}, deletes: [] };
  try {
    const raw = localStorage.getItem(PENDING_KEY(userId));
    if (!raw) return { upserts: {}, deletes: [] };
    const parsed = JSON.parse(raw) as Partial<PendingSync>;
    return {
      profileDirty: Boolean(parsed.profileDirty),
      upserts: parsed.upserts ?? {},
      deletes: Array.isArray(parsed.deletes) ? parsed.deletes : [],
    };
  } catch {
    return { upserts: {}, deletes: [] };
  }
}

function writePending(userId: string, pending: PendingSync) {
  if (typeof window === "undefined") return;
  try {
    if (!pending.profileDirty && Object.keys(pending.upserts).length === 0 && pending.deletes.length === 0) {
      localStorage.removeItem(PENDING_KEY(userId));
    } else {
      localStorage.setItem(PENDING_KEY(userId), JSON.stringify(pending));
    }
  } catch {
    /* ignore storage quota */
  }
}

function defaultProfileForUser(user: User): UserProfile {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName =
    typeof meta.full_name === "string"
      ? meta.full_name
      : typeof meta.name === "string"
        ? meta.name
        : "";
  return {
    email: (user.email ?? `${user.id}@google.local`).toLowerCase(),
    name: fullName.trim(),
    lang: "es",
    meds: [],
    reminders: { dailyEnabled: false, dailyTime: "20:00", days: "all" },
    pinEnabled: false,
    onboarded: false,
    createdAt: Date.now(),
  };
}

function rowToProfile(row: ProfileRow): UserProfile {
  const lang: Lang = row.lang === "en" ? "en" : "es";
  const reminders = (row.reminders as UserProfile["reminders"] | null) ?? {
    dailyEnabled: false,
    dailyTime: "20:00",
    days: "all",
  };
  const medReminders = (row.med_reminders as UserProfile["medReminders"] | null) ?? undefined;
  return {
    email: row.email.toLowerCase(),
    name: row.name ?? "",
    lang,
    meds: Array.isArray(row.meds) ? (row.meds as unknown as Medication[]) : [],
    reminders,
    medReminders,
    pinEnabled: Boolean(row.pin_enabled),
    pinHash: row.pin_hash ?? undefined,
    onboarded: Boolean(row.onboarded),
    dataNoticeSeen: Boolean(row.data_notice_seen),
    createdAt: new Date(row.created_at).getTime() || Date.now(),
  };
}

function rowToLog(row: LogRow): DailyLog {
  return {
    date: row.log_date,
    wellbeing: Math.min(5, Math.max(1, row.wellbeing)) as DailyLog["wellbeing"],
    symptoms: Array.isArray(row.symptoms) ? (row.symptoms as unknown as SymptomEntry[]) : [],
    sleep: (row.sleep as SleepLevel | null) ?? undefined,
    stress: (row.stress as StressLevel | null) ?? undefined,
    medsTaken:
      row.meds_taken && typeof row.meds_taken === "object" && !Array.isArray(row.meds_taken)
        ? (row.meds_taken as Record<string, boolean>)
        : {},
    extraMeds: row.extra_meds ?? undefined,
    note: row.note ?? undefined,
    createdAt: new Date(row.created_at).getTime() || Date.now(),
    updatedAt: new Date(row.updated_at).getTime() || Date.now(),
  };
}

function profileToInsert(userId: string, profile: UserProfile): Database["public"]["Tables"]["symptom_profiles"]["Insert"] {
  return {
    user_id: userId,
    email: profile.email.toLowerCase(),
    name: profile.name,
    lang: profile.lang,
    meds: profile.meds as unknown as Json,
    reminders: profile.reminders as unknown as Json,
    med_reminders: (profile.medReminders ?? null) as unknown as Json,
    pin_enabled: profile.pinEnabled,
    pin_hash: profile.pinHash ?? null,
    onboarded: profile.onboarded,
    data_notice_seen: Boolean(profile.dataNoticeSeen),
  };
}

function logToInsert(userId: string, log: DailyLog): Database["public"]["Tables"]["symptom_daily_logs"]["Insert"] {
  return {
    user_id: userId,
    log_date: log.date,
    wellbeing: log.wellbeing,
    symptoms: log.symptoms as unknown as Json,
    sleep: log.sleep ?? null,
    stress: log.stress ?? null,
    meds_taken: log.medsTaken as unknown as Json,
    extra_meds: log.extraMeds ?? null,
    note: log.note ?? null,
  };
}

export async function syncProfileToCloud(userId: string, profile: UserProfile): Promise<boolean> {
  const { error } = await supabase
    .from("symptom_profiles")
    .upsert(profileToInsert(userId, profile), { onConflict: "user_id" });

  if (error) {
    console.warn("Cloud profile sync deferred:", error.message);
    const pending = readPending(userId);
    pending.profileDirty = true;
    writePending(userId, pending);
    return false;
  }

  const pending = readPending(userId);
  if (pending.profileDirty) {
    pending.profileDirty = false;
    writePending(userId, pending);
  }
  return true;
}

export async function syncLogToCloud(userId: string, log: DailyLog): Promise<boolean> {
  const { error } = await supabase
    .from("symptom_daily_logs")
    .upsert(logToInsert(userId, log), { onConflict: "user_id,log_date" });

  const pending = readPending(userId);
  if (error) {
    console.warn("Cloud log sync deferred:", error.message);
    pending.upserts[log.date] = log;
    pending.deletes = pending.deletes.filter((d) => d !== log.date);
    writePending(userId, pending);
    return false;
  }

  if (pending.upserts[log.date]) {
    delete pending.upserts[log.date];
    writePending(userId, pending);
  }
  return true;
}

export async function deleteLogFromCloud(userId: string, date: string): Promise<boolean> {
  const { error } = await supabase
    .from("symptom_daily_logs")
    .delete()
    .eq("user_id", userId)
    .eq("log_date", date);

  const pending = readPending(userId);
  if (error) {
    console.warn("Cloud log delete deferred:", error.message);
    delete pending.upserts[date];
    if (!pending.deletes.includes(date)) pending.deletes.push(date);
    writePending(userId, pending);
    return false;
  }

  pending.deletes = pending.deletes.filter((d) => d !== date);
  writePending(userId, pending);
  return true;
}

export async function flushPendingSync(userId: string, currentProfile?: UserProfile): Promise<boolean> {
  const pending = readPending(userId);
  let allOk = true;

  if (pending.profileDirty && currentProfile) {
    const ok = await syncProfileToCloud(userId, currentProfile);
    if (!ok) allOk = false;
  }

  for (const log of Object.values(pending.upserts)) {
    const ok = await syncLogToCloud(userId, log);
    if (!ok) allOk = false;
  }

  for (const date of [...pending.deletes]) {
    const ok = await deleteLogFromCloud(userId, date);
    if (!ok) allOk = false;
  }

  return allOk;
}

/**
 * Loads the user's profile and logs from Supabase, merging any offline changes
 * or migrating pre-login local data on the user's very first Google sign-in.
 */
export async function loadCloudData(user: User): Promise<{ data: AppData; synced: boolean }> {
  const email = (user.email ?? `${user.id}@google.local`).toLowerCase();
  const cached = loadData(email);

  // Try to push any queued offline mutations before pulling
  await flushPendingSync(user.id, cached?.profile);

  const [{ data: profileRow, error: profileErr }, { data: logRows, error: logsErr }] = await Promise.all([
    supabase.from("symptom_profiles").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("symptom_daily_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("log_date", { ascending: true }),
  ]);

  if (profileErr || logsErr) {
    console.warn("Using local cache due to cloud fetch issue:", profileErr?.message || logsErr?.message);
    if (cached) return { data: cached, synced: false };
    const fallback = { profile: defaultProfileForUser(user), logs: {} };
    saveData(fallback);
    return { data: fallback, synced: false };
  }

  if (profileRow) {
    const logs: Record<string, DailyLog> = {};
    for (const row of logRows ?? []) {
      const log = rowToLog(row);
      logs[log.date] = log;
    }

    // Preserve any pending local mutations that failed to flush
    const pending = readPending(user.id);
    for (const [date, log] of Object.entries(pending.upserts)) {
      logs[date] = log;
    }
    for (const date of pending.deletes) {
      delete logs[date];
    }

    const appData: AppData = {
      profile: pending.profileDirty && cached ? cached.profile : rowToProfile(profileRow),
      logs,
      draft: cached?.draft,
    };
    saveData(appData);
    return { data: appData, synced: true };
  }

  // First time this Google account signs in: check if there is guest data to migrate
  const guestData = typeof window !== "undefined" ? loadData("local@symptom.app") : null;
  const baseProfile = defaultProfileForUser(user);
  const hasGuestLogs = guestData && Object.keys(guestData.logs).length > 0;
  const hasGuestConfig = guestData && (guestData.profile.meds.length > 0 || guestData.profile.name.trim().length > 0);

  let initialData: AppData;
  if (guestData && (hasGuestLogs || hasGuestConfig)) {
    initialData = {
      profile: {
        ...guestData.profile,
        email,
        name: guestData.profile.name.trim() || baseProfile.name,
        onboarded: true,
      },
      logs: guestData.logs,
    };
  } else {
    initialData = {
      profile: baseProfile,
      logs: {},
    };
  }

  const profileOk = await syncProfileToCloud(user.id, initialData.profile);
  const logValues = Object.values(initialData.logs);
  if (logValues.length > 0) {
    const { error: batchErr } = await supabase
      .from("symptom_daily_logs")
      .upsert(
        logValues.map((l) => logToInsert(user.id, l)),
        { onConflict: "user_id,log_date" }
      );
    if (batchErr) {
      console.warn("Guest log migration deferred:", batchErr.message);
      for (const l of logValues) {
        await syncLogToCloud(user.id, l);
      }
    }
  }

  if (guestData && profileOk) {
    try {
      localStorage.removeItem("symptom.data:local@symptom.app");
    } catch {
      /* ignore */
    }
  }

  saveData(initialData);
  return { data: initialData, synced: profileOk };
}

export async function deleteCloudAccountData(userId: string, email: string): Promise<void> {
  await supabase.from("symptom_daily_logs").delete().eq("user_id", userId);
  await supabase.from("symptom_profiles").delete().eq("user_id", userId);
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(`symptom.data:${email.toLowerCase()}`);
      localStorage.removeItem(PENDING_KEY(userId));
      localStorage.removeItem("symptom.session");
    } catch {
      /* ignore */
    }
  }
}
