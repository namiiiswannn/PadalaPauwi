const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/auth");
const { requirePermission } = require("../middleware/permissions");
const { sendValidationError } = require("../middleware/validate");
const { generateBatchCode, getAppSettings, getPhToday, logActivity, pushUndo } = require("../utils/helpers");
const {
  ALLOWED_BATCH_STATUSES,
  ALLOWED_DESTINATIONS,
  ALLOWED_ORIGINS,
  isValidRealDate,
  REGEX,
  validatePositiveId,
} = require("../utils/validators");

const router = express.Router();

router.get(
  "/",
  verifyToken,
  requirePermission("batches.view"),
  async (req, res, next) => {
    try {
      const {
        include_completed = "false",
        status = "all",
        origin = "all",
        destination = "all",
        month = "all",
        search = "",
        order = "asc",
        page = "1",
        limit = "10",
      } = req.query;

      const errors = {};
      if (!REGEX.searchQuery.test(String(search))) {
        errors.search = "Search allows max 50 letters, digits, spaces, - and . only.";
      }
      if (status !== "all" && !ALLOWED_BATCH_STATUSES.includes(String(status))) {
        errors.status = "Invalid batch status filter.";
      }
      if (origin !== "all" && !ALLOWED_ORIGINS.includes(String(origin))) {
        errors.origin = "Invalid origin filter.";
      }
      if (destination !== "all" && !ALLOWED_DESTINATIONS.includes(String(destination))) {
        errors.destination = "Invalid destination filter.";
      }
      if (!["asc", "desc"].includes(String(order))) {
        errors.order = "Order must be asc or desc.";
      }
      const pageNum = Number(page);
      const limitNum = Number(limit);
      if (!Number.isInteger(pageNum) || pageNum < 1) {
        errors.page = "Page must be 1 or more.";
      }
      if (![10, 25, 50].includes(limitNum)) {
        errors.limit = "Limit must be 10, 25, or 50.";
      }
      if (Object.keys(errors).length > 0) {
        return sendValidationError(res, errors);
      }

      const where = [];
      const params = [];

      if (include_completed !== "true" && status === "all") {
        where.push("bt.status <> 'completed'");
      }
      if (status !== "all") {
        where.push("bt.status = ?");
        params.push(status);
      }
      if (origin !== "all") {
        where.push("bt.origin_country = ?");
        params.push(origin);
      }
      if (destination !== "all") {
        where.push("bt.destination = ?");
        params.push(destination);
      }
      if (month !== "all" && /^\d{4}-\d{2}$/.test(String(month))) {
        where.push("DATE_FORMAT(bt.departure_date, '%Y-%m') = ?");
        params.push(month);
      }
      const cleanSearch = String(search).trim();
      if (cleanSearch) {
        where.push("(bt.batch_code LIKE ? OR bt.container_number LIKE ?)");
        params.push(`%${cleanSearch}%`, `%${cleanSearch}%`);
      }

      const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
      const sortDir = String(order).toUpperCase() === "DESC" ? "DESC" : "ASC";

      const [countRows] = await db.execute(
        `SELECT COUNT(*) AS total FROM batches bt ${whereSql}`,
        params
      );
      const total = Number(countRows[0].total);
      const offset = (pageNum - 1) * limitNum;

      const [rows] = await db.query(
        `SELECT bt.*,
                (SELECT COUNT(*) FROM boxes bx WHERE bx.batch_id = bt.batch_id) AS box_count
         FROM batches bt
         ${whereSql}
         ORDER BY bt.departure_date ${sortDir}, bt.batch_id DESC
         LIMIT ? OFFSET ?`,
        [...params, limitNum, offset]
      );

      return res.json({
        batches: rows,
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

router.post(
  "/",
  verifyToken,
  requirePermission("batches.manage"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const today = getPhToday();
      const body = req.body || {};
      const errors = {};

      if (!ALLOWED_ORIGINS.includes(body.origin_country)) {
        errors.origin_country = "Select an origin country from the list.";
      }
      if (!ALLOWED_DESTINATIONS.includes(body.destination)) {
        errors.destination = "Select a Philippine port (Manila, Cebu, or Davao).";
      }

      const cleanContainer = String(body.container_number || "").trim().toUpperCase();
      if (cleanContainer) {
        if (!REGEX.containerNumber.test(cleanContainer)) {
          errors.container_number = "Enter 4 letters followed by 7 digits, for example MSCU4829103.";
        } else {
          const [activeDup] = await conn.execute(
            "SELECT batch_id FROM batches WHERE container_number = ? AND status <> 'completed' LIMIT 1",
            [cleanContainer]
          );
          if (activeDup.length > 0) {
            errors.container_number = "This container number is already used by an active batch.";
          }
        }
      }

      if (
        !isValidRealDate(body.cutoff_date) ||
        !isValidRealDate(body.departure_date) ||
        !isValidRealDate(body.eta) ||
        body.cutoff_date < today ||
        body.cutoff_date > body.departure_date ||
        body.eta <= body.departure_date
      ) {
        errors.dates = "Dates must be in order: cutoff (today or later), then departure, then ETA.";
      }

      const maxBoxes = Number(body.max_boxes);
      if (!Number.isInteger(maxBoxes) || maxBoxes < 1 || maxBoxes > 500) {
        errors.max_boxes = "Enter a whole number from 1 to 500.";
      }

      if (Object.keys(errors).length > 0) {
        conn.release();
        return sendValidationError(res, errors);
      }

      await conn.beginTransaction();
      const batchCode = await generateBatchCode(
        conn,
        body.origin_country,
        body.destination,
        body.departure_date
      );

      const [result] = await conn.execute(
        `INSERT INTO batches (batch_code, origin_country, destination, container_number, cutoff_date, departure_date, eta, max_boxes, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
        [
          batchCode,
          body.origin_country,
          body.destination,
          cleanContainer || null,
          body.cutoff_date,
          body.departure_date,
          body.eta,
          maxBoxes,
          today,
        ]
      );

      await logActivity(conn, {
        batch_id: result.insertId,
        action: "BATCH_CREATED",
        new_status: "open",
        new_batch: batchCode,
        changed_by: req.user.user_id,
        changed_by_role: req.user.role,
        remarks: `Created batch ${batchCode} (${body.origin_country} to ${body.destination}, max ${maxBoxes} boxes).`,
      });

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "BATCH_CREATED",
        label: `Created batch ${batchCode}`,
        payload: { batch_id: result.insertId },
      });

      await conn.commit();
      return res.status(201).json({ batch_id: result.insertId, batch_code: batchCode });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

router.post(
  "/:id/assign",
  verifyToken,
  requirePermission("boxes.assign"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const batchId = Number(req.params.id);
      const boxIds = Array.isArray(req.body?.box_ids)
        ? req.body.box_ids.map(Number).filter(validatePositiveId)
        : [];

      if (!validatePositiveId(batchId) || boxIds.length === 0) {
        conn.release();
        return sendValidationError(res, {
          box_ids: "Select at least one valid box and an open batch.",
        });
      }

      await conn.beginTransaction();
      const [btRows] = await conn.execute(
        "SELECT batch_id, batch_code, status, max_boxes FROM batches WHERE batch_id = ? FOR UPDATE",
        [batchId]
      );
      if (btRows.length === 0 || btRows[0].status !== "open") {
        await conn.rollback();
        conn.release();
        return res.status(400).json({ message: "Only open batches can accept box assignments." });
      }
      const batch = btRows[0];

      const [cntRows] = await conn.execute(
        "SELECT COUNT(*) AS cnt FROM boxes WHERE batch_id = ?",
        [batchId]
      );
      const currentCount = Number(cntRows[0].cnt);

      const placeholders = boxIds.map(() => "?").join(",");
      const [eligible] = await conn.execute(
        `SELECT box_id, tracking_number, status FROM boxes
         WHERE box_id IN (${placeholders}) AND batch_id IS NULL AND status = 'picked up' FOR UPDATE`,
        boxIds
      );
      if (eligible.length === 0) {
        await conn.rollback();
        conn.release();
        return res.status(400).json({
          message: 'Only unassigned boxes with status "picked up" can be assigned.',
        });
      }
      if (currentCount + eligible.length > batch.max_boxes) {
        await conn.rollback();
        conn.release();
        return res.status(400).json({
          message: `Capacity exceeded: ${batch.batch_code} has ${batch.max_boxes - currentCount} slot(s) left.`,
        });
      }

      const eligibleIds = eligible.map((e) => e.box_id);
      const ePlace = eligibleIds.map(() => "?").join(",");
      await conn.execute(
        `UPDATE boxes SET batch_id = ? WHERE box_id IN (${ePlace})`,
        [batchId, ...eligibleIds]
      );

      for (const bx of eligible) {
        await logActivity(conn, {
          box_id: bx.box_id,
          batch_id: batchId,
          action: "BATCH_ASSIGNED",
          old_status: bx.status,
          new_status: bx.status,
          old_batch: "Unassigned",
          new_batch: batch.batch_code,
          changed_by: req.user.user_id,
          changed_by_role: req.user.role,
          remarks: `Assigned ${bx.tracking_number} to ${batch.batch_code}.`,
        });
      }

      const appSettings = await getAppSettings(conn);
      const autoClosed = Boolean(appSettings.autoCloseFullBatch) && currentCount + eligible.length >= batch.max_boxes;
      if (autoClosed) {
        await conn.execute("UPDATE batches SET status = 'closed' WHERE batch_id = ?", [batchId]);
        await logActivity(conn, {
          batch_id: batchId,
          action: "BATCH_STATUS_UPDATED",
          old_status: "open",
          new_status: "closed",
          old_batch: batch.batch_code,
          new_batch: batch.batch_code,
          changed_by: req.user.user_id,
          changed_by_role: req.user.role,
          remarks: `${batch.batch_code} reached capacity (${batch.max_boxes}) and auto-closed.`,
        });
      }

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "BATCH_ASSIGNED",
        label: `Assigned ${eligible.length} box${eligible.length === 1 ? "" : "es"} to ${batch.batch_code}`,
        payload: {
          batch_id: batchId,
          box_ids: eligibleIds,
          previous_batch_status: batch.status,
        },
      });

      await conn.commit();
      return res.json({ assigned: eligible.length, autoClosed });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

router.post(
  "/move-box",
  verifyToken,
  requirePermission("batches.manage"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const boxId = Number(req.body?.box_id);
      const targetBatchId = Number(req.body?.target_batch_id);
      if (!validatePositiveId(boxId) || !validatePositiveId(targetBatchId)) {
        conn.release();
        return sendValidationError(res, { target_batch_id: "Select a valid box and open batch." });
      }

      await conn.beginTransaction();
      const [bxRows] = await conn.execute(
        `SELECT bx.box_id, bx.tracking_number, bx.status, bx.batch_id, bt.batch_code AS old_batch_code
         FROM boxes bx LEFT JOIN batches bt ON bt.batch_id = bx.batch_id
         WHERE bx.box_id = ? FOR UPDATE`,
        [boxId]
      );
      if (bxRows.length === 0) {
        await conn.rollback();
        conn.release();
        return res.status(404).json({ message: "Box not found." });
      }
      const box = bxRows[0];
      if (box.status !== "picked up") {
        await conn.rollback();
        conn.release();
        return res.status(400).json({
          message: `Current status is "${box.status}". Boxes can only move batches while "picked up".`,
        });
      }

      const [targetRows] = await conn.execute(
        "SELECT batch_id, batch_code, status, max_boxes FROM batches WHERE batch_id = ? FOR UPDATE",
        [targetBatchId]
      );
      if (targetRows.length === 0 || targetRows[0].status !== "open") {
        await conn.rollback();
        conn.release();
        return res.status(400).json({ message: "Target batch must be open." });
      }
      const target = targetRows[0];

      const [cnt] = await conn.execute("SELECT COUNT(*) AS c FROM boxes WHERE batch_id = ?", [targetBatchId]);
      if (Number(cnt[0].c) >= target.max_boxes) {
        await conn.rollback();
        conn.release();
        return res.status(400).json({ message: `${target.batch_code} is already full.` });
      }

      await conn.execute("UPDATE boxes SET batch_id = ? WHERE box_id = ?", [targetBatchId, boxId]);
      await logActivity(conn, {
        box_id: boxId,
        batch_id: targetBatchId,
        action: "BATCH_MOVED",
        old_status: box.status,
        new_status: box.status,
        old_batch: box.old_batch_code || "Unassigned",
        new_batch: target.batch_code,
        changed_by: req.user.user_id,
        changed_by_role: req.user.role,
        remarks: `Moved ${box.tracking_number} from ${box.old_batch_code || "Unassigned"} to ${target.batch_code}.`,
      });

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "BATCH_MOVED",
        label: `Moved ${box.tracking_number} to ${target.batch_code}`,
        payload: {
          box_id: boxId,
          previous_batch_id: box.batch_id,
          current_batch_id: targetBatchId,
        },
      });

      await conn.commit();
      return res.json({ box_id: boxId, batch_id: targetBatchId });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

router.patch(
  "/:id/status",
  verifyToken,
  requirePermission("batches.manage"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const batchId = Number(req.params.id);
      const nextStatus = req.body?.status;
      if (!validatePositiveId(batchId) || !["closed", "in transit", "customs"].includes(nextStatus)) {
        conn.release();
        return sendValidationError(res, {
          status: "Allowed batch updates: closed, in transit, customs.",
        });
      }

      await conn.beginTransaction();
      const [rows] = await conn.execute(
        "SELECT batch_id, batch_code, status FROM batches WHERE batch_id = ? FOR UPDATE",
        [batchId]
      );
      if (rows.length === 0) {
        await conn.rollback();
        conn.release();
        return res.status(404).json({ message: "Batch not found." });
      }
      const batch = rows[0];

      const allowed =
        (nextStatus === "closed" && batch.status === "open") ||
        (nextStatus === "in transit" && (batch.status === "open" || batch.status === "closed")) ||
        (nextStatus === "customs" && batch.status === "in transit");

      if (!allowed) {
        await conn.rollback();
        conn.release();
        return res.status(400).json({
          message: `Current batch status is "${batch.status}". Cannot change to "${nextStatus}".`,
        });
      }

      await conn.execute("UPDATE batches SET status = ? WHERE batch_id = ?", [nextStatus, batchId]);
      await logActivity(conn, {
        batch_id: batchId,
        action: "BATCH_STATUS_UPDATED",
        old_status: batch.status,
        new_status: nextStatus,
        old_batch: batch.batch_code,
        new_batch: batch.batch_code,
        changed_by: req.user.user_id,
        changed_by_role: req.user.role,
        remarks: `Batch ${batch.batch_code} changed from ${batch.status} to ${nextStatus}.`,
      });

      let boxSnapshots = [];
      if (nextStatus === "in transit" || nextStatus === "customs") {
        const [batchBoxes] = await conn.execute(
          "SELECT box_id, tracking_number, status FROM boxes WHERE batch_id = ? FOR UPDATE",
          [batchId]
        );
        boxSnapshots = batchBoxes.map((bx) => ({
          box_id: bx.box_id,
          previous_status: bx.status,
        }));
        await conn.execute("UPDATE boxes SET status = ? WHERE batch_id = ?", [nextStatus, batchId]);
        for (const bx of batchBoxes) {
          await logActivity(conn, {
            box_id: bx.box_id,
            batch_id: batchId,
            action: "STATUS_CHANGED",
            old_status: bx.status,
            new_status: nextStatus,
            new_batch: batch.batch_code,
            changed_by: req.user.user_id,
            changed_by_role: req.user.role,
            remarks: `Bulk updated ${bx.tracking_number} via batch ${batch.batch_code} to ${nextStatus}.`,
          });
        }
      }

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "BATCH_STATUS_UPDATED",
        label: `Moved ${batch.batch_code} to ${nextStatus}`,
        payload: {
          batch_id: batchId,
          previous_status: batch.status,
          box_snapshots: boxSnapshots,
        },
      });

      await conn.commit();
      return res.json({ batch_id: batchId, status: nextStatus });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

module.exports = router;
