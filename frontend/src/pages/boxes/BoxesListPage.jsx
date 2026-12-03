import { useEffect, useState } from "react";
import { Layers, Search } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useUndo } from "../../context/UndoContext";
import { BOX_STATUS_ORDER, PHILIPPINE_PROVINCES } from "../../utils/constants";
import { formatBookingCode, formatDateShort } from "../../utils/format";
import { hasPermission } from "../../utils/permissions";
import { REGEX } from "../../utils/validators";
import { AppLayout } from "../../components/layout/AppLayout";
import { Alert } from "../../components/ui/Alert";
import { Pagination } from "../../components/ui/Pagination";
import { BoxStatusLabel, PaymentStatusLabel } from "../../components/ui/StatusText";
import { BoxDetailModal } from "../../components/boxes/BoxDetailModal";

export function BoxesListPage() {
  const { user } = useAuth();
  const { undoTick } = useUndo();
  const [boxes, setBoxes] = useState([]);
  const [batches, setBatches] = useState([]);
  const [openBatches, setOpenBatches] = useState([]);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState("");
  const [batchId, setBatchId] = useState("all");
  const [province, setProvince] = useState("all");
  const [status, setStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [sortBy, setSortBy] = useState("date_desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [selectedIds, setSelectedIds] = useState([]);
  const [assignBatchId, setAssignBatchId] = useState("");
  const [inspectBoxId, setInspectBoxId] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });

  const isShipmentStaff = user?.role === "shipment_staff";
  const canAssign = hasPermission(user?.role, "boxes.assign");
  const canPickup = hasPermission(user?.role, "boxes.pickup");
  const canDeliver = hasPermission(user?.role, "boxes.deliver");
  const canSeeBatch = hasPermission(user?.role, "batches.view");
  const showPaymentCol = user?.role === "admin";
  const searchValid = REGEX.searchQuery.test(search);

  const parseSort = (val) => {
    if (val === "date_asc") return { sort: "date", order: "asc" };
    if (val === "status") return { sort: "status", order: "asc" };
    if (val === "province") return { sort: "province", order: "asc" };
    if (val === "tracking") return { sort: "tracking", order: "asc" };
    return { sort: "date", order: "desc" };
  };

  const load = async () => {
    if (!searchValid) return;
    try {
      const { sort, order } = parseSort(sortBy);
      const boxPromise = api.get("/boxes", {
        params: {
          search,
          status,
          province,
          batch_id: batchId,
          payment_status: showPaymentCol ? paymentStatus : "all",
          sort,
          order,
          page,
          limit,
        },
      });
      const batchPromise = canSeeBatch
        ? api.get("/batches", { params: { include_completed: "true", limit: 50 } })
        : Promise.resolve({ data: { batches: [] } });

      const [bxRes, btRes] = await Promise.all([boxPromise, batchPromise]);
      setBoxes(bxRes.data.boxes || []);
      setTotal(bxRes.data.pagination?.total || 0);
      const allBatches = btRes.data.batches || [];
      setBatches(allBatches);
      setOpenBatches(allBatches.filter((b) => b.status === "open"));
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Failed to load boxes.",
      });
    }
  };

  useEffect(() => {
    load();
  }, [search, status, province, batchId, paymentStatus, sortBy, page, limit, undoTick]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkAssign = async () => {
    if (!assignBatchId || selectedIds.length === 0) return;
    try {
      await api.post(`/batches/${assignBatchId}/assign`, { box_ids: selectedIds });
      setMessage({
        type: "success",
        text: `Assigned ${selectedIds.length} box(es) to batch.`,
      });
      setSelectedIds([]);
      setAssignBatchId("");
      load();
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Assignment denied.",
      });
    }
  };

  const handleStage = async (boxId, nextStatus) => {
    try {
      await api.patch(`/boxes/${boxId}/status`, { status: nextStatus });
      setMessage({ type: "success", text: `Updated box status to "${nextStatus}".` });
      load();
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Status update denied.",
      });
    }
  };

  const visibleStatuses = isShipmentStaff
    ? BOX_STATUS_ORDER.filter((s) => s !== "booked")
    : BOX_STATUS_ORDER;

  const colSpan =
    (canAssign ? 1 : 0) +
    1 +
    (!isShipmentStaff ? 1 : 0) +
    1 +
    1 +
    1 +
    (showPaymentCol ? 1 : 0) +
    1;

  return (
    <AppLayout breadcrumb={isShipmentStaff ? "Assign Boxes" : "Bookings & Boxes"}>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
            {isShipmentStaff ? "Picked-Up Boxes & Batch Assignment" : "Bookings & Boxes Registry"}
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            {isShipmentStaff
              ? "View cargo picked up or in transit and bulk-assign picked-up boxes to open batches."
              : "Search, filter, sort, bulk-assign unassigned picked-up boxes to open batches, or advance delivery stages."}
          </p>
        </div>

        {message.text && <Alert type={message.type} message={message.text} />}

        {/* Bulk Assign Bar */}
        {canAssign && selectedIds.length > 0 && (
          <div className="bg-[var(--pp-nav-bg)] text-white rounded-lg px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm">
              <Layers className="w-4 h-4 text-teal-300" />
              <span>
                <strong className="font-mono">{selectedIds.length}</strong> picked-up box(es)
                selected for batch assignment
              </span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={assignBatchId}
                onChange={(e) => setAssignBatchId(e.target.value)}
                className="px-3 py-1.5 text-xs text-slate-900 bg-white rounded-md"
              >
                <option value="">Select open batch…</option>
                {openBatches.map((ob) => (
                  <option key={ob.batch_id} value={ob.batch_id}>
                    {ob.batch_code} ({ob.box_count}/{ob.max_boxes} boxes)
                  </option>
                ))}
              </select>
              <button
                onClick={handleBulkAssign}
                disabled={!assignBatchId}
                className="px-4 py-1.5 text-xs font-semibold bg-[var(--pp-accent)] text-white rounded-md hover:bg-[var(--pp-accent-hover)] disabled:opacity-50"
              >
                Assign to Batch
              </button>
              <button
                onClick={() => setSelectedIds([])}
                className="px-3 py-1.5 text-xs text-slate-300 hover:text-white"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Filter & Search Toolbar */}
        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-[var(--pp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                maxLength={50}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  isShipmentStaff
                    ? "Tracking no., e.g. PP-20261124-K7M2X9"
                    : "Tracking no., sender, or recipient"
                }
                className={`w-full pl-9 pr-3 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border rounded-md focus:outline-none focus:ring-2 ${
                  searchValid
                    ? "border-[var(--pp-line)] focus:ring-[var(--pp-accent)]/30"
                    : "border-red-500 focus:ring-red-500/30"
                }`}
              />
            </div>

            {canSeeBatch && (
              <select
                value={batchId}
                onChange={(e) => {
                  setBatchId(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded-md"
              >
                <option value="all">All Batches</option>
                <option value="unassigned">Unassigned Only</option>
                {batches.map((b) => (
                  <option key={b.batch_id} value={b.batch_id}>
                    {b.batch_code}
                  </option>
                ))}
              </select>
            )}

            <select
              value={province}
              onChange={(e) => {
                setProvince(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded-md"
            >
              <option value="all">All Provinces</option>
              {PHILIPPINE_PROVINCES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded-md"
            >
              <option value="all">All Box Statuses</option>
              {visibleStatuses.map((s) => (
                <option key={s} value={s} className="capitalize">
                  {s}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              {showPaymentCol && (
                <select
                  value={paymentStatus}
                  onChange={(e) => {
                    setPaymentStatus(e.target.value);
                    setPage(1);
                  }}
                  className="w-1/2 px-2 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded-md"
                >
                  <option value="all">Payment: All</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="partially paid">Partial</option>
                  <option value="fully paid">Paid</option>
                </select>
              )}

              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className={`${
                  showPaymentCol ? "w-1/2" : "w-full"
                } px-2 py-2 text-xs bg-[var(--pp-input-bg)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded-md`}
              >
                <option value="date_desc">Date (Newest)</option>
                <option value="date_asc">Date (Oldest)</option>
                <option value="status">Status</option>
                <option value="province">Province</option>
                <option value="tracking">Tracking #</option>
              </select>
            </div>
          </div>
          {!searchValid && (
            <p className="text-xs text-red-600 dark:text-red-400">
              Search accepts max 50 characters using letters, digits, spaces, hyphen (-), or period
              (.) only.
            </p>
          )}
        </div>

        {/* Data Table */}
        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                  {canAssign && <th className="py-3 px-4 w-10">Pick</th>}
                  <th className="py-3 px-4">Tracking #</th>
                  {!isShipmentStaff && <th className="py-3 px-4">Sender</th>}
                  <th className="py-3 px-4">
                    {isShipmentStaff ? "Destination Province" : "Recipient & Province"}
                  </th>
                  <th className="py-3 px-4">Batch</th>
                  <th className="py-3 px-4">Box Status</th>
                  {showPaymentCol && <th className="py-3 px-4">Payment</th>}
                  <th className="py-3 px-4 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                {boxes.length === 0 ? (
                  <tr>
                    <td colSpan={colSpan} className="py-10 text-center text-[var(--pp-muted)]">
                      No boxes match your current filters.
                    </td>
                  </tr>
                ) : (
                  boxes.map((bx) => {
                    const assignable = canAssign && !bx.batch_id && bx.status === "picked up";
                    const checked = selectedIds.includes(bx.box_id);
                    return (
                      <tr key={bx.box_id} className="hover:bg-[var(--pp-subtle)] transition-colors">
                        {canAssign && (
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              disabled={!assignable}
                              checked={checked}
                              onChange={() => toggleSelect(bx.box_id)}
                              title={
                                assignable
                                  ? "Select for bulk batch assignment"
                                  : "Only unassigned picked-up boxes can be bulk-assigned"
                              }
                              className="h-4 w-4 rounded border-[var(--pp-line)] text-[var(--pp-accent)] disabled:opacity-30"
                            />
                          </td>
                        )}
                        <td
                          onClick={() => setInspectBoxId(bx.box_id)}
                          className="py-3 px-4 cursor-pointer"
                        >
                          <div className="font-mono font-semibold text-[var(--pp-primary)] hover:underline">
                            {bx.tracking_number}
                          </div>
                          <div className="text-xs text-[var(--pp-muted)]">
                            {bx.size} · {formatDateShort(bx.created_at)}
                          </div>
                        </td>
                        {!isShipmentStaff && (
                          <td className="py-3 px-4 text-xs">
                            <div className="font-medium">{bx.sender_name || "—"}</div>
                            {bx.booking_id && (
                              <div className="font-mono text-[var(--pp-muted)]">
                                {formatBookingCode(bx.booking_id)}
                              </div>
                            )}
                          </td>
                        )}
                        <td className="py-3 px-4 text-xs">
                          {!isShipmentStaff && (
                            <div className="font-medium">{bx.recipient_name || "—"}</div>
                          )}
                          <div className={isShipmentStaff ? "font-medium" : "text-[var(--pp-muted)]"}>
                            {bx.province}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">
                          {bx.batch_code ?? <span className="text-[var(--pp-muted)]">Unassigned</span>}
                        </td>
                        <td className="py-3 px-4">
                          <BoxStatusLabel status={bx.status} />
                        </td>
                        {showPaymentCol && (
                          <td className="py-3 px-4">
                            {bx.payment_status ? (
                              <PaymentStatusLabel status={bx.payment_status} />
                            ) : (
                              "—"
                            )}
                          </td>
                        )}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {canPickup && bx.status === "booked" && (
                            <button
                              onClick={() => handleStage(bx.box_id, "picked up")}
                              className="px-2.5 py-1 text-xs font-medium text-[var(--pp-primary)] border border-[var(--pp-line)] rounded hover:bg-[var(--pp-subtle)] mr-1"
                            >
                              Mark Picked Up
                            </button>
                          )}
                          {canDeliver && bx.status === "customs" && (
                            <button
                              onClick={() => handleStage(bx.box_id, "out for delivery")}
                              className="px-2.5 py-1 text-xs font-medium text-[var(--pp-accent)] border border-[var(--pp-accent)] rounded hover:bg-[var(--pp-primary-soft)] mr-1"
                            >
                              Out for Delivery
                            </button>
                          )}
                          {canDeliver && bx.status === "out for delivery" && (
                            <button
                              onClick={() => handleStage(bx.box_id, "delivered")}
                              className="px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 rounded mr-1"
                            >
                              Mark Delivered
                            </button>
                          )}
                          <button
                            onClick={() => setInspectBoxId(bx.box_id)}
                            className="px-2.5 py-1 text-xs font-medium text-[var(--pp-muted)] hover:text-[var(--pp-primary)]"
                          >
                            Details
                          </button>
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
      </div>

      <BoxDetailModal
        boxId={inspectBoxId}
        onClose={() => setInspectBoxId(null)}
        onUpdated={load}
      />
    </AppLayout>
  );
}
