import { Link, useLocation } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";

const items = [
  { to: "/", labelKey: "nav_home", emoji: "🏠" },
  { to: "/history", labelKey: "nav_history", emoji: "📋" },
  { to: "/report", labelKey: "nav_report", emoji: "📄" },
  { to: "/settings", labelKey: "nav_settings", emoji: "⚙️" },
] as const;

export function BottomNav() {
  const { t } = useI18n();
  const location = useLocation();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto flex max-w-2xl items-stretch justify-around">
        {items.map((it) => {
          const active =
            it.to === "/"
              ? location.pathname === "/"
              : location.pathname.startsWith(it.to);
          return (
            <li key={it.to} className="flex-1">
              <Link
                to={it.to}
                className="flex flex-col items-center justify-center gap-1 px-2 py-3 text-sm font-medium transition"
                style={{
                  color: active ? "var(--color-primary)" : "var(--color-muted-foreground)",
                  minHeight: 64,
                }}
              >
                <span aria-hidden className="text-2xl leading-none">
                  {it.emoji}
                </span>
                <span>{t(it.labelKey)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
