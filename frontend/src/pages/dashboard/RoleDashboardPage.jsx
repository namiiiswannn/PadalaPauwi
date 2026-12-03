import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle, XCircle } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useUndo } from "../../context/UndoContext";
import {
  formatBookingCode,
  formatDateShort,
  formatPaymentCode,
  formatPHP,
  getPhToday,
  isBatchDelayed,
} from "../../utils/format";
import { AppLayout } from "../../components/layout/AppLayout";
import { Alert } from "../../components/ui/Alert";
import { BatchStatusLabel, BoxStatusLabel } from "../../components/ui/StatusText";
import { BoxDetailModal } from "../../components/boxes/BoxDetailModal";
import { BoxesByStatusChart } from "../../components/charts/BoxesByStatusChart";
import { BatchesPerMonthChart } from "../../components/charts/BatchesPerMonthChart";
import { CollectionsPerBatchChart } from "../../components/charts/CollectionsPerBatchChart";
import { JobFunctionsGrid } from "../../components/dashboard/JobFunctionsGrid";
import { BatchBoard } from "../../components/dashboard/BatchBoard";

export function RoleDashboardPage() {
  const { user } = useAuth();
  const { undoTick } = useUndo();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [inspectBoxId, setInspectBoxId] = useState(null);
  const [provinceFilter, setProvinceFilter] = useState("all");
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get("/dashboard");
      setData(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [undoTick]);

  const handleBoxAction = async (boxId, nextStatus) => {
    setFeedback({ type: "", text: "" });
    try {
      await api.patch(`/boxes/${boxId}/status`, { status: nextStatus });
      setFeedback({ type: "success", text: `Updated box status to "${nextStatus}".` });
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Status update failed.",
      });
    }
  };

  const handleBatchAction = async (batchId, nextStatus) => {
    setFeedback({ type: "", text: "" });
    try {
      await api.patch(`/batches/${batchId}/status`, { status: nextStatus });
      setFeedback({ type: "success", text: `Batch moved to "${nextStatus}".` });
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Batch update failed.",
      });
    }
  };

  const handleVerifyPayment = async (paymentId) => {
    setFeedback({ type: "", text: "" });
    try {
      await api.patch(`/payments/${paymentId}/verify`);
      setFeedback({ type: "success", text: "Payment verified." });
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Verification failed.",
      });
    }
  };

  const handleRejectPayment = async (paymentId) => {
    setFeedback({ type: "", text: "" });
    try {
      await api.patch(`/payments/${paymentId}/reject`, {
        reason: rejectReason || "Invalid reference",
      });
      setRejectingId(null);
      setRejectReason("");
      setFeedback({ type: "info", text: "Payment rejected." });
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Rejection failed.",
      });
    }
  };

  const role = user?.role;
  const breadcrumb =
    role === "admin"
      ? "Admin Dashboard"
      : role === "pickup_staff"
      ? "Pickup Dashboard"
      : role === "shipment_staff"
      ? "Shipment Dashboard"
      : role === "delivery_staff"
      ? "Delivery Dashboard"
      : role === "payment_staff"
      ? "Payment Dashboard"
      : "Dashboard";

  const headerAction =
    role === "admin" ? (
      <Link
        to="/reports"
        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors whitespace-nowrap shrink-0"
      >
        <span>View Reports</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    ) : role === "shipment_staff" ? (
      <Link
        to="/boxes"
        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] whitespace-nowrap shrink-0"
      >
        <span>Assign Picked-Up Boxes</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    ) : role === "payment_staff" ? (
      <Link
        to="/payments"
        className="px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] whitespace-nowrap shrink-0"
      >
        Open Full Payments Ledger
      </Link>
    ) : null;

  if (loading || !data) {
    return (
      <AppLayout breadcrumb={breadcrumb} action={headerAction}>
        <div className="text-sm text-[var(--pp-muted)]">Loading workspace queue...</div>
      </AppLayout>
    );
  }

  const today = data.today || getPhToday();

  return (
    <AppLayout breadcrumb={breadcrumb} action={headerAction}>
      <div className="space-y-6">
        {feedback.text && <Alert type={feedback.type} message={feedback.text} />}

        {role === "admin" && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
                Operations Overview
              </h1>
              <p className="text-sm text-[var(--pp-muted)] mt-1">
                Live cargo volume, container batch fill rates, and verified PHP payment
                collections.
              </p>
            </div>

            {/* 6 Overview KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Total Boxes Booked
                </div>
                <div className="text-2xl font-bold font-mono text-[var(--pp-primary)] mt-2 tabular-nums">
                  {data.kpis.total_boxes}
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Shipments in Progress
                </div>
                <div className="text-2xl font-bold font-mono text-[var(--pp-accent)] mt-2 tabular-nums">
                  {data.kpis.in_progress}
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Delivered Boxes
                </div>
                <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2 tabular-nums">
                  {data.kpis.delivered_boxes}
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Delayed Batches
                </div>
                <div
                  className={`text-2xl font-bold font-mono mt-2 tabular-nums ${
                    Number(data.kpis.delayed_batches) > 0
                      ? "text-red-600 dark:text-red-400"
                      : "text-[var(--pp-text)]"
                  }`}
                >
                  {data.kpis.delayed_batches}
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Collected Payments
                </div>
                <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2 tabular-nums">
                  {formatPHP(data.kpis.collected_payments)}
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Outstanding Balances
                </div>
                <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400 mt-2 tabular-nums">
                  {formatPHP(data.kpis.outstanding_balances)}
                </div>
              </div>
            </div>

            <JobFunctionsGrid
              role={role}
              data={data}
              onBoxStatus={handleBoxAction}
              onVerifyPayment={handleVerifyPayment}
              onInspectBox={(id) => setInspectBoxId(id)}
            />

            <BatchBoard
              role={role}
              batches={data.activeBatches || []}
              onMoveStage={handleBatchAction}
              onInvalidMove={(msg) => setFeedback({ type: "error", text: msg })}
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <BoxesByStatusChart data={data.statusChart} />
              <BatchesPerMonthChart data={data.batchesPerMonth} />
              <CollectionsPerBatchChart data={data.collectionsPerBatch} />
            </div>

            {/* Active Shipment Batches Summary Table */}
            <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--pp-line)] flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[var(--pp-primary)]">
                    Active Shipment Batches
                  </h2>
                  <p className="text-xs text-[var(--pp-muted)] mt-0.5">
                    Batches with status "in transit" past ETA ({formatDateShort(today)}) are
                    flagged as delayed.
                  </p>
                </div>
                <Link
                  to="/batches"
                  className="text-xs font-semibold text-[var(--pp-accent)] hover:underline whitespace-nowrap"
                >
                  Manage batches →
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                      <th className="py-3 px-6">Batch Code</th>
                      <th className="py-3 px-4">Corridor</th>
                      <th className="py-3 px-4">ETA</th>
                      <th className="py-3 px-4">Box Count / Fill Rate</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-6 text-right">Unpaid Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                    {(data.activeBatches || []).map((bt) => {
                      const boxCount = Number(bt.box_count || 0);
                      const pct = Math.min(100, Math.round((boxCount / bt.max_boxes) * 100));
                      const delayed = isBatchDelayed(bt, today);
                      return (
                        <tr key={bt.batch_id} className="hover:bg-[var(--pp-subtle)]">
                          <td className="py-3 px-6 font-mono font-semibold text-[var(--pp-primary)]">
                            {bt.batch_code}
                          </td>
                          <td className="py-3 px-4 text-[var(--pp-text)]">
                            {bt.origin_country} → {bt.destination}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-[var(--pp-muted)]">
                            {formatDateShort(bt.eta)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-xs font-medium whitespace-nowrap">
                                {boxCount} / {bt.max_boxes} boxes
                              </span>
                              <div className="w-20 h-1.5 bg-[var(--pp-line)] rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[var(--pp-accent)]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <BatchStatusLabel status={bt.status} delayed={delayed} />
                          </td>
                          <td className="py-3 px-6 text-right font-mono font-semibold">
                            {formatPHP(bt.unpaid_balance ?? 0)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {role === "pickup_staff" && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
                Pickup Operations Queue
              </h1>
              <p className="text-sm text-[var(--pp-muted)] mt-1">
                Bookings awaiting overseas pickup. Payment totals and container batches are hidden
                from this role.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Bookings Waiting Pickup
                </div>
                <div className="text-2xl font-bold font-mono text-[var(--pp-primary)] mt-2">
                  {data.kpis.bookings_waiting_pickup}
                </div>
                <div className="text-xs text-[var(--pp-muted)] mt-1">
                  {(data.queue || []).filter((bx) => bx.status === "booked").length} box(es) in
                  booked stage
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Pickups Scheduled Today
                </div>
                <div className="text-2xl font-bold font-mono text-[var(--pp-accent)] mt-2">
                  {data.kpis.pickups_today}
                </div>
                <div className="text-xs text-[var(--pp-muted)] mt-1">
                  {formatDateShort(today)}
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Picked Up This Week
                </div>
                <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2">
                  {data.kpis.picked_up_recent}
                </div>
                <div className="text-xs text-[var(--pp-muted)] mt-1">
                  Ready for Shipment Staff batching
                </div>
              </div>
            </div>

            <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--pp-line)]">
                <h2 className="text-base font-semibold text-[var(--pp-primary)]">
                  Boxes to Pick Up (Sorted by Pickup Date)
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                      <th className="py-3 px-6">Tracking #</th>
                      <th className="py-3 px-4">Pickup Date &amp; Address</th>
                      <th className="py-3 px-4">Sender &amp; Contact</th>
                      <th className="py-3 px-4">Size &amp; Contents</th>
                      <th className="py-3 px-4">Recipient &amp; Province</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-6 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                    {(data.queue || []).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-[var(--pp-muted)]">
                          No boxes awaiting pickup right now.
                        </td>
                      </tr>
                    ) : (
                      (data.queue || []).map((bx) => (
                        <tr key={bx.box_id} className="hover:bg-[var(--pp-subtle)]/50">
                          <td
                            onClick={() => setInspectBoxId(bx.box_id)}
                            className="py-3 px-6 cursor-pointer"
                          >
                            <div className="font-mono font-semibold text-[var(--pp-primary)] hover:underline">
                              {bx.tracking_number}
                            </div>
                            <div className="text-xs font-mono text-[var(--pp-muted)]">
                              {formatBookingCode(bx.booking_id)}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <div className="font-mono font-semibold">
                              {formatDateShort(bx.pickup_date)}
                            </div>
                            <div className="text-[var(--pp-muted)] max-w-[220px]">
                              {bx.pickup_address}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <div className="font-medium">{bx.sender_name || "—"}</div>
                            <div className="font-mono text-[var(--pp-muted)]">
                              {bx.sender_contact || "—"}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <div className="font-semibold">{bx.size}</div>
                            <div className="text-[var(--pp-muted)] max-w-[200px] truncate">
                              {bx.declared_contents}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <div className="font-medium">{bx.recipient_name || "—"}</div>
                            <div className="text-[var(--pp-muted)]">{bx.province || "—"}</div>
                          </td>
                          <td className="py-3 px-4">
                            <BoxStatusLabel status={bx.status} />
                          </td>
                          <td className="py-3 px-6 text-right whitespace-nowrap">
                            {bx.status === "booked" ? (
                              <button
                                onClick={() => handleBoxAction(bx.box_id, "picked up")}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded hover:bg-[var(--pp-accent-hover)]"
                              >
                                Mark Picked Up
                              </button>
                            ) : (
                              <span className="text-xs text-[var(--pp-muted)]">Handed off</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {role === "shipment_staff" && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
                Shipment &amp; Batch Consolidation Queue
              </h1>
              <p className="text-sm text-[var(--pp-muted)] mt-1">
                Assign picked-up boxes into open containers and advance batches through in-transit
                and customs stages.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Unassigned Picked-Up Boxes
                </div>
                <div className="text-2xl font-bold font-mono text-[var(--pp-accent)] mt-2">
                  {data.kpis.unassigned_picked_up}
                </div>
                <div className="text-xs text-[var(--pp-muted)] mt-1">
                  Ready for open batch assignment
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                <div className="text-xs font-medium text-[var(--pp-muted)]">Open Batches</div>
                <div className="text-2xl font-bold font-mono text-[var(--pp-primary)] mt-2">
                  {data.kpis.open_batches}
                </div>
                <div className="text-xs text-[var(--pp-muted)] mt-1">
                  Accepting boxes before cutoff
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Batches In Transit
                </div>
                <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-2">
                  {data.kpis.in_transit_batches}
                </div>
                <div className="text-xs text-[var(--pp-muted)] mt-1">
                  Currently sailing to PH port
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                <div className="text-xs font-medium text-[var(--pp-muted)]">Delayed Batches</div>
                <div
                  className={`text-2xl font-bold font-mono mt-2 ${
                    Number(data.kpis.delayed_batches) > 0
                      ? "text-red-600 dark:text-red-400"
                      : ""
                  }`}
                >
                  {data.kpis.delayed_batches}
                </div>
                <div className="text-xs text-[var(--pp-muted)] mt-1">
                  In transit past target ETA
                </div>
              </div>
            </div>

            <BatchBoard
              role={role}
              batches={data.activeBatches || []}
              onMoveStage={handleBatchAction}
              onInvalidMove={(msg) => setFeedback({ type: "error", text: msg })}
            />

            <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--pp-line)] flex items-center justify-between">
                <h2 className="text-base font-semibold text-[var(--pp-primary)]">
                  Active Container Batches
                </h2>
                <Link
                  to="/batches"
                  className="text-xs font-semibold text-[var(--pp-accent)] hover:underline"
                >
                  Manage all batches →
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                      <th className="py-3 px-6">Batch Code</th>
                      <th className="py-3 px-4">Route</th>
                      <th className="py-3 px-4">Cutoff / ETA</th>
                      <th className="py-3 px-4">Fill Rate</th>
                      <th className="py-3 px-6 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                    {(data.activeBatches || []).map((bt) => {
                      const cnt = Number(bt.box_count || 0);
                      const pct = Math.min(100, Math.round((cnt / bt.max_boxes) * 100));
                      const delayed = isBatchDelayed(bt, today);
                      return (
                        <tr key={bt.batch_id} className="hover:bg-[var(--pp-subtle)]/50">
                          <td className="py-3 px-6 font-mono font-bold text-[var(--pp-primary)]">
                            {bt.batch_code}
                          </td>
                          <td className="py-3 px-4">
                            {bt.origin_country} → {bt.destination}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-[var(--pp-muted)]">
                            Cutoff {formatDateShort(bt.cutoff_date)} · ETA{" "}
                            {formatDateShort(bt.eta)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-xs font-semibold">
                                {cnt} / {bt.max_boxes} boxes
                              </span>
                              <div className="w-20 h-1.5 bg-[var(--pp-subtle)] rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[var(--pp-accent)]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-6 text-right">
                            <BatchStatusLabel status={bt.status} delayed={delayed} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {role === "delivery_staff" &&
          (() => {
            const queue = data.queue || [];
            const provinces = Array.from(
              new Set(queue.map((q) => q.province).filter(Boolean))
            ).sort();
            const filtered = queue.filter((q) =>
              provinceFilter === "all" ? true : q.province === provinceFilter
            );
            return (
              <>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
                      Local Philippine Delivery Queue
                    </h1>
                    <p className="text-sm text-[var(--pp-muted)] mt-1">
                      Boxes cleared through customs ready for dispatch and doorstep proof of
                      delivery. Payment info and sender contacts are hidden.
                    </p>
                  </div>
                  <select
                    value={provinceFilter}
                    onChange={(e) => setProvinceFilter(e.target.value)}
                    className="px-3 py-2 text-xs bg-[var(--pp-input-bg)] border border-[var(--pp-line)] rounded-md"
                  >
                    <option value="all">All Delivery Provinces</option>
                    {provinces.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                    <div className="text-xs font-medium text-[var(--pp-muted)]">
                      In Customs (Waiting Dispatch)
                    </div>
                    <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-2">
                      {data.kpis.in_customs}
                    </div>
                  </div>

                  <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                    <div className="text-xs font-medium text-[var(--pp-muted)]">
                      Out for Delivery
                    </div>
                    <div className="text-2xl font-bold font-mono text-[var(--pp-accent)] mt-2">
                      {data.kpis.out_for_delivery}
                    </div>
                  </div>

                  <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                    <div className="text-xs font-medium text-[var(--pp-muted)]">
                      Delivered This Week
                    </div>
                    <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2">
                      {data.kpis.delivered_count}
                    </div>
                  </div>
                </div>

                <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
                  <div className="px-6 py-4 border-b border-[var(--pp-line)]">
                    <h2 className="text-base font-semibold text-[var(--pp-primary)]">
                      Boxes by Destination Province
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                          <th className="py-3 px-6">Tracking #</th>
                          <th className="py-3 px-4">Province</th>
                          <th className="py-3 px-4">Recipient &amp; Delivery Address</th>
                          <th className="py-3 px-4">Recipient Mobile</th>
                          <th className="py-3 px-4">Batch ETA</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-6 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                        {filtered.map((bx) => (
                          <tr key={bx.box_id} className="hover:bg-[var(--pp-subtle)]/50">
                            <td
                              onClick={() => setInspectBoxId(bx.box_id)}
                              className="py-3 px-6 font-mono font-semibold text-[var(--pp-primary)] cursor-pointer hover:underline"
                            >
                              {bx.tracking_number}
                            </td>
                            <td className="py-3 px-4 font-semibold">{bx.province || "—"}</td>
                            <td className="py-3 px-4 text-xs">
                              <div className="font-medium">{bx.recipient_name || "—"}</div>
                              <div className="text-[var(--pp-muted)] max-w-[240px]">
                                {bx.recipient_address || "—"}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-[var(--pp-muted)]">
                              {bx.recipient_contact || "—"}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-[var(--pp-muted)]">
                              {bx.batch_code
                                ? `${bx.batch_code} · ${formatDateShort(bx.batch_eta)}`
                                : "—"}
                            </td>
                            <td className="py-3 px-4">
                              <BoxStatusLabel status={bx.status} />
                            </td>
                            <td className="py-3 px-6 text-right whitespace-nowrap">
                              {bx.status === "customs" && (
                                <button
                                  onClick={() =>
                                    handleBoxAction(bx.box_id, "out for delivery")
                                  }
                                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded hover:bg-[var(--pp-accent-hover)]"
                                >
                                  Dispatch Delivery
                                </button>
                              )}
                              {bx.status === "out for delivery" && (
                                <button
                                  onClick={() => handleBoxAction(bx.box_id, "delivered")}
                                  className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
                                >
                                  Mark Delivered
                                </button>
                              )}
                              {bx.status === "delivered" && (
                                <span className="text-xs text-[var(--pp-muted)]">Completed</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            );
          })()}

        {role === "payment_staff" && (
          <>
            <div>
              <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
                Payment Verification Queue
              </h1>
              <p className="text-sm text-[var(--pp-muted)] mt-1">
                Verify or reject sender payment submissions. Box contents and recipient addresses are
                hidden from this role.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Waiting Verification
                </div>
                <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-2">
                  {data.kpis.pending_verification}
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Collected This Month
                </div>
                <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2">
                  {formatPHP(data.kpis.collected_this_month)}
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Outstanding Balance
                </div>
                <div className="text-xl font-bold font-mono text-[var(--pp-primary)] mt-2">
                  {formatPHP(data.kpis.outstanding_balance)}
                </div>
              </div>

              <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
                <div className="text-xs font-medium text-[var(--pp-muted)]">
                  Unpaid Bookings
                </div>
                <div className="text-2xl font-bold font-mono text-red-600 dark:text-red-400 mt-2">
                  {data.kpis.unpaid_bookings}
                </div>
              </div>
            </div>

            <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--pp-line)]">
                <h2 className="text-base font-semibold text-[var(--pp-primary)]">
                  Pending Payment Submissions
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                      <th className="py-3 px-6">Payment &amp; Booking</th>
                      <th className="py-3 px-4">Sender</th>
                      <th className="py-3 px-4">Method &amp; Reference #</th>
                      <th className="py-3 px-4">Payment Date</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-6 text-right">Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                    {(data.pendingPayments || []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-[var(--pp-muted)]">
                          All submitted payments have been reviewed.
                        </td>
                      </tr>
                    ) : (
                      (data.pendingPayments || []).map((p) => (
                        <tr key={p.payment_id} className="hover:bg-[var(--pp-subtle)]/50">
                          <td className="py-3 px-6 font-mono font-semibold text-[var(--pp-primary)]">
                            {formatPaymentCode(p.payment_id)} · {formatBookingCode(p.booking_id)}
                          </td>
                          <td className="py-3 px-4">{p.sender_name || "—"}</td>
                          <td className="py-3 px-4 text-xs">
                            <span className="font-semibold capitalize">{p.method}</span>
                            <span className="mx-1.5 opacity-40">·</span>
                            <span className="font-mono">{p.reference_number}</span>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-[var(--pp-muted)]">
                            {formatDateShort(p.payment_date)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold">
                            {formatPHP(p.amount)}
                          </td>
                          <td className="py-3 px-6 text-right whitespace-nowrap">
                            {rejectingId === p.payment_id ? (
                              <div className="inline-flex items-center gap-2">
                                <input
                                  type="text"
                                  value={rejectReason}
                                  onChange={(e) => setRejectReason(e.target.value)}
                                  placeholder="Reason for rejection"
                                  className="px-2 py-1 text-xs border border-[var(--pp-line)] rounded bg-[var(--pp-input-bg)]"
                                />
                                <button
                                  onClick={() => handleRejectPayment(p.payment_id)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 rounded"
                                >
                                  Confirm
                                </button>
                                <button
                                  onClick={() => setRejectingId(null)}
                                  className="text-xs text-[var(--pp-muted)]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  onClick={() => handleVerifyPayment(p.payment_id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded hover:bg-[var(--pp-accent-hover)]"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  <span>Verify</span>
                                </button>
                                <button
                                  onClick={() => {
                                    setRejectingId(p.payment_id);
                                    setRejectReason("");
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-600 border border-red-300 rounded hover:bg-red-500/10"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Reject</span>
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      <BoxDetailModal
        boxId={inspectBoxId}
        onClose={() => setInspectBoxId(null)}
        onUpdated={load}
      />
    </AppLayout>
  );
}
