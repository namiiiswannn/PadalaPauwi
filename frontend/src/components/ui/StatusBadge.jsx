export function StatusBadge({ status, delayed = false }) {
  if (delayed) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30">
        Delayed (In transit)
      </span>
    );
  }

  const normalized = String(status || "").toLowerCase();
  let cls =
    "bg-[var(--pp-subtle)] text-[var(--pp-text)] border-[var(--pp-line)]";

  if (normalized === "delivered" || normalized === "fully paid" || normalized === "completed" || normalized === "verified") {
    cls =
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
  } else if (normalized === "out for delivery" || normalized === "open") {
    cls =
      "bg-[var(--pp-primary-soft)] text-[var(--pp-primary)] border-[var(--pp-primary)]/30";
  } else if (
    normalized === "in transit" ||
    normalized === "customs" ||
    normalized === "partially paid" ||
    normalized === "pending"
  ) {
    cls = "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30";
  } else if (normalized === "unpaid" || normalized === "rejected") {
    cls = "bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/30";
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium capitalize border ${cls}`}
    >
      {status}
    </span>
  );
}
