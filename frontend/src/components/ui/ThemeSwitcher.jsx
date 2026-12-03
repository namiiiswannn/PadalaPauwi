import { Monitor, Moon, Sun } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";

const MODES = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

const ACCENTS = [
  { id: "blue", label: "Maritime Blue", swatch: "#0F4C81" },
  { id: "green", label: "Harbor Teal", swatch: "#0D9488" },
  { id: "purple", label: "Cargo Violet", swatch: "#7C3AED" },
  { id: "orange", label: "Safety Orange", swatch: "#EA580C" },
];

export function ThemeQuickToggle() {
  const { user } = useAuth();
  const { resolvedMode, toggleLightDark } = useTheme();

  return (
    <button
      type="button"
      onClick={() => toggleLightDark(Boolean(user))}
      title={resolvedMode === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      aria-label="Toggle light or dark mode"
      className="p-2 rounded-md border border-[var(--pp-line)] bg-[var(--pp-surface)] text-[var(--pp-text)] hover:bg-[var(--pp-subtle)] transition-colors"
    >
      {resolvedMode === "dark" ? (
        <Sun className="w-4 h-4 text-amber-400" />
      ) : (
        <Moon className="w-4 h-4 text-[var(--pp-primary)]" />
      )}
    </button>
  );
}

export function ThemeSwitcher() {
  const { user } = useAuth();
  const { mode, accent, setTheme } = useTheme();

  return (
    <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-6 space-y-6 max-w-2xl">
      <div>
        <h2 className="text-sm font-semibold text-[var(--pp-primary)]">Theme Mode</h2>
        <p className="text-xs text-[var(--pp-muted)] mt-0.5">
          Choose Light, Dark, or automatically follow your device preference.
        </p>
        <div className="grid grid-cols-3 gap-3 mt-3">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setTheme(m.id, accent, Boolean(user))}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[var(--pp-accent)] text-white border-[var(--pp-accent)]"
                    : "bg-[var(--pp-input-bg)] text-[var(--pp-text)] border-[var(--pp-line)] hover:bg-[var(--pp-subtle)]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-5 border-t border-[var(--pp-line)]">
        <h2 className="text-sm font-semibold text-[var(--pp-primary)]">Accent Color</h2>
        <p className="text-xs text-[var(--pp-muted)] mt-0.5">
          Updates buttons, chart bars, and active highlights across all portals.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
          {ACCENTS.map((a) => {
            const active = accent === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setTheme(mode, a.id, Boolean(user))}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md border text-xs font-semibold transition-colors ${
                  active
                    ? "border-[var(--pp-accent)] bg-[var(--pp-primary-soft)] text-[var(--pp-primary)]"
                    : "border-[var(--pp-line)] bg-[var(--pp-input-bg)] text-[var(--pp-text)] hover:bg-[var(--pp-subtle)]"
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                  style={{ backgroundColor: a.swatch }}
                />
                <span className="truncate">{a.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
