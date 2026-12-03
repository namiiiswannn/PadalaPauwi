import { PHILIPPINE_PROVINCES } from "./constants";
import { getPhToday } from "./format";

export const PROHIBITED_CONTENT_WORDS = [
  "gun",
  "firearm",
  "ammunition",
  "explosive",
  "fireworks",
  "drugs",
  "cash",
  "money",
];

export const REGEX = {
  fullName: /^[A-Za-zÑñ][A-Za-zÑñ\s.\-']{1,99}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  password: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,64}$/,
  senderContact: /^(\+[1-9]\d{7,14}|09\d{9})$/,
  phMobile: /^09\d{9}$/,
  addressChars: /^[A-Za-z0-9\s,.\-#/']{10,200}$/,
  declaredContentsChars: /^[A-Za-z0-9\s,.\-/()&]{3,200}$/,
  trackingNumber: /^PP-\d{8}-[A-HJ-NP-Z2-9]{6}$/,
  containerNumber: /^[A-Z]{4}\d{7}$/,
  gcashRef: /^\d{13}$/,
  bankRef: /^[A-Z0-9]{10,20}$/,
  cashRef: /^OR-\d{6}$/,
  amount: /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/,
  searchQuery: /^[A-Za-z0-9\s\-.]{0,50}$/,
  remarks: /^[A-Za-z0-9\s,.\-/()&]{0,255}$/,
};

export function collapseSpaces(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

export function validateFullName(value) {
  const clean = collapseSpaces(value);
  if (!REGEX.fullName.test(clean) || /\d/.test(clean)) {
    return "Enter a valid full name using letters only, for example Juan Dela Cruz.";
  }
  return null;
}

export function validateEmail(value) {
  const clean = String(value ?? "").trim().toLowerCase();
  if (!clean || clean.length > 100 || !REGEX.email.test(clean)) {
    return "Enter a valid email, for example juan@example.com.";
  }
  return null;
}

export function validatePassword(value) {
  if (!REGEX.password.test(String(value ?? ""))) {
    return "Password must be 8 to 64 characters with an uppercase letter, lowercase letter, number, and special character.";
  }
  return null;
}

export function validateConfirmPassword(password, confirm) {
  if (password !== confirm) {
    return "Passwords do not match.";
  }
  return null;
}

export function validateSenderContact(value) {
  const clean = String(value ?? "").trim();
  if (!REGEX.senderContact.test(clean)) {
    return "Enter the number with country code and no spaces, for example +971501234567.";
  }
  return null;
}

export function validatePhMobile(value) {
  const clean = String(value ?? "").trim();
  if (!REGEX.phMobile.test(clean)) {
    return "Enter an 11-digit mobile number starting with 09, for example 09171234567.";
  }
  return null;
}

export function validateAddress(value) {
  const clean = collapseSpaces(value);
  if (!REGEX.addressChars.test(clean)) {
    return "Enter a complete address with at least street/barangay and city, separated by commas.";
  }
  const parts = clean.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) {
    return "Enter a complete address with at least street/barangay and city, separated by commas.";
  }
  return null;
}

export function validateProvince(value) {
  if (!PHILIPPINE_PROVINCES.includes(value)) {
    return "Select a province from the list.";
  }
  return null;
}

export function validatePickupDate(value, today = getPhToday()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""))) {
    return "Choose a pickup date from today up to 90 days ahead.";
  }
  const d = new Date(`${value}T00:00:00`);
  const t = new Date(`${today}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    return "Choose a pickup date from today up to 90 days ahead.";
  }
  const diffDays = Math.round((d.getTime() - t.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0 || diffDays > 90) {
    return "Choose a pickup date from today up to 90 days ahead.";
  }
  return null;
}

export function validateDeclaredContents(value) {
  const clean = collapseSpaces(value);
  if (!REGEX.declaredContentsChars.test(clean)) {
    return "List the items in the box, for example Canned goods, chocolates, clothes. Prohibited items are not allowed.";
  }
  const hasBanned = PROHIBITED_CONTENT_WORDS.some((w) =>
    new RegExp(`\\b${w}\\b`, "i").test(clean)
  );
  if (hasBanned) {
    return "List the items in the box, for example Canned goods, chocolates, clothes. Prohibited items are not allowed.";
  }
  return null;
}

export function validateTrackingNumber(value) {
  const clean = String(value ?? "").trim().toUpperCase();
  if (!REGEX.trackingNumber.test(clean)) {
    return "Invalid tracking number format. Example: PP-20261124-K7M2X9.";
  }
  return null;
}

export function validateContainerNumber(value) {
  const clean = String(value ?? "").trim().toUpperCase();
  if (!clean) return null;
  if (!REGEX.containerNumber.test(clean)) {
    return "Enter 4 letters followed by 7 digits, for example MSCU4829103.";
  }
  return null;
}

export function validateBatchDates(cutoff, departure, eta, today = getPhToday()) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(cutoff) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(departure) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(eta)
  ) {
    return "Dates must be in order: cutoff, then departure, then ETA.";
  }
  if (cutoff < today) {
    return "Cutoff date must be today or later.";
  }
  if (cutoff > departure || eta <= departure) {
    return "Dates must be in order: cutoff, then departure, then ETA.";
  }
  return null;
}

export function validateMaxBoxes(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 500) {
    return "Enter a whole number from 1 to 500.";
  }
  return null;
}

export function validatePaymentReference(method, refValue) {
  if (!method) return "Select a payment method first.";
  const clean = String(refValue ?? "").trim().toUpperCase();
  if (method === "GCash" && !REGEX.gcashRef.test(clean)) {
    return "GCash reference number must be exactly 13 digits.";
  }
  if (method === "bank transfer" && !REGEX.bankRef.test(clean)) {
    return "Bank reference number must be 10 to 20 capital letters and digits, for example BDO20261030005521.";
  }
  if (method === "cash" && !REGEX.cashRef.test(clean)) {
    return "Enter the official receipt number, for example OR-000123.";
  }
  return null;
}

export function validatePaymentAmount(amountStr, remainingBalance) {
  const clean = String(amountStr ?? "").trim();
  if (!REGEX.amount.test(clean)) {
    return `Enter an amount from 0.01 up to the remaining balance of PHP ${Number(remainingBalance).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`;
  }
  const val = Number(clean);
  if (val <= 0 || val > Number(remainingBalance)) {
    return `Enter an amount from 0.01 up to the remaining balance of PHP ${Number(remainingBalance).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`;
  }
  return null;
}

export function validatePaymentDate(paymentDate, bookingDate, today = getPhToday()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(paymentDate ?? ""))) {
    return "Payment date cannot be in the future or before the booking date.";
  }
  if (paymentDate > today || paymentDate < bookingDate) {
    return "Payment date cannot be in the future or before the booking date.";
  }
  return null;
}
