const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middleware/auth");
const { requirePermission } = require("../middleware/permissions");
const { sendValidationError } = require("../middleware/validate");
const {
  formatAppSettingsRow,
  getAppSettings,
  logActivity,
  pushUndo,
} = require("../utils/helpers");
const { collapseSpaces } = require("../utils/validators");

const router = express.Router();

// Public/shared read of rates, company name, hotline, and operational defaults
router.get("/", async (_req, res, next) => {
  try {
    const settings = await getAppSettings(db);
    return res.json({ settings });
  } catch (err) {
    return next(err);
  }
});

// Admin updates company settings, rates, and operational defaults
router.patch(
  "/",
  verifyToken,
  requirePermission("users.manage"),
  async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      const body = req.body || {};
      const companyName = collapseSpaces(body.companyName);
      const supportHotline = collapseSpaces(body.supportHotline);
      const mini = Number(body.rates?.Mini);
      const regular = Number(body.rates?.Regular);
      const mega = Number(body.rates?.Mega);
      const defaultMaxBoxes = Number(body.defaultMaxBoxes);
      const autoCloseFullBatch = Boolean(body.autoCloseFullBatch);
      const requirePaymentVerification = Boolean(body.requirePaymentVerification);

      const errors = {};
      if (companyName.length < 2 || companyName.length > 120) {
        errors.companyName = "Enter a company name between 2 and 120 characters.";
      }
      if (supportHotline.length < 5 || supportHotline.length > 40) {
        errors.supportHotline = "Enter a valid support hotline.";
      }
      if (!Number.isFinite(mini) || mini < 100 || mini > 100000) {
        errors.rateMini = "Mini rate must be between PHP 100 and PHP 100,000.";
      }
      if (!Number.isFinite(regular) || regular < 100 || regular > 100000) {
        errors.rateRegular = "Regular rate must be between PHP 100 and PHP 100,000.";
      }
      if (!Number.isFinite(mega) || mega < 100 || mega > 100000) {
        errors.rateMega = "Mega rate must be between PHP 100 and PHP 100,000.";
      }
      if (!Number.isInteger(defaultMaxBoxes) || defaultMaxBoxes < 1 || defaultMaxBoxes > 500) {
        errors.defaultMaxBoxes = "Default batch capacity must be a whole number from 1 to 500.";
      }
      if (Object.keys(errors).length > 0) {
        conn.release();
        return sendValidationError(res, errors);
      }

      await conn.beginTransaction();
      const [prevRows] = await conn.execute(
        `SELECT company_name, support_hotline, rate_mini, rate_regular, rate_mega,
                default_max_boxes, auto_close_full_batch, require_payment_verification
         FROM app_settings WHERE setting_id = 1 LIMIT 1`
      );
      const previous = prevRows[0] || {
        company_name: "PadalaPauwi Cargo",
        support_hotline: "+63 2 8555 0199",
        rate_mini: 2800,
        rate_regular: 4500,
        rate_mega: 6200,
        default_max_boxes: 200,
        auto_close_full_batch: 1,
        require_payment_verification: 1,
      };

      await conn.execute(
        `INSERT INTO app_settings (
           setting_id, company_name, support_hotline, rate_mini, rate_regular, rate_mega,
           default_max_boxes, auto_close_full_batch, require_payment_verification
         )
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           company_name = VALUES(company_name),
           support_hotline = VALUES(support_hotline),
           rate_mini = VALUES(rate_mini),
           rate_regular = VALUES(rate_regular),
           rate_mega = VALUES(rate_mega),
           default_max_boxes = VALUES(default_max_boxes),
           auto_close_full_batch = VALUES(auto_close_full_batch),
           require_payment_verification = VALUES(require_payment_verification)`,
        [
          companyName,
          supportHotline,
          mini.toFixed(2),
          regular.toFixed(2),
          mega.toFixed(2),
          defaultMaxBoxes,
          autoCloseFullBatch ? 1 : 0,
          requirePaymentVerification ? 1 : 0,
        ]
      );

      await logActivity(conn, {
        action: "SETTINGS_UPDATED",
        changed_by: req.user.user_id,
        changed_by_role: req.user.role,
        remarks: `Updated box rates (Mini PHP ${mini}, Regular PHP ${regular}, Mega PHP ${mega}) and operational defaults.`,
      });

      await pushUndo(conn, {
        user_id: req.user.user_id,
        action_type: "SETTINGS_UPDATED",
        label: "Updated box rates & operational settings",
        payload: { previous },
      });

      await conn.commit();
      return res.json({
        settings: formatAppSettingsRow({
          company_name: companyName,
          support_hotline: supportHotline,
          rate_mini: mini,
          rate_regular: regular,
          rate_mega: mega,
          default_max_boxes: defaultMaxBoxes,
          auto_close_full_batch: autoCloseFullBatch ? 1 : 0,
          require_payment_verification: requirePaymentVerification ? 1 : 0,
        }),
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
