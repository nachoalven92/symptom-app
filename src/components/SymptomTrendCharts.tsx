import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useI18n } from "@/lib/i18n";
import { symptomLabel } from "@/lib/symptoms";
import { symptomTrends } from "@/lib/symptom-trends";
import type { DailyLog } from "@/lib/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function SymptomTrendCharts({
  logs,
  dates,
}: {
  logs: Record<string, DailyLog>;
  dates: string[];
}) {
  const { t, lang } = useI18n();
  const [symptomKey, setSymptomKey] = useState("all");
  const entries = dates.flatMap((date) => logs[date]?.symptoms ?? []);
  const options = [...new Map(entries.map((entry) => [entry.key, entry])).values()];
  const points = symptomTrends(logs, dates, symptomKey === "all" ? undefined : symptomKey);
  const formatDate = (date: string) =>
    new Date(`${date}T12:00`).toLocaleDateString(lang === "es" ? "es-ES" : "en-US", {
      day: "numeric",
      month: "short",
    });
  const hasLogs = dates.some((date) => logs[date]);
  const hasIntensity = points.some((point) => point.intensity !== null);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label className="text-lg font-semibold" id="trend-symptom-label">
          {t("trend_symptom_filter")}
        </label>
        <Select value={symptomKey} onValueChange={setSymptomKey}>
          <SelectTrigger
            aria-labelledby="trend-symptom-label"
            className="h-auto min-h-14 w-full whitespace-normal text-base"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("trend_all_symptoms")}</SelectItem>
            {options.map((entry) => (
              <SelectItem key={entry.key} value={entry.key}>
                {symptomLabel(entry.key, entry.customLabel, t)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {(["count", "intensity"] as const).map((metric) => {
        const title = t(metric === "count" ? "chart_symptom_trend" : "chart_intensity_trend");
        const available = metric === "count" ? hasLogs : hasIntensity;
        return (
          <section key={metric} aria-label={title} className="min-w-0 border-t border-border pt-5">
            <h3 className="text-xl font-semibold">{title}</h3>
            <p className="mt-2 text-base text-muted-foreground">
              {t(metric === "count" ? "trend_count_unit" : "trend_intensity_unit")}
            </p>
            <div className="mt-3 rounded-xl bg-muted p-3 text-base">
              <p><strong>↔ {lang === "es" ? "Línea de abajo" : "Bottom line"}:</strong> {lang === "es" ? "Los días (de más antiguo a más reciente)" : "The days (oldest to newest)"}</p>
              <p className="mt-1"><strong>↕ {lang === "es" ? "Línea de la izquierda" : "Left line"}:</strong> {metric === "count"
                ? (lang === "es" ? "Cuántos síntomas apuntaste ese día" : "How many symptoms you logged that day")
                : (lang === "es" ? "Intensidad: 1 = poca, 2 = bastante, 3 = mucha" : "Intensity: 1 = a little, 2 = quite, 3 = a lot")}</p>
            </div>
            {available ? (
              <div className="mt-4 h-64 w-full min-w-0" role="img" aria-label={title}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={points} margin={{ top: 12, right: 16, bottom: 8, left: 0 }}>
                    <CartesianGrid stroke="var(--color-border)" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatDate}
                      minTickGap={32}
                      stroke="var(--color-muted-foreground)"
                    />
                    <YAxis
                      width={40}
                      domain={
                        metric === "intensity"
                          ? [1, 3]
                          : [0, Math.max(1, ...points.map((point) => point.count ?? 0))]
                      }
                      allowDecimals={metric === "intensity"}
                      ticks={metric === "intensity" ? [1, 2, 3] : undefined}
                      stroke="var(--color-muted-foreground)"
                    />
                    <Tooltip
                      labelFormatter={(label) => formatDate(String(label))}
                      filterNull
                      formatter={(value) => [
                        Number(value).toLocaleString(lang, { maximumFractionDigits: 2 }),
                        t(metric === "count" ? "symptoms" : "trend_average_intensity"),
                      ]}
                      contentStyle={{
                        background: "var(--color-card)",
                        color: "var(--color-foreground)",
                        borderColor: "var(--color-border)",
                      }}
                    />
                    <Line
                      dataKey={metric}
                      name={title}
                      type="linear"
                      connectNulls={false}
                      stroke={metric === "count" ? "var(--color-primary)" : "var(--color-chart-4)"}
                      strokeWidth={3}
                      dot={{ r: 3 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="mt-4 text-base text-muted-foreground">
                {t(metric === "count" ? "trend_no_logs" : "trend_no_intensity")}
              </p>
            )}
            <details className="mt-3">
              <summary className="cursor-pointer text-base font-medium text-primary">
                {t("trend_view_values")}
              </summary>
              <ul className="mt-3 space-y-2">
                {points
                  .filter((point) => point[metric] !== null)
                  .map((point) => (
                    <li
                      key={point.date}
                      className="flex justify-between gap-4 border-b border-border py-2 text-base"
                    >
                      <span>{formatDate(point.date)}</span>
                      <span className="font-semibold tabular-nums">
                        {point[metric]?.toLocaleString(lang, { maximumFractionDigits: 2 })}
                      </span>
                    </li>
                  ))}
              </ul>
            </details>
          </section>
        );
      })}
    </div>
  );
}
