const crypto = require("crypto");
const { ORIGIN_COUNTRIES, DESTINATION_PORTS } = require("./validators");

// Philippine local date YYYY-MM-DD (UTC+8)
function getPhToday() {
  const now = new Date();
  const ph = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return ph.toISOString().slice(0, 10);
}

// Generate PP-YYYYMMDD-XXXXXX avoiding ambiguous characters (0, O, 1, I)
function generateTrackingNumber(dateStr = getPhToday()) {
  const compact = dateStr.replace(/-/g, "").slice(0, 8);
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `PP-${compact}-${suffix}`;
}

async function generateUniqueTrackingNumber(conn) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = generateTrackingNumber();
    const [rows] = await conn.execute(
      "SELECT box_id FROM boxes WHERE tracking_number = ? LIMIT 1",
      [candidate]
    );
    if (rows.length === 0) return candidate;
  }
  throw new Error("Could not generate unique tracking number.");
}

async function generateBatchCode(conn, originCountry, destination, departureDate) {
  const originMatch = ORIGIN_COUNTRIES.find((c) => c.name === originCountry);
  const destMatch = DESTINATION_PORTS.find((d) => d.name === destination);
  const originCode = originMatch ? originMatch.code : originCountry.slice(0, 3).toUpperCase();
  const destCode = destMatch ? destMatch.code : destination.slice(0, 3).toUpperCase();

  const [year, month] = String(departureDate).split("-");
  const mmyy = `${month || "11"}${String(year || "2026").slice(-2)}`;
  const prefix = `${originCode}-${destCode}-${mmyy}`;

  const [rows] = await conn.execute(
    "SELECT COUNT(*) AS cnt FROM batches WHERE batch_code LIKE ?",
    [`${prefix}%`]
  );
  const count = Number(rows[0]?.cnt || 0);
  const letter = String.fromCharCode(65 + (count % 26));
  return `${prefix}${letter}`;
}

// Recompute booking payment_status strictly from verified payments only
async function recomputeBookingPaymentStatus(conn, bookingId) {
  const [bkRows] = await conn.execute(
    "SELECT total_amount FROM bookings WHERE booking_id = ? LIMIT 1",
    [bookingId]
  );
  if (bkRows.length === 0) return null;
  const totalAmount = Number(bkRows[0].total_amount);

  const [sumRows] = await conn.execute(
    "SELECT COALESCE(SUM(amount), 0) AS verified_total FROM payments WHERE booking_id = ? AND status = 'verified'",
    [bookingId]
  );
  const verifiedTotal = Number(sumRows[0]?.verified_total || 0);

  let paymentStatus = "unpaid";
  if (verifiedTotal >= totalAmount && totalAmount > 0) {
    paymentStatus = "fully paid";
  } else if (verifiedTotal > 0) {
    paymentStatus = "partially paid";
  }

  await conn.execute(
    "UPDATE bookings SET payment_status = ? WHERE booking_id = ?",
    [paymentStatus, bookingId]
  );

  return { verifiedTotal, totalAmount, paymentStatus };
}

async function logActivity(
  conn,
  {
    box_id = null,
    batch_id = null,
    action,
    old_status = null,
    new_status = null,
    old_batch = null,
    new_batch = null,
    changed_by,
    changed_by_role,
    remarks = "",
  }
) {
  await conn.execute(
    `INSERT INTO activity_logs
      (box_id, batch_id, action, old_status, new_status, old_batch, new_batch, changed_by, changed_by_role, remarks)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      box_id,
      batch_id,
      action,
      old_status,
      new_status,
      old_batch,
      new_batch,
      changed_by,
      changed_by_role,
      remarks,
    ]
  );
}

async function pushUndo(conn, { user_id, action_type, label, payload }) {
  await conn.execute(
    `INSERT INTO undo_history (user_id, action_type, label, payload_json)
     VALUES (?, ?, ?, ?)`,
    [user_id, action_type, String(label).slice(0, 180), JSON.stringify(payload || {})]
  );
  // Keep latest 30 undo entries per user
  await conn.execute(
    `DELETE FROM undo_history
     WHERE user_id = ?
       AND undo_id NOT IN (
         SELECT undo_id FROM (
           SELECT undo_id FROM undo_history WHERE user_id = ? ORDER BY undo_id DESC LIMIT 30
         ) AS keep_rows
       )`,
    [user_id, user_id]
  );
}

function formatAppSettingsRow(row) {
  const r = row || {};
  return {
    companyName: r.company_name || "PadalaPauwi Cargo",
    supportHotline: r.support_hotline || "+63 2 8555 0199",
    rates: {
      Mini: Number(r.rate_mini ?? 2800),
      Regular: Number(r.rate_regular ?? 4500),
      Mega: Number(r.rate_mega ?? 6200),
    },
    defaultMaxBoxes: Number(r.default_max_boxes ?? 200),
    autoCloseFullBatch: Boolean(r.auto_close_full_batch ?? 1),
    requirePaymentVerification: Boolean(r.require_payment_verification ?? 1),
  };
}

async function getAppSettings(conn) {
  try {
    const [rows] = await conn.execute(
      `SELECT company_name, support_hotline, rate_mini, rate_regular, rate_mega,
              default_max_boxes, auto_close_full_batch, require_payment_verification
       FROM app_settings WHERE setting_id = 1 LIMIT 1`
    );
    return formatAppSettingsRow(rows[0]);
  } catch {
    return formatAppSettingsRow(null);
  }
}

module.exports = {
  getPhToday,
  generateTrackingNumber,
  generateUniqueTrackingNumber,
  generateBatchCode,
  recomputeBookingPaymentStatus,
  logActivity,
  pushUndo,
  formatAppSettingsRow,
  getAppSettings,
};
