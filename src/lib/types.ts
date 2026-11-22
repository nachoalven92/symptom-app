export type Lang = "es" | "en";

export type Wellbeing = 1 | 2 | 3 | 4 | 5; // 1=Fatal ... 5=Muy bien
export type Intensity = "low" | "mid" | "high";
export type SleepLevel = "low" | "normal" | "high";
export type StressLevel = "calm" | "normal" | "stressed";

export interface Medication {
  id: string;
  name: string;
  remindersEnabled?: boolean;
  channel?: "push";
}

export interface SymptomEntry {
  /** Catalog key (e.g. "head.migraine") OR custom id */
  key: string;
  /** Category id */
  category: string;
  /** Custom label if user-typed/voice */
  customLabel?: string;
  intensity: Intensity;
}

export interface DailyLog {
  /** YYYY-MM-DD */
  date: string;
  wellbeing: Wellbeing;
  symptoms: SymptomEntry[];
  sleep?: SleepLevel;
  stress?: StressLevel;
  /** medication id -> taken */
  medsTaken: Record<string, boolean>;
  extraMeds?: string;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface UserProfile {
  email: string;
  name: string;
  lang: Lang;
  meds: Medication[];
  reminders: {
    dailyEnabled: boolean;
    dailyTime: string; // "20:00"
    days: "all" | "hours" | "custom";
    customDays?: number[]; // 0=Sun..6=Sat
    everyHours?: number;
  };
  /** Medication intake reminder */
  medReminders?: {
    enabled: boolean;
    time: string;
    days: "all" | "hours" | "custom";
    customDays?: number[];
    everyHours?: number;
  };
  pinEnabled: boolean;
  pinHash?: string;
  onboarded: boolean;
  /** has user seen the data policy notice */
  dataNoticeSeen?: boolean;
  createdAt: number;
}

export interface AppData {
  profile: UserProfile;
  logs: Record<string, DailyLog>; // by date YYYY-MM-DD
  /** in-progress draft for today */
  draft?: Partial<DailyLog> & { step?: number };
}
