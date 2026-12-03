export const ROLE_LABELS = {
  admin: "Admin",
  pickup_staff: "Pickup Staff",
  shipment_staff: "Shipment Staff",
  delivery_staff: "Delivery Staff",
  payment_staff: "Payment Staff",
  client: "Client (Sender)",
};

export const STAFF_ROLE_DESCRIPTIONS = {
  admin: "Full access to staff accounts, reports, logs, and all workflows",
  pickup_staff: "Views bookings waiting for pickup and marks boxes picked up",
  shipment_staff: "Creates batches, assigns picked-up boxes, sets transit/customs",
  delivery_staff: "Handles boxes from customs onward and marks delivered",
  payment_staff: "Records payments and verifies or rejects sender submissions",
};

export const ALLOWED_STAFF_ROLES = [
  "admin",
  "pickup_staff",
  "shipment_staff",
  "delivery_staff",
  "payment_staff",
];

export const ROLE_PERMISSIONS = {
  admin: [
    "users.manage",
    "recipients.view",
    "bookings.view",
    "bookings.delete",
    "boxes.view",
    "boxes.pickup",
    "boxes.assign",
    "boxes.deliver",
    "batches.view",
    "batches.manage",
    "payments.view",
    "payments.record",
    "payments.verify",
    "logs.view_all",
    "reports.view",
  ],
  pickup_staff: [
    "recipients.view",
    "bookings.view",
    "boxes.view",
    "boxes.pickup",
    "logs.view_own",
  ],
  shipment_staff: [
    "boxes.view",
    "boxes.assign",
    "batches.view",
    "batches.manage",
    "logs.view_own",
  ],
  delivery_staff: [
    "recipients.view",
    "boxes.view",
    "boxes.deliver",
    "batches.view",
    "logs.view_own",
  ],
  payment_staff: [
    "bookings.view",
    "payments.view",
    "payments.record",
    "payments.verify",
    "logs.view_own",
  ],
  client: [
    "recipients.manage_own",
    "bookings.create",
    "payments.submit_own",
  ],
};

export function hasPermission(role, key) {
  if (!role || !ROLE_PERMISSIONS[role]) return false;
  return ROLE_PERMISSIONS[role].includes(key);
}

export function getHomeRouteForRole(role) {
  switch (role) {
    case "client":
      return "/client/dashboard";
    case "pickup_staff":
    case "delivery_staff":
    case "payment_staff":
    case "shipment_staff":
    case "admin":
      return "/dashboard";
    default:
      return "/";
  }
}
