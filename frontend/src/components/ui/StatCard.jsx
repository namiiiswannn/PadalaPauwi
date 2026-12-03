export function StatCard({ label, value, subtext, tone = "primary" }) {
  const toneClass =
    tone === "accent"
      ? "text-[var(--pp-accent)]"
      : tone === "success"
      ? "text-emerald-600 dark:text-emerald-400"
      : tone === "warning"
      ? "text-amber-600 dark:text-amber-400"
      : tone === "danger"
      ? "text-red-600 dark:text-red-400"
      : "text-[var(--pp-primary)]";

  return (
    <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4">
      <div className="text-xs font-medium text-[var(--pp-muted)]">{label}</div>
      <div className={`text-2xl font-bold font-mono mt-2 tabular-nums ${toneClass}`}>
        {value}
      </div>
      {subtext && (
        <div className="text-xs text-[var(--pp-muted)] mt-1">{subtext}</div>
      )}
    </div>
  );
}
