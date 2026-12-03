const crypto = require("crypto");
const jwt = require("jsonwebtoken");

// Use environment secret; generate an ephemeral runtime fallback in development
// so there is never a predictable hardcoded fallback secret in source control.
const RUNTIME_JWT_SECRET =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === "production"
    ? null
    : crypto.randomBytes(32).toString("hex"));

function getJwtSecret() {
  if (!RUNTIME_JWT_SECRET) {
    throw new Error("JWT_SECRET environment variable must be configured in production.");
  }
  return RUNTIME_JWT_SECRET;
}

function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ message: "Authentication required." });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = {
      user_id: decoded.user_id,
      role: decoded.role,
      name: decoded.name,
      email: decoded.email,
    };
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired session token." });
  }
}

module.exports = {
  getJwtSecret,
  verifyToken,
};
