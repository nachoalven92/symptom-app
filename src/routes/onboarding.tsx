import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useApp } from "@/lib/app-context";
import { useI18n } from "@/lib/i18n";
import { AuthGate } from "@/components/AuthGate";
import logoAsset from "@/assets/symptom-logo.png.asset.json";
const logo = logoAsset.url;
import type { Lang, Medication } from "@/lib/types";
import { symptomHead } from '@/lib/route-head';
import { requestReminderPermission } from "@/lib/reminders";

export const Route = createFileRoute("/onboarding")({
  head: () => symptomHead('Bienvenida', 'Prepara tu diario SYMPTOM con tu nombre, idioma y medicamentos.'),
  component: OnboardingRoute,
});

function OnboardingRoute() {
  return (
    <AuthGate>
      <Onboarding />
    </AuthGate>
  );
}

function Onboarding() {
  const { t, setLang } = useI18n();
  const { profile, updateProfile } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  // step state
  const [name, setName] = useState(profile?.name ?? "");
  const [meds, setMeds] = useState<Medication[]>(profile?.meds ?? []);
  const [medInput, setMedInput] = useState("");
  const [remEnabled, setRemEnabled] = useState<boolean | null>(null);
  const [remTime, setRemTime] = useState("20:00");
  const [tutorial, setTutorial] = useState(0);

  const finish = async () => {
    if (remEnabled) {
      await requestReminderPermission().catch(() => {});
    }
    updateProfile({
      name: name.trim() || "",
      meds,
      reminders: {
        dailyEnabled: remEnabled ?? false,
        dailyTime: remTime,
        days: "all",
      },
      onboarded: true,
      dataNoticeSeen: true,
    });
    navigate({ to: "/" });
  };

  return (
    <div className="min-h-screen bg-background px-5 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-md">
        <ProgressBar step={step} total={7} />
        <div className="mt-8">
          {step === 0 && (
            <Step>
              <img src={logo} alt="" className="mx-auto h-32 w-32 rounded-3xl shadow-md" />
              <h1 className="mt-6 text-center text-2xl font-bold leading-snug">
                {t("onb_welcome")}
              </h1>
              <button onClick={() => setStep(1)} className="btn-primary-xl mt-8">
                {t("start")} →
              </button>
            </Step>
          )}

          {step === 1 && (
            <Step>
              <h2 className="text-center text-2xl font-bold">{t("onb_lang_q")}</h2>
              <div className="mt-8 grid gap-4">
                {([
                  { l: "es" as Lang, flag: "🇪🇸", label: "Español" },
                  { l: "en" as Lang, flag: "🇬🇧", label: "English" },
                ]).map((o) => (
                  <button
                    key={o.l}
                    className="tap-card text-xl"
                    onClick={() => {
                      setLang(o.l);
                      updateProfile({ lang: o.l });
                      setStep(2);
                    }}
                  >
                    <span className="text-3xl">{o.flag}</span>
                    <span className="font-semibold">{o.label}</span>
                  </button>
                ))}
              </div>
            </Step>
          )}

          {step === 2 && (
            <Step>
              <h2 className="text-center text-2xl font-bold">{t("onb_name_q")}</h2>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("onb_name_ph")}
                className="mt-8 w-full rounded-2xl border-2 border-border bg-card px-5 py-4 text-xl focus:border-primary focus:outline-none"
              />
              <div className="mt-6 grid gap-3">
                <button
                  onClick={() => setStep(3)}
                  disabled={!name.trim()}
                  className="btn-primary-xl"
                >
                  {t("next")} →
                </button>
                <button onClick={() => setStep(1)} className="btn-ghost-xl mx-auto">
                  ← {t("back")}
                </button>
              </div>
            </Step>
          )}

          {step === 3 && (
            <Step>
              <h2 className="text-center text-2xl font-bold">{t("onb_meds_q")}</h2>
              <ul className="mt-6 space-y-2">
                {meds.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between rounded-2xl border-2 border-border bg-card px-4 py-3"
                  >
                    <span className="text-lg">💊 {m.name}</span>
                    <button
                      aria-label={t("delete")}
                      onClick={() => setMeds(meds.filter((x) => x.id !== m.id))}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex gap-2">
                <input
                  value={medInput}
                  onChange={(e) => setMedInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && medInput.trim()) {
                      setMeds([...meds, { id: crypto.randomUUID(), name: medInput.trim() }]);
                      setMedInput("");
                    }
                  }}
                  placeholder={t("onb_meds_ph")}
                  className="flex-1 rounded-2xl border-2 border-border bg-card px-4 py-3 text-lg focus:border-primary focus:outline-none"
                />
                <button
                  onClick={() => {
                    if (medInput.trim()) {
                      setMeds([...meds, { id: crypto.randomUUID(), name: medInput.trim() }]);
                      setMedInput("");
                    }
                  }}
                  className="rounded-2xl border-2 border-primary bg-primary-soft px-4 text-lg font-semibold text-primary"
                  style={{ minHeight: 56 }}
                >
                  {t("add")}
                </button>
              </div>
              <div className="mt-8 grid gap-3">
                <button onClick={() => setStep(4)} className="btn-primary-xl">
                  {meds.length > 0 ? t("next") : t("later")} →
                </button>
                <button onClick={() => setStep(2)} className="btn-ghost-xl mx-auto">
                  ← {t("back")}
                </button>
              </div>
            </Step>
          )}

          {step === 4 && (
            <Step>
              <h2 className="text-center text-2xl font-bold">{t("onb_rem_q")}</h2>
              <div className="mt-6 grid gap-4">
                <button
                  className="tap-card"
                  data-selected={remEnabled === true || undefined}
                  onClick={() => setRemEnabled(true)}
                >
                  <span className="text-3xl">🔔</span>
                  <span className="text-xl font-semibold">{t("onb_rem_yes")}</span>
                </button>
                <button
                  className="tap-card"
                  data-selected={remEnabled === false || undefined}
                  onClick={() => setRemEnabled(false)}
                >
                  <span className="text-3xl">🔕</span>
                  <span className="text-xl font-semibold">{t("onb_rem_no")}</span>
                </button>
              </div>
              {remEnabled && (
                <div className="mt-6 rounded-2xl border-2 border-border bg-card p-5">
                  <label className="mb-2 block text-base font-medium">{t("s_time")}</label>
                  <input
                    type="time"
                    value={remTime}
                    onChange={(e) => setRemTime(e.target.value)}
                    className="w-full rounded-xl border-2 border-border bg-background px-4 py-3 text-xl focus:border-primary focus:outline-none"
                  />
                </div>
              )}
              <div className="mt-8 grid gap-3">
                <button
                  onClick={() => setStep(5)}
                  disabled={remEnabled === null}
                  className="btn-primary-xl"
                >
                  {t("next")} →
                </button>
                <button onClick={() => setStep(3)} className="btn-ghost-xl mx-auto">
                  ← {t("back")}
                </button>
              </div>
            </Step>
          )}

          {step === 5 && (
            <Step>
              <div className="rounded-3xl border-2 border-primary bg-primary-soft p-6">
                <h2 className="text-xl font-bold">{t("data_notice_title")}</h2>
                <p className="mt-4 whitespace-pre-line text-base leading-relaxed">
                  {t("data_notice_body")}
                </p>
              </div>
              <div className="mt-6 grid gap-3">
                <button onClick={() => setStep(6)} className="btn-primary-xl">
                  {t("understood")}
                </button>
                <button onClick={() => setStep(4)} className="btn-ghost-xl mx-auto">
                  ← {t("back")}
                </button>
              </div>
            </Step>
          )}

          {step === 6 && (
            <Step>
              <TutorialPane index={tutorial} />
              <div className="mt-8 flex justify-center gap-2">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-2 w-8 rounded-full"
                    style={{
                      background: i === tutorial ? "var(--color-primary)" : "var(--color-border)",
                    }}
                  />
                ))}
              </div>
              <div className="mt-6 grid gap-3">
                {tutorial < 2 ? (
                  <button onClick={() => setTutorial(tutorial + 1)} className="btn-primary-xl">
                    {t("next")} →
                  </button>
                ) : (
                  <button onClick={finish} className="btn-primary-xl">
                    {t("understood")}
                  </button>
                )}
                {tutorial > 0 && (
                  <button onClick={() => setTutorial(tutorial - 1)} className="btn-ghost-xl mx-auto">
                    ← {t("back")}
                  </button>
                )}
              </div>
            </Step>
          )}
        </div>
      </div>
    </div>
  );
}

