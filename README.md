# Pumba Services / Electro Shop

Electronics webshop with a React frontend and PostgreSQL backend.

**❗Work in Progress❗**

## Structure

- `apps/web` - React + Vite frontend
- `apps/api` - Node.js + TypeScript API
- `apps/api/migrations` - database migrations
- `apps/api/seeds/seed_catalog.sql` - example catalog data

## Requirements

- Node.js 20 or newer
- npm
- PostgreSQL 14 or newer

## Installation

Install dependencies:

```powershell
npm install
npm install --prefix apps/api
npm install --prefix apps/web
```

Create `apps/api/.env`:

```dotenv
PORT=3000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173

DB_HOST=localhost
DB_PORT=5432
DB_NAME=electro_shop
DB_USER=electro_app
DB_PASSWORD=change_me

JWT_ACCESS_SECRET=replace-with-a-random-secret-at-least-32-characters
JWT_ACCESS_TTL=15m
REFRESH_TTL_DAYS=14
COOKIE_SECURE=false
```

Production configuration must use `COOKIE_SECURE=true`, valid HTTPS origins, and a strong, privately managed `JWT_ACCESS_SECRET`.

If the frontend API URL differs from `http://localhost:3000/api/v1`, create `apps/web/.env`:

```dotenv
VITE_API_URL=http://localhost:3000/api/v1
VITE_CURRENCY=PLN
```

## Database setup

Create a PostgreSQL database and application role, then apply migrations from the API package:

```powershell
cd apps/api
npm run migrate
```

Optional: load example catalog data:

```powershell
npm run db:seed
```

Set `DATABASE_URL` in the environment or `apps/api/.env` before running the seed.

## Run

After configuring `apps/api/.env` and starting PostgreSQL, run both the API and web application from the project root:

```powershell
npm run dev
```

This starts both development servers in one terminal. Press `Ctrl+C` to stop them.

The frontend is available at `http://localhost:5173`.
The API listens on `http://localhost:3000` by default.

API base URL: `http://localhost:3000/api/v1`

## Commands

```powershell
cd apps/api
npm run typecheck
npm run migrate
npm run migrate:down
```

```powershell
cd apps/web
npm run typecheck
npm run build
```
