const express = require("express");
const db = require("../config/db");
const { sendValidationError } = require("../middleware/validate");
const { REGEX } = require("../utils/validators");

const router = express.Router();

// Public tracking lookup: no login required, validates format BEFORE querying DB,
// returns ONLY current status, destination province, batch ETA, and timeline dates.
router.get("/:trackingNumber", async (req, res, next) => {
  try {
    const clean = String(req.params.trackingNumber || "").trim().toUpperCase();
    if (!REGEX.trackingNumber.test(clean)) {
      return sendValidationError(res, {
        trackingNumber: "Invalid tracking number format. Example: PP-20261124-K7M2X9.",
      });
    }

    const [rows] = await db.execute(
      `SELECT bx.box_id, bx.tracking_number, bx.status, bx.created_at,
              r.province, bt.eta
       FROM boxes bx
       INNER JOIN recipients r ON r.recipient_id = bx.recipient_id
       LEFT JOIN batches bt ON bt.batch_id = bx.batch_id
       WHERE bx.tracking_number = ?
       LIMIT 1`,
      [clean]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Tracking number not found." });
    }

    const box = rows[0];
    const [logs] = await db.execute(
      `SELECT action, new_status, timestamp
       FROM activity_logs
       WHERE box_id = ?
       ORDER BY timestamp ASC`,
      [box.box_id]
    );

    return res.json({
      tracking_number: box.tracking_number,
      status: box.status,
      destination_province: box.province,
      eta: box.eta || null,
      booked_at: box.created_at,
      timeline: logs,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
