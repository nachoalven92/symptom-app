import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AppData, DailyLog, UserProfile } from "./types";
import {
  createUser,
  getSessionEmail,
  loadData,
  saveData,
  setSessionEmail,
  upsertLog as _upsert,
  deleteLog as _del,
} from "./storage";

interface AppCtx {
  ready: boolean;
  isAuthed: boolean;
  data: AppData | null;
  profile: UserProfile | null;
  login: (email: string) => AppData;
  logout: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  saveLog: (log: DailyLog) => void;
  deleteLog: (date: string) => void;
  setDraft: (draft: AppData["draft"]) => void;
  clearDraft: () => void;
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(true);
  const [data, setData] = useState<AppData | null>(() => {
    try {
      if (typeof window === "undefined") return null;
      const email = getSessionEmail() || "local@symptom.app";
      setSessionEmail(email);
      return loadData(email) ?? createUser(email);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      const email = getSessionEmail() || "local@symptom.app";
      setSessionEmail(email);
      const existing = loadData(email) ?? createUser(email);
      setData(existing);
    } catch (e) {
      console.warn("Storage initialization error:", e);
    }
    setReady(true);
  }, []);

  const persist = useCallback((next: AppData) => {
    saveData(next);
    setData(next);
  }, []);

  const login = useCallback((email: string) => {
    const clean = email.trim().toLowerCase();
    setSessionEmail(clean);
    const existing = loadData(clean) ?? createUser(clean);
    setData(existing);
    return existing;
  }, []);

  const logout = useCallback(() => {
    setSessionEmail(null);
    setData(null);
  }, []);

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setData((prev) => {
        if (!prev) return prev;
        const next = { ...prev, profile: { ...prev.profile, ...patch } };
        saveData(next);
        return next;
      });
    },
    []
  );

  const saveLog = useCallback(
    (log: DailyLog) => {
      setData((prev) => {
        if (!prev) return prev;
        const next = _upsert(prev, log);
        // clear draft after save
        const cleared = { ...next, draft: undefined };
        saveData(cleared);
        return cleared;
      });
    },
    []
  );

  const deleteLog = useCallback((date: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = _del(prev, date);
      saveData(next);
      return next;
    });
  }, []);

  const setDraft = useCallback((draft: AppData["draft"]) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = { ...prev, draft };
      saveData(next);
      return next;
    });
  }, []);

  const clearDraft = useCallback(() => {
    setData((prev) => {
      if (!prev) return prev;
      const next = { ...prev, draft: undefined };
      saveData(next);
      return next;
    });
  }, []);

  const value = useMemo<AppCtx>(
    () => ({
      ready,
      isAuthed: !!data,
      data,
      profile: data?.profile ?? null,
      login,
      logout,
      updateProfile,
      saveLog,
      deleteLog,
      setDraft,
      clearDraft,
    }),
    [ready, data, login, logout, updateProfile, saveLog, deleteLog, setDraft, clearDraft]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be inside AppProvider");
  return ctx;
}
