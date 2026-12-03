import { Menu, RotateCcw } from "lucide-react";
import { useUndo } from "../../context/UndoContext";
import { ThemeQuickToggle } from "../ui/ThemeSwitcher";

export function Navbar({ breadcrumb, action, onOpenMobile }) {
  const { canUndo, latestUndo, undoBusy, triggerUndo } = useUndo();

  return (
    <header className="h-16 bg-[var(--pp-surface)] border-b border-[var(--pp-line)] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobile}
          className="lg:hidden p-2 -ml-2 text-[var(--pp-muted)] hover:text-[var(--pp-text)] rounded-md"
          aria-label="Open navigation"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="text-sm font-medium text-[var(--pp-muted)] truncate">
          <span className="opacity-75">PadalaPauwi</span>
          <span className="mx-2 opacity-40">/</span>
          <span className="text-[var(--pp-text)] font-semibold">{breadcrumb}</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {canUndo && (
          <button
            type="button"
            disabled={undoBusy}
            onClick={triggerUndo}
            title={latestUndo?.label ? `Undo: ${latestUndo.label}` : "Undo last action"}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--pp-primary)] bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
        )}
        <ThemeQuickToggle />
        {action}
      </div>
    </header>
  );
}
