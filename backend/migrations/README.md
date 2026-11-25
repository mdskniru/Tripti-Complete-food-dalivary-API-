# Demo payment migration

`001_demo_payments.sql` adds an append-only ledger for simulated bKash, Nagad, and card payments. It has a unique key on `order_id`, so an order can have at most one successful demo payment. It does not alter or backfill existing orders.

Apply this migration to a local development database only after inspecting its existing schema and confirming that the `orders` table is present. Review the SQL before execution. The migration uses `CREATE TABLE IF NOT EXISTS` and does not alter or backfill existing orders. Do not run the destructive root `backend/database.sql` against an existing database; it begins by dropping the database.

Demo payment amounts are calculated by the API from current database food prices and the stored delivery fee. COD orders keep their existing order flow. The migration does not create any payment or business records.
