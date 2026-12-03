import { useEffect, useState } from "react";
import { ArrowRightLeft, Plus, Search, X } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useUndo } from "../../context/UndoContext";
import { DESTINATION_PORTS, ORIGIN_COUNTRIES } from "../../utils/constants";
import {
  formatDateShort,
  generateBatchCodePreview,
  getPhToday,
  isBatchDelayed,
} from "../../utils/format";
import {
  REGEX,
  validateBatchDates,
  validateContainerNumber,
  validateMaxBoxes,
} from "../../utils/validators";
import { AppLayout } from "../../components/layout/AppLayout";
import { Alert } from "../../components/ui/Alert";
import { FormField, inputClass } from "../../components/ui/FormField";
import { Pagination } from "../../components/ui/Pagination";
import { BatchStatusLabel, BoxStatusLabel } from "../../components/ui/StatusText";
import { BatchBoard } from "../../components/dashboard/BatchBoard";

export function BatchesListPage() {
  const { user } = useAuth();
  const { undoTick } = useUndo();
  const today = getPhToday();
  const [batches, setBatches] = useState([]);
  const [total, setTotal] = useState(0);
  const [defaultMaxBoxes, setDefaultMaxBoxes] = useState(200);

  const [hideCompleted, setHideCompleted] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [originFilter, setOriginFilter] = useState("all");
  const [destFilter, setDestFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [viewMode, setViewMode] = useState("board");

  const [open, setOpen] = useState(false);
  const [originCountry, setOriginCountry] = useState("UAE");
  const [destination, setDestination] = useState(DESTINATION_PORTS[0].name);
  const [containerNumber, setContainerNumber] = useState("");
  const [cutoffDate, setCutoffDate] = useState(today);
  const [departureDate, setDepartureDate] = useState(today);
  const [eta, setEta] = useState(today);
  const [maxBoxes, setMaxBoxes] = useState("200");
  const [dirty, setDirty] = useState({});
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [inspectBatch, setInspectBatch] = useState(null);
  const [manifestBoxes, setManifestBoxes] = useState([]);
  const [openBatches, setOpenBatches] = useState([]);
  const [moveTargets, setMoveTargets] = useState({});

  const searchValid = REGEX.searchQuery.test(search);

  useEffect(() => {
    api
      .get("/settings")
      .then((res) => {
        const cap = Number(res.data?.settings?.defaultMaxBoxes || 200);
        setDefaultMaxBoxes(cap);
      })
      .catch(() => {});
  }, []);

  const load = async () => {
    if (!searchValid) return;
    try {
      const res = await api.get("/batches", {
        params: {
          include_completed: String(!hideCompleted),
          search,
          status: statusFilter,
          origin: originFilter,
          destination: destFilter,
          month: monthFilter,
          order: sortAsc ? "asc" : "desc",
          page: viewMode === "board" ? 1 : page,
          limit: viewMode === "board" ? 50 : limit,
        },
      });
      setBatches(res.data.batches || []);
      setTotal(res.data.pagination?.total || 0);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load batches.",
      });
    }
  };

  useEffect(() => {
    load();
  }, [
    hideCompleted,
    search,
    statusFilter,
    originFilter,
    destFilter,
    monthFilter,
    sortAsc,
    page,
    limit,
    viewMode,
    undoTick,
  ]);

  const previewCode = generateBatchCodePreview(
    originCountry,
    destination,
    departureDate,
    batches
  );

  const cErr = dirty.container ? validateContainerNumber(containerNumber) : null;
  const maxErr = dirty.max ? validateMaxBoxes(maxBoxes) : null;
  const dErr = dirty.dates ? validateBatchDates(cutoffDate, departureDate, eta, today) : null;

  const isValid =
    validateContainerNumber(containerNumber) === null &&
    validateMaxBoxes(maxBoxes) === null &&
    validateBatchDates(cutoffDate, departureDate, eta, today) === null;

  const availableMonths = Array.from(
    new Set(batches.map((b) => String(b.departure_date || "").slice(0, 7)).filter(Boolean))
  ).sort();

  const handleCreate = async (e) => {
    e.preventDefault();
    setDirty({ container: true, max: true, dates: true });
    if (!isValid) return;

    setFeedback({ type: "", text: "" });
    try {
      const res = await api.post("/batches", {
        origin_country: originCountry,
        destination,
        container_number: containerNumber,
        cutoff_date: cutoffDate,
        departure_date: departureDate,
        eta,
        max_boxes: Number(maxBoxes),
      });
      setOpen(false);
      setContainerNumber("");
      setDirty({});
      setFeedback({
        type: "success",
        text: `Created batch ${res.data?.batch_code || previewCode}.`,
      });
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not create batch.",
      });
    }
  };

  const handleStage = async (batchId, nextStatus) => {
    setFeedback({ type: "", text: "" });
    try {
      await api.patch(`/batches/${batchId}/status`, { status: nextStatus });
      setFeedback({ type: "success", text: `Updated batch status to "${nextStatus}".` });
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Status update failed.",
      });
    }
  };

  const openManifest = async (batch) => {
    setInspectBatch(batch);
    setMoveTargets({});
    try {
      const [bxRes, openRes] = await Promise.all([
        api.get("/boxes", { params: { batch_id: batch.batch_id, limit: 50 } }),
        api.get("/batches", { params: { status: "open", limit: 50 } }),
      ]);
      setManifestBoxes(bxRes.data.boxes || []);
      setOpenBatches((openRes.data.batches || []).filter((b) => b.batch_id !== batch.batch_id));
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not load manifest.",
      });
    }
  };

  const handleMoveBox = async (boxId) => {
    const targetId = Number(moveTargets[boxId]);
    if (!targetId) return;
    try {
      await api.post("/batches/move-box", { box_id: boxId, target_batch_id: targetId });
      setFeedback({ type: "success", text: "Box moved to new open batch." });
      if (inspectBatch) {
        await openManifest(inspectBatch);
      }
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not move box.",
      });
    }
  };

  return (
    <AppLayout
      breadcrumb="Shipment Batches"
      action={
        <button
          onClick={() => {
            setMaxBoxes(String(defaultMaxBoxes));
            setDirty({});
            setOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Batch</span>
        </button>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
              Container Shipment Batches
            </h1>
            <p className="text-sm text-[var(--pp-muted)] mt-1">
              Setting a batch to "in transit" or "customs" updates all assigned boxes simultaneously
              and writes individual activity log entries.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-[var(--pp-subtle)] border border-[var(--pp-line)] rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode("board")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === "board"
                    ? "bg-[var(--pp-surface)] text-[var(--pp-primary)]"
                    : "text-[var(--pp-muted)] hover:text-[var(--pp-text)]"
                }`}
              >
                Status Board
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === "table"
                    ? "bg-[var(--pp-surface)] text-[var(--pp-primary)]"
                    : "text-[var(--pp-muted)] hover:text-[var(--pp-text)]"
                }`}
              >
                Table View
              </button>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--pp-text)] cursor-pointer">
              <input
                type="checkbox"
                checked={hideCompleted}
                onChange={(e) => {
                  setHideCompleted(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-[var(--pp-line)] text-[var(--pp-accent)]"
              />
              <span>Hide completed batches</span>
            </label>
          </div>
        </div>

        {feedback.text && <Alert type={feedback.type} message={feedback.text} />}

        {/* Filters */}
        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-[var(--pp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={50}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Batch code or container #…"
                className={`w-full pl-9 pr-3 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border rounded-md ${
                  searchValid ? "border-[var(--pp-line)]" : "border-red-500"
                }`}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded-md"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
              <option value="in transit">In transit</option>
              <option value="customs">Customs</option>
              <option value="completed">Completed</option>
            </select>

            <select
              value={originFilter}
              onChange={(e) => {
                setOriginFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded-md"
            >
              <option value="all">All Origins</option>
              {ORIGIN_COUNTRIES.map((c) => (
                <option key={c.code} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={destFilter}
              onChange={(e) => {
                setDestFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded-md"
            >
              <option value="all">All Destinations</option>
              {DESTINATION_PORTS.map((d) => (
                <option key={d.code} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <select
                value={monthFilter}
                onChange={(e) => {
                  setMonthFilter(e.target.value);
                  setPage(1);
                }}
                className="w-1/2 px-2 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded-md"
              >
                <option value="all">All Months</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setSortAsc((s) => !s);
                  setPage(1);
                }}
                className="w-1/2 px-2 py-2 text-xs font-medium bg-[var(--pp-input-bg)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)]"
              >
                Dept {sortAsc ? "↑" : "↓"}
              </button>
            </div>
          </div>
          {!searchValid && (
            <p className="text-xs text-red-600 dark:text-red-400">
              Search accepts max 50 characters using letters, digits, spaces, hyphen (-), or period
              (.) only.
            </p>
          )}
        </div>

        {viewMode === "board" ? (
          <BatchBoard
            role={user?.role}
            batches={batches}
            onMoveStage={handleStage}
            onInspectBatch={openManifest}
            onInvalidMove={(msg) => setFeedback({ type: "error", text: msg })}
          />
        ) : (
          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                    <th className="py-3 px-6">Batch &amp; Container</th>
                    <th className="py-3 px-4">Corridor</th>
                    <th className="py-3 px-4">Cutoff / Departure / ETA</th>
                    <th className="py-3 px-4">Capacity</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-6 text-right">Stage Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                  {batches.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[var(--pp-muted)]">
                        No batches match your current filters.
                      </td>
                    </tr>
                  ) : (
                    batches.map((bt) => {
                      const count = Number(bt.box_count || 0);
                      const delayed = isBatchDelayed(bt, today);
                      return (
                        <tr key={bt.batch_id} className="hover:bg-[var(--pp-subtle)]">
                          <td
                            onClick={() => openManifest(bt)}
                            className="py-3 px-6 cursor-pointer"
                          >
                            <div className="font-mono font-bold text-[var(--pp-primary)] hover:underline">
                              {bt.batch_code}
                            </div>
                            <div className="font-mono text-xs text-[var(--pp-muted)]">
                              {bt.container_number || "Container pending"}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <div className="font-medium">{bt.origin_country}</div>
                            <div className="text-[var(--pp-muted)]">→ {bt.destination}</div>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-[var(--pp-muted)]">
                            <div>Cutoff: {formatDateShort(bt.cutoff_date)}</div>
                            <div>
                              Dept: {formatDateShort(bt.departure_date)} · ETA:{" "}
                              {formatDateShort(bt.eta)}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums">
                            {count} / {bt.max_boxes} boxes
                          </td>
                          <td className="py-3 px-4">
                            <BatchStatusLabel status={bt.status} delayed={delayed} />
                          </td>
                          <td className="py-3 px-6 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {bt.status === "open" && (
                                <button
                                  onClick={() => handleStage(bt.batch_id, "closed")}
                                  className="px-2.5 py-1 text-xs font-medium border border-[var(--pp-line)] rounded hover:bg-[var(--pp-subtle)]"
                                >
                                  Close Batch
                                </button>
                              )}
                              {(bt.status === "open" || bt.status === "closed") && (
                                <button
                                  onClick={() => handleStage(bt.batch_id, "in transit")}
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-[var(--pp-primary)] rounded hover:opacity-90"
                                >
                                  Set In Transit
                                </button>
                              )}
                              {bt.status === "in transit" && (
                                <button
                                  onClick={() => handleStage(bt.batch_id, "customs")}
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-[var(--pp-accent)] rounded hover:bg-[var(--pp-accent-hover)]"
                                >
                                  Set Customs
                                </button>
                              )}
                              <button
                                onClick={() => openManifest(bt)}
                                className="px-2.5 py-1 text-xs font-medium text-[var(--pp-muted)] hover:text-[var(--pp-primary)]"
                              >
                                Manifest ({count})
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              limit={limit}
              total={total}
              onPageChange={setPage}
              onLimitChange={(l) => {
                setLimit(l);
                setPage(1);
              }}
            />
          </div>
        )}
      </div>

      {/* Create Batch Modal */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg w-full max-w-lg p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-[var(--pp-primary)] font-display">
                  Create Shipment Batch
                </h2>
                <div className="text-xs text-[var(--pp-muted)] mt-0.5">
                  Auto-generated batch code:{" "}
                  <span className="font-mono font-bold text-[var(--pp-accent)]">
                    {previewCode}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 text-[var(--pp-muted)] hover:text-[var(--pp-text)]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Origin Country" helperText="Select overseas origin hub" required>
                  <select
                    value={originCountry}
                    onChange={(e) => setOriginCountry(e.target.value)}
                    className={inputClass(false)}
                  >
                    {ORIGIN_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.name}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField
                  label="Destination Port"
                  helperText="Select Philippine port of entry"
                  required
                >
                  <select
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className={inputClass(false)}
                  >
                    {DESTINATION_PORTS.map((d) => (
                      <option key={d.code} value={d.name}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField
                  label="Container Number"
                  helperText="Optional: 4 capital letters + 7 digits"
                  error={cErr}
                >
                  <input
                    type="text"
                    value={containerNumber}
                    onChange={(e) => {
                      setContainerNumber(e.target.value.toUpperCase());
                      setDirty((d) => ({ ...d, container: true }));
                    }}
                    placeholder="MSCU4829103"
                    className={inputClass(Boolean(cErr), "font-mono")}
                  />
                </FormField>
                <FormField
                  label="Capacity (Max Boxes)"
                  helperText="Whole number from 1 to 500"
                  error={maxErr}
                  required
                >
                  <input
                    type="number"
                    value={maxBoxes}
                    onChange={(e) => {
                      setMaxBoxes(e.target.value);
                      setDirty((d) => ({ ...d, max: true }));
                    }}
                    placeholder="200"
                    className={inputClass(Boolean(maxErr), "font-mono")}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Cutoff Date" helperText="Today or later" required>
                  <input
                    type="date"
                    value={cutoffDate}
                    onChange={(e) => {
                      setCutoffDate(e.target.value);
                      setDirty((d) => ({ ...d, dates: true }));
                    }}
                    className={inputClass(Boolean(dErr), "font-mono text-xs")}
                  />
                </FormField>
                <FormField label="Departure Date" helperText="On/after cutoff" required>
                  <input
                    type="date"
                    value={departureDate}
                    onChange={(e) => {
                      setDepartureDate(e.target.value);
                      setDirty((d) => ({ ...d, dates: true }));
                    }}
                    className={inputClass(Boolean(dErr), "font-mono text-xs")}
                  />
                </FormField>
                <FormField label="Target ETA" helperText="After departure" required>
                  <input
                    type="date"
                    value={eta}
                    onChange={(e) => {
                      setEta(e.target.value);
                      setDirty((d) => ({ ...d, dates: true }));
                    }}
                    className={inputClass(Boolean(dErr), "font-mono text-xs")}
                  />
                </FormField>
              </div>
              {dErr && <p className="text-xs text-red-600 dark:text-red-400 font-medium">{dErr}</p>}

              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--pp-line)]">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 text-xs font-semibold border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isValid}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] disabled:opacity-40"
                >
                  Create Batch {previewCode}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Batch Manifest & Move Box Modal */}
      {inspectBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 shadow-lg">
            <div className="flex items-start justify-between pb-4 border-b border-[var(--pp-line)]">
              <div>
                <div className="text-xs text-[var(--pp-muted)]">Batch Manifest</div>
                <h2 className="text-xl font-bold font-mono text-[var(--pp-primary)]">
                  {inspectBatch.batch_code}
                </h2>
                <div className="text-xs text-[var(--pp-muted)] mt-0.5">
                  {inspectBatch.origin_country} → {inspectBatch.destination} · {manifestBoxes.length}{" "}
                  / {inspectBatch.max_boxes} boxes
                </div>
              </div>
              <button
                onClick={() => setInspectBatch(null)}
                className="p-1.5 text-[var(--pp-muted)] hover:text-[var(--pp-text)]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {manifestBoxes.length === 0 ? (
                <p className="py-8 text-center text-sm text-[var(--pp-muted)]">
                  No boxes assigned to this batch yet. Assign picked-up boxes from Assign Boxes.
                </p>
              ) : (
                manifestBoxes.map((bx) => (
                  <div
                    key={bx.box_id}
                    className="p-3 border border-[var(--pp-line)] rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-mono text-sm font-semibold text-[var(--pp-primary)]">
                        {bx.tracking_number}
                      </div>
                      <div className="text-xs text-[var(--pp-muted)] flex items-center gap-2 mt-0.5">
                        <span>{bx.size} box</span>
                        <span>·</span>
                        <BoxStatusLabel status={bx.status} />
                      </div>
                    </div>
                    {bx.status === "picked up" && openBatches.length > 0 && (
                      <div className="flex items-center gap-2">
                        <select
                          value={moveTargets[bx.box_id] || ""}
                          onChange={(e) =>
                            setMoveTargets((prev) => ({
                              ...prev,
                              [bx.box_id]: e.target.value,
                            }))
                          }
                          className="px-2 py-1 text-xs bg-[var(--pp-input-bg)] border border-[var(--pp-line)] rounded"
                        >
                          <option value="">Move to open batch…</option>
                          {openBatches.map((ob) => (
                            <option key={ob.batch_id} value={ob.batch_id}>
                              {ob.batch_code} ({ob.box_count}/{ob.max_boxes})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!moveTargets[bx.box_id]}
                          onClick={() => handleMoveBox(bx.box_id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[var(--pp-primary)] border border-[var(--pp-line)] rounded hover:bg-[var(--pp-subtle)] disabled:opacity-40"
                        >
                          <ArrowRightLeft className="w-3 h-3" />
                          <span>Move</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
