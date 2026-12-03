const crypto = require("crypto");
const bcrypt = require("bcryptjs");

// Seeds realistic Philippine balikbayan box data that passes every Section 11 format rule.
// Tracks a checksum of the seed definitions so editing seed.js automatically updates
// the corresponding MySQL rows on the next server start or `npm run db:setup`.
async function seedDatabase(db) {
  await db.execute(
    `INSERT IGNORE INTO app_settings (setting_id, company_name, support_hotline, rate_mini, rate_regular, rate_mega, default_max_boxes, auto_close_full_batch, require_payment_verification)
     VALUES (1, 'PadalaPauwi Cargo', '+63 2 8555 0199', 2800.00, 4500.00, 6200.00, 200, 1, 1)`
  );

  // 1. Users (7 users covering all 6 roles)
  const users = [
    ["Naomi Angela Benedicto", "admin@padalapauwi.ph", "admin", "09175550101", "light", "blue", "2026-01-10"],
    ["Rico Mendoza", "pickup@padalapauwi.ph", "pickup_staff", "09175550102", "light", "green", "2026-01-15"],
    ["Elena Bautista", "shipment@padalapauwi.ph", "shipment_staff", "09175550103", "light", "blue", "2026-01-20"],
    ["Carlo Dizon", "delivery@padalapauwi.ph", "delivery_staff", "09175550104", "light", "orange", "2026-01-25"],
    ["Maricel Ramos", "payment@padalapauwi.ph", "payment_staff", "09175550105", "light", "purple", "2026-02-01"],
    ["Clarissa Santos", "clarissa.santos@ofwmail.com", "client", "+971504421980", "light", "blue", "2026-03-04"],
    ["Roberto De Leon", "roberto.deleon@ofwmail.com", "client", "+966558894321", "system", "green", "2026-04-12"],
  ];

  // 2. Recipients (5 recipients belonging to Clarissa ID 6 and Roberto ID 7)
  const recipients = [
    [6, "Teresita Santos", "42 Sampaguita St., Brgy. Pio del Pilar, Makati City", "Metro Manila", "09182348811"],
    [6, "Danilo Santos", "Blk 8 Lot 14 Mabini Ave., Brgy. Guadalupe, Cebu City", "Cebu", "09227789033"],
    [6, "Grace Villanueva", "19 Burgos St., Brgy. San Vicente, Tarlac City", "Tarlac", "09176123344"],
    [7, "Lorna De Leon", "108 J.P. Laurel Ave., Bajada, Davao City", "Davao del Sur", "09984452100"],
    [7, "Miguel De Leon", "27 Bonifacio St., Brgy. Balibago, Angeles City", "Pampanga", "09153307765"],
  ];

  // 3. Batches (4 batches: 1 delayed in transit, 1 in customs, 1 open, 1 completed)
  const batches = [
    ["DXB-MNL-1026A", "UAE", "Manila", "MSKU9048214", "2026-10-15", "2026-10-20", "2026-11-18", 200, "in transit", "2026-10-01"],
    ["RUH-CEB-1126A", "Saudi Arabia", "Cebu", "MAEU7731049", "2026-11-01", "2026-11-05", "2026-11-28", 150, "customs", "2026-10-18"],
    ["DXB-MNL-1226A", "UAE", "Manila", "COSU6619208", "2026-12-08", "2026-12-12", "2027-01-05", 200, "open", "2026-11-20"],
    ["SIN-DVO-0926A", "Singapore", "Davao", "OOCL5518290", "2026-09-12", "2026-09-15", "2026-10-10", 120, "completed", "2026-09-01"],
  ];

  // 4. Bookings (9 bookings)
  const bookings = [
    [6, "2026-10-10", "Flat 304 Al Rigga Rd., Deira, Dubai", 10700.0, "fully paid", "2026-10-08"],
    [7, "2026-10-25", "Villa 12 Olaya St., Al Olaya, Riyadh", 10700.0, "fully paid", "2026-10-22"],
    [6, "2026-11-16", "Flat 304 Al Rigga Rd., Deira, Dubai", 9000.0, "partially paid", "2026-11-14"],
    [7, "2026-11-19", "Villa 12 Olaya St., Al Olaya, Riyadh", 6200.0, "unpaid", "2026-11-18"],
    [6, "2026-11-26", "Flat 304 Al Rigga Rd., Deira, Dubai", 7300.0, "unpaid", "2026-11-24"],
    [7, "2026-09-08", "Blk 215 Jurong East St. 21, Jurong, Singapore", 4500.0, "fully paid", "2026-09-06"],
    [6, "2026-11-29", "Flat 304 Al Rigga Rd., Deira, Dubai", 6200.0, "unpaid", "2026-11-26"],
    [7, "2026-11-30", "Villa 12 Olaya St., Al Olaya, Riyadh", 2800.0, "partially paid", "2026-11-25"],
    [6, "2026-12-02", "Flat 304 Al Rigga Rd., Deira, Dubai", 4500.0, "unpaid", "2026-11-28"],
  ];

  // 5. Boxes (16 boxes spanning all 6 statuses)
  const boxes = [
    ["PP-20261008-A8K3M2", 1, 1, "Mega", "Canned goods, coffee, bedsheets, kitchenware", "in transit", 1, "2026-10-08"],
    ["PP-20261008-B4P9Q7", 1, 3, "Regular", "Winter jackets, chocolates, vitamin bottles", "in transit", 1, "2026-10-08"],
    ["PP-20261022-C2N6W5", 2, 4, "Mega", "Rice cooker, canned corned beef, toiletries", "customs", 2, "2026-10-22"],
    ["PP-20261022-D9T4X8", 2, 5, "Regular", "School bags, notebooks, rubber shoes, snacks", "out for delivery", 2, "2026-10-22"],
    ["PP-20261114-E7M5R3", 3, 1, "Regular", "Milk powder, canned tuna, bath towels", "picked up", 3, "2026-11-14"],
    ["PP-20261114-F3J8V6", 3, 2, "Regular", "Pasta packs, olive oil, children clothes", "picked up", 3, "2026-11-14"],
    ["PP-20261118-G5H2Y9", 4, 4, "Mega", "Electric fan, linens, Milo packs, toys", "picked up", null, "2026-11-18"],
    ["PP-20261124-K7M2X9", 5, 1, "Regular", "Holiday chocolates, biscuits, jeans", "picked up", null, "2026-11-24"],
    ["PP-20261124-H6L9Z4", 5, 3, "Mini", "Running shoes, soap bars, tea tins", "booked", null, "2026-11-24"],
    ["PP-20260906-J2R7C4", 6, 4, "Regular", "Toiletries, bedsheets, assorted snacks", "delivered", 4, "2026-09-06"],
    ["PP-20261126-M8W3P5", 7, 2, "Mega", "Blankets, cookware set, canned sardines", "booked", null, "2026-11-26"],
    ["PP-20261125-N4K6T2", 8, 5, "Mini", "Baby clothes, feeding bottles, wipes", "picked up", null, "2026-11-25"],
    ["PP-20261128-P9Q2D7", 9, 3, "Regular", "Christmas gifts, shampoo bottles, shirts", "booked", null, "2026-11-28"],
    ["PP-20261022-Q3S8F4", 2, 4, "Mini", "Instant noodles, coffee sachets, slippers", "out for delivery", 2, "2026-10-22"],
    ["PP-20261008-R5V9G2", 1, 1, "Mini", "Spices, dates, dried fruits, dishware", "in transit", 1, "2026-10-08"],
    ["PP-20261114-T8X4H6", 3, 2, "Mini", "Bath soap, toothpaste, notebooks", "picked up", 3, "2026-11-14"],
  ];

  // 6. Payments (6 payments matching Section 11 formats: 13-digit GCash, BDO alphanumeric, OR-000123)
  const payments = [
    [1, 10700.0, "GCash", "0917202610091", "verified", 5, "2026-10-09", null, "2026-10-09"],
    [2, 10700.0, "bank transfer", "BDO20261023004412", "verified", 5, "2026-10-24", null, "2026-10-23"],
    [3, 4500.0, "GCash", "0918202611152", "verified", 5, "2026-11-16", null, "2026-11-15"],
    [3, 4500.0, "bank transfer", "BPI20261127008821", "pending", null, null, null, "2026-11-27"],
    [6, 4500.0, "cash", "OR-000908", "verified", 1, "2026-09-08", null, "2026-09-08"],
    [8, 1400.0, "GCash", "0922202611263", "verified", 5, "2026-11-26", null, "2026-11-26"],
  ];

  // 7. Activity Logs showing box timelines and role attribution
  const logs = [
    [10, 4, "STATUS_CHANGED", "out for delivery", "delivered", "SIN-DVO-0926A", "SIN-DVO-0926A", 4, "delivery_staff", "Delivered to Lorna De Leon in Davao City.", "2026-10-12 14:20:00"],
    [1, 1, "BATCH_STATUS_UPDATED", "picked up", "in transit", "DXB-MNL-1026A", "DXB-MNL-1026A", 3, "shipment_staff", "Batch DXB-MNL-1026A sailed from Dubai.", "2026-10-20 08:15:00"],
    [3, 2, "BATCH_STATUS_UPDATED", "in transit", "customs", "RUH-CEB-1126A", "RUH-CEB-1126A", 3, "shipment_staff", "Batch RUH-CEB-1126A arrived at Cebu Port Customs.", "2026-11-22 10:05:00"],
    [4, 2, "STATUS_CHANGED", "customs", "out for delivery", null, null, 4, "delivery_staff", "Cleared Cebu customs; loaded onto Pampanga courier van.", "2026-11-26 09:30:00"],
    [5, 3, "BATCH_ASSIGNED", "picked up", "picked up", "Unassigned", "DXB-MNL-1226A", 3, "shipment_staff", "Assigned PP-20261114-E7M5R3 to open batch DXB-MNL-1226A.", "2026-11-18 16:40:00"],
    [8, null, "BOOKING_CREATED", null, "booked", null, null, 6, "client", "Clarissa Santos booked 2 boxes under BK-0005.", "2026-11-24 11:00:00"],
    [8, null, "STATUS_CHANGED", "booked", "picked up", null, null, 2, "pickup_staff", "Picked up from Al Rigga Rd., Dubai.", "2026-11-26 15:10:00"],
  ];

  const seedHash = crypto
    .createHash("sha256")
    .update(JSON.stringify({ users, recipients, batches, bookings, boxes, payments, logs }))
    .digest("hex");

  const [countRows] = await db.execute("SELECT COUNT(*) AS count FROM users");
  const isFreshDb = Number(countRows[0].count) === 0;

  if (!isFreshDb) {
    const [metaRows] = await db.execute(
      "SELECT meta_value FROM seed_meta WHERE meta_key = 'seed_hash' LIMIT 1"
    );
    if (metaRows.length > 0 && metaRows[0].meta_value === seedHash) {
      return { seeded: false, synced: false };
    }
  }

  const demoPassHash = await bcrypt.hash("Padala@2026", 10);

  for (let i = 0; i < users.length; i += 1) {
    const [name, email, role, contact, mode, accent, created] = users[i];
    await db.execute(
      `INSERT INTO users (user_id, name, email, password, role, contact_number, privacy_consent, theme_mode, theme_accent, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         email = VALUES(email),
         role = VALUES(role),
         contact_number = VALUES(contact_number),
         theme_mode = VALUES(theme_mode),
         theme_accent = VALUES(theme_accent)`,
      [i + 1, name, email, demoPassHash, role, contact, mode, accent, created]
    );
  }

  for (let i = 0; i < recipients.length; i += 1) {
    const [senderId, name, address, province, contact] = recipients[i];
    await db.execute(
      `INSERT INTO recipients (recipient_id, sender_id, name, address, province, contact_number)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         sender_id = VALUES(sender_id),
         name = VALUES(name),
         address = VALUES(address),
         province = VALUES(province),
         contact_number = VALUES(contact_number)`,
      [i + 1, senderId, name, address, province, contact]
    );
  }

  for (let i = 0; i < batches.length; i += 1) {
    const b = batches[i];
    await db.execute(
      `INSERT INTO batches (batch_id, batch_code, origin_country, destination, container_number, cutoff_date, departure_date, eta, max_boxes, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         batch_code = VALUES(batch_code),
         origin_country = VALUES(origin_country),
         destination = VALUES(destination),
         container_number = VALUES(container_number),
         cutoff_date = VALUES(cutoff_date),
         departure_date = VALUES(departure_date),
         eta = VALUES(eta),
         max_boxes = VALUES(max_boxes),
         status = VALUES(status)`,
      [i + 1, ...b]
    );
  }

  for (let i = 0; i < bookings.length; i += 1) {
    const [senderId, pickupDate, pickupAddress, totalAmount, paymentStatus, createdAt] = bookings[i];
    await db.execute(
      `INSERT INTO bookings (booking_id, sender_id, pickup_date, pickup_address, total_amount, payment_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         sender_id = VALUES(sender_id),
         pickup_date = VALUES(pickup_date),
         pickup_address = VALUES(pickup_address),
         total_amount = VALUES(total_amount),
         payment_status = VALUES(payment_status)`,
      [i + 1, senderId, pickupDate, pickupAddress, totalAmount, paymentStatus, createdAt]
    );
  }

  for (let i = 0; i < boxes.length; i += 1) {
    const bx = boxes[i];
    await db.execute(
      `INSERT INTO boxes (box_id, tracking_number, booking_id, recipient_id, size, declared_contents, status, batch_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         tracking_number = VALUES(tracking_number),
         booking_id = VALUES(booking_id),
         recipient_id = VALUES(recipient_id),
         size = VALUES(size),
         declared_contents = VALUES(declared_contents),
         status = VALUES(status),
         batch_id = VALUES(batch_id)`,
      [i + 1, ...bx]
    );
  }

  for (const p of payments) {
    await db.execute(
      `INSERT INTO payments (booking_id, amount, method, reference_number, status, verified_by, verified_at, rejection_reason, payment_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         booking_id = VALUES(booking_id),
         amount = VALUES(amount),
         status = VALUES(status),
         verified_by = VALUES(verified_by),
         verified_at = VALUES(verified_at),
         rejection_reason = VALUES(rejection_reason),
         payment_date = VALUES(payment_date)`,
      p
    );
  }

  if (isFreshDb) {
    for (const lg of logs) {
      await db.execute(
        `INSERT INTO activity_logs (box_id, batch_id, action, old_status, new_status, old_batch, new_batch, changed_by, changed_by_role, remarks, timestamp)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        lg
      );
    }
  }

  await db.execute(
    `INSERT INTO seed_meta (meta_key, meta_value)
     VALUES ('seed_hash', ?)
     ON DUPLICATE KEY UPDATE meta_value = VALUES(meta_value)`,
    [seedHash]
  );

  return { seeded: isFreshDb, synced: true };
}

module.exports = { seedDatabase };
