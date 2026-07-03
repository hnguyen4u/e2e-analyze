import { NavLink, Outlet } from "react-router-dom";
import { useTheme, type ThemePref } from "../hooks/useTheme";

const TABS = [
  { to: "/", label: "Capability" },
  { to: "/compare", label: "Spec comparison" },
];

const APPEARANCES: { value: ThemePref; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "auto", label: "Auto" },
];

export function Layout() {
  const [theme, setTheme] = useTheme();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-role-lsl text-sm font-bold text-white">
              Σ
            </div>
            <span className="text-[15px] font-semibold tracking-tight">FOM Station Analyzer</span>
          </div>
          <nav className="ml-auto flex rounded-full bg-fill p-1">
            {TABS.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end
                className={({ isActive }) =>
                  `rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-150 ease-out ${
                    isActive ? "bg-fill-2 text-ink" : "text-ink-soft hover:text-ink"
                  }`
                }
              >
                {t.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 pb-16">
        <Outlet />
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-line px-6 py-6 text-xs text-ink-soft">
        <span>
          Cpk is calculated from within-run variation (moving range). Ppk uses overall variation.
        </span>
        <div
          role="radiogroup"
          aria-label="Appearance"
          className="flex rounded-full border border-accent/50 p-0.5"
        >
          {APPEARANCES.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={theme === o.value}
              onClick={() => setTheme(o.value)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150 ease-out ${
                theme === o.value ? "bg-accent text-white" : "text-accent hover:text-accent-deep"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
}
