import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { AuthGate } from "@/components/AuthGate";
import { BottomNav } from "@/components/BottomNav";
import { useApp } from "@/lib/app-context";
import { useI18n } from "@/lib/i18n";
import { dateRange, lastNDates, logsInRange, topSymptoms, trendLabel, sleepNum, stressNum } from "@/lib/analytics";
import { SYMPTOMS, WB_FACES } from "@/lib/symptoms";
import { todayKey } from "@/lib/storage";
import { symptomTrends } from "@/lib/symptom-trends";
import { symptomHead } from '@/lib/route-head';
import logoAsset from '@/assets/symptom-logo.png.asset.json';
import { sharePdfNative } from "@/lib/mobile";

async function loadLogo(): Promise<string | null> {
  try {
    const blob = await (await fetch(logoAsset.url)).blob();
    return await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = () => res(null); r.readAsDataURL(blob); });
  } catch { return null; }
}

export const Route = createFileRoute("/report")({
  head: () => symptomHead('Informe para el médico', 'Prepara y descarga tu informe personal de síntomas con SYMPTOM.'),
  component: ReportRoute,
});

function ReportRoute() {
  return (
    <AuthGate>
      <Report />
    </AuthGate>
  );
}

type RangeKind = "15" | "30" | "60" | "90" | "custom";

