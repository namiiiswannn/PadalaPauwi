import { useEffect, useState } from "react";
import { CheckCircle, Plus, XCircle } from "lucide-react";
import api from "../../services/api";
import { useUndo } from "../../context/UndoContext";
import {
  formatBookingCode,
  formatDateShort,
  formatPaymentCode,
  formatPHP,
  getPhToday,
} from "../../utils/format";
import {
  validatePaymentAmount,
  validatePaymentDate,
  validatePaymentReference,
} from "../../utils/validators";
import { AppLayout } from "../../components/layout/AppLayout";
import { Alert } from "../../components/ui/Alert";
import { FormField, inputClass } from "../../components/ui/FormField";
import { Modal } from "../../components/ui/Modal";
import { PaymentStatusLabel } from "../../components/ui/StatusText";

export function PaymentsPage() {
  const { undoTick } = useUndo();
  const today = getPhToday();
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);

  const [bookingId, setBookingId] = useState("");
  const [method, setMethod] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(today);
  const [dirty, setDirty] = useState({});

  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });

  const load = async () => {
    const [bkRes, pyRes] = await Promise.all([api.get("/bookings"), api.get("/payments")]);
    const bks = bkRes.data.bookings || [];
    setBookings(bks);
    setPayments(pyRes.data.payments || []);
    setBookingId((prev) => (prev || (bks[0] ? String(bks[0].booking_id) : "")));
  };

  useEffect(() => {
    load();
  }, [undoTick]);

  const selectedBooking = bookings.find((b) => String(b.booking_id) === String(bookingId));
  const selectedBalance = selectedBooking ? Number(selectedBooking.balance ?? 0) : 0;

  const duplicateRefErr =
    dirty.ref &&
    method &&
    payments.some(
      (p) =>
        p.method === method &&
        String(p.reference_number || "").toUpperCase() ===
          String(referenceNumber || "").trim().toUpperCase() &&
        p.status !== "rejected"
    )
      ? "This reference number was already used."
      : null;

  const refErr =
    dirty.ref && method
      ? validatePaymentReference(method, referenceNumber) || duplicateRefErr
      : null;
  const amountErr = dirty.amount ? validatePaymentAmount(amount, selectedBalance) : null;
  const dateErr =
    dirty.date && selectedBooking
      ? validatePaymentDate(paymentDate, selectedBooking.created_at, today)
      : null;

  const isFormValid =
    Boolean(selectedBooking) &&
    selectedBalance > 0 &&
    Boolean(method) &&
    validatePaymentReference(method, referenceNumber) === null &&
    duplicateRefErr === null &&
    validatePaymentAmount(amount, selectedBalance) === null &&
    validatePaymentDate(paymentDate, selectedBooking?.created_at || today, today) === null;

  const refPlaceholder =
    method === "GCash"
      ? "1234567890123"
      : method === "bank transfer"
      ? "BDO20261030005521"
      : method === "cash"
      ? "OR-000123"
      : "Select payment method first";

  const refHelper =
    method === "GCash"
      ? "13 digits, no spaces"
      : method === "bank transfer"
      ? "10 to 20 capital letters and digits"
      : method === "cash"
      ? "Official receipt OR- followed by 6 digits"
      : "Disabled until payment method is selected";

  const bookingRows = bookings.filter((bk) =>
    filterStatus === "all" ? true : bk.payment_status === filterStatus
  );

  const handleRecord = async (e) => {
    e.preventDefault();
    setDirty({ ref: true, amount: true, date: true });
    if (!isFormValid) return;

    try {
      await api.post("/payments", {
        booking_id: Number(bookingId),
        method,
        reference_number: referenceNumber,
        amount,
        payment_date: paymentDate,
      });
      setModalOpen(false);
      setMethod("");
      setReferenceNumber("");
      setAmount("");
      setDirty({});
      setMsg({
        type: "success",
        text: `Recorded ${method} payment (${referenceNumber.trim().toUpperCase()}) pending verification.`,
      });
      load();
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Failed to record payment.",
      });
    }
  };

  const handleVerify = async (id) => {
    try {
      await api.patch(`/payments/${id}/verify`);
      setMsg({
        type: "success",
        text: "Payment verified and booking balance updated.",
      });
      load();
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Failed to verify payment.",
      });
    }
  };

  const handleReject = async (id) => {
    try {
      await api.patch(`/payments/${id}/reject`, {
        reason: rejectReason.trim() || "Reference could not be matched in statement",
      });
      setRejectingId(null);
      setRejectReason("");
      setMsg({ type: "info", text: "Payment marked as rejected." });
      load();
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Failed to reject payment.",
      });
    }
  };

  return (
    <AppLayout
      breadcrumb="Payments"
      action={
        <button
          onClick={() => {
            setDirty({});
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Record Payment</span>
        </button>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
              Booking Payments & Verification
            </h1>
            <p className="text-sm text-[var(--pp-muted)] mt-1">
              Booking payment status is computed automatically from verified GCash,
              bank transfer, and cash payments.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[var(--pp-subtle)] border border-[var(--pp-line)] rounded-md self-start">
            {["all", "unpaid", "partially paid", "fully paid"].map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap ${
                  filterStatus === st
                    ? "bg-[var(--pp-surface)] text-[var(--pp-primary)] shadow-sm"
                    : "text-[var(--pp-muted)] hover:text-[var(--pp-text)]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {msg.text && <Alert type={msg.type} message={msg.text} />}

        {/* Bookings Payment Summary */}
        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--pp-line)]">
            <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
              Booking Balances Ledger
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                  <th className="py-3 px-6">Booking</th>
                  <th className="py-3 px-4">OFW Sender</th>
                  <th className="py-3 px-4 text-right">Total Due</th>
                  <th className="py-3 px-4 text-right">Verified Paid</th>
                  <th className="py-3 px-4 text-right">Pending</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                  <th className="py-3 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                {bookingRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-xs text-[var(--pp-muted)]"
                    >
                      No bookings match this payment status filter.
                    </td>
                  </tr>
                ) : (
                  bookingRows.map((bk) => (
                    <tr key={bk.booking_id} className="hover:bg-[var(--pp-subtle)]">
                      <td className="py-3 px-6">
                        <div className="font-mono font-semibold text-[var(--pp-primary)]">
                          {formatBookingCode(bk.booking_id)}
                        </div>
                        <div className="text-xs text-[var(--pp-muted)]">
                          {bk.box_count ?? 0} box(es) · {formatDateShort(bk.created_at)}
                        </div>
                      </td>
                      <td className="py-3 px-4">{bk.sender_name || "—"}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatPHP(bk.total_amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                        {formatPHP(bk.verified_total ?? 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                        {Number(bk.pending_total || 0) > 0
                          ? formatPHP(bk.pending_total)
                          : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatPHP(bk.balance ?? bk.total_amount)}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <PaymentStatusLabel status={bk.payment_status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Individual Payment Transactions */}
        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--pp-line)]">
            <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
              Payment Transactions & Verification Queue
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                  <th className="py-3 px-6">Payment & Date</th>
                  <th className="py-3 px-4">Booking</th>
                  <th className="py-3 px-4">Method & Reference #</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                {payments.map((p) => (
                  <tr key={p.payment_id} className="hover:bg-[var(--pp-subtle)]">
                    <td className="py-3 px-6 text-xs">
                      <div className="font-mono font-semibold text-[var(--pp-primary)]">
                        {formatPaymentCode(p.payment_id)}
                      </div>
                      <div className="font-mono text-[var(--pp-muted)]">
                        {formatDateShort(p.payment_date)}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold">
                      {formatBookingCode(p.booking_id)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className="font-semibold capitalize">{p.method}</span>
                      <span className="mx-1.5 text-[var(--pp-muted)]">·</span>
                      <span className="font-mono text-[var(--pp-muted)]">
                        {p.reference_number}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {formatPHP(p.amount)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {p.status === "verified" && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          Verified by {p.verifier_name || "Staff"} ·{" "}
                          {formatDateShort(p.verified_at || "")}
                        </span>
                      )}
                      {p.status === "pending" && (
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                          Pending verification
                        </span>
                      )}
                      {p.status === "rejected" && (
                        <div>
                          <span className="text-red-600 dark:text-red-400 font-semibold">
                            Rejected
                          </span>
                          {p.rejection_reason && (
                            <div className="text-[11px] text-[var(--pp-muted)]">
                              {p.rejection_reason}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-6 text-right">
                      {p.status === "pending" ? (
                        rejectingId === p.payment_id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="text"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="Reason for rejection"
                              className="px-2 py-1 text-xs bg-[var(--pp-input-bg)] border border-[var(--pp-line)] rounded w-40"
                            />
                            <button
                              onClick={() => handleReject(p.payment_id)}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 rounded"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setRejectingId(null)}
                              className="px-2 py-1 text-xs text-[var(--pp-muted)]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleVerify(p.payment_id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded hover:bg-[var(--pp-accent-hover)]"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>Verify</span>
                            </button>
                            <button
                              onClick={() => {
                                setRejectingId(p.payment_id);
                                setRejectReason("");
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-600 dark:text-red-400 border border-red-400/50 rounded hover:bg-red-500/10"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </div>
                        )
                      ) : (
                        <span className="text-xs text-[var(--pp-muted)]">Locked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      <Modal
        open={modalOpen}
        title="Record Booking Payment"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleRecord} className="space-y-4">
          <FormField
            label="Booking"
            helperText="Select booking with remaining balance"
            required
          >
            <select
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              className={inputClass(false)}
            >
              {bookings.map((bk) => (
                <option key={bk.booking_id} value={bk.booking_id}>
                  {formatBookingCode(bk.booking_id)} — {bk.sender_name} (Bal:{" "}
                  {formatPHP(bk.balance ?? bk.total_amount)})
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            label="Payment Method"
            helperText="Staff may record GCash, bank transfer, or cash"
            required
          >
            <select
              value={method}
              onChange={(e) => {
                setMethod(e.target.value);
                setReferenceNumber("");
                setDirty((d) => ({ ...d, ref: false }));
              }}
              className={inputClass(false)}
            >
              <option value="">Select payment method…</option>
              <option value="GCash">GCash</option>
              <option value="bank transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
            </select>
          </FormField>

          <FormField
            label="Reference / OR Number"
            helperText={refHelper}
            error={refErr}
            required
          >
            <input
              type="text"
              disabled={!method}
              value={referenceNumber}
              onChange={(e) => {
                setReferenceNumber(e.target.value);
                setDirty((d) => ({ ...d, ref: true }));
              }}
              placeholder={refPlaceholder}
              className={inputClass(Boolean(refErr), "font-mono disabled:opacity-50")}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField
              label="Amount (PHP)"
              helperText={`Max ${formatPHP(selectedBalance)}`}
              error={amountErr}
              required
            >
              <input
                type="text"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setDirty((d) => ({ ...d, amount: true }));
                }}
                placeholder="1800.00"
                className={inputClass(Boolean(amountErr), "font-mono")}
              />
            </FormField>

            <FormField
              label="Payment Date"
              helperText="Today or earlier"
              error={dateErr}
              required
            >
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => {
                  setPaymentDate(e.target.value);
                  setDirty((d) => ({ ...d, date: true }));
                }}
                placeholder="YYYY-MM-DD"
                className={inputClass(Boolean(dateErr), "font-mono")}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--pp-line)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isFormValid}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] disabled:opacity-40"
            >
              Save Payment
            </button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
