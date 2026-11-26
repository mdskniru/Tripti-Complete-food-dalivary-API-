# TRIPTI – Food Delivery App

TRIPTI has a React + Vite frontend and a PHP 8 PDO API. The backend supports local XAMPP MySQL/MariaDB and remote MySQL-compatible TiDB Cloud. Keep database credentials in environment settings; do not commit them.

## Features

- Customer signup/login, menu browsing, cart, checkout, and order tracking
- Restaurant menu and order management
- Rider pickup and delivery workflows
- Admin review and management dashboards
- Existing Firebase Google sign-in and EmailJS OTP email integrations

## Local XAMPP development

1. Start Apache and MySQL in XAMPP.
2. Ensure `C:\xampp\htdocs\tripti-api` points to this repository's `backend` directory. The project API URL is `http://localhost/tripti-api`.
3. The local database `tripti` has been initialized for this workspace. Inspect/manage it at `http://localhost/phpmyadmin`.
4. From the repository root, run:

   ```powershell
   npm install
   npm run dev
   ```

5. Open `http://localhost:5173`. The frontend defaults to the local PHP API; override `VITE_API_URL` in `.env.local` only when needed.

Local XAMPP defaults are `localhost:3306`, database `tripti`, user `root`, and an empty password on this machine. Set `DB_PASS` in Apache's environment if the local root password changes.

## Deploy frontend to Vercel

1. Import this repository into Vercel as a Vite project, with the repository root as the project root.
2. Use the build command `npm run build` and output directory `dist` (Vercel can detect these settings automatically).
3. Set the Vercel environment variable `VITE_API_URL` to the HTTPS URL of the deployed Render API, for example `https://tripti-api.onrender.com`.
4. Deploy. `vercel.json` routes React Router paths back to `index.html` so direct visits to dashboard routes work.

## Deploy PHP API to Render

The root `Dockerfile` builds the PHP/Apache API. The included `render.yaml` defines a free Docker web service, `/health.php` health check, TiDB connection settings, and prompts for the secret/environment-specific values.

1. Create a TiDB Cloud Starter (MySQL-compatible) instance and copy the host, prefixed username, and password from its **Connect** dialog. Starter uses port `4000` and requires TLS for public connections.
2. Create/select the `tripti` database in TiDB Cloud, then import `backend/deploy_schema.sql` into that database. It creates the 13 application tables and the requested admin account, without deleting records or seeding demo customer/order data.
3. Connect the repository to Render as a Blueprint (or create a Docker Web Service with the repository root and root `Dockerfile`). Set:

   | Variable | Value |
   | --- | --- |
   | `DB_HOST` | TiDB host from Connect dialog |
   | `DB_PORT` | `4000` |
   | `DB_NAME` | `tripti` |
   | `DB_USER` | TiDB instance-prefixed user, commonly `<prefix>.root` |
   | `DB_PASS` | TiDB password |
   | `DB_SSL` | `true` |
   | `DB_SSL_VERIFY` | `true` |
   | `CORS_ALLOWED_ORIGINS` | Exact Vercel origin, e.g. `https://your-project.vercel.app` |

   The container includes the system CA bundle used to verify TiDB's TLS certificate. Set `DB_SSL_CA` only if you need to provide a different CA bundle path. `render.yaml` reads the runtime port from Render's `PORT` variable.
4. Once Render deploys, check `https://<your-render-service>.onrender.com/health.php`. It should return `backend: "ok"` and `database: "ok"`.
5. Put that Render URL into Vercel's `VITE_API_URL`, redeploy Vercel, and add the final Vercel origin to `CORS_ALLOWED_ORIGINS` if it changed.

If TiDB firewall rules are enabled, allow the Render service's outbound IP ranges for its selected region. Render lists them in the service's **Connect → Outbound** panel. Do not assume a single fixed IP on the free plan.

### Database and account data

`backend/deploy_schema.sql` is schema-only. The local XAMPP `tripti` database is separate from TiDB and is not copied by deployment. If you want the existing local accounts, foods, and orders online, export their rows from phpMyAdmin and import those rows into TiDB after creating the schema; do not import `backend/database.sql`, which begins with `DROP DATABASE`.

For an existing database, apply any missing upgrades in `backend/migrations/` before deploying new API code. In particular, `backend/migrations/002_rider_commissions_inventory.sql` adds `foods.stock_quantity`, which the food menu API requires when creating menu items. Apply it to the same database configured by the backend's `DB_NAME`; the migration safely skips columns that already exist.

The public `setup.php` initializer is disabled when `APP_ENV=production` or on Render. For a new deployment, create/import the schema through TiDB's SQL tools. If importing an empty schema without accounts, create an admin account explicitly before using admin workflows.

## Environment configuration

- `.env.example` is for the Vite frontend. Vite embeds `VITE_API_URL` during the build; set it in Vercel before deploying.
- `backend/.env.example` documents PHP/Render `DB_*`, TLS, and CORS settings. Configure actual values in Render Environment settings; do not copy placeholder values as credentials.
- CORS uses exact origins. Add the production Vercel origin and any preview origin you need; wildcards are rejected.
- Google sign-in still requires the existing Firebase project and its authorized domain configuration. Email OTP still uses EmailJS over HTTPS.

## API and project structure

- `src/utils/api.js`: centralized frontend API URL/client
- `backend/config.php`: PDO database connection, TLS options, and CORS
- `backend/health.php`: read-only backend/database health endpoint
- `backend/auth/`: signup, login, Google login, and session APIs
- `backend/catalog.php`, `foods.php`, `orders.php`, `restaurant.php`, `admin.php`: application APIs
- `backend/deploy_schema.sql`: non-destructive table definitions for a fresh database
- `src/pages/` and `src/components/`: existing React screens and UI

The production frontend build is `npm run build`; it outputs Vite assets to `dist/`.

## Free-plan notes

Vercel Hobby is free for personal, non-commercial use ([plan details](https://vercel.com/docs/plans/hobby)). TiDB Cloud Starter currently includes 5 GiB row storage and 50 million request units per month for eligible instances ([quota details](https://docs.pingcap.com/tidbcloud/serverless-limitations/)). Render's free web service sleeps after 15 idle minutes and may take about a minute to wake; its filesystem is ephemeral. Render describes free instances as best for testing and hobby projects, not production ([limits](https://render.com/docs/free)). Business data is stored in TiDB rather than the Render filesystem.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Public menu |
| `/login`, `/signup`, `/my-orders` | Customer authentication and orders |
| `/restaurant/login`, `/restaurant/signup`, `/restaurant/dashboard` | Restaurant workflows |
| `/rider/login`, `/rider/signup`, `/rider/dashboard` | Rider workflows |
| `/admin/login`, `/admin/dashboard` | Admin workflows |
