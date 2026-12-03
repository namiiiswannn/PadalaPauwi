const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/auth");
const { getPhToday } = require("../utils/helpers");

const router = express.Router();

// Role-focused dashboard KPIs and work queue (Section 14)
router.get("/", verifyToken, async (req, res, next) => {
  try {
    const today = getPhToday();
    const { role, user_id } = req.user;

    if (role === "client") {
      const [statusCounts] = await db.execute(
        `SELECT bx.status, COUNT(*) AS count
         FROM boxes bx INNER JOIN bookings bk ON bk.booking_id = bx.booking_id
         WHERE bk.sender_id = ? GROUP BY bx.status`,
        [user_id]
      );
      const [bkSummary] = await db.execute(
        `SELECT COUNT(*) AS total_bookings,
                COALESCE(SUM(total_amount), 0) AS total_billed,
                COALESCE((SELECT SUM(p.amount) FROM payments p INNER JOIN bookings b2 ON b2.booking_id = p.booking_id WHERE b2.sender_id = ? AND p.status = 'verified'), 0) AS verified_paid
         FROM bookings WHERE sender_id = ?`,
        [user_id, user_id]
      );
      const [recipientRows] = await db.execute(
        `SELECT COUNT(*) AS total_recipients FROM recipients WHERE sender_id = ?`,
        [user_id]
      );
      const [recentBoxes] = await db.execute(
        `SELECT bx.box_id, bx.booking_id, bx.tracking_number, bx.size, bx.declared_contents, bx.status, bx.created_at,
                r.name AS recipient_name, r.province,
                bt.batch_code, bt.eta AS batch_eta,
                bk.payment_status, bk.total_amount AS booking_total
         FROM boxes bx
         INNER JOIN bookings bk ON bk.booking_id = bx.booking_id
         INNER JOIN recipients r ON r.recipient_id = bx.recipient_id
         LEFT JOIN batches bt ON bt.batch_id = bx.batch_id
         WHERE bk.sender_id = ?
         ORDER BY bx.box_id DESC
         LIMIT 6`,
        [user_id]
      );
      const b = bkSummary[0];
      return res.json({
        role,
        boxes_by_status: statusCounts,
        total_bookings: Number(b.total_bookings),
        recipient_count: Number(recipientRows[0]?.total_recipients || 0),
        outstanding_balance: Math.max(0, Number(b.total_billed) - Number(b.verified_paid)),
        recent_boxes: recentBoxes,
      });
    }

    if (role === "pickup_staff") {
      const [kpis] = await db.execute(
        `SELECT
           (SELECT COUNT(DISTINCT booking_id) FROM boxes WHERE status = 'booked') AS bookings_waiting_pickup,
           (SELECT COUNT(*) FROM boxes bx INNER JOIN bookings bk ON bk.booking_id = bx.booking_id WHERE bx.status = 'booked' AND bk.pickup_date = ?) AS pickups_today,
           (SELECT COUNT(*) FROM boxes WHERE status = 'picked up') AS picked_up_recent`,
        [today]
      );
      const [queue] = await db.execute(
        `SELECT bx.box_id, bx.tracking_number, bx.size, bx.declared_contents, bx.status,
                bk.booking_id, bk.pickup_date, bk.pickup_address,
                u.name AS sender_name, u.contact_number AS sender_contact,
                r.name AS recipient_name, r.province
         FROM boxes bx
         INNER JOIN bookings bk ON bk.booking_id = bx.booking_id
         INNER JOIN users u ON u.user_id = bk.sender_id
         INNER JOIN recipients r ON r.recipient_id = bx.recipient_id
         WHERE bx.status IN ('booked', 'picked up')
         ORDER BY bk.pickup_date ASC, bx.box_id ASC`
      );
      return res.json({ role, kpis: kpis[0], queue });
    }

    if (role === "shipment_staff") {
      const [kpis] = await db.execute(
        `SELECT
           (SELECT COUNT(*) FROM boxes WHERE status = 'picked up' AND batch_id IS NULL) AS unassigned_picked_up,
           (SELECT COUNT(*) FROM batches WHERE status = 'open') AS open_batches,
           (SELECT COUNT(*) FROM batches WHERE status = 'in transit') AS in_transit_batches,
           (SELECT COUNT(*) FROM batches WHERE status = 'in transit' AND eta < ?) AS delayed_batches`,
        [today]
      );
      const [activeBatches] = await db.execute(
        `SELECT bt.*, (SELECT COUNT(*) FROM boxes bx WHERE bx.batch_id = bt.batch_id) AS box_count
         FROM batches bt WHERE bt.status <> 'completed' ORDER BY bt.departure_date ASC`
      );
      return res.json({ role, kpis: kpis[0], activeBatches });
    }

    if (role === "delivery_staff") {
      const [kpis] = await db.execute(
        `SELECT
           (SELECT COUNT(*) FROM boxes WHERE status = 'customs') AS in_customs,
           (SELECT COUNT(*) FROM boxes WHERE status = 'out for delivery') AS out_for_delivery,
           (SELECT COUNT(*) FROM boxes WHERE status = 'delivered') AS delivered_count`
      );
      const [queue] = await db.execute(
        `SELECT bx.box_id, bx.tracking_number, bx.size, bx.status,
                r.name AS recipient_name, r.address AS recipient_address, r.contact_number AS recipient_contact, r.province,
                bt.batch_code, bt.eta AS batch_eta
         FROM boxes bx
         INNER JOIN recipients r ON r.recipient_id = bx.recipient_id
         LEFT JOIN batches bt ON bt.batch_id = bx.batch_id
         WHERE bx.status IN ('customs', 'out for delivery', 'delivered')
         ORDER BY r.province ASC, bx.box_id ASC`
      );
      return res.json({ role, kpis: kpis[0], queue });
    }

    if (role === "payment_staff") {
      const monthPrefix = today.slice(0, 7);
      const [kpis] = await db.execute(
        `SELECT
           (SELECT COUNT(*) FROM payments WHERE status = 'pending') AS pending_verification,
           (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'verified' AND DATE_FORMAT(payment_date, '%Y-%m') = ?) AS collected_this_month,
           (SELECT COALESCE(SUM(total_amount), 0) FROM bookings) AS total_billed,
           (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'verified') AS total_verified,
           (SELECT COUNT(*) FROM bookings WHERE payment_status = 'unpaid') AS unpaid_bookings`,
        [monthPrefix]
      );
      const [pendingPayments] = await db.execute(
        `SELECT p.*, u.name AS sender_name, bk.total_amount
         FROM payments p
         INNER JOIN bookings bk ON bk.booking_id = p.booking_id
         INNER JOIN users u ON u.user_id = bk.sender_id
         WHERE p.status = 'pending'
         ORDER BY p.payment_date ASC, p.payment_id ASC`
      );
      return res.json({
        role,
        kpis: {
          ...kpis[0],
          outstanding_balance: Math.max(0, Number(kpis[0].total_billed) - Number(kpis[0].total_verified)),
        },
        pendingPayments,
      });
    }

    // Admin overview
    const [kpis] = await db.execute(
      `SELECT
         (SELECT COUNT(*) FROM boxes) AS total_boxes,
         (SELECT COUNT(*) FROM boxes WHERE status NOT IN ('booked', 'delivered')) AS in_progress,
         (SELECT COUNT(*) FROM boxes WHERE status = 'delivered') AS delivered_boxes,
         (SELECT COUNT(*) FROM batches WHERE status = 'in transit' AND eta < ?) AS delayed_batches,
         (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'verified') AS collected_payments,
         (SELECT COALESCE(SUM(total_amount), 0) FROM bookings) AS total_billed`,
      [today]
    );
    const [statusChart] = await db.execute(
      `SELECT status, COUNT(*) AS count FROM boxes GROUP BY status`
    );
    const [batchesPerMonth] = await db.execute(
      `SELECT DATE_FORMAT(departure_date, '%m/%y') AS month, COUNT(*) AS count
       FROM batches GROUP BY DATE_FORMAT(departure_date, '%m/%y') ORDER BY MIN(departure_date) ASC`
    );
    const [allBatches] = await db.execute(
      `SELECT batch_id, batch_code FROM batches ORDER BY departure_date ASC`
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
      verifiedByBookingRows.map((row) => [Number(row.booking_id), Number(row.verified_paid || 0)])
    );
    const collectionsPerBatch = allBatches.map((bt) => {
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
        batch: bt.batch_code,
        collected,
        unpaid,
      };
    });
    const [activeBatchRows] = await db.execute(
      `SELECT bt.*,
              (SELECT COUNT(*) FROM boxes bx WHERE bx.batch_id = bt.batch_id) AS box_count
       FROM batches bt WHERE bt.status <> 'completed' ORDER BY bt.departure_date ASC`
    );
    const activeBatches = activeBatchRows.map((bt) => {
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
        ...bt,
        collected_amount: collected,
        unpaid_balance: unpaid,
      };
    });
    const [pickupSummary] = await db.execute(
      `SELECT
         (SELECT COUNT(*) FROM boxes WHERE status = 'booked') AS waiting_pickup,
         (SELECT COUNT(*) FROM boxes bx INNER JOIN bookings bk ON bk.booking_id = bx.booking_id WHERE bx.status = 'booked' AND bk.pickup_date = ?) AS pickups_today,
         (SELECT COUNT(*) FROM boxes WHERE status = 'picked up') AS picked_up_recent`,
      [today]
    );
    const [pickupQueue] = await db.execute(
      `SELECT bx.box_id, bx.tracking_number, bk.pickup_date, u.name AS sender_name
       FROM boxes bx
       INNER JOIN bookings bk ON bk.booking_id = bx.booking_id
       INNER JOIN users u ON u.user_id = bk.sender_id
       WHERE bx.status = 'booked'
       ORDER BY bk.pickup_date ASC, bx.box_id ASC LIMIT 3`
    );

    const [shipmentSummary] = await db.execute(
      `SELECT
         (SELECT COUNT(*) FROM boxes WHERE status = 'picked up' AND batch_id IS NULL) AS unassigned_picked_up,
         (SELECT COUNT(*) FROM batches WHERE status = 'open') AS open_batches,
         (SELECT COUNT(*) FROM batches WHERE status = 'in transit') AS in_transit_batches`
    );

    const [deliverySummary] = await db.execute(
      `SELECT
         (SELECT COUNT(*) FROM boxes WHERE status = 'customs') AS in_customs,
         (SELECT COUNT(*) FROM boxes WHERE status = 'out for delivery') AS out_for_delivery`
    );
    const [deliveryQueue] = await db.execute(
      `SELECT bx.box_id, bx.tracking_number, bx.status, r.province
       FROM boxes bx
       INNER JOIN recipients r ON r.recipient_id = bx.recipient_id
       WHERE bx.status IN ('customs', 'out for delivery')
       ORDER BY FIELD(bx.status, 'customs', 'out for delivery'), bx.box_id ASC LIMIT 3`
    );

    const [pendingPaymentsCount] = await db.execute(
      `SELECT COUNT(*) AS pending_verification FROM payments WHERE status = 'pending'`
    );
    const [unpaidCount] = await db.execute(
      `SELECT COUNT(*) AS unpaid_bookings FROM bookings WHERE payment_status = 'unpaid'`
    );
    const [pendingPayments] = await db.execute(
      `SELECT p.payment_id, p.booking_id, p.amount, p.method, p.reference_number, u.name AS sender_name
       FROM payments p
       INNER JOIN bookings bk ON bk.booking_id = p.booking_id
       INNER JOIN users u ON u.user_id = bk.sender_id
       WHERE p.status = 'pending'
       ORDER BY p.payment_date ASC, p.payment_id ASC LIMIT 3`
    );

    return res.json({
      role,
      today,
      kpis: {
        ...kpis[0],
        outstanding_balances: Math.max(0, Number(kpis[0].total_billed) - Number(kpis[0].collected_payments)),
      },
      statusChart,
      batchesPerMonth,
      collectionsPerBatch,
      activeBatches,
      jobFunctions: {
        pickup: {
          ...pickupSummary[0],
          queue: pickupQueue,
        },
        shipment: {
          ...shipmentSummary[0],
          delayed_batches: Number(kpis[0].delayed_batches),
          batches: activeBatches.slice(0, 3),
        },
        delivery: {
          ...deliverySummary[0],
          delivered_count: Number(kpis[0].delivered_boxes),
          queue: deliveryQueue,
        },
        payments: {
          pending_verification: Number(pendingPaymentsCount[0].pending_verification),
          collected_payments: Number(kpis[0].collected_payments),
          outstanding_balances: Math.max(0, Number(kpis[0].total_billed) - Number(kpis[0].collected_payments)),
          unpaid_bookings: Number(unpaidCount[0].unpaid_bookings),
          pendingPayments,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
