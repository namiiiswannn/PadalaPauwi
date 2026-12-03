# PadalaPauwi Backend API

Node.js + Express + MySQL2 REST API for the PadalaPauwi Balikbayan Box system.

## Commands

- `npm run db:setup` — Creates the MySQL tables via `src/database/schema.js` and seeds sample records if empty.
- `npm run db:reset` — Drops & recreates tables and re-seeds demo records (refuses to run when `NODE_ENV=production`).
- `npm run dev` — Starts Express API with `nodemon` on `PORT` (default `5000`).
- `npm start` — Starts Express API with `node src/app.js`.

## Environment Variables (`backend/.env`)

Copy `.env.example` to `.env`:
```
PORT=5000
NODE_ENV=development
FRONTEND_ORIGIN=http://localhost:5173
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=padalapauwi
JWT_SECRET=replace_with_a_long_random_secret_in_production
DB_PORT=3306
DB_SSL=false
```

## Vercel Deployment

Deploy `backend` and `frontend` as separate Vercel projects. The backend routes `/api/*` requests through `api/dispatch.js` so nested Express routes are preserved; configure its production environment variables in Vercel, including `DB_PORT=4000` and `DB_SSL=true` for TiDB Cloud Starter. Set `FRONTEND_ORIGIN` to the frontend project's production URL.

Set `VITE_API_URL` in the frontend project's Vercel environment to `https://<backend-project>.vercel.app/api` before deploying it. For local setup, keep `VITE_API_URL=http://localhost:5000/api`.

Initialize a new hosted database once by running `npm run db:setup` from `backend` with its hosted database connection values in `backend/.env`. Do not commit or deploy `.env` files.
