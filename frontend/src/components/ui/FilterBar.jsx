export function FilterBar({ children, error }) {
  return (
    <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4 space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        {children}
      </div>
      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>
      )}
    </div>
  );
}
