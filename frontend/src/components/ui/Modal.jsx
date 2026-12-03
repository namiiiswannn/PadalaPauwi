import { X } from "lucide-react";

export function Modal({ open, title, subtitle, onClose, maxWidth = "max-w-lg", children }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div
        className={`bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg w-full ${maxWidth} max-h-[90vh] overflow-y-auto p-6 shadow-lg`}
      >
        <div className="flex items-start justify-between mb-4 pb-3 border-b border-[var(--pp-line)]">
          <div>
            <h2 className="text-lg font-bold text-[var(--pp-primary)] font-display">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--pp-muted)] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[var(--pp-muted)] hover:text-[var(--pp-text)] rounded"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
