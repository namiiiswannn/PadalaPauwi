const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/auth");
const { hasPermission } = require("../config/permissions");
const { logActivity, recomputeBookingPaymentStatus } = require("../utils/helpers");

const router = express.Router();

// Format Date or ISO string into YYYY-MM-DD for MySQL DATE columns
function toMysqlDate(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

// Get the latest undoable action for the authenticated user
router.get("/latest", verifyToken, async (req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT undo_id, action_type, label, created_at
       FROM undo_history
       WHERE user_id = ?
       ORDER BY undo_id DESC
       LIMIT 1`,
      [req.user.user_id]
    );
    return res.json({ latest: rows[0] || null });
  } catch (err) {
    return next(err);
  }
});

// Undo the authenticated user's most recent action inside a transaction
router.post("/", verifyToken, async (req, res, next) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute(
      `SELECT undo_id, user_id, action_type, label, payload_json
       FROM undo_history
       WHERE user_id = ?
       ORDER BY undo_id DESC
       LIMIT 1
       FOR UPDATE`,
      [req.user.user_id]
    );

    if (rows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "Nothing to undo." });
    }

    const entry = rows[0];
    let payload = {};
    try {
      payload = JSON.parse(entry.payload_json || "{}");
    } catch {
      payload = {};
    }

    const { role, user_id: userId } = req.user;
    let restoredTheme = null;
    let logTargetBoxId = null;
    let logTargetBatchId = null;

    switch (entry.action_type) {
      case "RECIPIENT_CREATED": {
        if (!hasPermission(role, "recipients.manage_own")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const [linked] = await conn.execute(
          "SELECT box_id FROM boxes WHERE recipient_id = ? LIMIT 1",
          [payload.recipient_id]
        );
        if (linked.length > 0) {
          await conn.rollback();
          conn.release();
          return res.status(400).json({
            message: "Cannot undo adding recipient because boxes already reference it.",
          });
        }
        await conn.execute(
          "DELETE FROM recipients WHERE recipient_id = ? AND sender_id = ?",
          [payload.recipient_id, userId]
        );
        break;
      }

      case "RECIPIENT_UPDATED": {
        if (!hasPermission(role, "recipients.manage_own")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const prev = payload.previous || {};
        await conn.execute(
          `UPDATE recipients SET name = ?, address = ?, province = ?, contact_number = ?
           WHERE recipient_id = ? AND sender_id = ?`,
          [prev.name, prev.address, prev.province, prev.contact_number, payload.recipient_id, userId]
        );
        break;
      }

      case "RECIPIENT_DELETED": {
        if (!hasPermission(role, "recipients.manage_own")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const prev = payload.previous || {};
        if (prev.sender_id !== userId) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "You can only restore your own recipients." });
        }
        await conn.execute(
          `INSERT INTO recipients (recipient_id, sender_id, name, address, province, contact_number)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [prev.recipient_id, userId, prev.name, prev.address, prev.province, prev.contact_number]
        );
        break;
      }

      case "BOOKING_CREATED": {
        if (!hasPermission(role, "bookings.create")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const [nonBooked] = await conn.execute(
          "SELECT box_id FROM boxes WHERE booking_id = ? AND status <> 'booked' LIMIT 1",
          [payload.booking_id]
        );
        if (nonBooked.length > 0) {
          await conn.rollback();
          conn.release();
          return res.status(400).json({
            message: "Cannot undo booking because a box has already progressed past booked.",
          });
        }
        await conn.execute(
          "DELETE FROM bookings WHERE booking_id = ? AND sender_id = ?",
          [payload.booking_id, userId]
        );
        break;
      }

      case "BOOKING_DELETED": {
        if (!hasPermission(role, "bookings.delete") && !hasPermission(role, "bookings.create")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const bk = payload.booking || {};
        if (role === "client" && bk.sender_id !== userId) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "You can only restore your own bookings." });
        }
        await conn.execute(
          `INSERT INTO bookings (booking_id, sender_id, pickup_date, pickup_address, total_amount, payment_status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            bk.booking_id,
            bk.sender_id,
            toMysqlDate(bk.pickup_date),
            bk.pickup_address,
            bk.total_amount,
            bk.payment_status,
            toMysqlDate(bk.created_at),
          ]
        );
        for (const bx of payload.boxes || []) {
          await conn.execute(
            `INSERT INTO boxes (box_id, tracking_number, booking_id, recipient_id, size, declared_contents, status, batch_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              bx.box_id,
              bx.tracking_number,
              bx.booking_id,
              bx.recipient_id,
              bx.size,
              bx.declared_contents,
              bx.status,
              bx.batch_id,
              toMysqlDate(bx.created_at),
            ]
          );
        }
        for (const py of payload.payments || []) {
          await conn.execute(
            `INSERT INTO payments (payment_id, booking_id, amount, method, reference_number, status, verified_by, verified_at, rejection_reason, payment_date)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              py.payment_id,
              py.booking_id,
              py.amount,
              py.method,
              py.reference_number,
              py.status,
              py.verified_by,
              toMysqlDate(py.verified_at),
              py.rejection_reason,
              toMysqlDate(py.payment_date),
            ]
          );
        }
        break;
      }

      case "BOX_UPDATED": {
        if (!hasPermission(role, "bookings.create") && !hasPermission(role, "boxes.pickup")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const [bxRows] = await conn.execute(
          `SELECT bx.status, bk.sender_id
           FROM boxes bx INNER JOIN bookings bk ON bk.booking_id = bx.booking_id
           WHERE bx.box_id = ? LIMIT 1`,
          [payload.box_id]
        );
        if (bxRows.length === 0) {
          await conn.rollback();
          conn.release();
          return res.status(404).json({ message: "Box no longer exists." });
        }
        if (role === "client" && bxRows[0].sender_id !== userId) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this box." });
        }
        const prev = payload.previous || {};
        await conn.execute(
          "UPDATE boxes SET size = ?, recipient_id = ?, declared_contents = ? WHERE box_id = ?",
          [prev.size, prev.recipient_id, prev.declared_contents, payload.box_id]
        );
        await conn.execute(
          "UPDATE bookings SET total_amount = ? WHERE booking_id = ?",
          [payload.previous_total_amount, payload.booking_id]
        );
        await recomputeBookingPaymentStatus(conn, payload.booking_id);
        logTargetBoxId = payload.box_id;
        break;
      }

      case "BOX_STATUS_CHANGED": {
        if (!hasPermission(role, "boxes.pickup") && !hasPermission(role, "boxes.deliver")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        await conn.execute("UPDATE boxes SET status = ? WHERE box_id = ?", [
          payload.previous_status,
          payload.box_id,
        ]);
        if (payload.batch_id && payload.previous_batch_status) {
          await conn.execute("UPDATE batches SET status = ? WHERE batch_id = ?", [
            payload.previous_batch_status,
            payload.batch_id,
          ]);
          logTargetBatchId = payload.batch_id;
        }
        logTargetBoxId = payload.box_id;
        break;
      }

      case "BOX_DELETED": {
        if (!hasPermission(role, "bookings.create") && !hasPermission(role, "bookings.delete")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const bx = payload.previous_box || {};
        await conn.execute(
          `INSERT INTO boxes (box_id, tracking_number, booking_id, recipient_id, size, declared_contents, status, batch_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            bx.box_id,
            bx.tracking_number,
            bx.booking_id,
            bx.recipient_id,
            bx.size,
            bx.declared_contents,
            bx.status,
            bx.batch_id,
            toMysqlDate(bx.created_at),
          ]
        );
        await conn.execute("UPDATE bookings SET total_amount = ? WHERE booking_id = ?", [
          payload.previous_total_amount,
          bx.booking_id,
        ]);
        logTargetBoxId = bx.box_id;
        break;
      }

      case "BATCH_CREATED": {
        if (!hasPermission(role, "batches.manage")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const [assigned] = await conn.execute(
          "SELECT box_id FROM boxes WHERE batch_id = ? LIMIT 1",
          [payload.batch_id]
        );
        if (assigned.length > 0) {
          await conn.rollback();
          conn.release();
          return res.status(400).json({
            message: "Cannot undo batch creation because boxes are currently assigned to it.",
          });
        }
        await conn.execute("DELETE FROM batches WHERE batch_id = ?", [payload.batch_id]);
        break;
      }

      case "BATCH_ASSIGNED": {
        if (!hasPermission(role, "boxes.assign")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const boxIds = Array.isArray(payload.box_ids) ? payload.box_ids : [];
        if (boxIds.length > 0) {
          const placeholders = boxIds.map(() => "?").join(",");
          await conn.execute(
            `UPDATE boxes SET batch_id = NULL WHERE batch_id = ? AND box_id IN (${placeholders})`,
            [payload.batch_id, ...boxIds]
          );
        }
        if (payload.previous_batch_status) {
          await conn.execute("UPDATE batches SET status = ? WHERE batch_id = ?", [
            payload.previous_batch_status,
            payload.batch_id,
          ]);
        }
        logTargetBatchId = payload.batch_id;
        break;
      }

      case "BATCH_MOVED": {
        if (!hasPermission(role, "batches.manage")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        await conn.execute("UPDATE boxes SET batch_id = ? WHERE box_id = ?", [
          payload.previous_batch_id ?? null,
          payload.box_id,
        ]);
        logTargetBoxId = payload.box_id;
        logTargetBatchId = payload.previous_batch_id ?? null;
        break;
      }

      case "BATCH_STATUS_UPDATED": {
        if (!hasPermission(role, "batches.manage")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        await conn.execute("UPDATE batches SET status = ? WHERE batch_id = ?", [
          payload.previous_status,
          payload.batch_id,
        ]);
        for (const snap of payload.box_snapshots || []) {
          await conn.execute("UPDATE boxes SET status = ? WHERE box_id = ?", [
            snap.previous_status,
            snap.box_id,
          ]);
        }
        logTargetBatchId = payload.batch_id;
        break;
      }

      case "PAYMENT_RECORDED": {
        if (!hasPermission(role, "payments.record") && !hasPermission(role, "payments.submit_own")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const [pRows] = await conn.execute(
          `SELECT p.status, bk.sender_id
           FROM payments p INNER JOIN bookings bk ON bk.booking_id = p.booking_id
           WHERE p.payment_id = ? LIMIT 1`,
          [payload.payment_id]
        );
        if (pRows.length > 0) {
          if (role === "client" && pRows[0].sender_id !== userId) {
            await conn.rollback();
            conn.release();
            return res.status(403).json({ message: "Permission denied for this payment." });
          }
          if (pRows[0].status !== "pending") {
            await conn.rollback();
            conn.release();
            return res.status(400).json({
              message: "Cannot undo payment because it has already been verified or rejected.",
            });
          }
          await conn.execute("DELETE FROM payments WHERE payment_id = ?", [payload.payment_id]);
        }
        break;
      }

      case "PAYMENT_VERIFIED": {
        if (!hasPermission(role, "payments.verify")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        await conn.execute(
          "UPDATE payments SET status = 'pending', verified_by = NULL, verified_at = NULL WHERE payment_id = ?",
          [payload.payment_id]
        );
        await recomputeBookingPaymentStatus(conn, payload.booking_id);
        break;
      }

      case "PAYMENT_REJECTED": {
        if (!hasPermission(role, "payments.verify")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        await conn.execute(
          "UPDATE payments SET status = 'pending', verified_by = NULL, verified_at = NULL, rejection_reason = NULL WHERE payment_id = ?",
          [payload.payment_id]
        );
        break;
      }

      case "USER_CREATED": {
        if (!hasPermission(role, "users.manage")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        if (payload.user_id !== userId) {
          await conn.execute("DELETE FROM users WHERE user_id = ?", [payload.user_id]);
        }
        break;
      }

      case "USER_UPDATED": {
        if (!hasPermission(role, "users.manage")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const prev = payload.previous || {};
        await conn.execute("UPDATE users SET role = ?, active = ? WHERE user_id = ?", [
          prev.role,
          prev.active,
          payload.user_id,
        ]);
        break;
      }

      case "USER_DELETED": {
        if (!hasPermission(role, "users.manage")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const u = payload.previous_user || {};
        await conn.execute(
          `INSERT INTO users (user_id, name, email, password, role, contact_number, privacy_consent, theme_mode, theme_accent, active, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            u.user_id,
            u.name,
            u.email,
            u.password,
            u.role,
            u.contact_number,
            u.privacy_consent ?? 1,
            u.theme_mode || "system",
            u.theme_accent || "blue",
            u.active ?? 1,
            toMysqlDate(u.created_at),
          ]
        );
        break;
      }

      case "THEME_UPDATED": {
        const prev = payload.previous || {};
        if (prev.theme_mode && prev.theme_accent) {
          await conn.execute(
            "UPDATE users SET theme_mode = ?, theme_accent = ? WHERE user_id = ?",
            [prev.theme_mode, prev.theme_accent, userId]
          );
          restoredTheme = prev;
        }
        break;
      }

      case "PROFILE_UPDATED": {
        const prev = payload.previous || {};
        if (prev.name && prev.contact_number) {
          await conn.execute(
            "UPDATE users SET name = ?, contact_number = ? WHERE user_id = ?",
            [prev.name, prev.contact_number, userId]
          );
        }
        break;
      }

      case "SETTINGS_UPDATED": {
        if (!hasPermission(role, "users.manage")) {
          await conn.rollback();
          conn.release();
          return res.status(403).json({ message: "Permission denied for this undo action." });
        }
        const prev = payload.previous || {};
        await conn.execute(
          `UPDATE app_settings
           SET company_name = ?, support_hotline = ?, rate_mini = ?, rate_regular = ?, rate_mega = ?,
               default_max_boxes = ?, auto_close_full_batch = ?, require_payment_verification = ?
           WHERE setting_id = 1`,
          [
            prev.company_name || "PadalaPauwi Cargo",
            prev.support_hotline || "+63 2 8555 0199",
            Number(prev.rate_mini ?? 2800),
            Number(prev.rate_regular ?? 4500),
            Number(prev.rate_mega ?? 6200),
            Number(prev.default_max_boxes ?? 200),
            prev.auto_close_full_batch ? 1 : 0,
            prev.require_payment_verification ? 1 : 0,
          ]
        );
        break;
      }

      default: {
        await conn.rollback();
        conn.release();
        return res.status(400).json({ message: "Unsupported undo action type." });
      }
    }

    await conn.execute("DELETE FROM undo_history WHERE undo_id = ?", [entry.undo_id]);

    await logActivity(conn, {
      box_id: logTargetBoxId,
      batch_id: logTargetBatchId,
      action: "ACTION_UNDONE",
      changed_by: userId,
      changed_by_role: role,
      remarks: `Undid: ${entry.label}`,
    });

    await conn.commit();
    return res.json({
      undone: entry.label,
      action_type: entry.action_type,
      restored_theme: restoredTheme,
    });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;
