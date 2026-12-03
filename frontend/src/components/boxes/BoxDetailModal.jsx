import { useEffect, useState } from "react";
import { CheckCircle2, Trash2, X } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { BOX_STATUS_ORDER } from "../../utils/constants";
import { formatBookingCode, formatDateShort, formatPHP } from "../../utils/format";
import { hasPermission } from "../../utils/permissions";
import { validateDeclaredContents } from "../../utils/validators";
import { FormField, inputClass } from "../ui/FormField";
import { BoxStatusLabel, PaymentStatusLabel } from "../ui/StatusText";

export function BoxDetailModal({ boxId, onClose, onUpdated }) {
  const { user } = useAuth();
  const [box, setBox] = useState(null);
  const [logs, setLogs] = useState([]);
  const [recipients, setRecipients] = useState([]);
  const [openBatches, setOpenBatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [editing, setEditing] = useState(false);
  const [editSize, setEditSize] = useState("Regular");
  const [editContents, setEditContents] = useState("");
  const [editRecipientId, setEditRecipientId] = useState("");
  const [moveTargetId, setMoveTargetId] = useState("");

  const loadDetail = async (id) => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/boxes/${id}`);
      const bx = res.data.box;
      setBox(bx);
      setLogs(res.data.logs || []);
      setEditSize(bx.size || "Regular");
      setEditContents(bx.declared_contents || "");
      setEditRecipientId(bx.recipient_id ? String(bx.recipient_id) : "");

      if (user?.role === "client" && bx.status === "booked") {
        const recRes = await api.get("/recipients");
        setRecipients(recRes.data.recipients || []);
      } else {
        setRecipients([]);
      }

      if (hasPermission(user?.role, "batches.manage") && bx.status === "picked up") {
        const btRes = await api.get("/batches", { params: { status: "open", limit: 50 } });
        setOpenBatches(
          (btRes.data.batches || []).filter((bt) => Number(bt.batch_id) !== Number(bx.batch_id))
        );
      } else {
        setOpenBatches([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not load box details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (boxId) {
      setEditing(false);
      setMoveTargetId("");
      loadDetail(boxId);
    } else {
      setBox(null);
      setLogs([]);
    }
  }, [boxId]);

  if (!boxId || !user) return null;

  const role = user.role;
  const isClientOwner = role === "client";
  const canSeePayments = role === "admin" || role === "payment_staff" || isClientOwner;
  const canSeeContents = role === "admin" || role === "pickup_staff" || isClientOwner;
  const canSeeFullAddress = role === "admin" || role === "delivery_staff" || isClientOwner;
  const canSeePickupDetails = role === "admin" || role === "pickup_staff" || isClientOwner;
  const canSeeBatch =
    role === "admin" || role === "shipment_staff" || role === "delivery_staff" || isClientOwner;

  const canClientEdit = isClientOwner && box?.status === "booked";
  const canMarkPickup = hasPermission(role, "boxes.pickup") && box?.status === "booked";
  const canMarkOutForDelivery = hasPermission(role, "boxes.deliver") && box?.status === "customs";
  const canMarkDelivered =
    hasPermission(role, "boxes.deliver") && box?.status === "out for delivery";
  const canMoveBatch =
    hasPermission(role, "batches.manage") &&
    box?.status === "picked up" &&
    openBatches.length > 0;

  const editContentsError = editing ? validateDeclaredContents(editContents) : null;
  const currentStepIndex = box ? BOX_STATUS_ORDER.indexOf(box.status) : -1;

  const handleSaveEdit = async () => {
    if (!box || editContentsError) return;
    setBusy(true);
    setError("");
    try {
      await api.put(`/boxes/${box.box_id}`, {
        size: editSize,
        declared_contents: editContents.trim().replace(/\s+/g, " "),
        recipient_id: Number(editRecipientId || box.recipient_id),
      });
      setEditing(false);
      await loadDetail(box.box_id);
      onUpdated?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not update box.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!box) return;
    setBusy(true);
    setError("");
    try {
      await api.delete(`/boxes/${box.box_id}`);
      onUpdated?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Could not cancel box.");
    } finally {
      setBusy(false);
    }
  };

  const handleStatusUpdate = async (nextStatus) => {
    if (!box) return;
    setBusy(true);
    setError("");
    try {
      await api.patch(`/boxes/${box.box_id}/status`, { status: nextStatus });
      await loadDetail(box.box_id);
      onUpdated?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not update status.");
    } finally {
      setBusy(false);
    }
  };

  const handleMoveBatch = async () => {
    if (!box || !moveTargetId) return;
    setBusy(true);
    setError("");
    try {
      await api.post("/batches/move-box", {
        box_id: box.box_id,
        target_batch_id: Number(moveTargetId),
      });
      setMoveTargetId("");
      await loadDetail(box.box_id);
      onUpdated?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not move batch.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-[var(--pp-surface)] text-[var(--pp-text)] border border-[var(--pp-line)] rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-lg">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[var(--pp-line)]">
          <div>
            <p className="text-xs text-[var(--pp-muted)] font-medium">Box Record</p>
            <h2 className="text-xl font-bold text-[var(--pp-primary)] font-mono mt-0.5">
              {box?.tracking_number || "Loading…"}
            </h2>
            {box && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--pp-muted)] mt-1">
                <span>{box.size} Box</span>
                <span aria-hidden="true">·</span>
                <span>Booked {formatDateShort(box.created_at)}</span>
                <span aria-hidden="true">·</span>
                <BoxStatusLabel status={box.status} />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[var(--pp-muted)] hover:text-[var(--pp-text)] rounded-md hover:bg-[var(--pp-subtle)]"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <div className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {loading && !box ? (
            <div className="py-12 text-center text-sm text-[var(--pp-muted)]">
              Loading box record…
            </div>
          ) : box ? (
            <>
              {/* 6-Stage Timeline */}
              <div>
                <h3 className="text-sm font-semibold mb-3">Delivery Progress</h3>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  {BOX_STATUS_ORDER.map((step, idx) => {
                    const completed = idx <= currentStepIndex;
                    const active = idx === currentStepIndex;
                    return (
                      <div
                        key={step}
                        className={`p-2.5 rounded-md border text-xs ${
                          active
                            ? "border-[var(--pp-accent)] bg-[var(--pp-primary-soft)] font-semibold"
                            : completed
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "border-[var(--pp-line)] bg-[var(--pp-subtle)] text-[var(--pp-muted)]"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-1">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              completed ? "text-[var(--pp-accent)]" : "opacity-30"
                            }`}
                          />
                          <span className="font-mono text-[11px]">0{idx + 1}</span>
                        </div>
                        <div className="capitalize leading-tight">{step}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Job-Scoped Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-[var(--pp-line)]">
                <div className="space-y-3 text-sm">
                  <h4 className="text-xs font-semibold text-[var(--pp-muted)]">
                    Destination &amp; Recipient
                  </h4>
                  <div>
                    {role !== "shipment_staff" && (
                      <div className="font-semibold">{box.recipient_name || "—"}</div>
                    )}
                    {canSeeFullAddress && box.recipient_address && (
                      <div className="text-[var(--pp-muted)]">{box.recipient_address}</div>
                    )}
                    <div className="font-medium mt-0.5">Province: {box.province || "—"}</div>
                    {canSeeFullAddress && box.recipient_contact && (
                      <div className="text-[var(--pp-muted)] font-mono text-xs mt-1">
                        {box.recipient_contact}
                      </div>
                    )}
                  </div>

                  {canSeePickupDetails && (
                    <div className="pt-2">
                      <div className="text-xs text-[var(--pp-muted)]">Sender &amp; Pickup</div>
                      <div className="font-medium">
                        {box.sender_name || "—"} ·{" "}
                        <span className="font-mono text-xs">{box.sender_contact || "—"}</span>
                      </div>
                      <div className="text-xs text-[var(--pp-muted)]">
                        Pickup: {box.pickup_address || "—"} (
                        {formatDateShort(box.pickup_date || "")})
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-3 text-sm">
                  <h4 className="text-xs font-semibold text-[var(--pp-muted)]">
                    Batch &amp; Booking Details
                  </h4>
                  <div className="space-y-1.5">
                    {canSeeBatch && (
                      <>
                        <div className="flex justify-between">
                          <span className="text-[var(--pp-muted)]">Shipment Batch</span>
                          <span className="font-mono font-medium">
                            {box.batch_code || "Unassigned"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[var(--pp-muted)]">Batch ETA</span>
                          <span className="font-mono">
                            {box.batch_eta ? formatDateShort(box.batch_eta) : "Pending assignment"}
                          </span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between">
                      <span className="text-[var(--pp-muted)]">Booking Ref</span>
                      <span className="font-mono">{formatBookingCode(box.booking_id)}</span>
                    </div>
                    {canSeePayments && box.payment_summary && (
                      <>
                        <div className="flex justify-between items-center">
                          <span className="text-[var(--pp-muted)]">Booking Payment</span>
                          <PaymentStatusLabel status={box.payment_summary.status} />
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[var(--pp-muted)]">Booking Total</span>
                          <span className="font-mono font-semibold">
                            {formatPHP(box.payment_summary.total_amount)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Declared Contents / Client Edit Form */}
              {canSeeContents && (
                <div className="pt-4 border-t border-[var(--pp-line)]">
                  {editing ? (
                    <div className="space-y-3 bg-[var(--pp-subtle)] p-4 rounded-md border border-[var(--pp-line)]">
                      <div className="text-sm font-semibold">
                        Edit Box Details (Allowed while status is Booked)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <FormField label="Box Size">
                          <select
                            value={editSize}
                            onChange={(e) => setEditSize(e.target.value)}
                            className={inputClass(false)}
                          >
                            <option value="Mini">Mini</option>
                            <option value="Regular">Regular</option>
                            <option value="Mega">Mega</option>
                          </select>
                        </FormField>
                        <FormField label="Recipient">
                          <select
                            value={editRecipientId || box.recipient_id}
                            onChange={(e) => setEditRecipientId(e.target.value)}
                            className={inputClass(false)}
                          >
                            {recipients.map((r) => (
                              <option key={r.recipient_id} value={r.recipient_id}>
                                {r.name} ({r.province})
                              </option>
                            ))}
                          </select>
                        </FormField>
                      </div>
                      <FormField
                        label="Declared Contents"
                        helperText="3 to 200 characters. No prohibited items (gun, drugs, cash, fireworks)."
                        error={editContentsError}
                      >
                        <textarea
                          rows={2}
                          value={editContents}
                          onChange={(e) => setEditContents(e.target.value)}
                          placeholder="Canned goods, chocolates, clothes"
                          className={inputClass(Boolean(editContentsError))}
                        />
                      </FormField>
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setEditing(false)}
                          className="px-3 py-1.5 text-xs font-medium border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-surface)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(editContentsError) || busy}
                          onClick={handleSaveEdit}
                          className="px-4 py-1.5 text-xs font-medium text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] disabled:opacity-40"
                        >
                          Save Changes
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-xs font-semibold text-[var(--pp-muted)] mb-1">
                        Declared Contents
                      </div>
                      <p className="text-sm">{box.declared_contents || "—"}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Client Edit/Delete Controls */}
              {isClientOwner && !editing && (
                <div className="flex items-center justify-between pt-3 border-t border-[var(--pp-line)]">
                  <p className="text-xs text-[var(--pp-muted)]">
                    {canClientEdit
                      ? "You can edit or cancel this box before pickup."
                      : "Editing is locked once the box has been picked up."}
                  </p>
                  {canClientEdit && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditSize(box.size);
                          setEditContents(box.declared_contents || "");
                          setEditRecipientId(String(box.recipient_id));
                          setEditing(true);
                        }}
                        className="px-3 py-1.5 text-xs font-medium border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)]"
                      >
                        Edit Box
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleDelete}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-600 border border-red-300 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Cancel Box</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Job-Specific Operations Controls */}
              {(canMarkPickup || canMarkOutForDelivery || canMarkDelivered || canMoveBatch) && (
                <div className="pt-4 border-t border-[var(--pp-line)] space-y-3">
                  <div className="text-xs font-semibold text-[var(--pp-muted)]">
                    Workflow Actions
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canMarkPickup && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStatusUpdate("picked up")}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] disabled:opacity-40"
                      >
                        Mark Picked Up
                      </button>
                    )}
                    {canMarkOutForDelivery && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStatusUpdate("out for delivery")}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] disabled:opacity-40"
                      >
                        Dispatch Out for Delivery
                      </button>
                    )}
                    {canMarkDelivered && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStatusUpdate("delivered")}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-40"
                      >
                        Confirm Delivered
                      </button>
                    )}
                    {canMoveBatch && (
                      <div className="flex items-center gap-2 ml-auto">
                        <select
                          value={moveTargetId}
                          onChange={(e) => setMoveTargetId(e.target.value)}
                          className="px-2.5 py-1.5 text-xs border border-[var(--pp-line)] rounded-md bg-[var(--pp-input-bg)]"
                        >
                          <option value="">Move to open batch…</option>
                          {openBatches.map((ob) => (
                            <option key={ob.batch_id} value={ob.batch_id}>
                              {ob.batch_code} ({ob.origin_country} → {ob.destination})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!moveTargetId || busy}
                          onClick={handleMoveBatch}
                          className="px-3 py-1.5 text-xs font-medium border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)] disabled:opacity-40"
                        >
                          Move Batch
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Box Activity History */}
              <div className="pt-4 border-t border-[var(--pp-line)]">
                <h4 className="text-xs font-semibold text-[var(--pp-muted)] mb-2">
                  Box Activity Log
                </h4>
                {logs.length === 0 ? (
                  <p className="text-xs text-[var(--pp-muted)]">
                    No individual log events recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {logs.map((l) => (
                      <div
                        key={l.log_id}
                        className="text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-1.5 border-b border-[var(--pp-line)] last:border-0"
                      >
                        <span>{l.remarks}</span>
                        <span className="text-[var(--pp-muted)] font-mono shrink-0">
                          {l.actor_name || "System"} · {l.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
