// Shared strict format rules and domain allow-lists (mirrors frontend/src/utils/validators.js).

const PHILIPPINE_PROVINCES = [
  "Metro Manila", "Abra", "Agusan del Norte", "Agusan del Sur", "Aklan",
  "Albay", "Antique", "Apayao", "Aurora", "Basilan", "Bataan", "Batanes",
  "Batangas", "Benguet", "Biliran", "Bohol", "Bukidnon", "Bulacan", "Cagayan",
  "Camarines Norte", "Camarines Sur", "Camiguin", "Capiz", "Catanduanes",
  "Cavite", "Cebu", "Cotabato", "Davao de Oro", "Davao del Norte",
  "Davao del Sur", "Davao Occidental", "Davao Oriental", "Dinagat Islands",
  "Eastern Samar", "Guimaras", "Ifugao", "Ilocos Norte", "Ilocos Sur",
  "Iloilo", "Isabela", "Kalinga", "La Union", "Laguna", "Lanao del Norte",
  "Lanao del Sur", "Leyte", "Maguindanao del Norte", "Maguindanao del Sur",
  "Marinduque", "Masbate", "Misamis Occidental", "Misamis Oriental",
  "Mountain Province", "Negros Occidental", "Negros Oriental",
  "Northern Samar", "Nueva Ecija", "Nueva Vizcaya", "Occidental Mindoro",
  "Oriental Mindoro", "Palawan", "Pampanga", "Pangasinan", "Quezon",
  "Quirino", "Rizal", "Romblon", "Samar", "Sarangani", "Siquijor",
  "Sorsogon", "South Cotabato", "Southern Leyte", "Sultan Kudarat", "Sulu",
  "Surigao del Norte", "Surigao del Sur", "Tarlac", "Tawi-Tawi", "Zambales",
  "Zamboanga del Norte", "Zamboanga del Sur", "Zamboanga Sibugay"
];

const ORIGIN_COUNTRIES = [
  { name: "UAE", code: "DXB" },
  { name: "Saudi Arabia", code: "RUH" },
  { name: "Hong Kong", code: "HKG" },
  { name: "Singapore", code: "SIN" },
  { name: "USA", code: "LAX" },
  { name: "Canada", code: "YYZ" },
  { name: "Qatar", code: "DOH" },
  { name: "Kuwait", code: "KWI" },
  { name: "Taiwan", code: "TPE" },
  { name: "Japan", code: "TYO" },
];

const DESTINATION_PORTS = [
  { name: "Manila", code: "MNL" },
  { name: "Cebu", code: "CEB" },
  { name: "Davao", code: "DVO" },
];

const ALLOWED_BOX_SIZES = ["Mini", "Regular", "Mega"];
const BOX_RATES = { Mini: 2800, Regular: 4500, Mega: 6200 };
const ALLOWED_BOX_STATUSES = [
  "booked",
  "picked up",
  "in transit",
  "customs",
  "out for delivery",
  "delivered",
];
const ALLOWED_BATCH_STATUSES = [
  "open",
  "closed",
  "in transit",
  "customs",
  "completed",
];
const ALLOWED_PAYMENT_METHODS = ["GCash", "bank transfer", "cash"];
const ALLOWED_PAYMENT_FILTER_STATUSES = ["unpaid", "partially paid", "fully paid"];
const ALLOWED_STAFF_ROLES = [
  "admin",
  "pickup_staff",
  "shipment_staff",
  "delivery_staff",
  "payment_staff",
];
const ALLOWED_THEME_MODES = ["light", "dark", "system"];
const ALLOWED_THEME_ACCENTS = ["blue", "green", "purple", "orange"];
const ALLOWED_ORIGINS = ORIGIN_COUNTRIES.map((c) => c.name);
const ALLOWED_DESTINATIONS = DESTINATION_PORTS.map((d) => d.name);

const PROHIBITED_WORDS = [
  "gun",
  "firearm",
  "ammunition",
  "explosive",
  "fireworks",
  "drugs",
  "cash",
  "money",
];

