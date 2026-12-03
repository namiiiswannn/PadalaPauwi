import { DESTINATION_PORTS, ORIGIN_COUNTRIES } from "./constants";

export function getPhToday() {
  const now = new Date();
  const ph = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return ph.toISOString().slice(0, 10);
}

export function formatPHP(amount) {
  const num = Number(amount || 0);
  return `PHP ${num.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateShort(dateStr) {
  if (!dateStr) return "—";
  const parsed = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatBookingCode(id) {
  return `BK-${String(id).padStart(4, "0")}`;
}

export function formatPaymentCode(id) {
  return `PY-${String(id).padStart(4, "0")}`;
}

export function isBatchDelayed(batch, today = getPhToday()) {
  return batch.status === "in transit" && batch.eta < today;
}

export function generateBatchCodePreview(
  originCountry,
  destination,
  departureDate,
  batches = []
) {
  const originMatch = ORIGIN_COUNTRIES.find((c) => c.name === originCountry);
  const destMatch = DESTINATION_PORTS.find((d) => d.name === destination);
  const originCode = originMatch
    ? originMatch.code
    : String(originCountry || "").slice(0, 3).toUpperCase();
  const destCode = destMatch
    ? destMatch.code
    : String(destination || "").slice(0, 3).toUpperCase();
  const [year, month] = String(departureDate || "").split("-");
  const mmyy = `${month || "11"}${String(year || "2026").slice(-2)}`;
  const prefix = `${originCode}-${destCode}-${mmyy}`;
  const existingCount = (batches || []).filter((b) =>
    String(b.batch_code || "").startsWith(prefix)
  ).length;
  const letter = String.fromCharCode(65 + (existingCount % 26));
  return `${prefix}${letter}`;
}
