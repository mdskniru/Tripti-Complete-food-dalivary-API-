# Demo payment migration

`001_demo_payments.sql` adds an append-only ledger for simulated bKash, Nagad, and card payments. It has a unique key on `order_id`, so an order can have at most one successful demo payment. It does not alter or backfill existing orders.

The fresh-database schema in `../deploy_schema.sql` already includes these features. For an older database, inspect and back up its schema first, then apply only the missing migration statements to the selected MySQL/TiDB database. `001_demo_payments.sql` creates an append-only ledger without altering or backfilling existing orders. `002_rider_commissions_inventory.sql` adds nullable inventory/timestamp fields and the commissions table. Do not run the destructive root `../database.sql` against an existing database; it begins by dropping the database.

Demo payment amounts are calculated by the API from current database food prices and the stored delivery fee. COD orders keep their existing order flow. The migration does not create any payment or business records.
