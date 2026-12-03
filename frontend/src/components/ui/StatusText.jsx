import { AlertTriangle, Check, Clock, Package, Ship, Truck } from "lucide-react";

const BOX_STATUS_CONFIG = {
  booked: {
    label: "Booked",
    colorClass: "text-[var(--pp-muted)]",
    Icon: Clock,
  },
  "picked up": {
    label: "Picked up",
    colorClass: "text-[var(--pp-primary)]",
    Icon: Package,
  },
  "in transit": {
    label: "In transit",
    colorClass: "text-amber-600 dark:text-amber-400",
    Icon: Ship,
  },
  customs: {
    label: "Customs",
    colorClass: "text-amber-600 dark:text-amber-400",
    Icon: AlertTriangle,
  },
  "out for delivery": {
    label: "Out for delivery",
    colorClass: "text-[var(--pp-accent)]",
    Icon: Truck,
  },
  delivered: {
    label: "Delivered",
    colorClass: "text-emerald-600 dark:text-emerald-400",
    Icon: Check,
  },
};

export function BoxStatusLabel({ status }) {
  const { label, colorClass, Icon } = BOX_STATUS_CONFIG[status] || {
    label: status || "Unknown",
    colorClass: "text-[var(--pp-muted)]",
    Icon: Package,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

const BATCH_STATUS_MAP = {
  open: { label: "Open", cls: "text-[var(--pp-accent)]" },
  closed: { label: "Closed", cls: "text-[var(--pp-muted)]" },
  "in transit": { label: "In transit", cls: "text-amber-600 dark:text-amber-400" },
  customs: { label: "Customs", cls: "text-amber-600 dark:text-amber-400" },
  completed: { label: "Completed", cls: "text-emerald-600 dark:text-emerald-400" },
};

export function BatchStatusLabel({ status, delayed = false }) {
  if (delayed) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>In transit · Delayed</span>
      </span>
    );
  }

  const item = BATCH_STATUS_MAP[status] || {
    label: status || "Unknown",
    cls: "text-[var(--pp-muted)]",
  };
  return (
    <span className={`inline-flex items-center text-xs font-medium whitespace-nowrap ${item.cls}`}>
      {item.label}
    </span>
  );
}

const PAYMENT_STATUS_MAP = {
  unpaid: { label: "Unpaid", cls: "text-red-600 dark:text-red-400" },
  "partially paid": {
    label: "Partially paid",
    cls: "text-amber-600 dark:text-amber-400",
  },
  "fully paid": {
    label: "Fully paid",
    cls: "text-emerald-600 dark:text-emerald-400",
  },
};

export function PaymentStatusLabel({ status }) {
  const item = PAYMENT_STATUS_MAP[status] || {
    label: status || "Unknown",
    cls: "text-[var(--pp-muted)]",
  };
  return (
    <span className={`inline-flex items-center text-xs font-semibold whitespace-nowrap ${item.cls}`}>
      {item.label}
    </span>
  );
}