const REGEX = {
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
  isoDate: /^\d{4}-\d{2}-\d{2}$/,
};

function collapseSpaces(val) {
  return String(val ?? "").trim().replace(/\s+/g, " ");
}

function isValidRealDate(str) {
  if (!REGEX.isoDate.test(String(str ?? ""))) return false;
  const [y, m, d] = String(str).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function validateFullName(val) {
  const clean = collapseSpaces(val);
  if (!REGEX.fullName.test(clean) || /\d/.test(clean)) {
    return "Enter a valid full name using letters only, for example Juan Dela Cruz.";
  }
  return null;
}

function validateEmail(val) {
  const clean = String(val ?? "").trim().toLowerCase();
  if (!clean || clean.length > 100 || !REGEX.email.test(clean)) {
    return "Enter a valid email, for example juan@example.com.";
  }
  return null;
}

function validatePassword(val) {
  if (!REGEX.password.test(String(val ?? ""))) {
    return "Password must be 8 to 64 characters with an uppercase letter, lowercase letter, number, and special character.";
  }
  return null;
}

function validateSenderContact(val) {
  const clean = String(val ?? "").trim();
  if (!REGEX.senderContact.test(clean)) {
    return "Enter the number with country code and no spaces, for example +971501234567.";
  }
  return null;
}

function validatePhMobile(val) {
  const clean = String(val ?? "").trim();
  if (!REGEX.phMobile.test(clean)) {
    return "Enter an 11-digit mobile number starting with 09, for example 09171234567.";
  }
  return null;
}

function validateAddress(val) {
  const clean = collapseSpaces(val);
  if (!REGEX.addressChars.test(clean)) {
    return "Enter a complete address with at least street/barangay and city, separated by commas.";
  }
  const parts = clean.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) {
    return "Enter a complete address with at least street/barangay and city, separated by commas.";
  }
  return null;
}

function validateProvince(val) {
  if (!PHILIPPINE_PROVINCES.includes(val)) {
    return "Select a province from the list.";
  }
  return null;
}

function validatePickupDate(val, phToday) {
  if (!isValidRealDate(val)) {
    return "Choose a pickup date from today up to 90 days ahead.";
  }
  const d = new Date(`${val}T00:00:00Z`);
  const t = new Date(`${phToday}T00:00:00Z`);
  const diffDays = Math.round((d.getTime() - t.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0 || diffDays > 90) {
    return "Choose a pickup date from today up to 90 days ahead.";
  }
  return null;
}

function validateDeclaredContents(val) {
  const clean = collapseSpaces(val);
  if (!REGEX.declaredContentsChars.test(clean)) {
    return "List the items in the box, for example Canned goods, chocolates, clothes. Prohibited items are not allowed.";
  }
  const hasBanned = PROHIBITED_WORDS.some((w) =>
    new RegExp(`\\b${w}\\b`, "i").test(clean)
  );
  if (hasBanned) {
    return "List the items in the box, for example Canned goods, chocolates, clothes. Prohibited items are not allowed.";
  }
  return null;
}

function validatePositiveId(val) {
  const n = Number(val);
  return Number.isInteger(n) && n > 0;
}

module.exports = {
  PHILIPPINE_PROVINCES,
  ORIGIN_COUNTRIES,
  DESTINATION_PORTS,
  ALLOWED_BOX_SIZES,
  BOX_RATES,
  ALLOWED_BOX_STATUSES,
  ALLOWED_BATCH_STATUSES,
  ALLOWED_PAYMENT_METHODS,
  ALLOWED_PAYMENT_FILTER_STATUSES,
  ALLOWED_STAFF_ROLES,
  ALLOWED_THEME_MODES,
  ALLOWED_THEME_ACCENTS,
  ALLOWED_ORIGINS,
  ALLOWED_DESTINATIONS,
  REGEX,
  collapseSpaces,
  isValidRealDate,
  validateFullName,
  validateEmail,
  validatePassword,
  validateSenderContact,
  validatePhMobile,
  validateAddress,
  validateProvince,
  validatePickupDate,
  validateDeclaredContents,
  validatePositiveId,
};
