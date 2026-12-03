const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/auth");
const { requirePermission } = require("../middleware/permissions");
const { validateBody } = require("../middleware/validate");
const { pushUndo } = require("../utils/helpers");
const {
  collapseSpaces,
  validateAddress,
  validateFullName,
  validatePhMobile,
  validatePositiveId,
  validateProvince,
} = require("../utils/validators");

const router = express.Router();

function validateRecipientBody(body) {
  const errors = {};
  const nameErr = validateFullName(body.name);
  if (nameErr) errors.name = nameErr;

  const addrErr = validateAddress(body.address);
  if (addrErr) errors.address = addrErr;

  const provErr = validateProvince(body.province);
  if (provErr) errors.province = provErr;

  const mobErr = validatePhMobile(body.contact_number);
  if (mobErr) errors.contact_number = mobErr;

  return errors;
}

router.get(
  "/",
  verifyToken,
  requirePermission("recipients.manage_own", "recipients.view"),
  async (req, res, next) => {
    try {
      if (req.user.role === "client") {
        const [rows] = await db.execute(
          `SELECT recipient_id, sender_id, name, address, province, contact_number
           FROM recipients WHERE sender_id = ? ORDER BY recipient_id DESC`,
          [req.user.user_id]
        );
        return res.json({ recipients: rows });
      }
      const [rows] = await db.execute(
        `SELECT recipient_id, sender_id, name, address, province, contact_number
         FROM recipients ORDER BY recipient_id DESC`
      );
      return res.json({ recipients: rows });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  "/",
  verifyToken,
  requirePermission("recipients.manage_own"),
  validateBody(validateRecipientBody),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const clean = {
        name: collapseSpaces(req.body.name),
        address: collapseSpaces(req.body.address),
        province: req.body.province,
        contact_number: String(req.body.contact_number).trim(),
      };
      await conn.beginTransaction();
      const [result] = await conn.execute(
        `INSERT INTO recipients (sender_id, name, address, province, contact_number)
         VALUES (?, ?, ?, ?, ?)`,
        [req.user.user_id, clean.name, clean.address, clean.province, clean.contact_number]
      );
      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "RECIPIENT_CREATED",
        label: `Added recipient ${clean.name}`,
        payload: { recipient_id: result.insertId },
      });
      await conn.commit();
      return res.status(201).json({
        recipient: {
          recipient_id: result.insertId,
          sender_id: req.user.user_id,
          ...clean,
        },
      });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

router.put(
  "/:id",
  verifyToken,
  requirePermission("recipients.manage_own"),
  validateBody(validateRecipientBody),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const recipientId = Number(req.params.id);
      if (!validatePositiveId(recipientId)) {
        conn.release();
        return res.status(400).json({ message: "Invalid recipient ID." });
      }
      const [rows] = await conn.execute(
        "SELECT recipient_id, sender_id, name, address, province, contact_number FROM recipients WHERE recipient_id = ? LIMIT 1",
        [recipientId]
      );
      if (rows.length === 0) {
        conn.release();
        return res.status(404).json({ message: "Recipient not found." });
      }
      const prev = rows[0];
      if (prev.sender_id !== req.user.user_id) {
        conn.release();
        return res.status(403).json({ message: "You can only edit your own recipients." });
      }

      const clean = {
        name: collapseSpaces(req.body.name),
        address: collapseSpaces(req.body.address),
        province: req.body.province,
        contact_number: String(req.body.contact_number).trim(),
      };
      await conn.beginTransaction();
      await conn.execute(
        `UPDATE recipients SET name = ?, address = ?, province = ?, contact_number = ?
         WHERE recipient_id = ? AND sender_id = ?`,
        [clean.name, clean.address, clean.province, clean.contact_number, recipientId, req.user.user_id]
      );
      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "RECIPIENT_UPDATED",
        label: `Updated recipient ${clean.name}`,
        payload: {
          recipient_id: recipientId,
          previous: {
            name: prev.name,
            address: prev.address,
            province: prev.province,
            contact_number: prev.contact_number,
          },
        },
      });
      await conn.commit();
      return res.json({
        recipient: { recipient_id: recipientId, sender_id: req.user.user_id, ...clean },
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
  requirePermission("recipients.manage_own"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const recipientId = Number(req.params.id);
      if (!validatePositiveId(recipientId)) {
        conn.release();
        return res.status(400).json({ message: "Invalid recipient ID." });
      }
      const [rows] = await conn.execute(
        "SELECT recipient_id, sender_id, name, address, province, contact_number FROM recipients WHERE recipient_id = ? LIMIT 1",
        [recipientId]
      );
      if (rows.length === 0) {
        conn.release();
        return res.status(404).json({ message: "Recipient not found." });
      }
      const prev = rows[0];
      if (prev.sender_id !== req.user.user_id) {
        conn.release();
        return res.status(403).json({ message: "You can only delete your own recipients." });
      }
      const [linkedBoxes] = await conn.execute(
        "SELECT box_id FROM boxes WHERE recipient_id = ? LIMIT 1",
        [recipientId]
      );
      if (linkedBoxes.length > 0) {
        conn.release();
        return res.status(400).json({
          message: "Cannot delete a recipient linked to existing boxes.",
        });
      }
      await conn.beginTransaction();
      await conn.execute(
        "DELETE FROM recipients WHERE recipient_id = ? AND sender_id = ?",
        [recipientId, req.user.user_id]
      );
      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "RECIPIENT_DELETED",
        label: `Removed recipient ${prev.name}`,
        payload: { previous: prev },
      });
      await conn.commit();
      return res.json({ deleted: recipientId });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

module.exports = router;
