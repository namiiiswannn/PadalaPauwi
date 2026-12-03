import { useMemo, useState } from "react";
import { ArrowRight, Check, Eye, GripVertical, RotateCcw, Search, X } from "lucide-react";
import { useUndo } from "../../context/UndoContext";
import { formatDateShort, getPhToday, isBatchDelayed } from "../../utils/format";
import { hasPermission } from "../../utils/permissions";
import { REGEX } from "../../utils/validators";

const BOARD_COLUMNS = [
  { status: "open", title: "Open", caption: "Accepting picked-up boxes" },
  { status: "closed", title: "Closed", caption: "Manifest locked for loading" },
  { status: "in transit", title: "In Transit", caption: "Sailing to Philippine port" },
  { status: "customs", title: "Customs", caption: "Port clearance before delivery" },
];

const ALLOWED_NEXT_STAGES = {
  open: ["closed", "in transit"],
  closed: ["in transit"],
  "in transit": ["customs"],
  customs: [],
  completed: [],
};

export function BatchBoard({
  role,
  batches = [],
  onMoveStage,
  onInspectBatch,
  onInvalidMove,
}) {
  const today = getPhToday();
  const { canUndo, latestUndo, undoBusy, triggerUndo } = useUndo();
  const [draggedBatchId, setDraggedBatchId] = useState(null);
  const [hoverColumn, setHoverColumn] = useState(null);
  const [search, setSearch] = useState("");
  const [visibleColumns, setVisibleColumns] = useState([
    "open",
    "closed",
    "in transit",
    "customs",
  ]);

  const canManage = hasPermission(role, "batches.manage");
  const activeBatches = useMemo(
    () => batches.filter((bt) => bt.status !== "completed"),
    [batches]
  );

  const searchValid = REGEX.searchQuery.test(search);

  const filteredBatches = useMemo(() => {
    if (!searchValid) return [];
    const q = search.trim().toLowerCase();
    return activeBatches.filter((bt) => {
      if (!visibleColumns.includes(bt.status)) return false;
      if (!q) return true;
      return (
        bt.batch_code.toLowerCase().includes(q) ||
        (bt.container_number || "").toLowerCase().includes(q) ||
        bt.origin_country.toLowerCase().includes(q) ||
        bt.destination.toLowerCase().includes(q)
      );
    });
  }, [activeBatches, search, searchValid, visibleColumns]);

  if (!canManage) {
    return null;
  }

  const toggleColumn = (status) => {
    setVisibleColumns((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]
    );
  };

  const showAllColumns = () => {
    setVisibleColumns(BOARD_COLUMNS.map((c) => c.status));
  };

  const allColumnsVisible = visibleColumns.length === BOARD_COLUMNS.length;
  const hasActiveFilter = search.trim().length > 0 || !allColumnsVisible;
  const visibleColumnDefs = BOARD_COLUMNS.filter((col) => visibleColumns.includes(col.status));
  const gridColsClass =
    visibleColumnDefs.length === 1
      ? "grid-cols-1"
      : visibleColumnDefs.length === 2
      ? "grid-cols-1 md:grid-cols-2"
      : visibleColumnDefs.length === 3
      ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
      : "grid-cols-1 md:grid-cols-2 xl:grid-cols-4";

  const draggedBatch =
    draggedBatchId !== null
      ? activeBatches.find((b) => b.batch_id === draggedBatchId) || null
      : null;

  const canDropInto = (targetStatus) => {
    if (!draggedBatch) return false;
    return (ALLOWED_NEXT_STAGES[draggedBatch.status] || []).includes(targetStatus);
  };

  const handleDragStart = (e, batch) => {
    setDraggedBatchId(batch.batch_id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(batch.batch_id));
  };

  const handleDragEnd = () => {
    setDraggedBatchId(null);
    setHoverColumn(null);
  };

  const handleDrop = (e, targetStatus) => {
    e.preventDefault();
    const rawId = e.dataTransfer.getData("text/plain");
    const id = Number(rawId) || draggedBatchId;
    setDraggedBatchId(null);
    setHoverColumn(null);

    if (!id) return;
    const batch = activeBatches.find((b) => b.batch_id === id);
    if (!batch || batch.status === targetStatus) return;

    if (!(ALLOWED_NEXT_STAGES[batch.status] || []).includes(targetStatus)) {
      if (onInvalidMove) {
        onInvalidMove(
          `Cannot move ${batch.batch_code} from "${batch.status}" to "${targetStatus}".`
        );
      }
      return;
    }

    onMoveStage(batch.batch_id, targetStatus);
  };

  return (
    <section aria-label="Batch Board" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[var(--pp-primary)]">
            Batch Status Board
          </h2>
          <p className="text-xs text-[var(--pp-muted)]">
            Drag batches forward between columns or use quick stage controls. Setting In Transit
            or Customs updates all assigned boxes together.
          </p>
        </div>
        <div className="flex items-center gap-3">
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
          <div className="text-xs font-mono tabular-nums text-[var(--pp-muted)] whitespace-nowrap shrink-0">
            {hasActiveFilter
              ? `${filteredBatches.length} of ${activeBatches.length} active`
              : `${activeBatches.length} active batch${activeBatches.length === 1 ? "" : "es"}`}
          </div>
        </div>
      </div>

      {/* Board Search & Status Filters */}
      <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-3 space-y-2">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--pp-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              maxLength={50}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search batch code, container #, origin, or port…"
              aria-label="Search batches on board"
              className={`w-full pl-9 pr-8 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border rounded-md ${
                searchValid ? "border-[var(--pp-line)]" : "border-red-500"
              }`}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear batch search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--pp-muted)] hover:text-[var(--pp-text)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Toggle status column visibility"
          >
            <button
              type="button"
              aria-pressed={allColumnsVisible}
              onClick={showAllColumns}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                allColumnsVisible
                  ? "bg-[var(--pp-primary)] text-white border-[var(--pp-primary)]"
                  : "bg-[var(--pp-subtle)] text-[var(--pp-text)] border-[var(--pp-line)] hover:bg-[var(--pp-surface)]"
              }`}
            >
              All ({activeBatches.length})
            </button>
            {BOARD_COLUMNS.map((col) => {
              const stageCount = activeBatches.filter((bt) => bt.status === col.status).length;
              const isVisible = visibleColumns.includes(col.status);
              return (
                <button
                  key={col.status}
                  type="button"
                  aria-pressed={isVisible}
                  onClick={() => toggleColumn(col.status)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    isVisible
                      ? "bg-[var(--pp-accent)] text-white border-[var(--pp-accent)]"
                      : "bg-[var(--pp-subtle)] text-[var(--pp-muted)] border-[var(--pp-line)] hover:text-[var(--pp-text)] hover:bg-[var(--pp-surface)]"
                  }`}
                >
                  {isVisible && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                  <span>
                    {col.title} ({stageCount})
                  </span>
                </button>
              );
            })}
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  showAllColumns();
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-[var(--pp-muted)] hover:text-[var(--pp-primary)] whitespace-nowrap shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>
        {!searchValid && (
          <p className="text-xs text-red-600 dark:text-red-400">
            Search allows max 50 characters using letters, digits, spaces, hyphen (-), or period (.) only.
          </p>
        )}
      </div>

      {/* Responsive 4-Column CSS Grid (filtered by visible column chips) */}
      {visibleColumnDefs.length === 0 ? (
        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-8 text-center space-y-3">
          <p className="text-sm text-[var(--pp-muted)]">
            All status columns are currently hidden.
          </p>
          <button
            type="button"
            onClick={showAllColumns}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)]"
          >
            Show All Columns
          </button>
        </div>
      ) : (
      <div className={`grid ${gridColsClass} gap-4 items-start`}>
        {visibleColumnDefs.map((col) => {
          const columnBatches = filteredBatches.filter((bt) => bt.status === col.status);
          const isValidTarget = canDropInto(col.status);
          const isHighlighted = hoverColumn === col.status && isValidTarget;

          return (
            <div
              key={col.status}
              onDragOver={(e) => {
                if (isValidTarget) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                }
                if (hoverColumn !== col.status) setHoverColumn(col.status);
              }}
              onDragLeave={() => {
                if (hoverColumn === col.status) setHoverColumn(null);
              }}
              onDrop={(e) => handleDrop(e, col.status)}
              className={`rounded-lg border p-3.5 transition-colors min-h-[240px] flex flex-col gap-3 ${
                isHighlighted
                  ? "border-[var(--pp-accent)] bg-[var(--pp-accent)]/5"
                  : isValidTarget
                  ? "border-[var(--pp-accent)]/60 bg-[var(--pp-subtle)]"
                  : "border-[var(--pp-line)] bg-[var(--pp-subtle)]"
              }`}
            >
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[var(--pp-line)]">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[var(--pp-primary)]">
                    {col.title}
                  </h3>
                  <p className="text-[11px] text-[var(--pp-muted)] truncate">
                    {col.caption}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums font-semibold text-[var(--pp-muted)] shrink-0">
                  {columnBatches.length}
                </span>
              </div>

              {columnBatches.length === 0 ? (
                <div className="flex-1 flex items-center justify-center py-8 text-center">
                  <p className="text-xs text-[var(--pp-muted)]">
                    {isValidTarget
                      ? `Drop here to set ${col.title}`
                      : hasActiveFilter
                      ? "No matching batches"
                      : "No batches in this stage"}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {columnBatches.map((bt) => {
                    const count = Number(bt.box_count || 0);
                    const pct = Math.min(100, Math.round((count / bt.max_boxes) * 100));
                    const delayed = isBatchDelayed(bt, today);
                    const isMovable = (ALLOWED_NEXT_STAGES[bt.status] || []).length > 0;
                    const isDragging = draggedBatchId === bt.batch_id;

                    return (
                      <article
                        key={bt.batch_id}
                        draggable={isMovable}
                        onDragStart={(e) => handleDragStart(e, bt)}
                        onDragEnd={handleDragEnd}
                        className={`bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-md p-3.5 space-y-2.5 transition-opacity ${
                          isMovable ? "cursor-grab active:cursor-grabbing" : ""
                        } ${isDragging ? "opacity-50" : "opacity-100"}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-mono text-sm font-bold text-[var(--pp-primary)] truncate">
                              {bt.batch_code}
                            </div>
                            <div className="font-mono text-[11px] text-[var(--pp-muted)] truncate">
                              {bt.container_number || "Container pending"}
                            </div>
                          </div>
                          {isMovable && (
                            <GripVertical
                              className="w-4 h-4 text-[var(--pp-muted)] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          )}
                        </div>

                        <div className="text-xs text-[var(--pp-text)]">
                          {bt.origin_country} → {bt.destination}
                        </div>

                        <div className="text-[11px] font-mono tabular-nums text-[var(--pp-muted)] flex flex-wrap items-center gap-x-2">
                          <span>Dept {formatDateShort(bt.departure_date)}</span>
                          <span aria-hidden="true">·</span>
                          <span>ETA {formatDateShort(bt.eta)}</span>
                        </div>

                        {delayed && (
                          <div className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                            Delayed past target ETA
                          </div>
                        )}

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                            <span className="text-[var(--pp-muted)]">Capacity</span>
                            <span className="font-semibold text-[var(--pp-text)]">
                              {count} / {bt.max_boxes}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-[var(--pp-line)] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[var(--pp-accent)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[var(--pp-line)] flex flex-wrap items-center justify-between gap-1.5">
                          {onInspectBatch ? (
                            <button
                              type="button"
                              onClick={() => onInspectBatch(bt)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--pp-muted)] hover:text-[var(--pp-primary)] whitespace-nowrap shrink-0"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Manifest</span>
                            </button>
                          ) : (
                            <span />
                          )}

                          <div className="flex items-center gap-1.5">
                            {bt.status === "open" && (
                              <button
                                type="button"
                                onClick={() => onMoveStage(bt.batch_id, "closed")}
                                className="px-2 py-1 text-[11px] font-medium border border-[var(--pp-line)] rounded hover:bg-[var(--pp-subtle)] whitespace-nowrap shrink-0"
                              >
                                Close
                              </button>
                            )}
                            {(bt.status === "open" || bt.status === "closed") && (
                              <button
                                type="button"
                                onClick={() => onMoveStage(bt.batch_id, "in transit")}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[var(--pp-primary)] rounded hover:opacity-90 whitespace-nowrap shrink-0"
                              >
                                <span>In Transit</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                            {bt.status === "in transit" && (
                              <button
                                type="button"
                                onClick={() => onMoveStage(bt.batch_id, "customs")}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[var(--pp-accent)] rounded hover:bg-[var(--pp-accent-hover)] whitespace-nowrap shrink-0"
                              >
                                <span>Customs</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}
    </section>
  );
}
