import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PlusCircle, Search } from "lucide-react";
import api from "../../services/api";
import { useUndo } from "../../context/UndoContext";
import { BOX_STATUS_ORDER } from "../../utils/constants";
import { formatBookingCode, formatDateShort, formatPHP } from "../../utils/format";
import { AppLayout } from "../../components/layout/AppLayout";
import { BoxDetailModal } from "../../components/boxes/BoxDetailModal";
import { inputClass } from "../../components/ui/FormField";
import { Pagination } from "../../components/ui/Pagination";
import { BoxStatusLabel, PaymentStatusLabel } from "../../components/ui/StatusText";

export function ClientBoxesPage() {
  const { undoTick } = useUndo();
  const [boxes, setBoxes] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selectedBoxId, setSelectedBoxId] = useState(null);

  const load = async () => {
    const res = await api.get("/boxes", {
      params: { search, status: statusFilter, page, limit },
    });
    setBoxes(res.data.boxes || []);
    setTotal(res.data.pagination?.total || 0);
  };

  useEffect(() => {
    load();
  }, [search, statusFilter, page, limit, undoTick]);

  return (
    <AppLayout
      breadcrumb="My Bookings & Boxes"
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
            My Bookings & Boxes
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            Inspect full box timelines, declared contents, and edit or cancel boxes
            while status is "booked".
          </p>
        </div>

        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--pp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              maxLength={50}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tracking no., recipient, or province"
              className={inputClass(false, "pl-9")}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={inputClass(false, "md:w-52")}
          >
            <option value="all">All Statuses</option>
            {BOX_STATUS_ORDER.map((s) => (
              <option key={s} value={s} className="capitalize">
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                  <th className="py-3 px-6">Tracking Number</th>
                  <th className="py-3 px-4">Size & Booking</th>
                  <th className="py-3 px-4">Recipient & Province</th>
                  <th className="py-3 px-4">Batch / ETA</th>
                  <th className="py-3 px-4">Box Status</th>
                  <th className="py-3 px-6 text-right">Booking Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                {boxes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[var(--pp-muted)]">
                      No matching boxes found.
                    </td>
                  </tr>
                ) : (
                  boxes.map((bx) => (
                    <tr
                      key={bx.box_id}
                      onClick={() => setSelectedBoxId(bx.box_id)}
                      className="hover:bg-[var(--pp-subtle)]/50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-6">
                        <div className="font-mono font-semibold text-[var(--pp-primary)]">
                          {bx.tracking_number}
                        </div>
                        <div className="text-xs text-[var(--pp-muted)] truncate max-w-[220px]">
                          {bx.declared_contents}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--pp-muted)]">
                        <span className="font-semibold text-[var(--pp-text)]">
                          {bx.size}
                        </span>
                        <span className="mx-1.5 opacity-40">·</span>
                        <span className="font-mono">
                          {formatBookingCode(bx.booking_id)}
                        </span>
                        {bx.booking_total !== undefined && (
                          <div className="font-mono mt-0.5">
                            {formatPHP(bx.booking_total)} total
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{bx.recipient_name || "—"}</div>
                        <div className="text-xs text-[var(--pp-muted)]">
                          {bx.province || "—"}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-[var(--pp-muted)]">
                        {bx.batch_code ? (
                          <>
                            <div>{bx.batch_code}</div>
                            <div>ETA {formatDateShort(bx.batch_eta)}</div>
                          </>
                        ) : (
                          <span>Unassigned</span>
                        )}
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
        boxId={selectedBoxId}
        onClose={() => setSelectedBoxId(null)}
        onUpdated={load}
      />
    </AppLayout>
  );
}
