import { useState } from "react";
import { useUndo } from "../../context/UndoContext";
import { Alert } from "../ui/Alert";
import { Navbar } from "./Navbar";
import { Sidebar } from "./Sidebar";

export function AppLayout({ breadcrumb, action, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { undoBanner, clearUndoBanner } = useUndo();

  return (
    <div className="min-h-screen flex bg-[var(--pp-canvas)] text-[var(--pp-text)]">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        <Sidebar />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">
            <Sidebar onClose={() => setMobileOpen(false)} />
          </div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <Navbar
          breadcrumb={breadcrumb}
          action={action}
          onOpenMobile={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {undoBanner?.text && (
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex-1">
                <Alert type={undoBanner.type} message={undoBanner.text} />
              </div>
              <button
                type="button"
                onClick={clearUndoBanner}
                className="text-xs font-medium text-[var(--pp-muted)] hover:text-[var(--pp-text)] whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
