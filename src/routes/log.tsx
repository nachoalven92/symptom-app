import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { useApp } from "@/lib/app-context";
import { useI18n } from "@/lib/i18n";
import { todayKey, computeStreak } from "@/lib/storage";
import { CATEGORIES, SYMPTOMS, WB_FACES, MUSCLE_PARTS, symptomLabel, symptomsByCategory } from "@/lib/symptoms";
import type {
  DailyLog,
  Intensity,
  SleepLevel,
  StressLevel,
  SymptomEntry,
  Wellbeing,
} from "@/lib/types";
import { Button } from '@/components/ui/button';
import { IntensityPicker } from '@/components/IntensityPicker';
import { MuscleSuggestions } from '@/components/MuscleSuggestions';
import { symptomHead } from '@/lib/route-head';

export const Route = createFileRoute("/log")({
  head: () => symptomHead('Registrar un día', 'Apunta tu bienestar, zonas musculares, síntomas e intensidad en SYMPTOM.'),
  component: LogRoute,
  validateSearch: (s: Record<string, unknown>): { date?: string } => ({
    date: typeof s.date === "string" ? s.date : undefined,
  }),
});

function LogRoute() {
  return (
    <AuthGate>
      <LogFlow />
    </AuthGate>
  );
}

type Step = "wb" | "cats" | "symptoms" | "between" | "factors" | "note" | "saved";

