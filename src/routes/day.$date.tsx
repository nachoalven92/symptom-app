import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AuthGate } from "@/components/AuthGate";
import { BottomNav } from "@/components/BottomNav";
import { useApp } from "@/lib/app-context";
import { useI18n } from "@/lib/i18n";
import { INTENSITY_DOTS, MUSCLE_PARTS, WB_FACES, findSymptom, groupSymptoms, symptomLabel } from "@/lib/symptoms";
import type { Intensity } from "@/lib/types";

function Dots({ intensity, label }: { intensity: Intensity; label: string }) {
  const n = INTENSITY_DOTS[intensity] ?? 1;
  return (
    <span className="text-xl tracking-widest" style={{ color: `var(--color-intensity-${intensity})` }} aria-label={label} title={label}>
      {"●".repeat(n)}
    </span>
  );
}
import { useState } from "react";
import { symptomHead } from '@/lib/route-head';

export const Route = createFileRoute("/day/$date")({
  head: ({ params }) => symptomHead(`Registro del ${params.date}`, 'Revisa tu bienestar, síntomas, intensidad y notas de este día en SYMPTOM.'),
  component: DayRoute,
});

function DayRoute() {
  return (
    <AuthGate>
      <DayDetail />
    </AuthGate>
  );
}

function DayDetail() {
  const { t, lang } = useI18n();
  const { data, profile, deleteLog } = useApp();
  const { date } = Route.useParams();
  const navigate = useNavigate();
  const [confirmDel, setConfirmDel] = useState(false);

  if (!data || !profile) return null;
  const log = data.logs[date];

  const goDay = (offset: number) => {
    const d = new Date(date + "T12:00");
    d.setDate(d.getDate() + offset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    navigate({ to: "/day/$date", params: { date: `${y}-${m}-${day}` } });
  };

  const dateStr = new Date(date + "T12:00").toLocaleDateString(
    lang === "es" ? "es-ES" : "en-US",
    { weekday: "long", day: "numeric", month: "long", year: "numeric" }
  );

  return (
    <main className="min-h-screen bg-background pb-28">
      <div className="mx-auto w-full max-w-2xl px-5 pt-6">
        <div className="flex items-center justify-between">
          <Link to="/history" className="btn-ghost-xl">
            ← {t("back")}
          </Link>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <button onClick={() => goDay(-1)} className="rounded-xl px-4 py-2 text-xl" aria-label="prev">◀</button>
          <h1 className="text-center text-xl font-semibold capitalize">{dateStr}</h1>
          <button onClick={() => goDay(1)} className="rounded-xl px-4 py-2 text-xl" aria-label="next">▶</button>
        </div>

        {!log ? (
          <div className="mt-10 rounded-2xl border-2 border-dashed border-border p-8 text-center">
            <p className="text-lg text-muted-foreground">{t("no_record")}</p>
            <Link
              to="/log"
              search={{ date }}
              className="btn-primary-xl mx-auto mt-6 max-w-xs"
            >
              {t("log_today")}
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <Block title={t("general_state")}>
              <p className="text-3xl">
                {WB_FACES[log.wellbeing].emoji}{" "}
                <span className="text-xl font-semibold">{t(WB_FACES[log.wellbeing].key)}</span>
              </p>
            </Block>

            <Block title={t("symptoms")}>
              {log.symptoms.length === 0 ? (
                <p className="text-muted-foreground">{t("no_symptoms")}</p>
              ) : (
                <ul className="space-y-2">
                  {groupSymptoms(log.symptoms).map((g) => {
                    const def = g.main?.customLabel ? undefined : findSymptom(g.baseKey);
                    return (
                      <li key={g.baseKey} className="rounded-xl border border-border p-3">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{def?.emoji ?? "📝"}</span>
                          <span className="flex-1 text-base font-semibold">
                            {g.main ? symptomLabel(g.main.key, g.main.customLabel, t) : def ? t(def.labelKey) : g.baseKey}
                          </span>
                          {g.main && <Dots intensity={g.main.intensity} label={t(`int_${g.main.intensity}`)} />}
                        </div>
                        {g.parts.length > 0 && (
                          <ul className="mt-2 space-y-1 border-l-2 border-border pl-4 ml-4">
                            {g.parts.map((p) => {
                              const part = MUSCLE_PARTS.find((x) => x.id === p.partId);
                              return (
                                <li key={p.partId} className="flex items-center gap-3 py-1">
                                  <span className="flex-1 text-base">{part ? t(part.labelKey) : p.partId}</span>
                                  <Dots intensity={p.entry.intensity} label={t(`int_${p.entry.intensity}`)} />
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Block>

            <Block title={t("factors")}>
              <ul className="space-y-1 text-base">
                <li>
                  <strong>{t("sleep")}:</strong>{" "}
                  {log.sleep ? t(`sleep_${log.sleep}`) : "—"}
                </li>
                <li>
                  <strong>{t("stress")}:</strong>{" "}
                  {log.stress ? t(`stress_${log.stress === "stressed" ? "high" : log.stress}`) : "—"}
                </li>
                <li>
                  <strong>{t("meds")}:</strong>{" "}
                  {profile.meds.length === 0
                    ? "—"
                    : profile.meds
                        .map((m) => `${m.name} ${log.medsTaken[m.id] ? "✅" : "❌"}`)
                        .join(" · ")}
                  {log.extraMeds && <span> · ➕ {log.extraMeds}</span>}
                </li>
              </ul>
            </Block>

            {log.note && (
              <Block title={t("note")}>
                <p className="whitespace-pre-wrap text-base italic">"{log.note}"</p>
              </Block>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Link
                to="/log"
                search={{ date }}
                className="btn-secondary-xl"
              >
                {t("edit_this_day")}
              </Link>
              {confirmDel ? (
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setConfirmDel(false)} className="btn-ghost-xl">
                    {t("cancel")}
                  </button>
                  <button
                    onClick={() => {
                      deleteLog(date);
                      navigate({ to: "/history" });
                    }}
                    className="btn-primary-xl"
                    style={{ background: "var(--color-destructive)" }}
                  >
                    🗑 {t("delete")}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDel(true)}
                  className="btn-ghost-xl"
                  style={{ color: "var(--color-destructive)" }}
                >
                  🗑 {t("delete")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      <BottomNav />
    </main>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border-2 border-border bg-card p-5">
      <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}
