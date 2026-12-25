import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { AppData, DailyLog, UserProfile } from "./types";
import {
  loadData,
  saveData,
  setSessionEmail,
  upsertLog as _upsert,
  deleteLog as _del,
} from "./storage";
import {
  deleteCloudAccountData,
  deleteLogFromCloud,
  flushPendingSync,
  loadCloudData,
  syncLogToCloud,
  syncProfileToCloud,
} from "./cloud-storage";
import { signInWithGoogle, syncNativeReminders } from "./mobile";

export type SyncStatus = "idle" | "syncing" | "synced" | "offline";

interface AppCtx {
  ready: boolean;
  isAuthed: boolean;
  userId: string | null;
  syncStatus: SyncStatus;
  data: AppData | null;
  profile: UserProfile | null;
  loginWithGoogle: () => Promise<void>;
  syncNow: () => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => void;
  saveLog: (log: DailyLog) => void;
  deleteLog: (date: string) => void;
  setDraft: (draft: AppData["draft"]) => void;
  clearDraft: () => void;
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<AppData | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const activeUserIdRef = useRef<string | null>(null);

  const hydrateFromUser = useCallback(async (authUser: User) => {
    const email = (authUser.email ?? `${authUser.id}@google.local`).toLowerCase();
    setSessionEmail(email);

    // Show local cache immediately while cloud loads
    const cached = loadData(email);
    if (cached && activeUserIdRef.current === authUser.id) {
      setData(cached);
      setReady(true);
    }

    setSyncStatus("syncing");
    try {
      const { data: cloudData, synced } = await loadCloudData(authUser);
      if (activeUserIdRef.current !== authUser.id) return;
      setData(cloudData);
      setSyncStatus(synced ? "synced" : "offline");
    } catch (err) {
      console.warn("Cloud hydration error:", err);
      if (activeUserIdRef.current !== authUser.id) return;
      if (cached) setData(cached);
      setSyncStatus("offline");
    } finally {
      if (activeUserIdRef.current === authUser.id) {
        setReady(true);
      }
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const applySession = async (authUser: User | null) => {
      if (!mounted) return;
      if (!authUser) {
        activeUserIdRef.current = null;
        setUser(null);
        setData(null);
        setSessionEmail(null);
        setSyncStatus("idle");
        setReady(true);
        return;
      }

      const isSameUser = activeUserIdRef.current === authUser.id;
      activeUserIdRef.current = authUser.id;
      setUser(authUser);
      if (!isSameUser) {
        await hydrateFromUser(authUser);
      } else {
        setReady(true);
      }
    };

    void supabase.auth
      .getSession()
      .then(({ data: sessionData }) => applySession(sessionData.session?.user ?? null))
      .catch(() => {
        if (mounted) setReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void applySession(session?.user ?? null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [hydrateFromUser]);

  // Flush pending offline changes when network returns
  useEffect(() => {
    if (!user) return;
    const onOnline = () => {
      setSyncStatus("syncing");
      void flushPendingSync(user.id, data?.profile).then((ok) => {
        setSyncStatus(ok ? "synced" : "offline");
      });
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [user, data?.profile]);

  const loginWithGoogle = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const syncNow = useCallback(async () => {
    if (!user) return;
    await hydrateFromUser(user);
  }, [user, hydrateFromUser]);

  const logout = useCallback(async () => {
    activeUserIdRef.current = null;
    setUser(null);
    setData(null);
    setSessionEmail(null);
    setSyncStatus("idle");
    await syncNativeReminders(null);
    await supabase.auth.signOut().catch(() => {});
  }, []);

  const deleteAccount = useCallback(async () => {
    if (user && data?.profile.email) {
      await deleteCloudAccountData(user.id, data.profile.email);
    }
    await logout();
  }, [user, data?.profile.email, logout]);

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setData((prev) => {
        if (!prev) return prev;
        const next = { ...prev, profile: { ...prev.profile, ...patch } };
        saveData(next);
        if (activeUserIdRef.current) {
          setSyncStatus("syncing");
          void syncProfileToCloud(activeUserIdRef.current, next.profile).then((ok) => {
            setSyncStatus(ok ? "synced" : "offline");
          });
        }
        return next;
      });
    },
    []
  );

  const saveLog = useCallback((log: DailyLog) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = _upsert(prev, log);
      const cleared = { ...next, draft: undefined };
      saveData(cleared);
      if (activeUserIdRef.current) {
        setSyncStatus("syncing");
        void syncLogToCloud(activeUserIdRef.current, log).then((ok) => {
          setSyncStatus(ok ? "synced" : "offline");
        });
      }
      return cleared;
    });
  }, []);

  const deleteLog = useCallback((date: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = _del(prev, date);
      saveData(next);
      if (activeUserIdRef.current) {
        setSyncStatus("syncing");
        void deleteLogFromCloud(activeUserIdRef.current, date).then((ok) => {
          setSyncStatus(ok ? "synced" : "offline");
        });
      }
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
      isAuthed: !!user && !!data,
      userId: user?.id ?? null,
      syncStatus,
      data,
      profile: data?.profile ?? null,
      loginWithGoogle,
      syncNow,
      logout,
      deleteAccount,
      updateProfile,
      saveLog,
      deleteLog,
      setDraft,
      clearDraft,
    }),
    [
      ready,
      user,
      syncStatus,
      data,
      loginWithGoogle,
      syncNow,
      logout,
      deleteAccount,
      updateProfile,
      saveLog,
      deleteLog,
      setDraft,
      clearDraft,
    ]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be inside AppProvider");
  return ctx;
}
