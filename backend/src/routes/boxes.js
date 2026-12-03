const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/auth");
const { requirePermission } = require("../middleware/permissions");
const { sendValidationError } = require("../middleware/validate");
const { getAppSettings, logActivity, pushUndo } = require("../utils/helpers");
const {
  ALLOWED_BOX_SIZES,
  ALLOWED_BOX_STATUSES,
  ALLOWED_PAYMENT_FILTER_STATUSES,
  BOX_RATES,
  collapseSpaces,
  PHILIPPINE_PROVINCES,
  REGEX,
  validateDeclaredContents,
  validatePositiveId,
} = require("../utils/validators");

const router = express.Router();

// List boxes with least-privilege SQL columns, job scope, strict search/filter/sort, and pagination
router.get(
  "/",
  verifyToken,
  requirePermission("boxes.view", "bookings.create"),
  async (req, res, next) => {
    try {
      const { role, user_id } = req.user;
      const {
        search = "",
        batch_id = "all",
        province = "all",
        status = "all",
        payment_status = "all",
        sort = "date",
        order = "desc",
        page = "1",
        limit = "10",
      } = req.query;

      const errors = {};
      if (!REGEX.searchQuery.test(String(search))) {
        errors.search = "Search allows max 50 letters, digits, spaces, - and . only.";
      }
      if (batch_id !== "all" && batch_id !== "unassigned" && !validatePositiveId(batch_id)) {
        errors.batch_id = "Invalid batch filter.";
      }
      if (province !== "all" && !PHILIPPINE_PROVINCES.includes(String(province))) {
        errors.province = "Select a province from the list.";
      }
      if (status !== "all" && !ALLOWED_BOX_STATUSES.includes(String(status))) {
        errors.status = "Invalid box status filter.";
      }
      if (
        payment_status !== "all" &&
        !ALLOWED_PAYMENT_FILTER_STATUSES.includes(String(payment_status))
      ) {
        errors.payment_status = "Invalid payment status filter.";
      }
      if (!["date", "status", "province", "tracking"].includes(String(sort))) {
        errors.sort = "Sort must be date, status, province, or tracking.";
      }
      if (!["asc", "desc"].includes(String(order))) {
        errors.order = "Order must be asc or desc.";
      }
      const pageNum = Number(page);
      const limitNum = Number(limit);
      if (!Number.isInteger(pageNum) || pageNum < 1) {
        errors.page = "Page must be a whole number of 1 or more.";
      }
      if (![10, 25, 50].includes(limitNum)) {
        errors.limit = "Limit must be 10, 25, or 50.";
      }
      if (Object.keys(errors).length > 0) {
        return sendValidationError(res, errors);
      }

      // Job-scoped column projections (Section 6 rule 3)
      let selectCols = `
        bx.box_id, bx.tracking_number, bx.booking_id, bx.recipient_id,
        bx.size, bx.declared_contents, bx.status, bx.batch_id, bx.created_at,
        bk.pickup_date, bk.pickup_address, bk.payment_status, bk.total_amount AS booking_total,
        u.name AS sender_name, u.contact_number AS sender_contact,
        r.name AS recipient_name, r.address AS recipient_address, r.province, r.contact_number AS recipient_contact,
        bt.batch_code, bt.eta AS batch_eta
      `;
      const where = [];
      const params = [];

      if (role === "client") {
        where.push("bk.sender_id = ?");
        params.push(user_id);
      } else if (role === "pickup_staff") {
        // No payment info, no batch details
        selectCols = `
          bx.box_id, bx.tracking_number, bx.booking_id, bx.size, bx.declared_contents, bx.status, bx.created_at,
          bk.pickup_date, bk.pickup_address,
          u.name AS sender_name, u.contact_number AS sender_contact,
          r.name AS recipient_name, r.province
        `;
        where.push("bx.status IN ('booked', 'picked up')");
      } else if (role === "shipment_staff") {
        // No payments, no addresses, no contact numbers, no declared contents
        selectCols = `
          bx.box_id, bx.tracking_number, bx.size, bx.status, bx.batch_id, bx.created_at,
          r.province, bt.batch_code
        `;
        where.push("bx.status <> 'booked'");
      } else if (role === "delivery_staff") {
        // No payments, no sender contact, no declared contents
        selectCols = `
          bx.box_id, bx.tracking_number, bx.size, bx.status, bx.batch_id, bx.created_at,
          r.name AS recipient_name, r.address AS recipient_address, r.contact_number AS recipient_contact, r.province,
          bt.batch_code, bt.eta AS batch_eta
        `;
        where.push("bx.status IN ('customs', 'out for delivery', 'delivered')");
      }

      if (batch_id === "unassigned") {
        where.push("bx.batch_id IS NULL");
      } else if (batch_id !== "all") {
        where.push("bx.batch_id = ?");
        params.push(Number(batch_id));
      }

      if (province !== "all") {
        where.push("r.province = ?");
        params.push(province);
      }
      if (status !== "all") {
        where.push("bx.status = ?");
        params.push(status);
      }
      if (payment_status !== "all" && (role === "admin" || role === "client")) {
        where.push("bk.payment_status = ?");
        params.push(payment_status);
      }

      const cleanSearch = String(search).trim();
      if (cleanSearch) {
        const like = `%${cleanSearch}%`;
        if (role === "shipment_staff") {
          where.push("bx.tracking_number LIKE ?");
          params.push(like);
        } else if (role === "delivery_staff") {
          where.push("(bx.tracking_number LIKE ? OR r.name LIKE ?)");
          params.push(like, like);
        } else {
          where.push("(bx.tracking_number LIKE ? OR u.name LIKE ? OR r.name LIKE ?)");
          params.push(like, like, like);
        }
      }

      const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
      const sortExprMap = {
        date: "bx.created_at",
        status: "FIELD(bx.status, 'booked','picked up','in transit','customs','out for delivery','delivered')",
        province: "r.province",
        tracking: "bx.tracking_number",
      };
      const sortExpr = sortExprMap[String(sort)];
      const sortDir = String(order).toUpperCase() === "ASC" ? "ASC" : "DESC";

      const baseJoin = `
        FROM boxes bx
        INNER JOIN bookings bk ON bk.booking_id = bx.booking_id
        INNER JOIN users u ON u.user_id = bk.sender_id
        INNER JOIN recipients r ON r.recipient_id = bx.recipient_id
        LEFT JOIN batches bt ON bt.batch_id = bx.batch_id
      `;

      const [countRows] = await db.execute(
        `SELECT COUNT(*) AS total ${baseJoin} ${whereSql}`,
        params
      );
      const total = Number(countRows[0].total);
      const offset = (pageNum - 1) * limitNum;

      const [rows] = await db.query(
        `SELECT ${selectCols} ${baseJoin} ${whereSql} ORDER BY ${sortExpr} ${sortDir}, bx.box_id DESC LIMIT ? OFFSET ?`,
        [...params, limitNum, offset]
      );

      return res.json({
        boxes: rows,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.max(1, Math.ceil(total / limitNum)),
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// Single box detail endpoint with strict least-privilege scoping + timeline logs
router.get(
  "/:id",
  verifyToken,
  requirePermission("boxes.view", "bookings.create"),
  async (req, res, next) => {
    try {
      const boxId = Number(req.params.id);
      if (!validatePositiveId(boxId)) {
        return res.status(400).json({ message: "Invalid box ID." });
      }

      const [rows] = await db.execute(
        `SELECT bx.box_id, bx.tracking_number, bx.booking_id, bx.recipient_id,
                bx.size, bx.declared_contents, bx.status, bx.batch_id, bx.created_at,
                bk.sender_id, bk.pickup_date, bk.pickup_address, bk.total_amount, bk.payment_status,
                u.name AS sender_name, u.contact_number AS sender_contact,
                r.name AS recipient_name, r.address AS recipient_address, r.province, r.contact_number AS recipient_contact,
                bt.batch_code, bt.eta AS batch_eta
         FROM boxes bx
         INNER JOIN bookings bk ON bk.booking_id = bx.booking_id
         INNER JOIN users u ON u.user_id = bk.sender_id
         INNER JOIN recipients r ON r.recipient_id = bx.recipient_id
         LEFT JOIN batches bt ON bt.batch_id = bx.batch_id
         WHERE bx.box_id = ? LIMIT 1`,
        [boxId]
      );
      if (rows.length === 0) {
        return res.status(404).json({ message: "Box not found." });
      }
      const raw = rows[0];
      const { role, user_id } = req.user;

      if (role === "client" && raw.sender_id !== user_id) {
        return res.status(403).json({ message: "You can only view your own boxes." });
      }
      if (role === "pickup_staff" && !["booked", "picked up"].includes(raw.status)) {
        return res.status(403).json({ message: "Box is outside the pickup queue." });
      }
      if (role === "shipment_staff" && raw.status === "booked") {
        return res.status(403).json({ message: "Booked boxes not yet picked up are not visible to Shipment Staff." });
      }
      if (
        role === "delivery_staff" &&
        !["customs", "out for delivery", "delivered"].includes(raw.status)
      ) {
        return res.status(403).json({ message: "Box has not reached customs or delivery stages." });
      }

      const isClientOwner = role === "client" && raw.sender_id === user_id;
      const canSeePayments = role === "admin" || isClientOwner;
      const canSeeContents = role === "admin" || role === "pickup_staff" || isClientOwner;
      const canSeeFullAddress = role === "admin" || role === "delivery_staff" || isClientOwner;
      const canSeePickupDetails = role === "admin" || role === "pickup_staff" || isClientOwner;
      const canSeeBatch =
        role === "admin" || role === "shipment_staff" || role === "delivery_staff" || isClientOwner;

      let paymentSummary = null;
      if (canSeePayments) {
        const [payAgg] = await db.execute(
          `SELECT
             COALESCE(SUM(CASE WHEN status = 'verified' THEN amount ELSE 0 END), 0) AS verified_paid,
             COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) AS pending_paid
           FROM payments WHERE booking_id = ?`,
          [raw.booking_id]
        );
        const totalAmt = Number(raw.total_amount || 0);
        const verifiedPaid = Number(payAgg[0]?.verified_paid || 0);
        const pendingPaid = Number(payAgg[0]?.pending_paid || 0);
        paymentSummary = {
          status: raw.payment_status,
          total_amount: totalAmt,
          verified_paid: verifiedPaid,
          pending_paid: pendingPaid,
          balance: Math.max(0, totalAmt - verifiedPaid),
        };
      }

      const [logs] = await db.execute(
        `SELECT lg.log_id, lg.action, lg.old_status, lg.new_status, lg.old_batch, lg.new_batch,
                lg.remarks, lg.timestamp, u.name AS actor_name
         FROM activity_logs lg
         INNER JOIN users u ON u.user_id = lg.changed_by
         WHERE lg.box_id = ?
         ORDER BY lg.timestamp DESC, lg.log_id DESC`,
        [boxId]
      );

      return res.json({
        box: {
          box_id: raw.box_id,
          tracking_number: raw.tracking_number,
          booking_id: raw.booking_id,
          recipient_id: role === "shipment_staff" ? null : raw.recipient_id,
          size: raw.size,
          status: raw.status,
          created_at: raw.created_at,
          province: raw.province,
          recipient_name: role === "shipment_staff" ? null : raw.recipient_name,
          recipient_address: canSeeFullAddress ? raw.recipient_address : null,
          recipient_contact: canSeeFullAddress ? raw.recipient_contact : null,
          declared_contents: canSeeContents ? raw.declared_contents : null,
          sender_name: canSeePickupDetails ? raw.sender_name : null,
          sender_contact: canSeePickupDetails ? raw.sender_contact : null,
          pickup_date: canSeePickupDetails ? raw.pickup_date : null,
          pickup_address: canSeePickupDetails ? raw.pickup_address : null,
          batch_id: canSeeBatch ? raw.batch_id : null,
          batch_code: canSeeBatch ? raw.batch_code : null,
          batch_eta: canSeeBatch ? raw.batch_eta : null,
          payment_summary: paymentSummary,
        },
        logs,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// Client or Admin edits box details ONLY while status is 'booked'
router.put(
  "/:id",
  verifyToken,
  requirePermission("bookings.create", "boxes.pickup"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const boxId = Number(req.params.id);
      if (!validatePositiveId(boxId)) {
        conn.release();
        return res.status(400).json({ message: "Invalid box ID." });
      }

      const body = req.body || {};
      const errors = {};
      if (!ALLOWED_BOX_SIZES.includes(body.size)) {
        errors.size = "Select a valid box size (Mini, Regular, Mega).";
      }
      if (!validatePositiveId(body.recipient_id)) {
        errors.recipient_id = "Select a valid recipient.";
      }
      const cErr = validateDeclaredContents(body.declared_contents);
      if (cErr) errors.declared_contents = cErr;

      if (Object.keys(errors).length > 0) {
        conn.release();
        return sendValidationError(res, errors);
      }

      const [rows] = await conn.execute(
        `SELECT bx.box_id, bx.tracking_number, bx.size, bx.recipient_id, bx.declared_contents, bx.status, bx.booking_id, bx.batch_id, bk.sender_id, bk.total_amount
         FROM boxes bx INNER JOIN bookings bk ON bk.booking_id = bx.booking_id
         WHERE bx.box_id = ? LIMIT 1`,
        [boxId]
      );
      if (rows.length === 0) {
        conn.release();
        return res.status(404).json({ message: "Box not found." });
      }
      const box = rows[0];

      if (req.user.role === "client" && box.sender_id !== req.user.user_id) {
        conn.release();
        return res.status(403).json({ message: "You can only edit your own boxes." });
      }
      if (box.status !== "booked") {
        conn.release();
        return res.status(400).json({
          message: `Current status is "${box.status}". Only "booked" boxes can be edited.`,
        });
      }

      const [recRows] = await conn.execute(
        "SELECT recipient_id FROM recipients WHERE recipient_id = ? AND sender_id = ? LIMIT 1",
        [Number(body.recipient_id), box.sender_id]
      );
      if (recRows.length === 0) {
        conn.release();
        return res.status(403).json({
          message: "Recipient must belong to the booking sender.",
        });
      }

      await conn.beginTransaction();

      const cleanContents = collapseSpaces(body.declared_contents);
      await conn.execute(
        `UPDATE boxes SET size = ?, recipient_id = ?, declared_contents = ? WHERE box_id = ?`,
        [body.size, Number(body.recipient_id), cleanContents, boxId]
      );

      const appSettings = await getAppSettings(conn);
      const rates = appSettings?.rates || BOX_RATES;
      const priceDiff = Number(rates[body.size] ?? BOX_RATES[body.size]) - Number(rates[box.size] ?? BOX_RATES[box.size]);
      if (priceDiff !== 0) {
        await conn.execute(
          `UPDATE bookings SET total_amount = GREATEST(1, total_amount + ?) WHERE booking_id = ?`,
          [priceDiff, box.booking_id]
        );
      }

      await logActivity(conn, {
        box_id: boxId,
        batch_id: box.batch_id,
        action: "BOX_UPDATED",
        old_status: box.status,
        new_status: box.status,
        changed_by: req.user.user_id,
        changed_by_role: req.user.role,
        remarks: `Updated booked box ${box.tracking_number}.`,
      });

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "BOX_UPDATED",
        label: `Updated box ${box.tracking_number}`,
        payload: {
          box_id: boxId,
          booking_id: box.booking_id,
          previous: {
            size: box.size,
            recipient_id: box.recipient_id,
            declared_contents: box.declared_contents,
          },
          previous_total_amount: Number(box.total_amount),
        },
      });

      await conn.commit();
      return res.json({ updated: boxId });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

// Job-specific status progression:
// - booked -> picked up (Pickup Staff or Admin)
// - customs -> out for delivery -> delivered (Delivery Staff or Admin)
router.patch(
  "/:id/status",
  verifyToken,
  requirePermission("boxes.pickup", "boxes.deliver"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const boxId = Number(req.params.id);
      const nextStatus = req.body?.status;
      const remarks = collapseSpaces(req.body?.remarks || "");

      if (!validatePositiveId(boxId)) {
        conn.release();
        return res.status(400).json({ message: "Invalid box ID." });
      }
      if (!["picked up", "out for delivery", "delivered"].includes(nextStatus)) {
        conn.release();
        return sendValidationError(res, {
          status: "Allowed individual transitions: picked up, out for delivery, delivered.",
        });
      }
      if (!REGEX.remarks.test(remarks)) {
        conn.release();
        return sendValidationError(res, {
          remarks: "Remarks may contain up to 255 safe text characters only.",
        });
      }

      // Enforce job-specific staff role
      if (nextStatus === "picked up" && req.user.role !== "admin" && req.user.role !== "pickup_staff") {
        conn.release();
        return res.status(403).json({ message: "Only Pickup Staff or Admin can mark picked up." });
      }
      if (
        (nextStatus === "out for delivery" || nextStatus === "delivered") &&
        req.user.role !== "admin" &&
        req.user.role !== "delivery_staff"
      ) {
        conn.release();
        return res.status(403).json({ message: "Only Delivery Staff or Admin can update delivery stages." });
      }

      const [rows] = await conn.execute(
        "SELECT box_id, tracking_number, status, batch_id FROM boxes WHERE box_id = ? LIMIT 1",
        [boxId]
      );
      if (rows.length === 0) {
        conn.release();
        return res.status(404).json({ message: "Box not found." });
      }
      const box = rows[0];

      const validTransition =
        (nextStatus === "picked up" && box.status === "booked") ||
        (nextStatus === "out for delivery" && box.status === "customs") ||
        (nextStatus === "delivered" && box.status === "out for delivery");

      if (!validTransition) {
        conn.release();
        const expected =
          box.status === "booked"
            ? "picked up"
            : box.status === "customs"
            ? "out for delivery"
            : box.status === "out for delivery"
            ? "delivered"
            : "controlled via container batch";
        return res.status(400).json({
          message: `Current status is "${box.status}". Allowed next stage: "${expected}".`,
        });
      }

      await conn.beginTransaction();

      await conn.execute("UPDATE boxes SET status = ? WHERE box_id = ?", [nextStatus, boxId]);
      await logActivity(conn, {
        box_id: boxId,
        batch_id: box.batch_id,
        action: "STATUS_CHANGED",
        old_status: box.status,
        new_status: nextStatus,
        changed_by: req.user.user_id,
        changed_by_role: req.user.role,
        remarks: remarks || `${box.tracking_number} updated from ${box.status} to ${nextStatus}.`,
      });

      let previousBatchStatus = null;
      // Automatically complete batch when all boxes inside it are delivered
      if (nextStatus === "delivered" && box.batch_id !== null) {
        const [undelivered] = await conn.execute(
          "SELECT box_id FROM boxes WHERE batch_id = ? AND status <> 'delivered' LIMIT 1",
          [box.batch_id]
        );
        if (undelivered.length === 0) {
          const [btRows] = await conn.execute(
            "SELECT batch_code, status FROM batches WHERE batch_id = ? LIMIT 1",
            [box.batch_id]
          );
          if (btRows.length > 0 && btRows[0].status !== "completed") {
            previousBatchStatus = btRows[0].status;
            await conn.execute(
              "UPDATE batches SET status = 'completed' WHERE batch_id = ?",
              [box.batch_id]
            );
            await logActivity(conn, {
              batch_id: box.batch_id,
              action: "BATCH_STATUS_UPDATED",
              old_status: btRows[0].status,
              new_status: "completed",
              old_batch: btRows[0].batch_code,
              new_batch: btRows[0].batch_code,
              changed_by: req.user.user_id,
              changed_by_role: req.user.role,
              remarks: `All boxes in ${btRows[0].batch_code} delivered; batch automatically completed.`,
            });
          }
        }
      }

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "BOX_STATUS_CHANGED",
        label: `Marked ${box.tracking_number} as ${nextStatus}`,
        payload: {
          box_id: boxId,
          previous_status: box.status,
          batch_id: box.batch_id,
          previous_batch_status: previousBatchStatus,
        },
      });

      await conn.commit();
      return res.json({ box_id: boxId, status: nextStatus });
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
  requirePermission("bookings.create", "bookings.delete"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const boxId = Number(req.params.id);
      if (!validatePositiveId(boxId)) {
        conn.release();
        return res.status(400).json({ message: "Invalid box ID." });
      }
      const [rows] = await conn.execute(
        `SELECT bx.box_id, bx.tracking_number, bx.booking_id, bx.recipient_id, bx.size, bx.declared_contents,
                bx.status, bx.batch_id, bx.created_at, bk.sender_id, bk.total_amount
         FROM boxes bx INNER JOIN bookings bk ON bk.booking_id = bx.booking_id
         WHERE bx.box_id = ? LIMIT 1`,
        [boxId]
      );
      if (rows.length === 0) {
        conn.release();
        return res.status(404).json({ message: "Box not found." });
      }
      const box = rows[0];
      if (req.user.role === "client" && box.sender_id !== req.user.user_id) {
        conn.release();
        return res.status(403).json({ message: "You can only delete your own boxes." });
      }
      if (box.status !== "booked") {
        conn.release();
        return res.status(400).json({
          message: `Current status is "${box.status}". Only "booked" boxes can be deleted.`,
        });
      }

      await conn.beginTransaction();
      await logActivity(conn, {
        box_id: null,
        action: "BOX_DELETED",
        old_status: box.status,
        changed_by: req.user.user_id,
        changed_by_role: req.user.role,
        remarks: `Removed booked box ${box.tracking_number}.`,
      });
      const appSettings = await getAppSettings(conn);
      const rates = appSettings?.rates || BOX_RATES;
      await conn.execute("DELETE FROM boxes WHERE box_id = ?", [boxId]);
      await conn.execute(
        `UPDATE bookings SET total_amount = GREATEST(0, total_amount - ?) WHERE booking_id = ?`,
        [Number(rates[box.size] ?? BOX_RATES[box.size]), box.booking_id]
      );
      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "BOX_DELETED",
        label: `Removed box ${box.tracking_number}`,
        payload: {
          previous_box: {
            box_id: box.box_id,
            tracking_number: box.tracking_number,
            booking_id: box.booking_id,
            recipient_id: box.recipient_id,
            size: box.size,
            declared_contents: box.declared_contents,
            status: box.status,
            batch_id: box.batch_id,
            created_at: box.created_at,
          },
          previous_total_amount: Number(box.total_amount),
        },
      });
      await conn.commit();
      return res.json({ deleted: boxId });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

module.exports = router;
