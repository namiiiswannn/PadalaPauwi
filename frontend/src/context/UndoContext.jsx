import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api, { onApiMutation } from "../services/api";
import { useAuth } from "./AuthContext";
import { useTheme } from "./ThemeContext";

const UndoContext = createContext(null);

export function UndoProvider({ children }) {
  const { user } = useAuth();
  const { setTheme } = useTheme();
  const [latestUndo, setLatestUndo] = useState(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const [undoTick, setUndoTick] = useState(0);
  const [undoBanner, setUndoBanner] = useState(null);

  const refreshUndo = useCallback(async () => {
    if (!user) {
      setLatestUndo(null);
      return;
    }
    try {
      const { data } = await api.get("/undo/latest");
      setLatestUndo(data.latest || null);
    } catch {
      setLatestUndo(null);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setLatestUndo(null);
      setUndoBanner(null);
      return;
    }
    refreshUndo();
  }, [user, refreshUndo]);

  useEffect(() => {
    return onApiMutation(() => {
      refreshUndo();
    });
  }, [refreshUndo]);

  useEffect(() => {
    if (!undoBanner) return;
    const t = setTimeout(() => setUndoBanner(null), 5000);
    return () => clearTimeout(t);
  }, [undoBanner]);

  const triggerUndo = useCallback(async () => {
    if (!user || undoBusy || !latestUndo) return false;
    setUndoBusy(true);
    try {
      const { data } = await api.post("/undo");
      if (data.restored_theme?.theme_mode && data.restored_theme?.theme_accent) {
        setTheme(data.restored_theme.theme_mode, data.restored_theme.theme_accent, false);
      }
      setUndoBanner({ type: "success", text: `Undone: ${data.undone}` });
      setUndoTick((n) => n + 1);
      await refreshUndo();
      return true;
    } catch (err) {
      setUndoBanner({
        type: "error",
        text: err.response?.data?.message || "Could not undo the last action.",
      });
      await refreshUndo();
      return false;
    } finally {
      setUndoBusy(false);
    }
  }, [user, undoBusy, latestUndo, refreshUndo, setTheme]);

  return (
    <UndoContext.Provider
      value={{
        latestUndo,
        canUndo: Boolean(latestUndo),
        undoBusy,
        undoTick,
        undoBanner,
        clearUndoBanner: () => setUndoBanner(null),
        refreshUndo,
        triggerUndo,
      }}
    >
      {children}
    </UndoContext.Provider>
  );
}

export function useUndo() {
  const ctx = useContext(UndoContext);
  if (!ctx) throw new Error("useUndo must be used inside UndoProvider");
  return ctx;
}