function ProgressBar({ step, total }: { step: number; total: number }) {
  const pct = ((step + 1) / total) * 100;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full transition-all"
        style={{ width: `${pct}%`, background: "var(--color-primary)" }}
      />
    </div>
  );
}

function Step({ children }: { children: React.ReactNode }) {
  return <div className="animate-in fade-in duration-300">{children}</div>;
}

function TutorialPane({ index }: { index: number }) {
  const { t } = useI18n();
  const panes = [
    { illu: <IlluFaces />, text: t("onb_tut1") },
    { illu: <IlluList />, text: t("onb_tut2") },
    { illu: <IlluPdf />, text: t("onb_tut3") },
  ];
  const p = panes[index];
  return (
    <div className="text-center">
      <div className="mx-auto flex h-56 w-full max-w-xs items-center justify-center rounded-3xl bg-primary-soft">
        {p.illu}
      </div>
      <p className="mt-6 text-2xl font-semibold leading-snug">{p.text}</p>
    </div>
  );
}

function IlluFaces() {
  return (
    <div className="flex items-center gap-3 text-6xl">
      <span>👵</span>
      <span aria-hidden>👉</span>
      <span>😊</span>
    </div>
  );
}
function IlluList() {
  return (
    <div className="flex flex-col gap-2 text-3xl">
      <div className="flex items-center gap-3">
        <span>✅</span>
        <span className="h-2 w-32 rounded bg-primary/40" />
      </div>
      <div className="flex items-center gap-3">
        <span>✅</span>
        <span className="h-2 w-24 rounded bg-primary/40" />
      </div>
      <div className="flex items-center gap-3">
        <span>⬜</span>
        <span className="h-2 w-28 rounded bg-primary/20" />
      </div>
    </div>
  );
}
function IlluPdf() {
  return (
    <div className="flex items-center gap-3 text-7xl">
      <span>📄</span>
      <span aria-hidden className="text-5xl">→</span>
      <span>👨‍⚕️</span>
    </div>
  );
}
