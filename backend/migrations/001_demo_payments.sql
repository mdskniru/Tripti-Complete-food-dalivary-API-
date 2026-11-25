-- Backward-compatible, idempotent migration. Run manually against a development
-- database first. This creates a ledger for simulated payments only.
CREATE TABLE IF NOT EXISTS demo_payments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  payment_method VARCHAR(20) NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  status ENUM('succeeded') NOT NULL DEFAULT 'succeeded',
  transaction_id VARCHAR(40) NOT NULL,
  idempotency_key VARCHAR(64) NULL DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_demo_payments_order (order_id),
  UNIQUE KEY uniq_demo_payments_transaction (transaction_id),
  UNIQUE KEY uniq_demo_payments_idempotency (idempotency_key),
  KEY idx_demo_payments_created (created_at),
  CONSTRAINT fk_demo_payments_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
