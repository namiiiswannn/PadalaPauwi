export function FormField({ label, helperText, error, required, children }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-[var(--pp-text)]">
        {label}
        {required && <span className="text-red-600 ml-0.5">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>
      ) : helperText ? (
        <p className="text-[11px] text-[var(--pp-muted)]">{helperText}</p>
      ) : null}
    </div>
  );
}

export function inputClass(hasError, extra = "") {
  return `w-full px-3 py-2 text-sm rounded-md border transition-colors bg-[var(--pp-input-bg)] text-[var(--pp-text)] focus:outline-none focus:ring-2 ${
    hasError
      ? "border-red-500 focus:ring-red-500/30"
      : "border-[var(--pp-line)] focus:ring-[var(--pp-accent)]/30 focus:border-[var(--pp-accent)]"
  } ${extra}`;
}
