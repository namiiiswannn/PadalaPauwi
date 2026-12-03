require("dotenv").config();
const express = require("express");
const cors = require("cors");
const pool = require("./config/db");
const { initDatabase } = require("./database");

const authRoutes = require("./routes/auth");
const usersRoutes = require("./routes/users");
const recipientsRoutes = require("./routes/recipients");
const bookingsRoutes = require("./routes/bookings");
const boxesRoutes = require("./routes/boxes");
const batchesRoutes = require("./routes/batches");
const paymentsRoutes = require("./routes/payments");
const logsRoutes = require("./routes/logs");
const trackingRoutes = require("./routes/tracking");
const dashboardRoutes = require("./routes/dashboard");
const reportsRoutes = require("./routes/reports");
const settingsRoutes = require("./routes/settings");
const undoRoutes = require("./routes/undo");

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "padalapauwi-api" });
});

app.get("/api/health/db", async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT 1 AS connected, DATABASE() AS database_name");
    res.json({
      status: "ok",
      mysql: true,
      database: rows[0]?.database_name || process.env.DB_NAME,
    });
  } catch (err) {
    console.error("Database connectivity check failed:", err.message);
    res.status(500).json({
      status: "error",
      mysql: false,
      message:
        process.env.NODE_ENV === "production"
          ? "Database connection failed."
          : err.message,
    });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/recipients", recipientsRoutes);
app.use("/api/bookings", bookingsRoutes);
app.use("/api/boxes", boxesRoutes);
app.use("/api/batches", batchesRoutes);
app.use("/api/payments", paymentsRoutes);
app.use("/api/logs", logsRoutes);
app.use("/api/tracking", trackingRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/undo", undoRoutes);

app.use((err, _req, res, _next) => {
  console.error("API error:", err);
  res.status(500).json({ message: "An unexpected server error occurred." });
});

async function startServer() {
  await initDatabase();
  app.listen(PORT, () => {
    console.log(`PadalaPauwi API server listening on port ${PORT}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Failed to start PadalaPauwi backend:", err.message);
    process.exit(1);
  });
}

module.exports = app;
