import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { BottomNav } from "@/components/BottomNav";
import { useApp } from "@/lib/app-context";
import { useI18n } from "@/lib/i18n";
import { todayKey, computeStreak } from "@/lib/storage";
import { WB_FACES, symptomLabel } from "@/lib/symptoms";
import { symptomHead } from "@/lib/route-head";
import { SymptomTrendCharts } from "@/components/SymptomTrendCharts";
import {
  avgWellbeing,
  bestDay,
  lastNDates,
  logsInRange,
  sleepNum,
  stressNum,
  topSymptoms,
  trendLabel,
  wellbeingTrend,
} from "@/lib/analytics";
void avgWellbeing;

export const Route = createFileRoute("/history")({
  head: () =>
    symptomHead(
      "Historial",
      "Consulta el calendario, los gráficos y tus registros diarios en SYMPTOM.",
    ),
  component: HistoryRoute,
});

function HistoryRoute() {
  return (
    <AuthGate>
      <History />
    </AuthGate>
  );
}

type Tab = "calendar" | "charts";

function History() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("calendar");

  return (
    <main className="min-h-screen bg-background pb-28">
      <div className="mx-auto w-full max-w-2xl px-5 pt-8">
        <h1 className="text-2xl font-bold">{t("nav_history")}</h1>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
          {(["calendar", "charts"] as Tab[]).map((x) => (
            <button
              key={x}
              onClick={() => setTab(x)}
              className="rounded-xl py-3 text-base font-semibold transition"
              style={{
                background: tab === x ? "var(--color-card)" : "transparent",
                color: tab === x ? "var(--color-primary)" : "var(--color-muted-foreground)",
                boxShadow: tab === x ? "0 1px 2px rgb(0 0 0 / .06)" : "none",
              }}
            >
              {t(`hist_${x}`)}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {tab === "calendar" && <CalendarTab />}
          {tab === "charts" && <ChartsTab />}
        </div>
      </div>
      <BottomNav />
    </main>
  );
}

/* -------- Calendar -------- */
function CalendarTab() {
  const { t, lang } = useI18n();
  const { data } = useApp();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });
  if (!data) return null;

  const monthLabel = cursor.toLocaleDateString(lang === "es" ? "es-ES" : "en-US", {
    month: "long",
    year: "numeric",
  });
  const firstWeekday = (cursor.getDay() + 6) % 7; // Mon=0
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();

  const weekdayLabels =
    lang === "es" ? ["L", "M", "X", "J", "V", "S", "D"] : ["M", "T", "W", "T", "F", "S", "S"];

  return (
    <section>
      <div className="flex items-center justify-between">
        <button
          onClick={() => {
            const d = new Date(cursor);
            d.setMonth(d.getMonth() - 1);
            setCursor(d);
          }}
          className="rounded-xl px-4 py-2 text-xl"
          style={{ minHeight: 48 }}
          aria-label="prev"
        >
          ◀
        </button>
        <h2 className="text-xl font-semibold capitalize">{monthLabel}</h2>
        <button
          onClick={() => {
            const d = new Date(cursor);
            d.setMonth(d.getMonth() + 1);
            setCursor(d);
          }}
          className="rounded-xl px-4 py-2 text-xl"
          style={{ minHeight: 48 }}
          aria-label="next"
        >
          ▶
        </button>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground">
        {weekdayLabels.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1">
        {Array.from({ length: firstWeekday }).map((_, i) => (
          <div key={`x${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1;
          const d = new Date(cursor.getFullYear(), cursor.getMonth(), day);
          const k = todayKey(d);
          const log = data.logs[k];
          const isToday = k === todayKey();
          return (
            <Link
              key={k}
              to="/day/$date"
              params={{ date: k }}
              className="flex aspect-square flex-col items-center justify-center rounded-xl border text-base transition"
              style={{
                borderColor: isToday ? "var(--color-primary)" : "var(--color-border)",
                background: log ? "var(--color-primary-soft)" : "var(--color-card)",
              }}
            >
              <span className="text-xs text-muted-foreground">{day}</span>
              <span className="text-2xl leading-none">
                {log ? (
                  WB_FACES[log.wellbeing].emoji
                ) : (
                  <span className="text-muted-foreground">─</span>
                )}
              </span>
            </Link>
          );
        })}
      </div>

      <div className="mt-6 rounded-2xl border-2 border-border bg-card p-4">
        <p className="text-sm font-semibold text-muted-foreground">{t("legend")}</p>
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          {[5, 4, 3, 2, 1].map((v) => (
            <span key={v} className="flex items-center gap-1">
              <span className="text-xl">{WB_FACES[v as keyof typeof WB_FACES].emoji}</span>
              {t(`wb_${v}`)}
            </span>
          ))}
          <span className="flex items-center gap-1 text-muted-foreground">─ {t("no_record")}</span>
        </div>
      </div>
    </section>
  );
}

/* -------- Charts -------- */
function ChartsTab() {
  const { t, lang } = useI18n();
  const { data } = useApp();
  const dates30 = useMemo(() => lastNDates(30), []);
  if (!data) return null;

  const logs30 = logsInRange(data.logs, dates30);
  const topSyms = topSymptoms(logs30, t).slice(0, 5);
  const wb = wellbeingTrend(data.logs, dates30);
  const distinctSym = new Set(logs30.flatMap((l) => l.symptoms.map((s) => s.key))).size;
  const best = bestDay(logs30);
  const streak = computeStreak(data.logs);
  const trend = trendLabel(logs30);
  const es = lang === "es";

  // Sleep vs WB pairs
  const sleepWbPairs = wb.map((p) => {
    const log = data.logs[p.date];
    return { date: p.date, sleep: sleepNum(log?.sleep), wb: p.wellbeing };
  });

  // Stress vs # symptoms
  const stressSymPairs = wb.map((p) => {
    const log = data.logs[p.date];
    return { date: p.date, stress: stressNum(log?.stress), sym: log ? log.symptoms.length : null };
  });

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-2 gap-3">
        <Stat label={t("days_logged")} value={`${logs30.length}/30`} />
        <Stat label={t("distinct_symptoms")} value={String(distinctSym)} />
        <Stat
          label={t("best_day")}
          value={
            best
              ? `${WB_FACES[best.wellbeing].emoji} ${new Date(
                  best.date + "T12:00",
                ).toLocaleDateString(lang === "es" ? "es-ES" : "en-US", {
                  day: "numeric",
                  month: "short",
                })}`
              : "—"
          }
        />
        <Stat label={t("current_streak")} value={`${streak} 🔥`} />
      </div>

      <SymptomTrendCharts logs={data.logs} dates={dates30} />

      <ChartCard title={t("chart_wellbeing")} legend={{ x: es ? "Los días (de más antiguo a más reciente)" : "The days (oldest to newest)", y: es ? "Cómo te encontraste: 1 = fatal, 5 = muy bien" : "How you felt: 1 = awful, 5 = very well" }}>
        <LineChart
          data={wb.map((p) => ({ x: p.date, y: p.wellbeing }))}
          yMin={1}
          yMax={5}
          color="var(--color-primary)"
        />
        <p className="mt-3 text-sm text-muted-foreground">
          {trend === "improving"
            ? t("phrase_wb_improving")
            : trend === "worse"
              ? t("phrase_wb_worse")
              : t("phrase_wb_stable")}
        </p>
      </ChartCard>

      <ChartCard title={t("chart_top_symptoms")} legend={{ x: es ? "Número de días que tuviste ese síntoma" : "Number of days with that symptom", y: es ? "Cada síntoma" : "Each symptom" }}>
        {topSyms.length === 0 ? (
          <p className="text-muted-foreground">—</p>
        ) : (
          <ul className="space-y-3">
            {topSyms.map((s) => {
              const max = topSyms[0].days;
              const w = (s.days / max) * 100;
              return (
                <li key={s.key} className="flex items-center gap-3">
                  <span className="w-44 truncate text-base">
                    {s.emoji} {s.label}
                  </span>
                  <div
                    className="relative flex-1 overflow-hidden rounded-full bg-muted"
                    style={{ height: 16 }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${w}%`, background: "var(--color-primary)" }}
                    />
                  </div>
                  <span className="w-10 text-right text-sm font-semibold tabular-nums">
                    {s.days}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </ChartCard>

      <ChartCard title={t("chart_sleep_wb")} legend={{ x: es ? "Los días (de más antiguo a más reciente)" : "The days (oldest to newest)", y: es ? "Sueño (1 poco – 3 mucho) y bienestar (1 fatal – 5 muy bien)" : "Sleep (1 little – 3 a lot) and wellbeing (1 awful – 5 very well)" }}>
        <DualLineChart
          a={sleepWbPairs.map((p) => ({ x: p.date, y: p.sleep }))}
          b={sleepWbPairs.map((p) => ({ x: p.date, y: p.wb }))}
          colorA="var(--color-chart-2)"
          colorB="var(--color-primary)"
          yMin={1}
          yMax={5}
        />
        <p className="mt-3 text-sm text-muted-foreground">{t("phrase_sleep_wb")}</p>
      </ChartCard>

      <ChartCard title={t("chart_stress_sym")} legend={{ x: es ? "Los días (de más antiguo a más reciente)" : "The days (oldest to newest)", y: es ? "Estrés (1 tranquilo – 3 estresado) y número de síntomas" : "Stress (1 calm – 3 stressed) and number of symptoms" }}>
        <DualLineChart
          a={stressSymPairs.map((p) => ({ x: p.date, y: p.stress }))}
          b={stressSymPairs.map((p) => ({ x: p.date, y: p.sym }))}
          colorA="var(--color-chart-4)"
          colorB="var(--color-primary)"
          yMin={0}
          yMax={Math.max(5, ...stressSymPairs.map((p) => p.sym ?? 0))}
        />
        <p className="mt-3 text-sm text-muted-foreground">{t("phrase_stress_sym")}</p>
      </ChartCard>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border-2 border-border bg-card p-4">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}

export function AxisLegend({ x, y }: { x: string; y: string }) {
  const { lang } = useI18n();
  const es = lang === "es";
  return (
    <div className="mt-3 rounded-xl bg-muted p-3 text-base">
      <p><strong>↔ {es ? "Línea de abajo" : "Bottom line"}:</strong> {x}</p>
      <p className="mt-1"><strong>↕ {es ? "Línea de la izquierda" : "Left line"}:</strong> {y}</p>
    </div>
  );
}

function ChartCard({ title, children, legend }: { title: string; children: React.ReactNode; legend?: { x: string; y: string } }) {
  return (
    <div className="rounded-2xl border-2 border-border bg-card p-5">
      <h3 className="text-lg font-bold">{title}</h3>
      {legend && <AxisLegend {...legend} />}
      <div className="mt-4">{children}</div>
    </div>
  );
}

/* Lightweight SVG line chart (no recharts needed) */
function LineChart({
  data,
  yMin,
  yMax,
  color,
  height = 140,
}: {
  data: { x: string; y: number | null }[];
  yMin: number;
  yMax: number;
  color: string;
  height?: number;
}) {
  const w = 320;
  const h = height;
  const pad = 8;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;
  const stepX = innerW / Math.max(1, data.length - 1);
  const yScale = (y: number) => pad + innerH - ((y - yMin) / (yMax - yMin)) * innerH;

  const segments: { x1: number; y1: number; x2: number; y2: number }[] = [];
  let prev: { x: number; y: number } | null = null;
  data.forEach((p, i) => {
    if (p.y == null) {
      prev = null;
      return;
    }
    const x = pad + i * stepX;
    const y = yScale(p.y);
    if (prev) segments.push({ x1: prev.x, y1: prev.y, x2: x, y2: y });
    prev = { x, y };
  });

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="chart">
      {/* baseline */}
      <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="var(--color-border)" />
      {segments.map((s, i) => (
        <line key={i} {...s} stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      ))}
      {data.map((p, i) =>
        p.y == null ? null : (
          <circle key={i} cx={pad + i * stepX} cy={yScale(p.y)} r={2.5} fill={color} />
        ),
      )}
    </svg>
  );
}

function DualLineChart({
  a,
  b,
  colorA,
  colorB,
  yMin,
  yMax,
}: {
  a: { x: string; y: number | null }[];
  b: { x: string; y: number | null }[];
  colorA: string;
  colorB: string;
  yMin: number;
  yMax: number;
}) {
  return (
    <div className="space-y-2">
      <LineChart data={a} yMin={yMin} yMax={yMax} color={colorA} height={80} />
      <LineChart data={b} yMin={yMin} yMax={yMax} color={colorB} height={80} />
    </div>
  );
}

/* -------- List -------- */
function ListTab() {
  const { t, lang } = useI18n();
  const { data, profile } = useApp();
  if (!data || !profile) return null;
  const maxDays = 90;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - maxDays);
  const cutoffKey = todayKey(cutoff);
  const sorted = Object.values(data.logs)
    .filter((l) => l.date >= cutoffKey)
    .sort((a, b) => b.date.localeCompare(a.date));

  if (sorted.length === 0) {
    return <p className="text-muted-foreground">—</p>;
  }
  return (
    <ul className="space-y-3">
      {sorted.map((log) => {
        const dateStr = new Date(log.date + "T12:00").toLocaleDateString(
          lang === "es" ? "es-ES" : "en-US",
          { weekday: "long", day: "numeric", month: "long" },
        );
        const top = log.symptoms.slice(0, 3).map((s) => symptomLabel(s.key, s.customLabel, t));
        return (
          <li key={log.date}>
            <Link
              to="/day/$date"
              params={{ date: log.date }}
              className="flex items-center gap-4 rounded-2xl border-2 border-border bg-card p-4 transition active:scale-[0.99]"
            >
              <span className="text-4xl">{WB_FACES[log.wellbeing].emoji}</span>
              <div className="flex-1">
                <p className="text-base font-semibold capitalize">{dateStr}</p>
                <p className="text-sm text-muted-foreground">
                  {top.length ? top.join(", ") : t("no_symptoms")}
                </p>
              </div>
              <span className="text-muted-foreground">›</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

void ListTab;
