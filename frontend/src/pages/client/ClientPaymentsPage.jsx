import { useEffect, useState } from "react";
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
import { PaymentStatusLabel } from "../../components/ui/StatusText";

export function ClientPaymentsPage() {
  const { undoTick } = useUndo();
  const today = getPhToday();
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [bookingId, setBookingId] = useState("");
  const [method, setMethod] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(today);
  const [dirty, setDirty] = useState({});
  const [msg, setMsg] = useState({ type: "", text: "" });

  const load = async () => {
    const [bkRes, pyRes] = await Promise.all([api.get("/bookings"), api.get("/payments")]);
    const bks = bkRes.data.bookings || [];
    setBookings(bks);
    setPayments(pyRes.data.payments || []);
    setBookingId((prev) => {
      if (prev) return prev;
      const firstPayable = bks.find((b) => Number(b.balance ?? 0) > 0);
      return String(firstPayable?.booking_id || bks[0]?.booking_id || "");
    });
  };

  useEffect(() => {
    load();
  }, [undoTick]);

  const selectedBooking = bookings.find((b) => String(b.booking_id) === String(bookingId));
  const remainingBalance = selectedBooking ? Number(selectedBooking.balance ?? 0) : 0;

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
  const amountErr = dirty.amount ? validatePaymentAmount(amount, remainingBalance) : null;
  const dateErr =
    dirty.date && selectedBooking
      ? validatePaymentDate(paymentDate, selectedBooking.created_at, today)
      : null;

  const isFormValid =
    Boolean(selectedBooking) &&
    remainingBalance > 0 &&
    (method === "GCash" || method === "bank transfer") &&
    validatePaymentReference(method, referenceNumber) === null &&
    duplicateRefErr === null &&
    validatePaymentAmount(amount, remainingBalance) === null &&
    validatePaymentDate(paymentDate, selectedBooking?.created_at || today, today) === null;

  const refPlaceholder =
    method === "GCash"
      ? "1234567890123"
      : method === "bank transfer"
      ? "BDO20261030005521"
      : "Choose method first";

  const refHelper =
    method === "GCash"
      ? "13 digits, no spaces"
      : method === "bank transfer"
      ? "10 to 20 capital letters and digits, no spaces"
      : "Disabled until payment method is selected";

  const handleSubmit = async (e) => {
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
      setMsg({
        type: "success",
        text: `Submitted ${method} payment (${referenceNumber.trim().toUpperCase()}) pending verification.`,
      });
      setMethod("");
      setReferenceNumber("");
      setAmount("");
      setDirty({});
      load();
    } catch (err) {
      setMsg({ type: "error", text: err.response?.data?.message || "Payment failed." });
    }
  };

  return (
    <AppLayout breadcrumb="Submit Payment">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
            Submit Booking Payment
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            Submit GCash or bank transfer details. Payments count toward your balance
            once verified by Payment Staff.
          </p>
        </div>

        {msg.text && <Alert type={msg.type} message={msg.text} />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Submit Payment Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-6 space-y-4 self-start"
          >
            <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
              New Payment Submission
            </h2>

            <FormField
              label="Booking"
              helperText="Select a booking with remaining PHP balance"
              required
            >
              <select
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value)}
                className={inputClass(false)}
              >
                {bookings.map((bk) => (
                  <option key={bk.booking_id} value={bk.booking_id}>
                    {formatBookingCode(bk.booking_id)} — Balance:{" "}
                    {formatPHP(bk.balance ?? bk.total_amount)}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="Payment Method"
              helperText="Senders may submit GCash or bank transfer"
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
              </select>
            </FormField>

            <FormField
              label="Reference Number"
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                label="Amount (PHP)"
                helperText={`Max ${formatPHP(remainingBalance)}`}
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
                helperText="Today or earlier (YYYY-MM-DD)"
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

            <button
              type="submit"
              disabled={!isFormValid}
              className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors disabled:opacity-40"
            >
              Submit Payment for Verification
            </button>
          </form>

          {/* My Bookings & Payments History */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--pp-line)]">
                <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
                  My Booking Balances
                </h2>
              </div>
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                    <th className="py-2.5 px-6">Booking</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                    <th className="py-2.5 px-4 text-right">Verified</th>
                    <th className="py-2.5 px-6 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pp-line)]">
                  {bookings.map((bk) => (
                    <tr key={bk.booking_id}>
                      <td className="py-3 px-6 font-mono font-semibold text-[var(--pp-primary)]">
                        {formatBookingCode(bk.booking_id)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono">
                        {formatPHP(bk.total_amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400">
                        {formatPHP(bk.verified_total ?? 0)}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <PaymentStatusLabel status={bk.payment_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--pp-line)]">
                <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
                  Submitted Payment Transactions
                </h2>
              </div>
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                    <th className="py-2.5 px-6">Payment</th>
                    <th className="py-2.5 px-4">Method & Ref #</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-6 text-right">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pp-line)]">
                  {payments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-8 text-center text-xs text-[var(--pp-muted)]"
                      >
                        No payments submitted yet.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr key={p.payment_id}>
                        <td className="py-3 px-6 text-xs">
                          <div className="font-mono font-semibold">
                            {formatPaymentCode(p.payment_id)} ·{" "}
                            {formatBookingCode(p.booking_id)}
                          </div>
                          <div className="text-[var(--pp-muted)] font-mono">
                            {formatDateShort(p.payment_date)}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <div className="font-medium capitalize">{p.method}</div>
                          <div className="font-mono text-[var(--pp-muted)]">
                            {p.reference_number}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold">
                          {formatPHP(p.amount)}
                        </td>
                        <td className="py-3 px-6 text-right text-xs">
                          {p.status === "verified" && (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              Verified
                            </span>
                          )}
                          {p.status === "pending" && (
                            <span className="font-semibold text-amber-600 dark:text-amber-400">
                              Pending
                            </span>
                          )}
                          {p.status === "rejected" && (
                            <span className="font-semibold text-red-600 dark:text-red-400">
                              Rejected
                            </span>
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
      </div>
    </AppLayout>
  );
}
