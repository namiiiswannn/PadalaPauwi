import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PlusCircle } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useUndo } from "../../context/UndoContext";
import { formatDateShort, formatPHP } from "../../utils/format";
import { AppLayout } from "../../components/layout/AppLayout";
import { BoxDetailModal } from "../../components/boxes/BoxDetailModal";
import { BoxStatusLabel, PaymentStatusLabel } from "../../components/ui/StatusText";

export function ClientDashboardPage() {
  const { user } = useAuth();
  const { undoTick } = useUndo();
  const [summary, setSummary] = useState(null);
  const [selectedBoxId, setSelectedBoxId] = useState(null);

  const load = () => {
    api.get("/dashboard").then((res) => setSummary(res.data));
  };

  useEffect(() => {
    load();
  }, [undoTick]);

  const statusRows = summary?.boxes_by_status || [];
  const totalBoxes = statusRows.reduce((s, r) => s + Number(r.count || 0), 0);
  const deliveredCount = Number(
    statusRows.find((r) => r.status === "delivered")?.count || 0
  );
  const activeCount = Math.max(0, totalBoxes - deliveredCount);
  const recentBoxes = summary?.recent_boxes || [];

  return (
    <AppLayout
      breadcrumb="My Dashboard"
      action={
        <Link
          to="/client/book"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>Book New Box</span>
        </Link>
      }
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
            Welcome back, {user?.name || "Sender"}
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            Monitor your balikbayan boxes from overseas pickup to family delivery.
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
            <div className="text-xs font-medium text-[var(--pp-muted)]">Total Boxes</div>
            <div className="text-2xl font-bold font-mono text-[var(--pp-primary)] mt-2">
              {totalBoxes}
            </div>
            <div className="text-xs text-[var(--pp-muted)] mt-1">
              Across {summary?.total_bookings ?? 0} booking(s)
            </div>
          </div>

          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
            <div className="text-xs font-medium text-[var(--pp-muted)]">
              Active Shipments
            </div>
            <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-2">
              {activeCount}
            </div>
            <div className="text-xs text-[var(--pp-muted)] mt-1">
              Booked through out for delivery
            </div>
          </div>

          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
            <div className="text-xs font-medium text-[var(--pp-muted)]">
              Delivered Boxes
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2">
              {deliveredCount}
            </div>
            <div className="text-xs text-[var(--pp-muted)] mt-1">
              {summary?.recipient_count ?? 0} saved recipient(s)
            </div>
          </div>

          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
            <div className="text-xs font-medium text-[var(--pp-muted)]">
              Outstanding Balance
            </div>
            <div className="text-xl font-bold font-mono text-[var(--pp-primary)] mt-2">
              {formatPHP(summary?.outstanding_balance ?? 0)}
            </div>
            <div className="text-xs text-[var(--pp-muted)] mt-1">
              Verified payments applied
            </div>
          </div>
        </div>

        {/* My Recent Boxes Table */}
        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--pp-line)] flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--pp-primary)]">
                My Recent Boxes
              </h2>
              <p className="text-xs text-[var(--pp-muted)] mt-0.5">
                Click any tracking number to view milestone history or edit booked boxes.
              </p>
            </div>
            <Link
              to="/client/boxes"
              className="text-xs font-semibold text-[var(--pp-accent)] hover:underline whitespace-nowrap"
            >
              View all boxes →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                  <th className="py-3 px-6">Tracking Number</th>
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Province</th>
                  <th className="py-3 px-4">Batch / ETA</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Booking Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                {recentBoxes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[var(--pp-muted)]">
                      You have no booked boxes yet. Click "Book New Box" to start.
                    </td>
                  </tr>
                ) : (
                  recentBoxes.map((bx) => (
                    <tr
                      key={bx.box_id}
                      onClick={() => setSelectedBoxId(bx.box_id)}
                      className="hover:bg-[var(--pp-subtle)]/50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-6 font-mono font-semibold text-[var(--pp-primary)]">
                        {bx.tracking_number}
                      </td>
                      <td className="py-3 px-4">{bx.recipient_name || "—"}</td>
                      <td className="py-3 px-4 text-[var(--pp-muted)]">
                        {bx.province || "—"}
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--pp-muted)] font-mono">
                        {bx.batch_code
                          ? `${bx.batch_code} · ${formatDateShort(bx.batch_eta)}`
                          : "Awaiting pickup"}
                      </td>
                      <td className="py-3 px-4">
                        <BoxStatusLabel status={bx.status} />
                      </td>
                      <td className="py-3 px-6 text-right">
                        {bx.payment_status ? (
                          <PaymentStatusLabel status={bx.payment_status} />
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <BoxDetailModal
        boxId={selectedBoxId}
        onClose={() => setSelectedBoxId(null)}
        onUpdated={load}
      />
    </AppLayout>
  );
}
