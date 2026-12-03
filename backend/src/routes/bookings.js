const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/auth");
const { requirePermission } = require("../middleware/permissions");
const { sendValidationError } = require("../middleware/validate");
const {
  generateUniqueTrackingNumber,
  getAppSettings,
  getPhToday,
  logActivity,
  pushUndo,
} = require("../utils/helpers");
const {
  ALLOWED_BOX_SIZES,
  BOX_RATES,
  collapseSpaces,
  validateAddress,
  validateDeclaredContents,
  validatePickupDate,
  validatePositiveId,
} = require("../utils/validators");

const router = express.Router();

// Least-privilege booking list per role
router.get(
  "/",
  verifyToken,
  requirePermission("bookings.view", "bookings.create"),
  async (req, res, next) => {
    try {
      const { role, user_id } = req.user;

      if (role === "client") {
        const [rows] = await db.execute(
          `SELECT bk.booking_id, bk.sender_id, bk.pickup_date, bk.pickup_address,
                  bk.total_amount, bk.payment_status, bk.created_at,
                  (SELECT COUNT(*) FROM boxes bx WHERE bx.booking_id = bk.booking_id) AS box_count,
                  COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.booking_id = bk.booking_id AND p.status = 'verified'), 0) AS verified_total,
                  COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.booking_id = bk.booking_id AND p.status = 'pending'), 0) AS pending_total
           FROM bookings bk
           WHERE bk.sender_id = ?
           ORDER BY bk.booking_id DESC`,
          [user_id]
        );
        const bookings = rows.map((r) => ({
          ...r,
          box_count: Number(r.box_count || 0),
          total_amount: Number(r.total_amount || 0),
          verified_total: Number(r.verified_total || 0),
          pending_total: Number(r.pending_total || 0),
          balance: Math.max(0, Number(r.total_amount || 0) - Number(r.verified_total || 0)),
        }));
        return res.json({ bookings });
      }

      if (role === "pickup_staff") {
        // Only bookings that still have boxes booked or picked up; no payment amounts
        const [rows] = await db.execute(
          `SELECT DISTINCT bk.booking_id, bk.pickup_date, bk.pickup_address, bk.created_at,
                  u.name AS sender_name, u.contact_number AS sender_contact
           FROM bookings bk
           INNER JOIN users u ON u.user_id = bk.sender_id
           INNER JOIN boxes bx ON bx.booking_id = bk.booking_id
           WHERE bx.status IN ('booked', 'picked up')
           ORDER BY bk.pickup_date ASC`
        );
        return res.json({ bookings: rows });
      }

      if (role === "payment_staff") {
        // Payment Staff sees ONLY booking no., sender name, box count, total, payment status/balances (no addresses/contents)
        const [rows] = await db.execute(
          `SELECT bk.booking_id, bk.total_amount, bk.payment_status, bk.created_at,
                  u.name AS sender_name,
                  (SELECT COUNT(*) FROM boxes bx WHERE bx.booking_id = bk.booking_id) AS box_count,
                  COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.booking_id = bk.booking_id AND p.status = 'verified'), 0) AS verified_total,
                  COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.booking_id = bk.booking_id AND p.status = 'pending'), 0) AS pending_total
           FROM bookings bk
           INNER JOIN users u ON u.user_id = bk.sender_id
           ORDER BY bk.booking_id DESC`
        );
        const bookings = rows.map((r) => ({
          ...r,
          box_count: Number(r.box_count || 0),
          total_amount: Number(r.total_amount || 0),
          verified_total: Number(r.verified_total || 0),
          pending_total: Number(r.pending_total || 0),
          balance: Math.max(0, Number(r.total_amount || 0) - Number(r.verified_total || 0)),
        }));
        return res.json({ bookings });
      }

      // Admin full view
      const [rows] = await db.execute(
        `SELECT bk.*, u.name AS sender_name, u.contact_number AS sender_contact,
                (SELECT COUNT(*) FROM boxes bx WHERE bx.booking_id = bk.booking_id) AS box_count,
                COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.booking_id = bk.booking_id AND p.status = 'verified'), 0) AS verified_total,
                COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.booking_id = bk.booking_id AND p.status = 'pending'), 0) AS pending_total
         FROM bookings bk
         INNER JOIN users u ON u.user_id = bk.sender_id
         ORDER BY bk.booking_id DESC`
      );
      const bookings = rows.map((r) => ({
        ...r,
        box_count: Number(r.box_count || 0),
        total_amount: Number(r.total_amount || 0),
        verified_total: Number(r.verified_total || 0),
        pending_total: Number(r.pending_total || 0),
        balance: Math.max(0, Number(r.total_amount || 0) - Number(r.verified_total || 0)),
      }));
      return res.json({ bookings });
    } catch (err) {
      return next(err);
    }
  }
);

