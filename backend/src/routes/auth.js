const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const { getJwtSecret, verifyToken } = require("../middleware/auth");
const { validateBody, sendValidationError } = require("../middleware/validate");
const { getPhToday, pushUndo } = require("../utils/helpers");
const {
  ALLOWED_THEME_ACCENTS,
  ALLOWED_THEME_MODES,
  collapseSpaces,
  validateEmail,
  validateFullName,
  validatePassword,
  validateSenderContact,
} = require("../utils/validators");

const router = express.Router();

function buildToken(user) {
  return jwt.sign(
    {
      user_id: user.user_id,
      role: user.role,
      name: user.name,
      email: user.email,
    },
    getJwtSecret(),
    { expiresIn: "8h" }
  );
}

router.post(
  "/login",
  validateBody((body) => {
    const errors = {};
    const emailErr = validateEmail(body.email);
    if (emailErr) errors.email = emailErr;
    if (!body.password || String(body.password).length === 0) {
      errors.password = "Password is required.";
    }
    return errors;
  }),
  async (req, res, next) => {
    try {
      const cleanEmail = String(req.body.email).trim().toLowerCase();
      const [rows] = await db.execute(
        `SELECT user_id, name, email, password, role, contact_number, theme_mode, theme_accent, active, created_at
         FROM users WHERE email = ? LIMIT 1`,
        [cleanEmail]
      );
      if (rows.length === 0 || !rows[0].active) {
        return res.status(401).json({ message: "Incorrect email or password." });
      }
      const user = rows[0];
      const match = await bcrypt.compare(String(req.body.password), user.password);
      if (!match) {
        return res.status(401).json({ message: "Incorrect email or password." });
      }
      const token = buildToken(user);
      const safeUser = {
        user_id: user.user_id,
        name: user.name,
        email: user.email,
        role: user.role,
        contact_number: user.contact_number,
        theme_mode: user.theme_mode,
        theme_accent: user.theme_accent,
        created_at: user.created_at,
      };
      return res.json({ token, user: safeUser });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  "/register",
  validateBody((body) => {
    const errors = {};
    const nameErr = validateFullName(body.name);
    if (nameErr) errors.name = nameErr;

    const emailErr = validateEmail(body.email);
    if (emailErr) errors.email = emailErr;

    const contactErr = validateSenderContact(body.contact_number);
    if (contactErr) errors.contact_number = contactErr;

    const passErr = validatePassword(body.password);
    if (passErr) errors.password = passErr;

    if (body.confirm_password !== body.password) {
      errors.confirm_password = "Passwords do not match.";
    }
    if (body.privacy_consent !== true) {
      errors.privacy_consent = "You must agree to the data privacy notice.";
    }
    return errors;
  }),
  async (req, res, next) => {
    try {
      const cleanName = collapseSpaces(req.body.name);
      const cleanEmail = String(req.body.email).trim().toLowerCase();
      const cleanContact = String(req.body.contact_number).trim();

      const [existing] = await db.execute(
        "SELECT user_id FROM users WHERE email = ? LIMIT 1",
        [cleanEmail]
      );
      if (existing.length > 0) {
        return sendValidationError(res, {
          email: "This email is already registered.",
        });
      }

      const hash = await bcrypt.hash(String(req.body.password), 10);
      const today = getPhToday();
      const [result] = await db.execute(
        `INSERT INTO users (name, email, password, role, contact_number, privacy_consent, theme_mode, theme_accent, active, created_at)
         VALUES (?, ?, ?, 'client', ?, 1, 'system', 'blue', 1, ?)`,
        [cleanName, cleanEmail, hash, cleanContact, today]
      );

      const user = {
        user_id: result.insertId,
        name: cleanName,
        email: cleanEmail,
        role: "client",
        contact_number: cleanContact,
        theme_mode: "system",
        theme_accent: "blue",
        created_at: today,
      };
      const token = buildToken(user);
      return res.status(201).json({ token, user });
    } catch (err) {
      return next(err);
    }
  }
);

router.get("/me", verifyToken, async (req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT user_id, name, email, role, contact_number, theme_mode, theme_accent, created_at
       FROM users WHERE user_id = ? AND active = 1 LIMIT 1`,
      [req.user.user_id]
    );
    if (rows.length === 0) {
      return res.status(401).json({ message: "User account not found." });
    }
    return res.json({ user: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  "/me/theme",
  verifyToken,
  validateBody((body) => {
    const errors = {};
    if (!ALLOWED_THEME_MODES.includes(body.theme_mode)) {
      errors.theme_mode = "Choose a theme from the list.";
    }
    if (!ALLOWED_THEME_ACCENTS.includes(body.theme_accent)) {
      errors.theme_accent = "Choose a theme from the list.";
    }
    return errors;
  }),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const [prevRows] = await conn.execute(
        "SELECT theme_mode, theme_accent FROM users WHERE user_id = ? LIMIT 1",
        [req.user.user_id]
      );
      await conn.beginTransaction();
      await conn.execute(
        "UPDATE users SET theme_mode = ?, theme_accent = ? WHERE user_id = ?",
        [req.body.theme_mode, req.body.theme_accent, req.user.user_id]
      );
      if (prevRows.length > 0) {
        await pushUndo(conn, {
          user_id: req.user.user_id,
          action_type: "THEME_UPDATED",
          label: `Changed theme (${req.body.theme_mode} / ${req.body.theme_accent})`,
          payload: { previous: prevRows[0] },
        });
      }
      await conn.commit();
      return res.json({
        theme_mode: req.body.theme_mode,
        theme_accent: req.body.theme_accent,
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
  "/me",
  verifyToken,
  validateBody((body) => {
    const errors = {};
    const nameErr = validateFullName(body.name);
    if (nameErr) errors.name = nameErr;
    const contactErr = validateSenderContact(body.contact_number);
    if (contactErr) errors.contact_number = contactErr;
    return errors;
  }),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const cleanName = collapseSpaces(req.body.name);
      const cleanContact = String(req.body.contact_number).trim();
      const [prevRows] = await conn.execute(
        `SELECT user_id, name, email, role, contact_number, theme_mode, theme_accent, created_at
         FROM users WHERE user_id = ? AND active = 1 LIMIT 1`,
        [req.user.user_id]
      );
      if (prevRows.length === 0) {
        conn.release();
        return res.status(404).json({ message: "User account not found." });
      }
      const prev = prevRows[0];

      await conn.beginTransaction();
      await conn.execute(
        "UPDATE users SET name = ?, contact_number = ? WHERE user_id = ?",
        [cleanName, cleanContact, req.user.user_id]
      );
      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "PROFILE_UPDATED",
        label: "Updated profile information",
        payload: {
          previous: { name: prev.name, contact_number: prev.contact_number },
        },
      });
      await conn.commit();

      return res.json({
        user: {
          ...prev,
          name: cleanName,
          contact_number: cleanContact,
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

module.exports = router;
