import { Link } from "react-router-dom";
import { ArrowRight, Boxes, CreditCard, PackageCheck, Truck } from "lucide-react";
import { formatBookingCode, formatDateShort, formatPHP } from "../../utils/format";
import { hasPermission } from "../../utils/permissions";

/**
 * RBAC job-function card registry.
 * Each module renders only when the authenticated role holds its permission.
 */
export const JOB_FUNCTION_MODULES = [
  {
    key: "pickup",
    title: "Pickup Operations",
    subtitle: "Booked boxes waiting overseas pickup",
    permission: "boxes.pickup",
    route: "/boxes",
    actionLabel: "Open Pickup Queue",
    Icon: PackageCheck,
  },
  {
    key: "shipment",
    title: "Shipment & Batching",
    subtitle: "Container consolidation and sea-transit status",
    permission: "batches.manage",
    route: "/batches",
    actionLabel: "Manage Batches",
    Icon: Boxes,
  },
  {
    key: "delivery",
    title: "Local Delivery",
    subtitle: "Customs clearance to doorstep delivery",
    permission: "boxes.deliver",
    route: "/boxes",
    actionLabel: "Open Delivery Queue",
    Icon: Truck,
  },
  {
    key: "payments",
    title: "Payments & Verification",
    subtitle: "Pending submissions and PHP balances",
    permission: "payments.verify",
    route: "/payments",
    actionLabel: "Open Payments Ledger",
    Icon: CreditCard,
  },
];

