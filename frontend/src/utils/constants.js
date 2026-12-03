export const BOX_STATUS_ORDER = [
  "booked",
  "picked up",
  "in transit",
  "customs",
  "out for delivery",
  "delivered",
];

export const BATCH_STATUS_ORDER = [
  "open",
  "closed",
  "in transit",
  "customs",
  "completed",
];

export const BOX_SIZES = ["Mini", "Regular", "Mega"];

export const BOX_RATES = {
  Mini: 2800,
  Regular: 4500,
  Mega: 6200,
};

export const BOX_SIZE_SPECS = {
  Mini: "16 x 14 x 16 in · up to 25 kg",
  Regular: "20 x 20 x 20 in · up to 45 kg",
  Mega: "24 x 24 x 24 in · up to 65 kg",
};

export const ORIGIN_COUNTRIES = [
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

export const DESTINATION_PORTS = [
  { name: "Manila", code: "MNL" },
  { name: "Cebu", code: "CEB" },
  { name: "Davao", code: "DVO" },
];

export const PHILIPPINE_PROVINCES = [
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
