import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
  const { t, lang } = useI18n();
  const { loginWithGoogle } = useApp();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const hasCallback = params.has("code") || window.location.hash.includes("access_token");
    if (hasCallback) {
      setLoading(true);
      const timer = setTimeout(() => setLoading(false), 8000);
      const errDesc = params.get("error_description") || params.get("error");
      if (errDesc) {
        toast.error(errDesc);
        setLoading(false);
      }
      return () => clearTimeout(timer);
    }
    const errDesc = params.get("error_description") || params.get("error");
    if (errDesc) {
      toast.error(errDesc);
    }
  }, []);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : undefined;
      toast.error(
        msg ||
          (lang === "es"
            ? "No se pudo iniciar sesión con Google. Inténtalo de nuevo."
            : "Could not sign in with Google. Please try again.")
      );
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-10">
      <div className="w-full max-w-md text-center">
        <img src={logoAsset.url} alt="Symptom" className="mx-auto h-40 w-40 rounded-3xl shadow-md" />
        <h1 className="mt-6 text-3xl font-bold tracking-[0.2em] text-primary">SYMPTOM</h1>
        <p className="mt-3 text-lg text-muted-foreground">{t("loginTagline")}</p>

        <div className="mt-10 space-y-4">
          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            className="btn-primary-xl flex w-full items-center justify-center gap-3 disabled:opacity-70"
          >
            <svg className="h-6 w-6 shrink-0 rounded-full bg-white p-0.5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>{loading ? t("login_connecting") : t("continueWithGoogle")}</span>
          </button>

          <p className="text-sm text-muted-foreground">{t("loginCloudHint")}</p>
        </div>
      </div>
    </div>
  );
}
