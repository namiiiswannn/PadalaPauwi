import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pagination({ page, limit, total, onPageChange, onLimitChange }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);

  return (
    <div className="px-6 py-3 border-t border-[var(--pp-line)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--pp-muted)]">
      <div className="flex items-center gap-3">
        <span>
          Showing{" "}
          <span className="font-mono font-medium text-[var(--pp-text)]">
            {total === 0 ? 0 : (safePage - 1) * limit + 1}–
            {Math.min(safePage * limit, total)}
          </span>{" "}
          of{" "}
          <span className="font-mono font-medium text-[var(--pp-text)]">
            {total}
          </span>
        </span>
        {onLimitChange && (
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            aria-label="Rows per page"
            className="px-2 py-1 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded"
          >
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
          </select>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="p-1.5 border border-[var(--pp-line)] rounded hover:bg-[var(--pp-subtle)] disabled:opacity-40"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-mono">
          {safePage} / {totalPages}
        </span>
        <button
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="p-1.5 border border-[var(--pp-line)] rounded hover:bg-[var(--pp-subtle)] disabled:opacity-40"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