// Client creates a booking with 1 to 20 boxes inside a database transaction
router.post(
  "/",
  verifyToken,
  requirePermission("bookings.create"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const today = getPhToday();
      const body = req.body || {};
      const errors = {};

      const dateErr = validatePickupDate(body.pickup_date, today);
      if (dateErr) errors.pickup_date = dateErr;

      const addrErr = validateAddress(body.pickup_address);
      if (addrErr) errors.pickup_address = addrErr;

      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length < 1 || items.length > 20) {
        errors.items = "Bookings must contain 1 to 20 boxes.";
      } else {
        for (let i = 0; i < items.length; i++) {
          const it = items[i] || {};
          if (!validatePositiveId(it.recipient_id)) {
            errors[`items.${i}.recipient_id`] = "Select a valid recipient.";
          }
          if (!ALLOWED_BOX_SIZES.includes(it.size)) {
            errors[`items.${i}.size`] = "Select a valid box size (Mini, Regular, Mega).";
          }
          const cErr = validateDeclaredContents(it.declared_contents);
          if (cErr) errors[`items.${i}.declared_contents`] = cErr;
        }
      }

      if (Object.keys(errors).length > 0) {
        conn.release();
        return sendValidationError(res, errors);
      }

      // Verify all recipients belong to the logged-in sender
      const recipientIds = [...new Set(items.map((i) => Number(i.recipient_id)))];
      const placeholders = recipientIds.map(() => "?").join(",");
      const [ownedRecipients] = await conn.execute(
        `SELECT recipient_id FROM recipients WHERE sender_id = ? AND recipient_id IN (${placeholders})`,
        [req.user.user_id, ...recipientIds]
      );
      if (ownedRecipients.length !== recipientIds.length) {
        conn.release();
        return res.status(403).json({
          message: "A booking may only use recipients that belong to your account.",
        });
      }

      await conn.beginTransaction();

      const appSettings = await getAppSettings(conn);
      const rates = appSettings?.rates || BOX_RATES;
      const totalAmount = items.reduce((sum, it) => sum + Number(rates[it.size] ?? BOX_RATES[it.size]), 0);
      const cleanAddress = collapseSpaces(body.pickup_address);

      const [bkRes] = await conn.execute(
        `INSERT INTO bookings (sender_id, pickup_date, pickup_address, total_amount, payment_status, created_at)
         VALUES (?, ?, ?, ?, 'unpaid', ?)`,
        [req.user.user_id, body.pickup_date, cleanAddress, totalAmount, today]
      );
      const bookingId = bkRes.insertId;

      const createdBoxes = [];
      for (const it of items) {
        const trackingNumber = await generateUniqueTrackingNumber(conn);
        const cleanContents = collapseSpaces(it.declared_contents);
        const [bxRes] = await conn.execute(
          `INSERT INTO boxes (tracking_number, booking_id, recipient_id, size, declared_contents, status, batch_id, created_at)
           VALUES (?, ?, ?, ?, ?, 'booked', NULL, ?)`,
          [trackingNumber, bookingId, Number(it.recipient_id), it.size, cleanContents, today]
        );
        const boxId = bxRes.insertId;
        createdBoxes.push({
          box_id: boxId,
          tracking_number: trackingNumber,
          size: it.size,
          status: "booked",
        });

        await logActivity(conn, {
          box_id: boxId,
          action: "BOOKING_CREATED",
          new_status: "booked",
          changed_by: req.user.user_id,
          changed_by_role: req.user.role,
          remarks: `Booked ${it.size} box ${trackingNumber} under booking BK-${String(bookingId).padStart(4, "0")}.`,
        });
      }

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "BOOKING_CREATED",
        label: `Created booking BK-${String(bookingId).padStart(4, "0")} (${createdBoxes.length} box${createdBoxes.length === 1 ? "" : "es"})`,
        payload: { booking_id: bookingId, box_ids: createdBoxes.map((b) => b.box_id) },
      });

      await conn.commit();
      return res.status(201).json({
        booking_id: bookingId,
        total_amount: totalAmount,
        boxes: createdBoxes,
      });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

router.delete(
  "/:id",
  verifyToken,
  requirePermission("bookings.delete", "bookings.create"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const bookingId = Number(req.params.id);
      if (!validatePositiveId(bookingId)) {
        conn.release();
        return res.status(400).json({ message: "Invalid booking ID." });
      }
      const [rows] = await conn.execute(
        `SELECT booking_id, sender_id, pickup_date, pickup_address, total_amount, payment_status, created_at
         FROM bookings WHERE booking_id = ? LIMIT 1`,
        [bookingId]
      );
      if (rows.length === 0) {
        conn.release();
        return res.status(404).json({ message: "Booking not found." });
      }
      const booking = rows[0];
      if (req.user.role === "client" && booking.sender_id !== req.user.user_id) {
        conn.release();
        return res.status(403).json({ message: "You can only delete your own bookings." });
      }
      const [nonBooked] = await conn.execute(
        "SELECT box_id, status FROM boxes WHERE booking_id = ? AND status <> 'booked' LIMIT 1",
        [bookingId]
      );
      if (nonBooked.length > 0) {
        conn.release();
        return res.status(400).json({
          message: `Cannot delete booking because a box already has status "${nonBooked[0].status}".`,
        });
      }
      const [prevBoxes] = await conn.execute(
        `SELECT box_id, tracking_number, booking_id, recipient_id, size, declared_contents, status, batch_id, created_at
         FROM boxes WHERE booking_id = ?`,
        [bookingId]
      );
      const [prevPayments] = await conn.execute(
        `SELECT payment_id, booking_id, amount, method, reference_number, status, verified_by, verified_at, rejection_reason, payment_date
         FROM payments WHERE booking_id = ?`,
        [bookingId]
      );

      await conn.beginTransaction();
      await conn.execute("DELETE FROM bookings WHERE booking_id = ?", [bookingId]);
      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "BOOKING_DELETED",
        label: `Deleted booking BK-${String(bookingId).padStart(4, "0")}`,
        payload: { booking, boxes: prevBoxes, payments: prevPayments },
      });
      await conn.commit();
      return res.json({ deleted: bookingId });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

module.exports = router;
