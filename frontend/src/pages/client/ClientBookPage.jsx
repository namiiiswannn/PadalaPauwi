import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import api from "../../services/api";
import { BOX_RATES, BOX_SIZES, BOX_SIZE_SPECS } from "../../utils/constants";
import { formatPHP, getPhToday } from "../../utils/format";
import {
  validateAddress,
  validateDeclaredContents,
  validatePickupDate,
} from "../../utils/validators";
import { AppLayout } from "../../components/layout/AppLayout";
import { FormField, inputClass } from "../../components/ui/FormField";

export function ClientBookPage() {
  const navigate = useNavigate();
  const today = getPhToday();
  const [recipients, setRecipients] = useState([]);
  const [rates, setRates] = useState(BOX_RATES);
  const [pickupDate, setPickupDate] = useState(today);
  const [pickupAddress, setPickupAddress] = useState("");
  const [items, setItems] = useState([
    { id: 1, recipient_id: "", size: "Regular", declared_contents: "" },
  ]);
  const [dirty, setDirty] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [createdTracking, setCreatedTracking] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get("/recipients"),
      api.get("/settings").catch(() => ({ data: { settings: null } })),
    ]).then(([recRes, setRes]) => {
      const list = recRes.data.recipients || [];
      setRecipients(list);
      if (list[0]) {
        setItems([
          {
            id: 1,
            recipient_id: String(list[0].recipient_id),
            size: "Regular",
            declared_contents: "",
          },
        ]);
      }
      if (setRes.data?.settings?.rates) {
        setRates(setRes.data.settings.rates);
      }
    });
  }, []);

  const mark = (k) => setDirty((p) => ({ ...p, [k]: true }));

  const addBoxRow = () => {
    if (items.length >= 20) return;
    setItems((prev) => [
      ...prev,
      {
        id: Date.now(),
        recipient_id: String(recipients[0]?.recipient_id || ""),
        size: "Regular",
        declared_contents: "",
      },
    ]);
  };

  const removeBoxRow = (id) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const updateRow = (id, patch) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const pickupDateErr = dirty.pickupDate ? validatePickupDate(pickupDate, today) : null;
  const pickupAddrErr = dirty.pickupAddress ? validateAddress(pickupAddress) : null;

  const allItemsValid =
    items.length >= 1 &&
    items.length <= 20 &&
    items.every(
      (i) =>
        Number(i.recipient_id) > 0 &&
        BOX_SIZES.includes(i.size) &&
        validateDeclaredContents(i.declared_contents) === null
    );

  const isFormValid =
    validatePickupDate(pickupDate, today) === null &&
    validateAddress(pickupAddress) === null &&
    allItemsValid;

  const totalAmount = items.reduce(
    (sum, item) => sum + Number(rates[item.size] ?? BOX_RATES[item.size] ?? 0),
    0
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setDirty({ pickupDate: true, pickupAddress: true });
    setServerError("");
    if (!isFormValid) return;

    setSubmitting(true);
    try {
      const res = await api.post("/bookings", {
        pickup_date: pickupDate,
        pickup_address: pickupAddress,
        items: items.map((i) => ({
          recipient_id: Number(i.recipient_id),
          size: i.size,
          declared_contents: i.declared_contents,
        })),
      });
      const trackingNumbers = (res.data?.boxes || []).map((b) => b.tracking_number);
      setCreatedTracking(trackingNumbers);
    } catch (err) {
      setServerError(err.response?.data?.message || "Unable to submit booking.");
    } finally {
      setSubmitting(false);
    }
  };

  if (createdTracking) {
    return (
      <AppLayout breadcrumb="Book Boxes / Confirmation">
        <div className="max-w-2xl bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-8">
          <CheckCircle2 className="w-10 h-10 text-[var(--pp-accent)] mb-3" />
          <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
            Booking Submitted
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            Each box has been assigned a permanent tracking number. Share these with
            your recipients so they can track progress publicly.
          </p>

          <div className="mt-6 border border-[var(--pp-line)] rounded-md divide-y divide-[var(--pp-line)]">
            {createdTracking.map((code, idx) => (
              <div
                key={code}
                className="px-4 py-3 flex items-center justify-between text-sm"
              >
                <span className="text-[var(--pp-muted)]">Box #{idx + 1}</span>
                <span className="font-mono font-bold text-[var(--pp-primary)]">
                  {code}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => navigate("/client/boxes")}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)]"
            >
              View My Bookings & Boxes
            </button>
            <button
              onClick={() => navigate("/client/payments")}
              className="px-4 py-2 text-xs font-semibold border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)]"
            >
              Submit Payment
            </button>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout breadcrumb="Book Boxes">
      <div className="max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
            Book Balikbayan Boxes
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            Schedule 1 to 20 boxes per pickup booking. All fields must pass format
            validation.
          </p>
        </div>

        {recipients.length === 0 && (
          <div className="p-4 rounded-md bg-amber-500/10 border border-amber-500/30 text-sm flex items-center justify-between">
            <span>
              You need at least one saved Philippine recipient before creating a
              booking.
            </span>
            <Link
              to="/client/recipients"
              className="font-semibold text-[var(--pp-primary)] underline ml-4 whitespace-nowrap"
            >
              Add Recipient →
            </Link>
          </div>
        )}

        {serverError && (
          <div className="p-3.5 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
              01. Overseas Pickup Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField
                label="Preferred Pickup Date"
                helperText="Today up to 90 days ahead (YYYY-MM-DD)"
                error={pickupDateErr}
                required
              >
                <input
                  type="date"
                  value={pickupDate}
                  onChange={(e) => {
                    setPickupDate(e.target.value);
                    mark("pickupDate");
                  }}
                  placeholder="YYYY-MM-DD"
                  className={inputClass(Boolean(pickupDateErr), "font-mono")}
                />
              </FormField>

              <div className="sm:col-span-2">
                <FormField
                  label="Overseas Pickup Address"
                  helperText="At least street/building and city, separated by commas"
                  error={pickupAddrErr}
                  required
                >
                  <input
                    type="text"
                    value={pickupAddress}
                    onChange={(e) => {
                      setPickupAddress(e.target.value);
                      mark("pickupAddress");
                    }}
                    placeholder="Flat 304 Al Rigga Rd., Deira, Dubai"
                    className={inputClass(Boolean(pickupAddrErr))}
                  />
                </FormField>
              </div>
            </div>
          </div>

          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
                02. Boxes in This Pickup ({items.length} / 20)
              </h2>
              <button
                type="button"
                disabled={items.length >= 20}
                onClick={addBoxRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)] disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Box</span>
              </button>
            </div>

            <div className="divide-y divide-[var(--pp-line)]">
              {items.map((item, idx) => {
                const contentKey = `contents_${item.id}`;
                const contentsErr = dirty[contentKey]
                  ? validateDeclaredContents(item.declared_contents)
                  : null;
                const recErr =
                  dirty[`rec_${item.id}`] && !Number(item.recipient_id)
                    ? "Select a recipient."
                    : null;

                return (
                  <div key={item.id} className="py-5 first:pt-2 last:pb-0 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-semibold text-[var(--pp-muted)]">
                        Box #{idx + 1} · {formatPHP(rates[item.size] ?? BOX_RATES[item.size])}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeBoxRow(item.id)}
                          className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField
                        label="Philippine Recipient"
                        helperText="Only your saved recipients"
                        error={recErr}
                        required
                      >
                        <select
                          value={item.recipient_id}
                          onChange={(e) => {
                            updateRow(item.id, { recipient_id: e.target.value });
                            mark(`rec_${item.id}`);
                          }}
                          className={inputClass(Boolean(recErr))}
                        >
                          <option value="">Select recipient…</option>
                          {recipients.map((r) => (
                            <option key={r.recipient_id} value={r.recipient_id}>
                              {r.name} — {r.province}
                            </option>
                          ))}
                        </select>
                      </FormField>

                      <FormField label="Box Size" helperText="Mini, Regular, or Mega" required>
                        <select
                          value={item.size}
                          onChange={(e) => updateRow(item.id, { size: e.target.value })}
                          className={inputClass(false)}
                        >
                          {BOX_SIZES.map((s) => (
                            <option key={s} value={s}>
                              {s} ({formatPHP(rates[s] ?? BOX_RATES[s])}) —{" "}
                              {BOX_SIZE_SPECS[s]}
                            </option>
                          ))}
                        </select>
                      </FormField>
                    </div>

                    <FormField
                      label="Declared Contents (Customs Manifest)"
                      helperText="3-200 chars. Prohibited items (gun, firearm, drugs, cash, fireworks) rejected."
                      error={contentsErr}
                      required
                    >
                      <input
                        type="text"
                        value={item.declared_contents}
                        onChange={(e) => {
                          updateRow(item.id, { declared_contents: e.target.value });
                          mark(contentKey);
                        }}
                        placeholder="Canned goods, chocolates, clothes"
                        className={inputClass(Boolean(contentsErr))}
                      />
                    </FormField>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-[var(--pp-muted)]">Estimated Booking Total</div>
              <div className="text-2xl font-bold font-mono text-[var(--pp-primary)]">
                {formatPHP(totalAmount)}
              </div>
              <div className="text-xs text-[var(--pp-muted)] mt-0.5">
                Submit GCash or bank transfer payment after booking.
              </div>
            </div>
            <button
              type="submit"
              disabled={!isFormValid || submitting}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors whitespace-nowrap disabled:opacity-40"
            >
              {submitting
                ? "Booking..."
                : `Confirm Booking (${items.length} Box${items.length > 1 ? "es" : ""})`}
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
