import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useApp } from "@/lib/app-context";
import { useI18n } from "@/lib/i18n";
import { AuthGate } from "@/components/AuthGate";
import logoAsset from "@/assets/symptom-logo.png.asset.json";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Entrar · Symptom" },
      { name: "description", content: "Entra en Symptom, tu diario personal de síntomas." },
      { property: "og:title", content: "Entrar · Symptom" },
      { property: "og:description", content: "Entra en Symptom, tu diario personal de síntomas." },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: LoginRoute,
});

function LoginRoute() {
  return (
    <AuthGate>
      <LoginPage />
    </AuthGate>
  );
}

function LoginPage() {
  const { t } = useI18n();
  const { login } = useApp();
  const navigate = useNavigate();

  const enter = () => {
    login("local@symptom.app");
    navigate({ to: "/" });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-10">
      <div className="w-full max-w-md text-center">
        <img src={logoAsset.url} alt="Symptom" className="mx-auto h-40 w-40 rounded-3xl shadow-md" />
        <p className="mt-6 text-lg text-muted-foreground">{t("loginTagline")}</p>
        <div className="mt-10">
          <button onClick={enter} className="btn-primary-xl">
            {t("login_enter")}
          </button>
        </div>
      </div>
    </div>
  );
}
