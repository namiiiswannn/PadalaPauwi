const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/auth");
const { requirePermission } = require("../middleware/permissions");
const { getPhToday } = require("../utils/helpers");

const router = express.Router();

router.get(
  "/",
  verifyToken,
  requirePermission("reports.view"),
  async (req, res, next) => {
    try {
      const today = getPhToday();

      const [financial] = await db.execute(
        `SELECT
           (SELECT COUNT(*) FROM bookings) AS total_bookings,
           (SELECT COALESCE(SUM(total_amount), 0) FROM bookings) AS total_billed,
           (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'verified') AS total_collected,
           (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'pending') AS pending_verification`
      );

      const [byProvince] = await db.execute(
        `SELECT r.province, COUNT(*) AS count
         FROM boxes bx INNER JOIN recipients r ON r.recipient_id = bx.recipient_id
         GROUP BY r.province ORDER BY count DESC`
      );

      const [byOrigin] = await db.execute(
        `SELECT bt.origin_country, COUNT(bx.box_id) AS count
         FROM batches bt LEFT JOIN boxes bx ON bx.batch_id = bt.batch_id
         GROUP BY bt.origin_country ORDER BY count DESC`
      );

      const [delayedBatches] = await db.execute(
        `SELECT batch_id, batch_code, origin_country, destination, eta, status
         FROM batches WHERE status = 'in transit' AND eta < ?
         ORDER BY eta ASC`,
        [today]
      );

      const [allBatches] = await db.execute(
        `SELECT bt.batch_id, bt.batch_code, bt.origin_country, bt.destination, bt.status,
                (SELECT COUNT(*) FROM boxes bx WHERE bx.batch_id = bt.batch_id) AS boxes
         FROM batches bt
         ORDER BY bt.departure_date ASC`
      );
      const [batchBookingRows] = await db.execute(
        `SELECT DISTINCT bx.batch_id, bk.booking_id, bk.total_amount
         FROM boxes bx
         INNER JOIN bookings bk ON bk.booking_id = bx.booking_id
         WHERE bx.batch_id IS NOT NULL`
      );
      const [verifiedByBookingRows] = await db.execute(
        `SELECT booking_id, COALESCE(SUM(amount), 0) AS verified_paid
         FROM payments
         WHERE status = 'verified'
         GROUP BY booking_id`
      );
      const verifiedMap = new Map(
        verifiedByBookingRows.map((r) => [Number(r.booking_id), Number(r.verified_paid || 0)])
      );
      const batchFinancials = allBatches.map((bt) => {
        let collected = 0;
        let unpaid = 0;
        batchBookingRows
          .filter((r) => Number(r.batch_id) === Number(bt.batch_id))
          .forEach((r) => {
            const total = Number(r.total_amount || 0);
            const paid = verifiedMap.get(Number(r.booking_id)) || 0;
            collected += Math.min(total, paid);
            unpaid += Math.max(0, total - paid);
          });
        return {
          batch_id: bt.batch_id,
          batch_code: bt.batch_code,
          origin_country: bt.origin_country,
          destination: bt.destination,
          status: bt.status,
          boxes: Number(bt.boxes || 0),
          collected,
          unpaid,
        };
      });

      return res.json({
        as_of: today,
        financial: financial[0],
        byProvince,
        byOrigin,
        delayedBatches,
        batchFinancials,
      });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
