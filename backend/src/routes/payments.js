const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/auth");
const { requirePermission } = require("../middleware/permissions");
const { sendValidationError } = require("../middleware/validate");
const {
  getPhToday,
  logActivity,
  pushUndo,
  recomputeBookingPaymentStatus,
} = require("../utils/helpers");
const {
  ALLOWED_PAYMENT_METHODS,
  collapseSpaces,
  isValidRealDate,
  REGEX,
  validatePositiveId,
} = require("../utils/validators");

const router = express.Router();

// Payment ledger + transactions (Client sees own; Payment Staff & Admin see all)
router.get(
  "/",
  verifyToken,
  requirePermission("payments.view", "payments.submit_own"),
  async (req, res, next) => {
    try {
      if (req.user.role === "client") {
        const [rows] = await db.execute(
          `SELECT p.* FROM payments p
           INNER JOIN bookings bk ON bk.booking_id = p.booking_id
           WHERE bk.sender_id = ?
           ORDER BY p.payment_date DESC, p.payment_id DESC`,
          [req.user.user_id]
        );
        return res.json({ payments: rows });
      }

      const [rows] = await db.execute(
        `SELECT p.*, bk.sender_id, u.name AS sender_name, v.name AS verifier_name
         FROM payments p
         INNER JOIN bookings bk ON bk.booking_id = p.booking_id
         INNER JOIN users u ON u.user_id = bk.sender_id
         LEFT JOIN users v ON v.user_id = p.verified_by
         ORDER BY CASE WHEN p.status = 'pending' THEN 0 ELSE 1 END, p.payment_date DESC, p.payment_id DESC`
      );
      return res.json({ payments: rows });
    } catch (err) {
      return next(err);
    }
  }
);

// Client submits GCash/bank transfer OR Payment Staff/Admin records GCash/bank transfer/cash
router.post(
  "/",
  verifyToken,
  requirePermission("payments.record", "payments.submit_own"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const today = getPhToday();
      const body = req.body || {};
      const bookingId = Number(body.booking_id);
      const method = body.method;
      const cleanRef = String(body.reference_number || "").trim().toUpperCase();
      const amountStr = String(body.amount ?? "").trim();
      const paymentDate = String(body.payment_date || "");

      const errors = {};
      if (!validatePositiveId(bookingId)) {
        errors.booking_id = "Select a valid booking.";
      }
      if (!ALLOWED_PAYMENT_METHODS.includes(method)) {
        errors.method = "Select a valid payment method (GCash, bank transfer, cash).";
      } else if (req.user.role === "client" && method === "cash") {
        errors.method = "Cash payments can only be recorded by Payment Staff.";
      }

      if (method === "GCash" && !REGEX.gcashRef.test(cleanRef)) {
        errors.reference_number = "GCash reference number must be exactly 13 digits.";
      } else if (method === "bank transfer" && !REGEX.bankRef.test(cleanRef)) {
        errors.reference_number =
          "Bank reference number must be 10 to 20 capital letters and digits, for example BDO20261030005521.";
      } else if (method === "cash" && !REGEX.cashRef.test(cleanRef)) {
        errors.reference_number = "Enter the official receipt number, for example OR-000123.";
      }

      if (Object.keys(errors).length > 0) {
        conn.release();
        return sendValidationError(res, errors);
      }

      const [bkRows] = await conn.execute(
        "SELECT booking_id, sender_id, total_amount, created_at FROM bookings WHERE booking_id = ? LIMIT 1",
        [bookingId]
      );
      if (bkRows.length === 0) {
        conn.release();
        return res.status(404).json({ message: "Booking not found." });
      }
      const booking = bkRows[0];
      if (req.user.role === "client" && booking.sender_id !== req.user.user_id) {
        conn.release();
        return res.status(403).json({
          message: "You can only submit payments for your own bookings.",
        });
      }

      const [sumRows] = await conn.execute(
        "SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE booking_id = ? AND status = 'verified'",
        [bookingId]
      );
      const remaining = Math.max(
        0,
        Number((Number(booking.total_amount) - Number(sumRows[0].paid)).toFixed(2))
      );

      if (!REGEX.amount.test(amountStr) || Number(amountStr) <= 0 || Number(amountStr) > remaining) {
        errors.amount = `Enter an amount from 0.01 up to the remaining balance of PHP ${remaining.toFixed(2)}.`;
      }
      if (!isValidRealDate(paymentDate) || paymentDate > today || paymentDate < booking.created_at) {
        errors.payment_date = "Payment date cannot be in the future or before the booking date.";
      }

      const [dup] = await conn.execute(
        "SELECT payment_id FROM payments WHERE method = ? AND reference_number = ? AND status <> 'rejected' LIMIT 1",
        [method, cleanRef]
      );
      if (dup.length > 0) {
        errors.reference_number = "This reference number was already used.";
      }

      if (Object.keys(errors).length > 0) {
        conn.release();
        return sendValidationError(res, errors);
      }

      await conn.beginTransaction();
      const [result] = await conn.execute(
        `INSERT INTO payments (booking_id, amount, method, reference_number, status, payment_date)
         VALUES (?, ?, ?, ?, 'pending', ?)`,
        [bookingId, Number(amountStr).toFixed(2), method, cleanRef, paymentDate]
      );

      await logActivity(conn, {
        action: "PAYMENT_RECORDED",
        new_status: "pending",
        changed_by: req.user.user_id,
        changed_by_role: req.user.role,
        remarks: `${method} PHP ${Number(amountStr).toFixed(2)} (${cleanRef}) submitted for BK-${String(bookingId).padStart(4, "0")}.`,
      });

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "PAYMENT_RECORDED",
        label: `Recorded ${method} payment (${cleanRef})`,
        payload: { payment_id: result.insertId },
      });

      await conn.commit();
      return res.status(201).json({ payment_id: result.insertId, status: "pending" });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

