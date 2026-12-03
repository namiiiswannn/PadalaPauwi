export function Alert({ type = "info", message }) {
  if (!message) return null;

  const styles =
    type === "error"
      ? "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300"
      : type === "success"
      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
      : "bg-[var(--pp-primary-soft)] border-[var(--pp-primary)]/30 text-[var(--pp-primary)]";

  return (
    <div className={`p-3 rounded-md border text-xs font-medium ${styles}`}>
      {message}
    </div>
  );
}
