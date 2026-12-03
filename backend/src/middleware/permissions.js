const { hasPermission, ROLE_LABELS } = require("../config/permissions");

function requirePermission(...permissionKeys) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Authentication required." });
    }
    const allowed = permissionKeys.some((key) => hasPermission(req.user.role, key));
    if (!allowed) {
      const label = ROLE_LABELS[req.user.role] || req.user.role;
      return res.status(403).json({
        message: `Your role (${label}) cannot do this.`,
      });
    }
    return next();
  };
}

module.exports = { requirePermission };
