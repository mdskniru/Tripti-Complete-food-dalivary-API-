-- TRIPTI schema for a deliberately initialized MySQL-compatible database.
--
-- This file only creates missing tables (CREATE TABLE IF NOT EXISTS) and
-- never drops data. It does not create or switch databases; run it after
-- creating/selecting the database named "tripti".
--
-- This file only creates missing tables. It does not drop tables, upgrade
-- existing columns, or create demo customer/order records. It adds the
-- requested admin account only if its email is not already in use.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    role ENUM('customer', 'restaurant', 'rider') NOT NULL DEFAULT 'customer',
    custom_id VARCHAR(50) NULL DEFAULT NULL,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NOT NULL DEFAULT '',
    address VARCHAR(255) NOT NULL DEFAULT '',
    restaurant_name VARCHAR(150) NOT NULL DEFAULT '',
    logo LONGTEXT NULL,
    is_open TINYINT(1) NOT NULL DEFAULT 0,
    vehicle_type VARCHAR(40) NOT NULL DEFAULT '',
    firebase_uid VARCHAR(128) NULL DEFAULT NULL,
    photo_url VARCHAR(500) NULL DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uniq_users_email (email),
    UNIQUE KEY uniq_users_firebase_uid (firebase_uid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admins (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uniq_admins_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS account_emails (
    email VARCHAR(190) NOT NULL,
    PRIMARY KEY (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS email_signup_verifications (
    email VARCHAR(190) NOT NULL,
    otp_hash VARCHAR(255) NULL,
    expires_at DATETIME NULL,
    attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
    verification_token_hash CHAR(64) NULL,
    verification_expires_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (email),
    KEY idx_signup_otp_expiration (expires_at),
    KEY idx_signup_verification_expiration (verification_expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS customer (
    Customer_Id VARCHAR(50) NOT NULL,
    user_id INT UNSIGNED NULL DEFAULT NULL,
    Customer_Name VARCHAR(120) NOT NULL,
    Customer_Email VARCHAR(190) NOT NULL,
    Customer_Phone VARCHAR(30) NOT NULL,
    Customer_Password VARCHAR(255) NOT NULL,
    Customer_Address VARCHAR(255) NOT NULL DEFAULT '',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (Customer_Id),
    UNIQUE KEY uniq_customer_email (Customer_Email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS restaurant (
    Restaurant_Id VARCHAR(50) NOT NULL,
    user_id INT UNSIGNED NULL DEFAULT NULL,
    Restaurant_Owner VARCHAR(120) NOT NULL,
    Restaurant_Name VARCHAR(150) NOT NULL,
    Restaurant_Email VARCHAR(190) NOT NULL,
    Restaurant_Phone VARCHAR(30) NOT NULL,
    Restaurant_Password VARCHAR(255) NOT NULL,
    Restaurant_Address VARCHAR(255) NOT NULL DEFAULT '',
    logo LONGTEXT NULL,
    is_open TINYINT(1) NOT NULL DEFAULT 1,
    status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (Restaurant_Id),
    UNIQUE KEY uniq_restaurant_email (Restaurant_Email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS rider (
    Rider_Id VARCHAR(50) NOT NULL,
    user_id INT UNSIGNED NULL DEFAULT NULL,
    Rider_Name VARCHAR(120) NOT NULL,
    Rider_Email VARCHAR(190) NOT NULL,
    Rider_Phone VARCHAR(30) NOT NULL,
    Rider_Password VARCHAR(255) NOT NULL DEFAULT '',
    vehicle_type VARCHAR(40) NOT NULL DEFAULT 'Bike',
    status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (Rider_Id),
    UNIQUE KEY uniq_rider_email (Rider_Email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS foods (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    restaurant_id INT UNSIGNED NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    category VARCHAR(40) NOT NULL,
    image LONGTEXT NOT NULL,
    available TINYINT(1) NOT NULL DEFAULT 1,
    stock_quantity INT UNSIGNED NULL DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_foods_restaurant (restaurant_id),
    CONSTRAINT fk_foods_restaurant FOREIGN KEY (restaurant_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS orders (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(20) NOT NULL,
    customer_id INT UNSIGNED NOT NULL,
    restaurant_id INT UNSIGNED NOT NULL,
    rider_id INT UNSIGNED NULL,
    customer_name VARCHAR(120) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    address VARCHAR(255) NOT NULL,
    note VARCHAR(500) NOT NULL DEFAULT '',
    subtotal DECIMAL(10, 2) NOT NULL DEFAULT 0,
    delivery_fee DECIMAL(10, 2) NOT NULL DEFAULT 50,
    total DECIMAL(10, 2) NOT NULL DEFAULT 0,
    payment VARCHAR(20) NOT NULL DEFAULT 'COD',
    status VARCHAR(30) NOT NULL DEFAULT 'Placed',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    picked_up_at DATETIME NULL DEFAULT NULL,
    delivered_at DATETIME NULL DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uniq_orders_code (code),
    KEY idx_orders_customer (customer_id),
    KEY idx_orders_restaurant (restaurant_id),
    KEY idx_orders_rider (rider_id),
    CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_orders_restaurant FOREIGN KEY (restaurant_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_orders_rider FOREIGN KEY (rider_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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

CREATE TABLE IF NOT EXISTS demo_payments (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id INT UNSIGNED NOT NULL,
    payment_method VARCHAR(20) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    status ENUM('succeeded') NOT NULL DEFAULT 'succeeded',
    transaction_id VARCHAR(40) NOT NULL,
    idempotency_key VARCHAR(64) NULL DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uniq_demo_payments_order (order_id),
    UNIQUE KEY uniq_demo_payments_transaction (transaction_id),
    UNIQUE KEY uniq_demo_payments_idempotency (idempotency_key),
    KEY idx_demo_payments_created (created_at),
    CONSTRAINT fk_demo_payments_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS order_items (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id INT UNSIGNED NOT NULL,
    food_id INT UNSIGNED NULL,
    name VARCHAR(150) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    qty INT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    KEY idx_items_order (order_id),
    CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
    CONSTRAINT fk_items_food FOREIGN KEY (food_id) REFERENCES foods (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS api_tokens (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT UNSIGNED NULL DEFAULT NULL,
    admin_id INT UNSIGNED NULL DEFAULT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uniq_tokens_hash (token_hash),
    KEY idx_tokens_user (user_id),
    KEY idx_tokens_admin (admin_id),
    CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_tokens_admin FOREIGN KEY (admin_id) REFERENCES admins (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Admin accounts belong in `admins`; `users.role` intentionally excludes admin.
-- This INSERT is idempotent and preserves any existing account using this email.
INSERT INTO admins (name, email, password_hash)
SELECT 'Admin', 'mdskniru@gmail.com', '$2y$10$nOON71JUMdhS.bkR9gYei.8lEKdxdJ4VZQ..Z6dVCYJUhinomNDxi'
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM admins WHERE email = 'mdskniru@gmail.com'
)
AND NOT EXISTS (
    SELECT 1 FROM account_emails WHERE email = 'mdskniru@gmail.com'
);

INSERT IGNORE INTO account_emails (email)
SELECT email FROM admins WHERE email = 'mdskniru@gmail.com';