function Report() {
  const { t, lang } = useI18n();
  const { data, profile } = useApp();
  const navigate = useNavigate();
  const [range, setRange] = useState<RangeKind>("15");
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return todayKey(d);
  });
  const [to, setTo] = useState(() => todayKey());
  const [preview, setPreview] = useState(false);

  if (!data || !profile) return null;

  const dates = useMemo(() => {
    if (range === "custom") {
      return dateRange(new Date(from + "T12:00"), new Date(to + "T12:00"));
    }
    return lastNDates(parseInt(range, 10));
  }, [range, from, to]);

  const logs = logsInRange(data.logs, dates);
  const syms = topSymptoms(logs, t);
  const trend = trendLabel(logs);

  const periodLabel =
    dates.length > 0
      ? `${new Date(dates[0] + "T12:00").toLocaleDateString(lang === "es" ? "es-ES" : "en-US")} – ${new Date(
          dates[dates.length - 1] + "T12:00"
        ).toLocaleDateString(lang === "es" ? "es-ES" : "en-US")}`
      : "";

  const generatePdf = async (): Promise<jsPDF> => {
    const logo = await loadLogo();
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const margin = 40;
    let y = margin;

    // Header
    if (logo) {
      try { doc.addImage(logo, "PNG", pageW / 2 - 24, y, 48, 48); } catch { /* skip logo */ }
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(20, 150, 160);
    doc.setCharSpace(4);
    doc.text("SYMPTOM", pageW / 2, y + 68, { align: "center" });
    doc.setCharSpace(0);
    doc.setTextColor(20);
    doc.setFontSize(15);
    doc.text(t("pdf_title"), pageW / 2, y + 90, { align: "center" });
    doc.setDrawColor(220);
    doc.line(margin, y + 102, pageW - margin, y + 102);
    y += 120;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(60);
    doc.text(`${t("pdf_patient")}: ${profile.name || ""}`, margin, y); y += 16;
    doc.text(`${t("pdf_period")}: ${periodLabel}`, margin, y); y += 16;
    doc.text(`${t("pdf_days_logged")}: ${logs.length} / ${dates.length}`, margin, y); y += 16;
    doc.text(`${t("pdf_generated")}: ${new Date().toLocaleDateString(lang === "es" ? "es-ES" : "en-US")}`, margin, y);
    y += 24;

    // Block 1: Wellbeing trend (gray line)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(20);
    doc.text(t("pdf_block_wb"), margin, y); y += 14;

    const chartW = pageW - margin * 2;
    const chartH = 70;
    doc.setDrawColor(200);
    doc.line(margin, y + chartH, margin + chartW, y + chartH);
    const stepX = chartW / Math.max(1, dates.length - 1);
    doc.setDrawColor(80);
    doc.setLineWidth(1.2);
    let prev: { x: number; y: number } | null = null;
    dates.forEach((d, i) => {
      const log = data.logs[d];
      if (!log) {
        prev = null;
        return;
      }
      const px = margin + i * stepX;
      const py = y + chartH - ((log.wellbeing - 1) / 4) * chartH;
      if (prev) doc.line(prev.x, prev.y, px, py);
      prev = { x: px, y: py };
    });
    y += chartH + 14;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(80);
    const trendText = trend === "improving" ? t("phrase_wb_improving") : trend === "worse" ? t("phrase_wb_worse") : t("phrase_wb_stable");
    const split = doc.splitTextToSize(trendText, chartW);
    doc.text(split, margin, y); y += split.length * 13 + 10;

    // Charts: symptom count (bars) and mean intensity (line), with axis legends
    const es = lang === "es";
    const tr = symptomTrends(data.logs, dates);
    const fmt = (d: string) => new Date(d + "T12:00").toLocaleDateString(es ? "es-ES" : "en-US", { day: "numeric", month: "numeric" });
    const drawChart = (title: string, yLabel: string, maxY: number, ticks: { v: number; l: string }[], kind: "bar" | "line", vals: (number | null)[], color: [number, number, number]) => {
      const h = 110, left = margin + 70, w = pageW - margin - left;
      if (y + h + 70 > 790) { doc.addPage(); y = margin; }
      doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(20);
      doc.text(title, margin, y); y += 14;
      const top = y, base = y + h;
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(110);
      doc.setLineWidth(0.5);
      ticks.forEach((tk) => {
        const ty = base - (tk.v / maxY) * h;
        doc.setDrawColor(230); doc.line(left, ty, left + w, ty);
        doc.text(tk.l, left - 4, ty + 3, { align: "right" });
      });
      doc.setDrawColor(120); doc.line(left, top, left, base); doc.line(left, base, left + w, base);
      const n = Math.max(1, vals.length); const slot = w / n;
      doc.setDrawColor(...color); doc.setFillColor(...color); doc.setLineWidth(1.5);
      let pr: { x: number; y: number } | null = null;
      vals.forEach((v, i) => {
        const cx = left + slot * (i + 0.5);
        if (v == null) { pr = null; return; }
        const vy = base - (v / maxY) * h;
        if (kind === "bar") { if (v > 0) doc.rect(cx - slot * 0.35, vy, slot * 0.7, base - vy, "F"); }
        else { if (pr) doc.line(pr.x, pr.y, cx, vy); doc.circle(cx, vy, 2, "F"); pr = { x: cx, y: vy }; }
      });
      doc.setTextColor(110);
      const every = Math.ceil(vals.length / 8);
      dates.forEach((d, i) => { if (i % every === 0 || i === dates.length - 1) doc.text(fmt(d), left + slot * (i + 0.5), base + 10, { align: "center" }); });
      doc.setFontSize(9); doc.setTextColor(60);
      doc.text(yLabel, margin, top + h / 2, { maxWidth: 62 });
      y = base + 24;
      doc.text(es ? `Eje horizontal: días del periodo. Eje vertical: ${yLabel.toLowerCase()}. Días sin registro quedan en blanco.` : `Horizontal axis: days in the period. Vertical axis: ${yLabel.toLowerCase()}. Days without a log are left blank.`, margin, y, { maxWidth: pageW - margin * 2 });
      y += 24;
    };
    const maxC = Math.max(1, ...tr.map((p) => p.count ?? 0));
    drawChart(es ? "Número de síntomas por día" : "Symptoms per day", es ? "Nº de síntomas" : "No. of symptoms", maxC,
      Array.from({ length: maxC + 1 }, (_, i) => ({ v: i, l: String(i) })).filter((_, i, a) => a.length <= 6 || i % Math.ceil(a.length / 5) === 0),
      "bar", tr.map((p) => p.count), [20, 150, 160]);
    drawChart(es ? "Intensidad media por día" : "Average intensity per day", es ? "Intensidad" : "Intensity", 3,
      [{ v: 1, l: t("int_low") }, { v: 2, l: t("int_mid") }, { v: 3, l: t("int_high") }],
      "line", tr.map((p) => p.intensity), [220, 100, 60]);
    if (y > 700) { doc.addPage(); y = margin; }

    // Block 2: Symptom table
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(20);
    doc.text(t("pdf_block_symptoms"), margin, y); y += 6;

    const trendArrow = (s: "up" | "down" | "flat") => (lang === "es" ? (s === "up" ? "Sube" : s === "down" ? "Baja" : "Estable") : (s === "up" ? "Rising" : s === "down" ? "Falling" : "Stable"));
    const intLabel = (n: number) => (n < 1.67 ? t("int_low") : n < 2.34 ? t("int_mid") : t("int_high"));

    autoTable(doc, {
      startY: y + 4,
      margin: { left: margin, right: margin },
      head: [[t("pdf_col_symptom"), t("pdf_col_days"), t("pdf_col_avg"), t("pdf_col_trend")]],
      body: syms.length
          ? syms.map((s) => {
            const label = s.label;
            return [label, String(s.days), intLabel(s.avgIntensity), trendArrow(s.trend)];
          })
        : [["—", "—", "—", "—"]],
      styles: { font: "helvetica", fontSize: 10, cellPadding: 5 },
      headStyles: { fillColor: [59, 130, 246], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });
    type DocWithAT = jsPDF & { lastAutoTable?: { finalY: number } };
    y = ((doc as DocWithAT).lastAutoTable?.finalY ?? y) + 18;

    // Block 3: Factors
    if (y > 720) { doc.addPage(); y = margin; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(t("pdf_block_factors"), margin, y); y += 16;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(60);

    const sleepVals = logs.map((l) => sleepNum(l.sleep)).filter((v) => v != null) as number[];
    const lowSleepNights = sleepVals.filter((v) => v === 1).length;
    doc.text(`${t("sleep")}: ${lowSleepNights} ${lang === "es" ? "noches con poco sueño" : "nights with little sleep"}.`, margin, y); y += 14;
    const highStress = logs.map((l) => stressNum(l.stress)).filter((v) => v === 3).length;
    doc.text(`${t("stress")}: ${highStress} ${lang === "es" ? "días con estrés alto" : "days with high stress"}.`, margin, y); y += 14;

    if (profile.meds.length > 0) {
      profile.meds.forEach((m) => {
        const taken = logs.filter((l) => l.medsTaken[m.id]).length;
        const pct = logs.length ? Math.round((taken / logs.length) * 100) : 0;
        doc.text(`${t("meds")} – ${m.name}: ${pct}% ${lang === "es" ? "cumplimiento" : "adherence"} (${taken}/${logs.length})`, margin, y);
        y += 14;
      });
    }
    const split2 = doc.splitTextToSize(`${t("phrase_sleep_wb")} ${t("phrase_stress_sym")}`, pageW - margin * 2);
    doc.text(split2, margin, y); y += split2.length * 13 + 14;

    // Block 4: Notes
    if (y > 720) { doc.addPage(); y = margin; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(20);
    doc.text(t("pdf_block_notes"), margin, y); y += 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(60);
    const notes = logs.filter((l) => l.note).sort((a, b) => a.date.localeCompare(b.date));
    if (notes.length === 0) {
      doc.text("—", margin, y); y += 14;
    } else {
      notes.forEach((n) => {
        if (y > 760) { doc.addPage(); y = margin; }
        const dateStr = new Date(n.date + "T12:00").toLocaleDateString(lang === "es" ? "es-ES" : "en-US");
        const txt = doc.splitTextToSize(`${dateStr}: "${n.note}"`, pageW - margin * 2);
        doc.text(txt, margin, y); y += txt.length * 13 + 4;
      });
    }

    // Footer on each page
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(140);
      doc.text(t("pdf_footer_brand"), margin, doc.internal.pageSize.getHeight() - 24);
      const dis = doc.splitTextToSize(t("pdf_footer_disclaimer"), pageW - margin * 2);
      doc.text(dis, margin, doc.internal.pageSize.getHeight() - 14);
      doc.text(`${t("pdf_page")} ${i}/${pageCount}`, pageW - margin, doc.internal.pageSize.getHeight() - 14, { align: "right" });
    }
    return doc;
  };

  const filename = `symptom-${profile.name || "informe"}-${todayKey()}.pdf`;

  const download = async () => {
    const doc = await generatePdf();
    const blob = doc.output("blob");
    const nativeDone = await sharePdfNative(blob, filename, t("pdf_title"));
    if (nativeDone) return;
    doc.save(filename);
  };

  const share = async () => {
    const doc = await generatePdf();
    const blob = doc.output("blob");
    const nativeDone = await sharePdfNative(blob, filename, t("pdf_title"));
    if (nativeDone) return;
    const file = new File([blob], filename, { type: "application/pdf" });
    const nav = navigator as Navigator & { share?: (d: { files?: File[]; title?: string }) => Promise<void>; canShare?: (d: { files: File[] }) => boolean };
    if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: t("pdf_title") });
        return;
      } catch { /* user cancelled */ }
    }
    doc.save(filename);
  };

  return (
    <main className="min-h-screen bg-background pb-28">
      <div className="mx-auto w-full max-w-2xl px-5 pt-8">
        <h1 className="text-2xl font-bold">{t("report_title")}</h1>

        {!preview ? (
          <div className="mt-6 space-y-3">
            {([
              { v: "15" as RangeKind, k: "range_15", days: 15 },
              { v: "30" as RangeKind, k: "range_30", days: 30 },
              { v: "60" as RangeKind, k: "range_60", days: 60 },
              { v: "90" as RangeKind, k: "Últimos 90 días", days: 90 },
              { v: "custom" as RangeKind, k: "range_custom", days: 0 },
            ]).map((o) => {
              return (
                <button
                  key={o.v}
                  onClick={() => setRange(o.v)}
                  className="tap-card"
                  data-selected={range === o.v || undefined}
                >
                  <span className="text-2xl">📅</span>
                  <span className="text-lg font-semibold">{o.k.startsWith("range_") ? t(o.k) : o.k}</span>
                </button>
              );
            })}
            {range === "custom" && (
              <div className="rounded-2xl border-2 border-border bg-card p-4">
                <label className="block text-sm font-semibold">{t("date_from")}</label>
                <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
                  className="mt-1 w-full rounded-xl border-2 border-border px-4 py-3 text-lg" />
                <label className="mt-3 block text-sm font-semibold">{t("date_to")}</label>
                <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
                  className="mt-1 w-full rounded-xl border-2 border-border px-4 py-3 text-lg" />
                <p className="mt-3 text-sm text-muted-foreground">
                  {dates.length} {t("days_selected")}
                </p>
              </div>
            )}

            <button onClick={() => setPreview(true)} className="btn-primary-xl mt-4">
              {t("preview_report")}
            </button>
            <Link to="/" className="btn-ghost-xl mx-auto">← {t("back")}</Link>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border-2 border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">{t("pdf_period")}</p>
              <p className="text-lg font-semibold">{periodLabel}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {t("pdf_days_logged")}: <strong>{logs.length}/{dates.length}</strong>
              </p>
            </div>

            <div className="rounded-2xl border-2 border-border bg-card p-5">
              <h3 className="text-base font-bold">{t("pdf_block_wb")}</h3>
              <div className="mt-3 flex h-20 items-end gap-1">
                {dates.map((d, i) => {
                  const log = data.logs[d];
                  return (
                    <div
                      key={i}
                      className="flex-1 rounded-t"
                      style={{
                        height: log ? `${(log.wellbeing / 5) * 100}%` : "4%",
                        background: log ? "var(--color-primary)" : "var(--color-muted)",
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border-2 border-border bg-card p-5">
              <h3 className="text-base font-bold">{t("pdf_block_symptoms")}</h3>
              {syms.length === 0 ? (
                <p className="mt-2 text-muted-foreground">—</p>
              ) : (
                <ul className="mt-3 space-y-1 text-sm">
                  {syms.slice(0, 6).map((s) => {
                    const def = SYMPTOMS.find((x) => x.key === s.key);
                    return (
                      <li key={s.key} className="flex justify-between">
                        <span>{def?.emoji ?? "📝"} {s.label}</span>
                        <span className="tabular-nums">{s.days}d</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button onClick={download} className="btn-primary-xl">{t("download_pdf")}</button>
              <button onClick={share} className="btn-secondary-xl">{t("share")}</button>
            </div>
            <button onClick={() => setPreview(false)} className="btn-ghost-xl mx-auto">← {t("back")}</button>
          </div>
        )}
      </div>
      <BottomNav />
    </main>
  );
}
// Silence unused (kept for clarity in mapping wb faces in PDF if extended)
void WB_FACES;
