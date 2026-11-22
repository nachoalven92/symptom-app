import { createFileRoute, Link } from "@tanstack/react-router";
import { useApp } from "@/lib/app-context";
import { useI18n } from "@/lib/i18n";
import { AuthGate } from "@/components/AuthGate";
import { BottomNav } from "@/components/BottomNav";
import { todayKey, computeStreak } from "@/lib/storage";
import { WB_FACES } from "@/lib/symptoms";
import logoAsset from '@/assets/symptom-logo.png.asset.json';
import { Button } from '@/components/ui/button';
import { symptomHead } from '@/lib/route-head';

export const Route = createFileRoute("/")({
  head: () => symptomHead('Inicio', 'Tu diario SYMPTOM: registra cómo te encuentras y completa los últimos siete días.'),
  component: HomeRoute,
});

function HomeRoute() {
  return (
    <AuthGate>
      <Dashboard />
    </AuthGate>
  );
}

function greetingKey(d = new Date()) {
  const h = d.getHours();
  if (h < 12) return "good_morning";
  if (h < 20) return "good_afternoon";
  return "good_evening";
}

function Dashboard() {
  const { t, lang } = useI18n();
  const { profile, data } = useApp();
  if (!profile || !data) return null;

  const today = todayKey();
  const todayLog = data.logs[today];
  const streak = computeStreak(data.logs);

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { date: todayKey(d), d };
  });

  const dateStr = new Date().toLocaleDateString(lang === "es" ? "es-ES" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const showMedsWarning = profile.meds.length === 0;

  return (
    <main className="min-h-screen bg-background pb-28">
      <div className="mx-auto w-full max-w-2xl px-5 pt-8">
        <header>
          <div className="mb-6 flex flex-col items-center gap-2">
            <img src={logoAsset.url} alt="" className="h-24 w-24 object-contain" />
            <span className="text-3xl font-bold tracking-[0.25em] text-primary">SYMPTOM</span>
          </div>
          <p className="text-base text-muted-foreground capitalize">{dateStr}</p>
          <h1 className="mt-1 text-3xl font-bold">
            {t(greetingKey())}, {profile.name || "👋"} ☀️
          </h1>
        </header>

        <section className="mt-8">
          {!todayLog ? (
            <Link to="/log" className="btn-primary-xl block py-7 text-2xl">
              {t("log_today")}
            </Link>
          ) : (
            <div className="rounded-3xl border-2 border-success bg-success-soft p-6">
              <p className="text-xl font-semibold">{t("already_logged")}</p>
              <Link
                to="/day/$date"
                params={{ date: today }}
                className="mt-3 inline-block text-lg font-semibold underline"
                style={{ color: "var(--color-success)" }}
              >
                {t("view_today")} →
              </Link>
            </div>
          )}

        </section>

        <section className="mt-8">
          <h2 className="text-base font-semibold text-muted-foreground">
            {t("last_7_days")}
            {streak > 0 && (
              <span className="ml-2 text-foreground">· 🔥 {streak}</span>
            )}
          </h2>
          <div className="mt-3 grid grid-cols-7 gap-2">
            {last7.map((d) => {
              const log = data.logs[d.date];
              const dayShort = d.d.toLocaleDateString(lang === "es" ? "es-ES" : "en-US", {
                weekday: "short",
              });
              return (
                <div key={d.date} className="flex flex-col items-center gap-1">
                  <span className="text-xs text-muted-foreground">{dayShort.slice(0, 2)}</span>
                  <Button asChild variant="ghost" className={`h-14 w-full min-w-0 rounded-full p-0 text-2xl ${log ? 'bg-primary-soft' : 'bg-muted'}`}>
                    {log ? <Link to="/day/$date" params={{ date: d.date }} aria-label={`${t('view_record')}: ${d.d.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US')}`}>
                      {WB_FACES[log.wellbeing].emoji}
                    </Link> : <Link to="/log" search={{ date: d.date }} aria-label={`${t('log_day')}: ${d.d.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US')}`}>—</Link>}
                  </Button>
                  <span className="text-xs text-muted-foreground">{d.d.getDate()}</span>
                </div>
              );
            })}
          </div>
        </section>

        {showMedsWarning && (
          <section className="mt-8 rounded-2xl border-2 border-warning bg-warning-soft p-5">
            <p className="text-lg font-medium">{t("meds_warning")}</p>
            <Link
              to="/settings"
              className="mt-3 inline-block text-lg font-semibold underline"
            >
              {t("add_now")} →
            </Link>
          </section>
        )}

        <section className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link to="/history" className="btn-secondary-xl">
            {t("see_history")}
          </Link>
          <Link to="/report" className="btn-secondary-xl">
            {t("for_doctor")}
          </Link>
        </section>
      </div>
      <BottomNav />
    </main>
  );
}
