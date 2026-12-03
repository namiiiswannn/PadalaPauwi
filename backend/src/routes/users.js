const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../config/db");
const { verifyToken } = require("../middleware/auth");
const { requirePermission } = require("../middleware/permissions");
const { validateBody, sendValidationError } = require("../middleware/validate");
const { getPhToday, pushUndo } = require("../utils/helpers");
const {
  ALLOWED_STAFF_ROLES,
  collapseSpaces,
  validateEmail,
  validateFullName,
  validatePassword,
  validatePhMobile,
  validatePositiveId,
} = require("../utils/validators");

const router = express.Router();

router.use(verifyToken, requirePermission("users.manage"));

router.get("/", async (req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT user_id, name, email, role, contact_number, active, created_at
       FROM users ORDER BY user_id ASC`
    );
    return res.json({ users: rows });
  } catch (err) {
    return next(err);
  }
});

// Admin creates job-specific staff or admin accounts only (never client accounts)
router.post(
  "/",
  validateBody((body) => {
    const errors = {};
    const nameErr = validateFullName(body.name);
    if (nameErr) errors.name = nameErr;

    const emailErr = validateEmail(body.email);
    if (emailErr) errors.email = emailErr;

    if (!ALLOWED_STAFF_ROLES.includes(body.role)) {
      errors.role = "Select a job role from the list.";
    }

    const mobileErr = validatePhMobile(body.contact_number);
    if (mobileErr) errors.contact_number = mobileErr;

    const passErr = validatePassword(body.password);
    if (passErr) errors.password = passErr;

    if (body.confirm_password !== body.password) {
      errors.confirm_password = "Passwords do not match.";
    }
    return errors;
  }),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const cleanName = collapseSpaces(req.body.name);
      const cleanEmail = String(req.body.email).trim().toLowerCase();
      const cleanContact = String(req.body.contact_number).trim();

      const [existing] = await conn.execute(
        "SELECT user_id FROM users WHERE email = ? LIMIT 1",
        [cleanEmail]
      );
      if (existing.length > 0) {
        conn.release();
        return sendValidationError(res, {
          email: "This email is already registered.",
        });
      }

      const hash = await bcrypt.hash(String(req.body.password), 10);
      const today = getPhToday();
      await conn.beginTransaction();
      const [result] = await conn.execute(
        `INSERT INTO users (name, email, password, role, contact_number, privacy_consent, theme_mode, theme_accent, active, created_at)
         VALUES (?, ?, ?, ?, ?, 1, 'system', 'blue', 1, ?)`,
        [cleanName, cleanEmail, hash, req.body.role, cleanContact, today]
      );

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "USER_CREATED",
        label: `Created staff account ${cleanName}`,
        payload: { user_id: result.insertId },
      });

      await conn.commit();
      return res.status(201).json({
        user: {
          user_id: result.insertId,
          name: cleanName,
          email: cleanEmail,
          role: req.body.role,
          contact_number: cleanContact,
          active: 1,
          created_at: today,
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

router.patch(
  "/:id",
  validateBody((body) => {
    const errors = {};
    if (body.role !== undefined && !ALLOWED_STAFF_ROLES.includes(body.role)) {
      errors.role = "Select a job role from the list.";
    }
    if (body.active !== undefined && typeof body.active !== "boolean") {
      errors.active = "Active must be true or false.";
    }
    return errors;
  }),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const targetId = Number(req.params.id);
      if (!validatePositiveId(targetId)) {
        conn.release();
        return res.status(400).json({ message: "Invalid user ID." });
      }
      if (targetId === req.user.user_id) {
        conn.release();
        return res.status(400).json({
          message: "Administrators cannot change their own role or deactivate themselves.",
        });
      }

      const [rows] = await conn.execute(
        "SELECT user_id, name, role, active FROM users WHERE user_id = ? LIMIT 1",
        [targetId]
      );
      if (rows.length === 0) {
        conn.release();
        return res.status(404).json({ message: "User account not found." });
      }
      const target = rows[0];
      if (target.role === "client" && req.body.role && req.body.role !== "client") {
        conn.release();
        return res.status(400).json({ message: "Client accounts cannot be converted to staff roles." });
      }

      const nextRole = req.body.role || target.role;
      const nextActive = req.body.active !== undefined ? (req.body.active ? 1 : 0) : target.active;

      if (target.role === "admin" && (nextRole !== "admin" || nextActive === 0)) {
        const [admins] = await conn.execute(
          "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND active = 1"
        );
        if (Number(admins[0].cnt) <= 1) {
          conn.release();
          return res.status(400).json({
            message: "At least one active administrator must always exist.",
          });
        }
      }

      await conn.beginTransaction();
      await conn.execute(
        "UPDATE users SET role = ?, active = ? WHERE user_id = ?",
        [nextRole, nextActive, targetId]
      );
      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "USER_UPDATED",
        label: `Updated user ${target.name}`,
        payload: {
          user_id: targetId,
          previous: { role: target.role, active: target.active },
        },
      });
      await conn.commit();
      return res.json({ user_id: targetId, role: nextRole, active: Boolean(nextActive) });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  }
);

router.delete("/:id", async (req, res, next) => {
  const conn = await db.getConnection();
  try {
    const targetId = Number(req.params.id);
    if (!validatePositiveId(targetId)) {
      conn.release();
      return res.status(400).json({ message: "Invalid user ID." });
    }
    if (targetId === req.user.user_id) {
      conn.release();
      return res.status(400).json({
        message: "Administrators cannot delete their own account.",
      });
    }
    const [rows] = await conn.execute(
      `SELECT user_id, name, email, password, role, contact_number, privacy_consent, theme_mode, theme_accent, active, created_at
       FROM users WHERE user_id = ? LIMIT 1`,
      [targetId]
    );
    if (rows.length === 0) {
      conn.release();
      return res.status(404).json({ message: "User account not found." });
    }
    const prevUser = rows[0];
    if (prevUser.role === "admin") {
      const [admins] = await conn.execute(
        "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND active = 1"
      );
      if (Number(admins[0].cnt) <= 1) {
        conn.release();
        return res.status(400).json({
          message: "At least one administrator must always exist.",
        });
      }
    }
    await conn.beginTransaction();
    await conn.execute("DELETE FROM users WHERE user_id = ?", [targetId]);
    await pushUndo(conn, {
      user_id: req.user.user_id,
      action_type: "USER_DELETED",
      label: `Deleted user ${prevUser.name}`,
      payload: { previous_user: prevUser },
    });
    await conn.commit();
    return res.json({ deleted: targetId });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;