function LogFlow() {
  const { t } = useI18n();
  const { profile, data, saveLog, setDraft } = useApp();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const editingDate = search.date;

  const date = editingDate || todayKey();
  const existing = data?.logs[date];

  const [step, setStep] = useState<Step>("wb");
  const [wb, setWb] = useState<Wellbeing | null>(existing?.wellbeing ?? null);
  const [symptoms, setSymptoms] = useState<SymptomEntry[]>(existing?.symptoms ?? []);
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [visitedCats, setVisitedCats] = useState<Set<string>>(new Set());
  const [sleep, setSleep] = useState<SleepLevel | undefined>(existing?.sleep);
  const [stress, setStress] = useState<StressLevel | undefined>(existing?.stress);
  const [medsTaken, setMedsTaken] = useState<Record<string, boolean>>(existing?.medsTaken ?? {});
  const [extraMeds, setExtraMeds] = useState<string>(existing?.extraMeds ?? "");
  const [showExtra, setShowExtra] = useState(false);
  const [note, setNote] = useState<string>(existing?.note ?? "");

  // Restore draft if not editing and no existing log
  useEffect(() => {
    if (editingDate || existing) return;
    const draft = data?.draft;
    if (!draft) return;
    if (draft.wellbeing) setWb(draft.wellbeing as Wellbeing);
    if (draft.symptoms) setSymptoms(draft.symptoms);
    if (draft.sleep) setSleep(draft.sleep);
    if (draft.stress) setStress(draft.stress);
    if (draft.medsTaken) setMedsTaken(draft.medsTaken);
    if (draft.extraMeds) setExtraMeds(draft.extraMeds);
    if (draft.note) setNote(draft.note);
    if (typeof draft.step === "number") {
      const order: Step[] = ["wb", "cats", "factors", "note"];
      setStep(order[Math.min(draft.step, order.length - 1)]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist draft
  useEffect(() => {
    if (editingDate) return;
    if (step === "saved") return;
    const stepIndex: Record<Step, number> = {
      wb: 0, cats: 1, symptoms: 1, between: 1, factors: 2, note: 3, saved: 4,
    };
    setDraft({
      date,
      wellbeing: wb ?? undefined,
      symptoms,
      sleep,
      stress,
      medsTaken,
      extraMeds,
      note,
      step: stepIndex[step],
    });
  }, [step, wb, symptoms, sleep, stress, medsTaken, extraMeds, note, date, editingDate, setDraft]);

  if (!profile || !data) return null;

  const finalize = () => {
    const log: DailyLog = {
      date,
      wellbeing: (wb ?? 3) as Wellbeing,
      symptoms,
      sleep,
      stress,
      medsTaken,
      extraMeds: extraMeds.trim() || undefined,
      note: note.trim() || undefined,
      createdAt: existing?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
    };
    saveLog(log);
    setStep("saved");
  };

  return (
    <main className="min-h-screen bg-background px-5 pb-12 pt-6">
      <div className="mx-auto w-full max-w-md">
        {step !== "saved" && (
          <header className="mb-6 flex items-center justify-between">
            <button
              onClick={() => navigate({ to: "/" })}
              className="btn-ghost-xl"
              aria-label={t("back")}
            >
              ← {t("back")}
            </button>
            <span className="text-sm text-muted-foreground">
              {new Date(date + "T12:00:00").toLocaleDateString()}
            </span>
          </header>
        )}

        {step === "wb" && (
          <section>
            <h1 className="text-center text-2xl font-bold leading-snug">
              {editingDate && editingDate !== todayKey() ? t('flow_wellbeing_date_q') : t("flow_wellbeing_q")}
              {profile.name ? `, ${profile.name}` : ""}?
            </h1>
            <div className="mt-8 grid gap-4">
              {([5, 4, 3, 2, 1] as Wellbeing[]).map((v) => (
                <button
                  key={v}
                  className="tap-card"
                  data-selected={wb === v || undefined}
                  onClick={() => {
                    setWb(v);
                    setTimeout(() => setStep("cats"), 150);
                  }}
                >
                  <span className="text-4xl">{WB_FACES[v].emoji}</span>
                  <span className="text-xl font-semibold">{t(WB_FACES[v].key)}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {step === "cats" && (
          <CategoriesView
            visited={visitedCats}
            onPick={(cat) => {
              if (cat === "none") {
                setSymptoms([]);
                setStep("factors");
              } else {
                setActiveCat(cat);
                setStep("symptoms");
              }
            }}
            onContinue={() => setStep("factors")}
            hasAny={symptoms.length > 0}
          />
        )}

        {step === "symptoms" && activeCat && (
          <CategoryView
            categoryId={activeCat}
            value={symptoms}
            onChange={setSymptoms}
            onDone={() => {
              setVisitedCats(new Set([...visitedCats, activeCat]));
              setActiveCat(null);
              setStep("between");
            }}
            onBack={() => {
              setActiveCat(null);
              setStep("cats");
            }}
          />
        )}

        {step === "between" && (
          <BetweenCats
            symptoms={symptoms}
            onAddMore={() => setStep("cats")}
            onContinue={() => setStep("factors")}
          />
        )}

        {step === "factors" && (
          <FactorsView
            sleep={sleep}
            stress={stress}
            medsTaken={medsTaken}
            extraMeds={extraMeds}
            showExtra={showExtra}
            onToggleExtra={() => setShowExtra((v) => !v)}
            onExtraChange={setExtraMeds}
            onSleep={setSleep}
            onStress={setStress}
            onMed={(id, v) => setMedsTaken({ ...medsTaken, [id]: v })}
            onContinue={() => setStep("note")}
            onBack={() => setStep("cats")}
          />
        )}

        {step === "note" && (
          <NoteView
            note={note}
            onChange={setNote}
            onSave={finalize}
            onBack={() => setStep("factors")}
          />
        )}

        {step === "saved" && <SavedView date={date} />}
      </div>
    </main>
  );
}

/* ---------- Sub-views ---------- */

function CategoriesView({
  visited,
  onPick,
  onContinue,
  hasAny,
}: {
  visited: Set<string>;
  onPick: (cat: string) => void;
  onContinue: () => void;
  hasAny: boolean;
}) {
  const { t } = useI18n();
  return (
    <section>
      <h2 className="text-center text-2xl font-bold">{t("flow_cat_q")}</h2>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            className="tap-card flex-col items-center justify-center py-6 text-center"
            data-selected={visited.has(c.id) || undefined}
            onClick={() => onPick(c.id)}
          >
            <span className="text-4xl">{c.emoji}</span>
            <span className="mt-2 text-xl font-semibold">{t(c.labelKey)}</span>
            {visited.has(c.id) && (
              <span className="text-sm text-success">✓</span>
            )}
          </button>
        ))}
        <button
          className="tap-card flex-col items-center justify-center py-6 text-center sm:col-span-2"
          onClick={() => onPick("none")}
        >
          <span className="text-4xl">✨</span>
          <span className="mt-2 text-xl font-semibold">{t("cat_none")}</span>
        </button>
      </div>
      {hasAny && (
        <button onClick={onContinue} className="btn-primary-xl mt-8">
          {t("done")} ✓
        </button>
      )}
    </section>
  );
}

function CategoryView({
  categoryId,
  value,
  onChange,
  onDone,
  onBack,
}: {
  categoryId: string;
  value: SymptomEntry[];
  onChange: (next: SymptomEntry[]) => void;
  onDone: () => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const list = symptomsByCategory(categoryId);
  const [pending, setPending] = useState<{ key: string; category: string; customLabel?: string } | null>(null);
  const [chosenIntensity, setChosenIntensity] = useState<Intensity | null>(null);
  const [showParts, setShowParts] = useState(false);
  const [writing, setWriting] = useState(false);
  const [writeText, setWriteText] = useState("");

  const has = (key: string) => value.find((v) => v.key === key);

  const chooseSymptom = (entry: { key: string; category: string; customLabel?: string }) => {
    setChosenIntensity(null);
    setPending((prev) => (prev?.key === entry.key ? null : entry));
  };

  const setIntensity = (entry: { key: string; category: string; customLabel?: string }, intensity: Intensity) => {
    const without = value.filter((v) => v.key !== entry.key);
    onChange([...without, { ...entry, intensity }]);
    setPending(null);
  };

  const cat = CATEGORIES.find((c) => c.id === categoryId);

  const pendingBox = (key: string) =>
    pending?.key === key ? (
      <div className="rounded-2xl border-2 border-border bg-card p-4">
        {pending.customLabel && (
          <p className="mb-2 text-center text-lg font-semibold">{pending.customLabel}</p>
        )}
        <p className="text-center text-lg font-semibold">{t("intensity_q")}</p>
        <div className="mt-4">
          <IntensityPicker value={chosenIntensity} onChange={setChosenIntensity} />
        </div>
        <Button
          disabled={chosenIntensity === null}
          className="btn-primary-xl mt-4 h-auto whitespace-normal"
          onClick={() => {
            if (chosenIntensity) setIntensity(pending, chosenIntensity);
          }}
        >
          ✅ {t("done")}
        </Button>
      </div>
    ) : null;

  return (
    <section>
      <h2 className="text-center text-2xl font-bold">
        {cat?.emoji} {cat ? t(cat.labelKey) : ""}
      </h2>

      <div className="mt-6 grid gap-3">
        {list.map((s) => {
          if (s.key === "body.muscle") {
            const parts = value.filter((v) => v.key.startsWith("body.muscle."));
            return (
              <div key={s.key} className="grid gap-3">
                <button
                  className="tap-card"
                  data-selected={parts.length > 0 || undefined}
                  onClick={() => setShowParts((v) => !v)}
                >
                  <span className="text-3xl">{s.emoji}</span>
                  <span className="flex-1 text-lg font-semibold">
                    {t(s.labelKey)}
                    {parts.length > 0 && (
                      <span className="text-base font-normal text-muted-foreground">
                        {" "}· {parts.length}
                      </span>
                    )}
                  </span>
                  <span className="text-xl text-muted-foreground">
                    {showParts ? "▾" : "▸"}
                  </span>
                </button>
                {showParts && (
                  <div className="grid gap-2 pl-6">
                    <p className="text-base font-semibold text-muted-foreground">
                      {t("muscle_part_q")}
                    </p>
                    {MUSCLE_PARTS.map((p) => {
                      const pkey = `body.muscle.${p.id}`;
                      const psel = has(pkey);
                      return (
                        <div key={p.id} className="grid gap-2">
                          <button
                            className="tap-card"
                            data-selected={!!psel || undefined}
                            onClick={() => chooseSymptom({ key: pkey, category: "body" })}
                          >
                            <span className="flex-1 text-lg font-semibold">{t(p.labelKey)}</span>
                            {psel && (
                              <span
                                className="text-xl"
                                style={{ color: `var(--color-intensity-${psel.intensity})` }}
                              >
                                ●
                              </span>
                            )}
                          </button>
                          {pendingBox(pkey)}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }
          const sel = has(s.key);
          return (
            <div key={s.key} className="grid gap-3">
              <button
                className="tap-card"
                data-selected={!!sel || undefined}
                onClick={() => chooseSymptom({ key: s.key, category: s.category })}
              >
                <span className="text-3xl">{s.emoji}</span>
                <span className="flex-1 text-lg font-semibold">{t(s.labelKey)}</span>
                {sel && (
                  <span
                    className="text-xl"
                    style={{ color: `var(--color-intensity-${sel.intensity})` }}
                  >
                    ●
                  </span>
                )}
              </button>
              {pendingBox(s.key)}
            </div>
          );
        })}

        {/* Custom entries already added */}
        {value
          .filter((v) => v.category === categoryId && v.customLabel)
          .map((v) => (
            <div
              key={v.key}
              className="flex items-center gap-3 rounded-2xl border-2 border-primary bg-primary-soft p-5"
            >
              <span className="text-3xl">📝</span>
              <span className="flex-1 text-lg font-semibold">{v.customLabel}</span>
              <span
                className="text-xl"
                style={{ color: `var(--color-intensity-${v.intensity})` }}
              >
                ●
              </span>
              <button
                onClick={() => onChange(value.filter((x) => x.key !== v.key))}
                aria-label={t("delete")}
                className="text-muted-foreground hover:text-destructive"
              >
                ✕
              </button>
            </div>
          ))}
      </div>

      {categoryId === 'body' && <MuscleSuggestions onAdd={(entries) => {
        const keys = new Set(entries.map((entry) => entry.key));
        onChange([...value.filter((entry) => !keys.has(entry.key)), ...entries]);
        setShowParts(true);
      }} />}

      <div className="mt-6 grid gap-3">
        <button onClick={() => setWriting(true)} className="btn-secondary-xl">
          {t("write_symptom")}
        </button>
      </div>

      {writing && (
        <div className="mt-4 rounded-2xl border-2 border-border bg-card p-4">
          <input
            autoFocus
            value={writeText}
            onChange={(e) => setWriteText(e.target.value)}
            placeholder={t("write_symptom")}
            className="w-full rounded-xl border-2 border-border bg-background px-4 py-3 text-lg focus:border-primary focus:outline-none"
          />
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button
              onClick={() => {
                setWriting(false);
                setWriteText("");
              }}
              className="btn-ghost-xl"
            >
              {t("cancel")}
            </button>
            <button
              disabled={!writeText.trim()}
              onClick={() => {
                const id = `${categoryId}.custom-${crypto.randomUUID().slice(0, 6)}`;
                chooseSymptom({ key: id, category: categoryId, customLabel: writeText.trim() });
                setWriting(false);
                setWriteText("");
              }}
              className="btn-primary-xl"
            >
              ✅ {t("saveAndAdd")}
            </button>
          </div>
        </div>
      )}

      {pending?.customLabel && <div className="mt-4">{pendingBox(pending.key)}</div>}

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <button onClick={onBack} className="btn-ghost-xl">
          ← {t("back")}
        </button>
        <button disabled={pending !== null} onClick={onDone} className="btn-primary-xl">
          {t("done")} ✓
        </button>
      </div>
    </section>
  );
}

function BetweenCats({
  symptoms,
  onAddMore,
  onContinue,
}: {
  symptoms: SymptomEntry[];
  onAddMore: () => void;
  onContinue: () => void;
}) {
  const { t } = useI18n();
  return (
    <section>
      <h2 className="text-2xl font-bold">{t("noted_so_far")}:</h2>
      <ul className="mt-4 space-y-2">
        {symptoms.length === 0 && (
          <li className="text-muted-foreground">{t("no_symptoms")}</li>
        )}
        {symptoms.map((s) => {
          const def = SYMPTOMS.find((x) => x.key === s.key);
          return (
            <li
              key={s.key}
              className="flex items-center gap-3 rounded-2xl border-2 border-border bg-card p-4"
            >
              <span className="text-2xl">{def?.emoji ?? "📝"}</span>
              <span className="flex-1 text-lg">
                {symptomLabel(s.key, s.customLabel, t)}
              </span>
              <span
                className="text-xl"
                style={{ color: `var(--color-intensity-${s.intensity})` }}
              >
                ●
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-xl font-semibold">{t("any_other_q")}</p>
      <div className="mt-4 grid gap-3">
        <button onClick={onAddMore} className="btn-secondary-xl">
          {t("yes_add_more")}
        </button>
        <button onClick={onContinue} className="btn-primary-xl">
          {t("no_continue")}
        </button>
      </div>
    </section>
  );
}

function FactorsView(props: {
  sleep?: SleepLevel;
  stress?: StressLevel;
  medsTaken: Record<string, boolean>;
  extraMeds: string;
  showExtra: boolean;
  onToggleExtra: () => void;
  onExtraChange: (v: string) => void;
  onSleep: (s: SleepLevel) => void;
  onStress: (s: StressLevel) => void;
  onMed: (id: string, v: boolean) => void;
  onContinue: () => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const { profile } = useApp();
  if (!profile) return null;

  return (
    <section className="space-y-8">
      <div>
        <h2 className="text-xl font-bold">{t("sleep_q")}</h2>
        <div className="mt-3 grid gap-3">
          {([
            { v: "low" as SleepLevel, e: "🌙", k: "sleep_low" },
            { v: "normal" as SleepLevel, e: "🌙🌙", k: "sleep_normal" },
            { v: "high" as SleepLevel, e: "🌙🌙🌙", k: "sleep_high" },
          ]).map((o) => (
            <button
              key={o.v}
              onClick={() => props.onSleep(o.v)}
              className="tap-card"
              data-selected={props.sleep === o.v || undefined}
            >
              <span className="text-2xl">{o.e}</span>
              <span className="text-lg font-semibold">{t(o.k)}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold">{t("stress_q")}</h2>
        <div className="mt-3 grid gap-3">
          {([
            { v: "calm" as StressLevel, e: "😌", k: "stress_calm" },
            { v: "normal" as StressLevel, e: "😐", k: "stress_normal" },
            { v: "stressed" as StressLevel, e: "😰", k: "stress_high" },
          ]).map((o) => (
            <button
              key={o.v}
              onClick={() => props.onStress(o.v)}
              className="tap-card"
              data-selected={props.stress === o.v || undefined}
            >
              <span className="text-2xl">{o.e}</span>
              <span className="text-lg font-semibold">{t(o.k)}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold">{t("meds_q")}</h2>
        {profile.meds.length === 0 ? (
          <p className="mt-3 text-muted-foreground">{t("no_meds_configured")}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {profile.meds.map((m) => {
              const taken = !!props.medsTaken[m.id];
              return (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border-2 border-border bg-card p-4"
                >
                  <span className="text-lg">💊 {m.name}</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => props.onMed(m.id, true)}
                      className="rounded-xl px-4 py-2 text-base font-semibold"
                      style={{
                        background: taken ? "var(--color-success)" : "var(--color-muted)",
                        color: taken ? "var(--color-success-foreground)" : "var(--color-foreground)",
                      }}
                    >
                      ✅ {t("yes")}
                    </button>
                    <button
                      onClick={() => props.onMed(m.id, false)}
                      className="rounded-xl px-4 py-2 text-base font-semibold"
                      style={{
                        background: props.medsTaken[m.id] === false ? "var(--color-destructive-soft)" : "var(--color-muted)",
                        color: "var(--color-foreground)",
                      }}
                    >
                      ❌ {t("no")}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <button onClick={props.onToggleExtra} className="btn-ghost-xl mt-4">
          {t("add_extra_med")}
        </button>
        {props.showExtra && (
          <input
            value={props.extraMeds}
            onChange={(e) => props.onExtraChange(e.target.value)}
            placeholder={t("extra_med_ph")}
            className="mt-2 w-full rounded-2xl border-2 border-border bg-card px-4 py-3 text-lg focus:border-primary focus:outline-none"
          />
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <button onClick={props.onBack} className="btn-ghost-xl">
          ← {t("back")}
        </button>
        <button onClick={props.onContinue} className="btn-primary-xl">
          {t("continue")} →
        </button>
      </div>
    </section>
  );
}

function NoteView({
  note,
  onChange,
  onSave,
  onBack,
}: {
  note: string;
  onChange: (v: string) => void;
  onSave: () => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<"choose" | "write">("choose");

  return (
    <section>
      <h2 className="text-2xl font-bold">{t("note_q")}</h2>

      {mode === "choose" && (
        <div className="mt-6 grid gap-3">
          <button onClick={() => setMode("write")} className="btn-secondary-xl">
            {t("note_write")}
          </button>
          <button onClick={onSave} className="btn-primary-xl">
            {t("note_skip")}
          </button>
        </div>
      )}

      {mode === "write" && (
        <div className="mt-6">
          <textarea
            autoFocus
            value={note}
            onChange={(e) => onChange(e.target.value)}
            placeholder={t("note_ph")}
            rows={5}
            className="w-full rounded-2xl border-2 border-border bg-card p-4 text-lg focus:border-primary focus:outline-none"
          />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <button onClick={() => setMode("choose")} className="btn-ghost-xl">
              ← {t("back")}
            </button>
            <button onClick={onSave} className="btn-primary-xl">
              ✅ {t("save")}
            </button>
          </div>
        </div>
      )}

      <button onClick={onBack} className="btn-ghost-xl mx-auto mt-6">
        ← {t("back")}
      </button>
    </section>
  );
}

function SavedView({ date }: { date: string }) {
  const { t } = useI18n();
  const { data, profile } = useApp();
  const streak = useMemo(() => (data ? computeStreak(data.logs) : 0), [data]);

  return (
    <section className="flex flex-col items-center text-center">
      <div
        className="flex h-32 w-32 items-center justify-center rounded-full text-7xl"
        style={{ background: "var(--color-success-soft)" }}
      >
        ✅
      </div>
      <h1 className="mt-6 text-3xl font-bold">
        {t("saved_title")}
        {profile?.name ? `, ${profile.name}` : ""}!
      </h1>
      {streak > 0 && (
        <p className="mt-3 text-lg text-muted-foreground">
          {t("streak_msg", { n: streak })}
        </p>
      )}
      <Link to="/" className="btn-primary-xl mt-8 max-w-sm">
        {t("back_home")}
      </Link>
      <Link
        to="/day/$date"
        params={{ date }}
        className="btn-ghost-xl mt-3"
      >
        {t("view_today")}
      </Link>
    </section>
  );
}