router.patch(
  "/:id/verify",
  verifyToken,
  requirePermission("payments.verify"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const paymentId = Number(req.params.id);
      if (!validatePositiveId(paymentId)) {
        conn.release();
        return res.status(400).json({ message: "Invalid payment ID." });
      }
      await conn.beginTransaction();
      const [rows] = await conn.execute(
        "SELECT payment_id, booking_id, method, reference_number, status FROM payments WHERE payment_id = ? FOR UPDATE",
        [paymentId]
      );
      if (rows.length === 0) {
        await conn.rollback();
        conn.release();
        return res.status(404).json({ message: "Payment not found." });
      }
      const p = rows[0];
      if (p.status !== "pending") {
        await conn.rollback();
        conn.release();
        return res.status(400).json({
          message: `Payment is already "${p.status}" and locked from edits.`,
        });
      }

      const today = getPhToday();
      await conn.execute(
        "UPDATE payments SET status = 'verified', verified_by = ?, verified_at = ? WHERE payment_id = ?",
        [req.user.user_id, today, paymentId]
      );

      const summary = await recomputeBookingPaymentStatus(conn, p.booking_id);
      await logActivity(conn, {
        action: "PAYMENT_VERIFIED",
        old_status: "pending",
        new_status: "verified",
        changed_by: req.user.user_id,
        changed_by_role: req.user.role,
        remarks: `Verified ${p.method} (${p.reference_number}) for BK-${String(p.booking_id).padStart(4, "0")}.`,
      });

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "PAYMENT_VERIFIED",
        label: `Verified ${p.method} (${p.reference_number})`,
        payload: { payment_id: paymentId, booking_id: p.booking_id },
      });

      await conn.commit();
      return res.json({ payment_id: paymentId, status: "verified", booking_payment: summary });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

router.patch(
  "/:id/reject",
  verifyToken,
  requirePermission("payments.verify"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const paymentId = Number(req.params.id);
      const reason = collapseSpaces(req.body?.reason || "");
      if (!validatePositiveId(paymentId)) {
        conn.release();
        return res.status(400).json({ message: "Invalid payment ID." });
      }
      if (!REGEX.remarks.test(reason) || reason.length < 3) {
        conn.release();
        return sendValidationError(res, {
          reason: "Enter a rejection reason (3 to 255 characters).",
        });
      }

      await conn.beginTransaction();
      const [rows] = await conn.execute(
        "SELECT payment_id, booking_id, method, reference_number, status FROM payments WHERE payment_id = ? FOR UPDATE",
        [paymentId]
      );
      if (rows.length === 0) {
        await conn.rollback();
        conn.release();
        return res.status(404).json({ message: "Payment not found." });
      }
      const p = rows[0];
      if (p.status !== "pending") {
        await conn.rollback();
        conn.release();
        return res.status(400).json({ message: `Payment is already "${p.status}".` });
      }

      const today = getPhToday();
      await conn.execute(
        "UPDATE payments SET status = 'rejected', verified_by = ?, verified_at = ?, rejection_reason = ? WHERE payment_id = ?",
        [req.user.user_id, today, reason, paymentId]
      );

      await logActivity(conn, {
        action: "PAYMENT_REJECTED",
        old_status: "pending",
        new_status: "rejected",
        changed_by: req.user.user_id,
        changed_by_role: req.user.role,
        remarks: `Rejected ${p.method} (${p.reference_number}): ${reason}`,
      });

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "PAYMENT_REJECTED",
        label: `Rejected ${p.method} (${p.reference_number})`,
        payload: { payment_id: paymentId },
      });

      await conn.commit();
      return res.json({ payment_id: paymentId, status: "rejected" });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

module.exports = router;
