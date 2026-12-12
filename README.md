# Pumba Services / Electro Shop

Electronics webshop with a React frontend and PostgreSQL API.

**❗Work in Progress❗**

## Structure

- `apps/web` - React + Vite frontend
- `apps/api` - Node.js + TypeScript API
- `apps/api/migrations` - database migrations
- `apps/api/seeds/seed_catalog.sql` - example catalog data
- `apps/api/test.http` - sample API requests

## Requirements

- Node.js 20 or newer
- npm
- PostgreSQL 14 or newer

## Installation

Install dependencies from the project root:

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
DB_NAME=*your_DB_name*
DB_USER=*your_DB_USER*
DB_PASSWORD=*your_DB_password*
DATABASE_URL=postgres://your_DB_USER:URL_ENCODED_PASSWORD@localhost:5432/your_DB_name

JWT_ACCESS_SECRET=replace-with-a-random-secret-at-least-32-characters
JWT_ACCESS_TTL=15m
REFRESH_TTL_DAYS=14
COOKIE_SECURE=false
```

Use the same database credentials for `DB_*` and `DATABASE_URL`. URL-encode the password if it contains reserved URL characters. Keep `.env` files private and out of version control.

For production, use `COOKIE_SECURE=true`, an HTTPS frontend origin, and a strong, privately managed `JWT_ACCESS_SECRET`.

If the frontend API URL differs from `http://localhost:3000/api/v1`, create `apps/web/.env`:

```dotenv
VITE_API_URL=http://localhost:3000/api/v1
VITE_CURRENCY=PLN
```

## Database setup

Create the PostgreSQL database and application role. Make sure `citext` is available; if it is not preinstalled, the migration role must be allowed to create the extension.

Apply migrations from the API package:

```powershell
cd apps/api
npm run migrate
```

Load example catalog data from the project root or API package:

```powershell
npm run db:seed
```

The seed command requires `DATABASE_URL`; it reads this from the environment or `apps/api/.env`.

## Admin account

Register a user through the website or `POST /api/v1/auth/register`. New accounts have the `customer` role. To grant admin access, run this SQL from a trusted database session and replace the email:

```sql
UPDATE users
SET role = 'admin'
WHERE email = 'admin@example.com'
RETURNING id, email, role;
```

Log in again after changing the role to receive a session with admin access. Do not accept a role from public registration input.

## Run

After configuring `apps/api/.env` and starting PostgreSQL, run both development servers from the project root:

```powershell
npm run dev
```

The API and frontend run in the same terminal. Press `Ctrl+C` to stop them.

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`
- API base URL: `http://localhost:3000/api/v1`

## Commands

```powershell
npm run typecheck --prefix apps/api
npm run typecheck --prefix apps/web
npm run build --prefix apps/web
npm run db:seed
```

Database migrations:

```powershell
npm run migrate --prefix apps/api
npm run migrate:down --prefix apps/api
```
