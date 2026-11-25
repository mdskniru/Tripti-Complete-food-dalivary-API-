-- Add nullable operational fields without inventing existing inventory or timestamps.
SET @schema_name = DATABASE();

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'foods' AND COLUMN_NAME = 'stock_quantity') = 0,
  'ALTER TABLE foods ADD COLUMN stock_quantity INT UNSIGNED NULL DEFAULT NULL AFTER available',
  'SELECT 1'
);
PREPARE tripti_stmt FROM @ddl;
EXECUTE tripti_stmt;
DEALLOCATE PREPARE tripti_stmt;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'picked_up_at') = 0,
  'ALTER TABLE orders ADD COLUMN picked_up_at DATETIME NULL DEFAULT NULL AFTER updated_at',
  'SELECT 1'
);
PREPARE tripti_stmt FROM @ddl;
EXECUTE tripti_stmt;
DEALLOCATE PREPARE tripti_stmt;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @schema_name AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'delivered_at') = 0,
  'ALTER TABLE orders ADD COLUMN delivered_at DATETIME NULL DEFAULT NULL AFTER picked_up_at',
  'SELECT 1'
);
PREPARE tripti_stmt FROM @ddl;
EXECUTE tripti_stmt;
DEALLOCATE PREPARE tripti_stmt;

CREATE TABLE IF NOT EXISTS rider_commissions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id INT UNSIGNED NOT NULL,
  rider_id INT UNSIGNED NOT NULL,
  amount DECIMAL(10,2) NOT NULL DEFAULT 50.00,
  status ENUM('earned') NOT NULL DEFAULT 'earned',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_rider_commission_order (order_id),
  KEY idx_rider_commissions_rider_date (rider_id, created_at),
  CONSTRAINT fk_rider_commissions_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_rider_commissions_rider FOREIGN KEY (rider_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
