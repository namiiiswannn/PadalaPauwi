import { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api";

const STORAGE_KEY = "pp_theme";

function readStoredTheme() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { mode: "light", accent: "blue" };
    const parsed = JSON.parse(raw);
    const mode = ["light", "dark", "system"].includes(parsed.mode)
      ? parsed.mode
      : "light";
    const accent = ["blue", "green", "purple", "orange"].includes(parsed.accent)
      ? parsed.accent
      : "blue";
    return { mode, accent };
  } catch {
    return { mode: "light", accent: "blue" };
  }
}

function resolveMode(mode) {
  if (mode !== "system") return mode;
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

function applyThemeToDocument(mode, accent) {
  const resolved = resolveMode(mode);
  const root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.setAttribute("data-accent", accent);
  if (resolved === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  return resolved;
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const initial = readStoredTheme();
  const [mode, setMode] = useState(initial.mode);
  const [accent, setAccent] = useState(initial.accent);
  const [resolvedMode, setResolvedMode] = useState(() =>
    applyThemeToDocument(initial.mode, initial.accent)
  );

  useEffect(() => {
    setResolvedMode(applyThemeToDocument(mode, accent));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode, accent }));
    } catch {}
  }, [mode, accent]);

  useEffect(() => {
    if (mode !== "system" || typeof window === "undefined" || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => setResolvedMode(applyThemeToDocument("system", accent));
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [mode, accent]);

  const setTheme = async (nextMode, nextAccent, syncServer = false) => {
    setMode(nextMode);
    setAccent(nextAccent);
    if (syncServer) {
      try {
        await api.patch("/auth/me/theme", {
          theme_mode: nextMode,
          theme_accent: nextAccent,
        });
      } catch {}
    }
  };

  const toggleLightDark = (syncServer = false) => {
    const next = resolvedMode === "dark" ? "light" : "dark";
    setTheme(next, accent, syncServer);
  };

  return (
    <ThemeContext.Provider
      value={{ mode, accent, resolvedMode, setTheme, toggleLightDark }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
