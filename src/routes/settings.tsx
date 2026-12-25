import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { BottomNav } from "@/components/BottomNav";
import { useApp } from "@/lib/app-context";
import { useI18n } from "@/lib/i18n";
import { hashPin } from "@/lib/storage";
import { toggleCustomDay } from "@/lib/custom-days";
import type { Lang } from "@/lib/types";
import { toast } from "sonner";
import { requestReminderPermission } from "@/lib/reminders";
import { symptomHead } from '@/lib/route-head';

export const Route = createFileRoute("/settings")({
  head: () => symptomHead('Ajustes', 'Personaliza el idioma, medicamentos y preferencias de tu diario SYMPTOM.'),
  component: SettingsRoute,
});

function SettingsRoute() {
  return (
    <AuthGate>
      <Settings />
    </AuthGate>
  );
}

function Settings() {
  const { t, setLang, lang } = useI18n();
  const { profile, updateProfile, logout, deleteAccount, syncStatus, syncNow } = useApp();
  const navigate = useNavigate();
  const [name, setName] = useState(profile?.name ?? "");
  const [medInput, setMedInput] = useState("");
  const [meds, setMeds] = useState(profile?.meds ?? []);
  const [pinSetup, setPinSetup] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setMeds(profile.meds);
    }
  }, [profile]);

  if (!profile) return null;

  const syncLabel =
    syncStatus === "syncing"
      ? t("s_sync_syncing")
      : syncStatus === "synced"
        ? t("s_sync_ok")
        : t("s_sync_offline");

  const setPin = (pin: string) => {
    if (pin.length !== 4) return;
    updateProfile({ pinEnabled: true, pinHash: hashPin(pin) });
    setPinSetup(null);
    toast.success("PIN ✅");
  };

  return (
    <main className="min-h-screen bg-background pb-28">
      <div className="mx-auto w-full max-w-2xl space-y-5 px-5 pt-8">
        <h1 className="text-2xl font-bold">{t("settings")}</h1>

        <Section title={t("s_account")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-base font-semibold text-foreground">{profile.email}</p>
              <p className="mt-1 text-sm text-muted-foreground">{syncLabel}</p>
            </div>
            <button
              onClick={async () => {
                await syncNow();
                toast.success(t("s_sync_ok"));
              }}
              disabled={syncStatus === "syncing"}
              className="rounded-xl border-2 border-primary bg-primary-soft px-4 py-2 text-sm font-semibold text-primary disabled:opacity-60"
            >
              {t("s_sync_now")}
            </button>
          </div>
        </Section>

        <Section title={t("s_lang")}>
          <div className="grid grid-cols-2 gap-3">
            {(["es", "en"] as Lang[]).map((l) => (
              <button
                key={l}
                onClick={() => { setLang(l); updateProfile({ lang: l }); }}
                className="tap-card justify-center"
                data-selected={lang === l || undefined}
              >
                <span className="text-2xl">{l === "es" ? "🇪🇸" : "🇬🇧"}</span>
                <span className="font-semibold">{l === "es" ? "Español" : "English"}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section title={t("s_name")}>
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="flex-1 rounded-2xl border-2 border-border bg-card px-4 py-3 text-lg focus:border-primary focus:outline-none"
            />
            <button
              onClick={() => { updateProfile({ name: name.trim() }); toast.success("✅"); }}
              className="rounded-2xl border-2 border-primary bg-primary-soft px-5 font-semibold text-primary"
              style={{ minHeight: 56 }}
            >
              {t("save")}
            </button>
          </div>
        </Section>

        <Section title={t("s_meds")}>
          <ul className="space-y-2">
            {meds.map((m) => (
              <li key={m.id} className="flex items-center justify-between rounded-2xl border-2 border-border bg-card p-3">
                <span className="text-lg">💊 {m.name}</span>
                <button
                  onClick={() => {
                    if (confirm(t("confirm_delete"))) setMeds(meds.filter((x) => x.id !== m.id));
                  }}
                  className="text-muted-foreground hover:text-destructive"
                  aria-label={t("delete")}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <input
              value={medInput}
              onChange={(e) => setMedInput(e.target.value)}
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
              className="rounded-2xl border-2 border-primary bg-primary-soft px-5 font-semibold text-primary"
              style={{ minHeight: 56 }}
            >
              {t("add")}
            </button>
          </div>
          <button
            onClick={() => {
              const next = medInput.trim()
                ? [...meds, { id: crypto.randomUUID(), name: medInput.trim() }]
                : meds;
              setMeds(next);
              setMedInput("");
              updateProfile({ meds: next });
              toast.success(lang === "es" ? "Medicamentos guardados ✅" : "Medications saved ✅");
            }}
            className="btn-primary-xl mt-4 w-full"
          >
            💾 {t("save")}
          </button>

          <div className="mt-5 rounded-2xl border-2 border-border bg-background p-4">
            <h3 className="text-base font-bold">⏰ {lang === "es" ? "Recordatorio de toma diaria" : "Daily intake reminder"}</h3>
            {(() => {
              const mr = profile.medReminders ?? { enabled: false, time: "09:00", days: "all" as const };
              return (
                <ScheduleEditor
                  enabled={mr.enabled}
                  time={mr.time}
                  days={mr.days}
                  customDays={mr.customDays}
                  everyHours={mr.everyHours}
                  lang={lang}
                  t={t}
                  onChange={async (patch) => {
                    if (patch.enabled) await notifyPerm(lang);
                    const next = { ...mr, ...patch };
                    updateProfile({ medReminders: next });
                  }}
                />
              );
            })()}
          </div>
        </Section>

        <Section title={t("s_rem_daily")}>
          <ScheduleEditor
            enabled={profile.reminders.dailyEnabled}
            time={profile.reminders.dailyTime}
            days={profile.reminders.days}
            customDays={profile.reminders.customDays}
            everyHours={profile.reminders.everyHours}
            lang={lang}
            t={t}
            onChange={async (p) => {
              if (p.enabled) await notifyPerm(lang);
              updateProfile({
                reminders: {
                  ...profile.reminders,
                  ...(p.enabled !== undefined && { dailyEnabled: p.enabled }),
                  ...(p.time && { dailyTime: p.time }),
                  ...(p.days && { days: p.days }),
                  ...(p.customDays && { customDays: p.customDays }),
                  ...(p.everyHours && { everyHours: p.everyHours }),
                },
              });
            }}
          />
        </Section>

        <Section title={t("s_pin")}>
          <Toggle
            checked={profile.pinEnabled}
            onChange={(v) => {
              if (v) setPinSetup("");
              else updateProfile({ pinEnabled: false, pinHash: undefined });
            }}
          />
          {profile.pinEnabled && (
            <button onClick={() => setPinSetup("")} className="btn-secondary-xl mt-3">
              {t("change_pin")}
            </button>
          )}
          {pinSetup !== null && (
            <div className="mt-4 rounded-2xl border-2 border-primary bg-primary-soft p-4">
              <p className="text-base font-semibold">{t("pin_set")}</p>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                pattern="\d{4}"
                value={pinSetup}
                onChange={(e) => setPinSetup(e.target.value.replace(/\D/g, "").slice(0, 4))}
                className="mt-3 w-full rounded-xl border-2 border-border bg-card px-4 py-3 text-2xl tracking-[1em]"
                placeholder="••••"
              />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button onClick={() => setPinSetup(null)} className="btn-ghost-xl">{t("cancel")}</button>
                <button onClick={() => pinSetup && setPin(pinSetup)} disabled={pinSetup.length !== 4} className="btn-primary-xl">
                  {t("save")}
                </button>
              </div>
            </div>
          )}
        </Section>


        <button
          onClick={async () => {
            if (confirm(t("s_logout") + "?")) {
              await logout();
              navigate({ to: "/login" });
            }
          }}
          className="btn-secondary-xl"
          style={{ color: "var(--color-destructive)" }}
        >
          🚪 {t("s_logout")}
        </button>

        <button
          onClick={async () => {
            if (!confirm(t("s_delete_warn") + "\n\n" + t("s_delete_confirm") + "?")) return;
            await deleteAccount();
            navigate({ to: "/login" });
          }}
          className="btn-ghost-xl mx-auto"
          style={{ color: "var(--color-destructive)" }}
        >
          🗑️ {t("s_delete_account")}
        </button>
      </div>
      <BottomNav />
    </main>
  );
}

async function notifyPerm(lang: string) {
  const r = await requestReminderPermission();
  const es = lang === "es";
  if (r === "granted") toast.success(es ? "Avisos activados 🔔" : "Reminders on 🔔");
  else if (r === "iframe") toast(es ? "Abre la app en su propia pestaña para permitir avisos." : "Open the app in its own tab to allow reminders.");
  else if (r === "denied") toast(es ? "Permite las notificaciones en los ajustes del navegador." : "Allow notifications in your browser settings.");
  else toast(es ? "Este navegador no admite avisos." : "This browser doesn't support reminders.");
}

type Days = "all" | "hours" | "custom";
function ScheduleEditor(props: {
  enabled: boolean;
  time: string;
  days: Days;
  customDays?: number[];
  everyHours?: number;
  lang: string;
  t: (k: never) => string;
  onChange: (p: { enabled?: boolean; time?: string; days?: Days; customDays?: number[]; everyHours?: number }) => void;
}) {
  const { enabled, time, customDays, everyHours, lang, onChange } = props;
  const days: Days = props.days === "hours" || props.days === "custom" ? props.days : "all";
  const t = props.t as unknown as (k: string) => string;
  const es = lang === "es";
  const labels = es ? ["D", "L", "M", "X", "J", "V", "S"] : ["S", "M", "T", "W", "T", "F", "S"];
  const sel = customDays ?? [];
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between">
        <span className="font-semibold">{enabled ? (es ? "Encendido" : "On") : (es ? "Apagado" : "Off")}</span>
        <Toggle checked={enabled} onChange={(v) => onChange({ enabled: v })} />
      </div>
      {enabled && (
        <>
          <label className="mt-4 block text-sm font-semibold">{t("s_time")}</label>
          <input
            type="time"
            value={time}
            onChange={(e) => onChange({ time: e.target.value })}
            className="mt-1 w-full rounded-xl border-2 border-border bg-card px-4 py-3 text-lg"
          />
          <label className="mt-3 block text-sm font-semibold">{t("s_days")}</label>
          <select
            value={days}
            onChange={(e) => {
              const v = e.target.value as Days;
              // Always start custom days blank; the user picks them fresh.
              onChange({ days: v, ...(v === "custom" && { customDays: [] }), ...(v === "hours" && !everyHours && { everyHours: 4 }) });
            }}
            className="mt-1 w-full rounded-xl border-2 border-border bg-card px-4 py-3 text-lg"
          >
            <option value="all">{t("days_all")}</option>
            <option value="hours">{es ? "Cada X horas" : "Every X hours"}</option>
            <option value="custom">{t("days_custom")}</option>
          </select>
          {days === "hours" && (
            <div className="mt-3">
              <label className="block text-sm font-semibold">{es ? "Avisarme cada cuántas horas" : "Remind me every how many hours"}</label>
              <div className="mt-1 flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  max={24}
                  inputMode="numeric"
                  value={everyHours ?? 4}
                  onChange={(e) => {
                    const n = Math.min(24, Math.max(1, parseInt(e.target.value, 10) || 1));
                    onChange({ everyHours: n });
                  }}
                  className="w-24 rounded-xl border-2 border-border bg-card px-4 py-3 text-lg"
                />
                <span className="text-lg">{es ? "horas (desde la hora indicada)" : "hours (from the time above)"}</span>
              </div>
            </div>
          )}
          {days === "custom" && (
            <div className="mt-3 grid grid-cols-7 gap-1">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    const next = toggleCustomDay(sel, d);
                    // Same array back means the click would empty the
                    // selection: keep the last day and warn the user.
                    if (next === sel) {
                      toast(es ? "Debe seleccionarse al menos un día." : "At least one day must be selected.");
                      return;
                    }
                    onChange({ customDays: next });
                  }}
                  className="tap-card justify-center px-0 font-bold"
                  data-selected={sel.includes(d) || undefined}
                >
                  {labels[d]}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border-2 border-border bg-card p-5">
      <h2 className="text-base font-bold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="relative inline-flex h-9 w-16 items-center rounded-full transition"
      style={{ background: checked ? "var(--color-primary)" : "var(--color-muted)" }}
    >
      <span
        className="inline-block h-7 w-7 transform rounded-full bg-white shadow transition"
        style={{ transform: checked ? "translateX(32px)" : "translateX(4px)" }}
      />
    </button>
  );
}
