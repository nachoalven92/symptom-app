import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { useEffect } from "react";
import appCss from "../styles.css?url";
import { I18nProvider } from "@/lib/i18n";
import { AppProvider } from "@/lib/app-context";
import { Toaster } from "sonner";
import { ReminderScheduler } from "@/components/ReminderScheduler";
import { initMobileApp } from "@/lib/mobile";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <p className="mt-4 text-lg text-muted-foreground">Página no encontrada</p>
        <Link to="/" className="btn-primary-xl mt-6 inline-flex max-w-xs">
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#3B82F6" },
      { title: "Symptom — Tu diario de síntomas" },
      {
        name: "description",
        content:
          "Symptom: registra cómo te encuentras cada día y genera informes en PDF para tu médico. Simple, claro y privado.",
      },
      { property: "og:title", content: "Symptom — Tu diario de síntomas" },
      {
        property: "og:description",
        content:
          "Registra tus síntomas cada día y lleva un informe claro a tu médico.",
      },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  useEffect(() => {
    initMobileApp();
  }, []);

  return (
    <I18nProvider>
      <AppProvider>
        <Outlet />
        <ReminderScheduler />
        <Toaster position="top-center" richColors />
      </AppProvider>
    </I18nProvider>
  );
}
