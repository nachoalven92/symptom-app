import { useEffect, useState, type ReactNode } from "react";
import { useNavigate, useLocation } from "@tanstack/react-router";
import { useApp } from "@/lib/app-context";
import { useI18n } from "@/lib/i18n";
import { hashPin } from "@/lib/storage";
import logoAsset from "@/assets/symptom-logo.png.asset.json";
const logo = logoAsset.url;

const PUBLIC_PATHS = ["/login"];
const ONBOARDING_PATH = "/onboarding";

export function AuthGate({ children }: { children: ReactNode }) {
  const { ready, isAuthed, profile } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;
  const isPublic = PUBLIC_PATHS.includes(path);
  const isOnboarding = path === ONBOARDING_PATH;

  // PIN gate
  const [pinUnlocked, setPinUnlocked] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!isAuthed && !isPublic) {
      navigate({ to: "/login" });
      return;
    }
    if (isAuthed && isPublic) {
      navigate({ to: "/" });
      return;
    }
    if (isAuthed && profile && !profile.onboarded && !isOnboarding) {
      navigate({ to: "/onboarding" });
    }
    if (isAuthed && profile?.onboarded && isOnboarding) {
      navigate({ to: "/" });
    }
  }, [ready, isAuthed, isPublic, isOnboarding, profile, navigate]);

  if (!ready && !isAuthed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-10 w-10 animate-pulse rounded-full bg-primary-soft" />
      </div>
    );
  }

  if (isAuthed && profile?.pinEnabled && profile.pinHash && !pinUnlocked && !isPublic && !isOnboarding) {
    return <PinGate onUnlock={() => setPinUnlocked(true)} expected={profile.pinHash} />;
  }

  return <>{children}</>;
}

function PinGate({ onUnlock, expected }: { onUnlock: () => void; expected: string }) {
  const { t } = useI18n();
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(false);

  useEffect(() => {
    if (pin.length === 4) {
      if (hashPin(pin) === expected) {
        onUnlock();
      } else {
        setErr(true);
        setTimeout(() => {
          setPin("");
          setErr(false);
        }, 700);
      }
    }
  }, [pin, expected, onUnlock]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6">
      <img src={logo} alt="Symptom" className="mb-6 h-24 w-24 rounded-2xl shadow-sm" />
      <h2 className="text-2xl font-semibold">{t("pin_enter")}</h2>
      <div className="mt-6 flex gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex h-16 w-12 items-center justify-center rounded-xl border-2 text-3xl font-bold"
            style={{
              borderColor: err ? "var(--color-destructive)" : "var(--color-border)",
              background: pin.length > i ? "var(--color-primary-soft)" : "var(--color-card)",
            }}
          >
            {pin[i] ? "•" : ""}
          </div>
        ))}
      </div>
      {err && <p className="mt-3 text-destructive">{t("pin_wrong")}</p>}
      <div className="mt-8 grid grid-cols-3 gap-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button
            key={n}
            onClick={() => pin.length < 4 && setPin(pin + n)}
            className="h-16 w-20 rounded-2xl border-2 border-border bg-card text-2xl font-semibold active:scale-95"
          >
            {n}
          </button>
        ))}
        <div />
        <button
          onClick={() => pin.length < 4 && setPin(pin + "0")}
          className="h-16 w-20 rounded-2xl border-2 border-border bg-card text-2xl font-semibold active:scale-95"
        >
          0
        </button>
        <button
          onClick={() => setPin(pin.slice(0, -1))}
          className="h-16 w-20 rounded-2xl border-2 border-border bg-card text-2xl font-semibold active:scale-95"
        >
          ⌫
        </button>
      </div>
    </div>
  );
}
