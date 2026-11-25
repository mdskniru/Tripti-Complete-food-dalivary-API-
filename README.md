# TRIPTI – Local Food Delivery App

TRIPTI is a React + Vite + Tailwind CSS frontend with a PHP 8 and MySQL/MariaDB API. Run the PHP API and database locally with XAMPP; the frontend runs with Vite.

## Features

- Customers browse restaurants, search/filter dishes, sign up, log in, check out with Cash on Delivery, and track orders.
- Restaurant owners manage their menu, opening status, and incoming orders.
- Riders claim ready orders, update delivery status, and view delivery history.
- Admins review partner registrations and manage customers, restaurants, riders, foods, orders, and reports.
- Role-based authorization and bearer-token sessions are enforced by the PHP API.
- Google sign-in remains available through the existing Firebase Authentication integration.

## Requirements

- XAMPP with Apache, MySQL/MariaDB, PHP PDO MySQL enabled
- Node.js and npm

## Local setup

### 1. Start XAMPP

Start **Apache** and **MySQL** from the XAMPP Control Panel. The API uses `localhost:3306`, database `tripti`, and username `root` by default. The XAMPP phpMyAdmin configuration on the development machine currently uses an empty root password. If the local root account has a password, set `DB_PASS` in the PHP/Apache environment used by XAMPP.

### 2. Expose the PHP API to Apache

Open PowerShell and create a junction so Apache serves this repository's `backend` folder at the expected local URL:

```powershell
$repoRoot = (Get-Location).Path
New-Item -ItemType Junction -Path C:\xampp\htdocs\tripti-api -Target (Join-Path $repoRoot 'backend')
```

If `C:\xampp\htdocs\tripti-api` already exists, inspect it before replacing it. The API URL is `http://localhost/tripti-api/` and its read-only health endpoint is `http://localhost/tripti-api/health.php`.

### 3. Preserve and inspect the existing database

Open phpMyAdmin at `http://localhost/phpmyadmin` and inspect the existing `tripti` database, tables, and relationships before any schema operation. The application does not automatically import SQL or initialize the database.

For this local workspace, the `tripti` database has already been initialized and verified. It contains the 13 application tables, four restaurants, twelve foods, demo customer/restaurant/rider accounts, one sample order, and an admin account. The menu API and database health check are responding successfully.

Do **not** import `backend/database.sql` into an existing database: that legacy reference file starts with `DROP DATABASE`. Do not run `backend/setup.php` against the existing database without reviewing its table upgrades and initialization behavior; it can create tables and add demo records when the users table is empty. `backend/deploy_schema.sql` and the migration SQL files are retained as schema references for deliberate local setup only. No schema migration is run by these instructions.

If there is no existing `tripti` database and you deliberately want to initialize a new local development database, inspect `backend/setup.php` and open `http://localhost/tripti-api/setup.php` once. It creates the database/tables and adds demo records when the users table is empty. Do not run it on an existing database without first reviewing its schema-upgrade and account-sync behavior. Keep a backup before applying schema changes to data you care about.

The newly initialized local demo accounts use password `123456`: customer `demo@tripti.com`, restaurant `owner@tripti.com`, rider `rider@tripti.com`, and admin `admin@tripti.com`.

### 4. Install and run the frontend

From the repository root:

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`. The API client defaults to `http://localhost/tripti-api`. To override it for another local path, copy `.env.example` to `.env.local` and set `VITE_API_URL`; restart Vite after changing environment values.

### 5. Optional local environment settings

The PHP API is fixed to local `localhost:3306`, database `tripti`, and user `root`. It reads the optional `DB_PASS` environment variable if this local XAMPP installation uses a root password; the current phpMyAdmin configuration has no root password set.

The email signup flow uses the existing EmailJS integration to deliver OTP codes, so that optional email delivery requires its configured EmailJS credentials and internet access. Google sign-in continues to use the existing Firebase project. Password-based local login, the API, and database do not use a hosted backend or cloud database.

## Project structure

```text
backend/                 PHP API and local database configuration
  auth/                  signup, login, Google login, sessions
  config.php             local MySQL connection, CORS, auth helpers
  health.php             read-only PHP/database health check
  setup.php              opt-in schema/demo initialization; review before use
  database.sql           legacy schema file; destructive to an existing DB
  deploy_schema.sql      retained schema reference; review before use
  migrations/            opt-in schema migrations
src/
  components/            shared UI components
  context/               auth, foods, cart, orders, and notifications
  pages/                 customer, restaurant, rider, and admin screens
  utils/api.js           centralized frontend API client
```

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Home and public menu |
| `/login`, `/signup` | Customer authentication |
| `/cart`, `/checkout` | Cart and customer checkout |
| `/order-success/:code`, `/my-orders` | Order confirmation and tracking |
| `/restaurant/login`, `/restaurant/signup` | Restaurant authentication |
| `/restaurant/dashboard` | Restaurant menu and order management |
| `/rider/login`, `/rider/signup` | Rider authentication |
| `/rider/dashboard` | Rider pickups, active deliveries, and history |
| `/admin/login`, `/admin/dashboard` | Admin authentication and management |

## API overview

The frontend uses one API client in `src/utils/api.js`; it sends requests to `VITE_API_URL` or the default `http://localhost/tripti-api`.

| Endpoint | Purpose |
| --- | --- |
| `/health.php` | Read-only API and database connection status |
| `/auth/signup.php`, `/auth/login.php` | Password signup and login |
| `/auth/google-login.php` | Existing Firebase Google sign-in handoff |
| `/auth/me.php`, `/auth/logout.php` | Session lookup and logout |
| `/catalog.php` | Public restaurants and foods |
| `/foods.php`, `/restaurant.php` | Restaurant menu and open/closed status |
| `/orders.php` | Place, list, and update orders |
| `/admin.php` | Admin dashboards and management actions |

Protected APIs require `Authorization: Bearer <token>`. The backend performs role checks and computes order prices from the database.

## Notes

- Customer carts use `localStorage`; users, foods, orders, and sessions use MySQL.
- Restaurant-uploaded images are stored in MySQL as base64 data. Existing image URLs and assets are preserved.
- EmailJS and Firebase are retained because the current OTP email and Google sign-in flows use them. They are not database or hosting dependencies.
- Do not import the destructive `backend/database.sql` into a database containing data.
