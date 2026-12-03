require("dotenv").config();
const db = require("../config/db");
const { CREATE_TABLES, DROP_TABLES } = require("./schema");
const { seedDatabase } = require("./seed");

async function initDatabase() {
  for (const sql of CREATE_TABLES) {
    await db.query(sql);
  }
  const result = await seedDatabase(db);
  return result;
}

async function resetDatabase() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run db:reset when NODE_ENV is production.");
  }
  await db.query("SET FOREIGN_KEY_CHECKS = 0");
  for (const sql of DROP_TABLES) {
    await db.query(sql);
  }
  await db.query("SET FOREIGN_KEY_CHECKS = 1");
  return initDatabase();
}

// Allow CLI execution via `npm run db:setup` or `npm run db:reset`
if (require.main === module) {
  const isReset = process.argv.includes("--reset");
  const run = isReset ? resetDatabase : initDatabase;

  run()
    .then((res) => {
      console.log(
        isReset
          ? "Database reset and seeded successfully."
          : `Database ready (seeded=${Boolean(res && res.seeded)}, synced=${Boolean(res && res.synced)}).`
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("Database initialization failed:", err.message);
      process.exit(1);
    });
}

module.exports = {
  initDatabase,
  resetDatabase,
};