export function JobFunctionsGrid({
  role,
  data,
  onBoxStatus,
  onVerifyPayment,
  onInspectBox,
}) {
  const permittedModules = JOB_FUNCTION_MODULES.filter((mod) =>
    hasPermission(role, mod.permission)
  );

  if (permittedModules.length === 0 || !data) return null;

  // Normalize API payload whether viewing as Admin (aggregated jobFunctions)
  // or as an individual staff role (role-scoped kpis + queue).
  const isAdmin = role === "admin";
  const jf = data.jobFunctions || {};

  const pickupData = isAdmin
    ? jf.pickup || {}
    : {
        waiting_pickup: data.kpis?.bookings_waiting_pickup || 0,
        pickups_today: data.kpis?.pickups_today || 0,
        picked_up_recent: data.kpis?.picked_up_recent || 0,
        queue: (data.queue || []).filter((bx) => bx.status === "booked").slice(0, 3),
      };

  const shipmentData = isAdmin
    ? jf.shipment || {}
    : {
        unassigned_picked_up: data.kpis?.unassigned_picked_up || 0,
        open_batches: data.kpis?.open_batches || 0,
        in_transit_batches: data.kpis?.in_transit_batches || 0,
        delayed_batches: data.kpis?.delayed_batches || 0,
        batches: (data.activeBatches || []).slice(0, 3),
      };

  const deliveryData = isAdmin
    ? jf.delivery || {}
    : {
        in_customs: data.kpis?.in_customs || 0,
        out_for_delivery: data.kpis?.out_for_delivery || 0,
        delivered_count: data.kpis?.delivered_count || 0,
        queue: (data.queue || [])
          .filter((bx) => bx.status === "customs" || bx.status === "out for delivery")
          .slice(0, 3),
      };

  const paymentsData = isAdmin
    ? jf.payments || {}
    : {
        pending_verification: data.kpis?.pending_verification || 0,
        collected_payments: data.kpis?.collected_this_month || 0,
        outstanding_balances: data.kpis?.outstanding_balance || 0,
        unpaid_bookings: data.kpis?.unpaid_bookings || 0,
        pendingPayments: (data.pendingPayments || []).slice(0, 3),
      };

  const renderModuleBody = (key) => {
    if (key === "pickup") {
      const queue = pickupData.queue || [];
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 pb-4 border-b border-[var(--pp-line)]">
            <div>
              <div className="text-xs text-[var(--pp-muted)]">Waiting Pickup</div>
              <div className="text-lg font-bold font-mono tabular-nums text-[var(--pp-primary)] mt-0.5">
                {pickupData.waiting_pickup || 0}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--pp-muted)]">Today</div>
              <div className="text-lg font-bold font-mono tabular-nums text-[var(--pp-accent)] mt-0.5">
                {pickupData.pickups_today || 0}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--pp-muted)]">Picked Up</div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                {pickupData.picked_up_recent || 0}
              </div>
            </div>
          </div>

          {queue.length === 0 ? (
            <p className="text-xs text-[var(--pp-muted)] py-2">
              All booked boxes have been picked up.
            </p>
          ) : (
            <div className="divide-y divide-[var(--pp-line)]">
              {queue.map((bx) => (
                <div key={bx.box_id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    {onInspectBox ? (
                      <button
                        type="button"
                        onClick={() => onInspectBox(bx.box_id)}
                        className="text-xs font-mono font-semibold text-[var(--pp-primary)] hover:underline truncate block text-left"
                      >
                        {bx.tracking_number}
                      </button>
                    ) : (
                      <div className="text-xs font-mono font-semibold text-[var(--pp-primary)] truncate">
                        {bx.tracking_number}
                      </div>
                    )}
                    <div className="text-xs text-[var(--pp-muted)] truncate">
                      {bx.sender_name || "Sender"} · {formatDateShort(bx.pickup_date)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onBoxStatus(bx.box_id, "picked up")}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded hover:bg-[var(--pp-accent-hover)] whitespace-nowrap shrink-0"
                  >
                    Mark Picked Up
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (key === "shipment") {
      const batches = shipmentData.batches || [];
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-3 pb-4 border-b border-[var(--pp-line)]">
            <div>
              <div className="text-xs text-[var(--pp-muted)]">Unassigned</div>
              <div className="text-lg font-bold font-mono tabular-nums text-[var(--pp-accent)] mt-0.5">
                {shipmentData.unassigned_picked_up || 0}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--pp-muted)]">Open</div>
              <div className="text-lg font-bold font-mono tabular-nums text-[var(--pp-primary)] mt-0.5">
                {shipmentData.open_batches || 0}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--pp-muted)]">Transit</div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                {shipmentData.in_transit_batches || 0}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--pp-muted)]">Delayed</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  (shipmentData.delayed_batches || 0) > 0
                    ? "text-red-600 dark:text-red-400"
                    : "text-[var(--pp-text)]"
                }`}
              >
                {shipmentData.delayed_batches || 0}
              </div>
            </div>
          </div>

          {batches.length === 0 ? (
            <p className="text-xs text-[var(--pp-muted)] py-2">
              No active container batches right now.
            </p>
          ) : (
            <div className="divide-y divide-[var(--pp-line)]">
              {batches.map((bt) => (
                <div key={bt.batch_id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-semibold text-[var(--pp-primary)] truncate">
                      {bt.batch_code}
                    </div>
                    <div className="text-xs text-[var(--pp-muted)] truncate">
                      {bt.origin_country} to {bt.destination} · {bt.status}
                    </div>
                  </div>
                  <div className="text-xs font-mono tabular-nums font-medium whitespace-nowrap shrink-0">
                    {bt.box_count} / {bt.max_boxes} boxes
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (key === "delivery") {
      const queue = deliveryData.queue || [];
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 pb-4 border-b border-[var(--pp-line)]">
            <div>
              <div className="text-xs text-[var(--pp-muted)]">In Customs</div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                {deliveryData.in_customs || 0}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--pp-muted)]">Dispatched</div>
              <div className="text-lg font-bold font-mono tabular-nums text-[var(--pp-accent)] mt-0.5">
                {deliveryData.out_for_delivery || 0}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--pp-muted)]">Delivered</div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                {deliveryData.delivered_count || 0}
              </div>
            </div>
          </div>

          {queue.length === 0 ? (
            <p className="text-xs text-[var(--pp-muted)] py-2">
              No boxes currently awaiting Philippine delivery.
            </p>
          ) : (
            <div className="divide-y divide-[var(--pp-line)]">
              {queue.map((bx) => {
                const nextStatus =
                  bx.status === "customs" ? "out for delivery" : "delivered";
                return (
                  <div key={bx.box_id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-mono font-semibold text-[var(--pp-primary)] truncate">
                        {bx.tracking_number}
                      </div>
                      <div className="text-xs text-[var(--pp-muted)] truncate">
                        {bx.province} · {bx.status}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onBoxStatus(bx.box_id, nextStatus)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded hover:bg-[var(--pp-accent-hover)] whitespace-nowrap shrink-0"
                    >
                      {bx.status === "customs" ? "Dispatch" : "Mark Delivered"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    const pending = paymentsData.pendingPayments || [];
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 pb-4 border-b border-[var(--pp-line)]">
          <div>
            <div className="text-xs text-[var(--pp-muted)]">Pending</div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
              {paymentsData.pending_verification || 0}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--pp-muted)]">Verified PHP</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5 truncate">
              {formatPHP(paymentsData.collected_payments || 0)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--pp-muted)]">
              Unpaid ({paymentsData.unpaid_bookings || 0})
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-[var(--pp-primary)] mt-0.5 truncate">
              {formatPHP(paymentsData.outstanding_balances || 0)}
            </div>
          </div>
        </div>

        {pending.length === 0 ? (
          <p className="text-xs text-[var(--pp-muted)] py-2">
            All payment submissions have been reviewed.
          </p>
        ) : (
          <div className="divide-y divide-[var(--pp-line)]">
            {pending.map((p) => (
              <div key={p.payment_id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-mono font-semibold text-[var(--pp-primary)] truncate">
                    {formatBookingCode(p.booking_id)} · {formatPHP(p.amount)}
                  </div>
                  <div className="text-xs text-[var(--pp-muted)] truncate">
                    {p.method} · {p.reference_number}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onVerifyPayment(p.payment_id)}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded hover:bg-[var(--pp-accent-hover)] whitespace-nowrap shrink-0"
                >
                  Verify
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Explicit CSS Grid layout populated strictly by permitted RBAC job modules
  const gridTemplateColumns =
    permittedModules.length === 1
      ? "minmax(0, 1fr)"
      : "repeat(auto-fit, minmax(min(100%, 440px), 1fr))";

  return (
    <section aria-label="Job Function Workspaces" className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-[var(--pp-primary)]">
          Job Function Workspaces
        </h2>
        <p className="text-xs text-[var(--pp-muted)]">
          Modular CSS Grid showing the {permittedModules.length} workspace card
          {permittedModules.length === 1 ? "" : "s"} enabled for your RBAC role.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns,
          gap: "1.25rem",
        }}
      >
        {permittedModules.map(({ key, title, subtitle, route, actionLabel, Icon }) => (
          <article
            key={key}
            className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[var(--pp-primary)]">
                    {title}
                  </h3>
                  <p className="text-xs text-[var(--pp-muted)] mt-0.5">{subtitle}</p>
                </div>
                <Icon className="w-4 h-4 text-[var(--pp-accent)] shrink-0 mt-0.5" />
              </div>

              {renderModuleBody(key)}
            </div>

            <div className="pt-3 border-t border-[var(--pp-line)] flex justify-end">
              <Link
                to={route}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--pp-accent)] hover:underline whitespace-nowrap shrink-0"
              >
                <span>{actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
