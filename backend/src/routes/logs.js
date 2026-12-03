const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/auth");
const { requirePermission } = require("../middleware/permissions");
const { sendValidationError } = require("../middleware/validate");
const { isValidRealDate, validatePositiveId } = require("../utils/validators");

const router = express.Router();

// Admin views all logs with filters; Staff views only their own activity log entries
router.get(
  "/",
  verifyToken,
  requirePermission("logs.view_all", "logs.view_own"),
  async (req, res, next) => {
    try {
      const { date = "", user_id = "all", action = "all", page = "1", limit = "10" } = req.query;

      const errors = {};
      if (date && !isValidRealDate(date)) {
        errors.date = "Date must follow YYYY-MM-DD format.";
      }
      if (user_id !== "all" && !validatePositiveId(user_id)) {
        errors.user_id = "Invalid user filter.";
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

      if (req.user.role !== "admin") {
        where.push("lg.changed_by = ?");
        params.push(req.user.user_id);
      } else if (user_id !== "all") {
        where.push("lg.changed_by = ?");
        params.push(Number(user_id));
      }

      if (date) {
        where.push("DATE(lg.timestamp) = ?");
        params.push(date);
      }
      if (action !== "all") {
        where.push("lg.action = ?");
        params.push(String(action));
      }

      const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
      const [cntRows] = await db.execute(
        `SELECT COUNT(*) AS total FROM activity_logs lg ${whereSql}`,
        params
      );
      const total = Number(cntRows[0].total);
      const offset = (pageNum - 1) * limitNum;

      const [rows] = await db.query(
        `SELECT lg.*, u.name AS actor_name, bx.tracking_number, bt.batch_code
         FROM activity_logs lg
         INNER JOIN users u ON u.user_id = lg.changed_by
         LEFT JOIN boxes bx ON bx.box_id = lg.box_id
         LEFT JOIN batches bt ON bt.batch_id = lg.batch_id
         ${whereSql}
         ORDER BY lg.timestamp DESC, lg.log_id DESC
         LIMIT ? OFFSET ?`,
        [...params, limitNum, offset]
      );

      return res.json({
        logs: rows,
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

module.exports = router;
