// Table creation queries in foreign-key dependency order (no .sql files used).

const CREATE_TABLES = [
  `CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'pickup_staff', 'shipment_staff', 'delivery_staff', 'payment_staff', 'client') NOT NULL DEFAULT 'client',
    contact_number VARCHAR(20) NOT NULL,
    privacy_consent TINYINT(1) NOT NULL DEFAULT 1,
    theme_mode ENUM('light', 'dark', 'system') NOT NULL DEFAULT 'system',
    theme_accent ENUM('blue', 'green', 'purple', 'orange') NOT NULL DEFAULT 'blue',
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATE NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS recipients (
    recipient_id INT AUTO_INCREMENT PRIMARY KEY,
    sender_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    address VARCHAR(200) NOT NULL,
    province VARCHAR(80) NOT NULL,
    contact_number VARCHAR(20) NOT NULL,
    CONSTRAINT fk_recipients_sender FOREIGN KEY (sender_id) REFERENCES users(user_id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS batches (
    batch_id INT AUTO_INCREMENT PRIMARY KEY,
    batch_code VARCHAR(30) NOT NULL UNIQUE,
    origin_country VARCHAR(60) NOT NULL,
    destination ENUM('Manila', 'Cebu', 'Davao') NOT NULL,
    container_number VARCHAR(20) NULL,
    cutoff_date DATE NOT NULL,
    departure_date DATE NOT NULL,
    eta DATE NOT NULL,
    max_boxes INT NOT NULL,
    status ENUM('open', 'closed', 'in transit', 'customs', 'completed') NOT NULL DEFAULT 'open',
    created_at DATE NOT NULL,
    CONSTRAINT chk_batches_max_boxes CHECK (max_boxes BETWEEN 1 AND 500),
    CONSTRAINT chk_batches_dates CHECK (cutoff_date <= departure_date AND eta > departure_date)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS bookings (
    booking_id INT AUTO_INCREMENT PRIMARY KEY,
    sender_id INT NOT NULL,
    pickup_date DATE NOT NULL,
    pickup_address VARCHAR(200) NOT NULL,
    total_amount DECIMAL(10, 2) NOT NULL,
    payment_status ENUM('unpaid', 'partially paid', 'fully paid') NOT NULL DEFAULT 'unpaid',
    created_at DATE NOT NULL,
    CONSTRAINT chk_bookings_total CHECK (total_amount > 0),
    CONSTRAINT fk_bookings_sender FOREIGN KEY (sender_id) REFERENCES users(user_id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS boxes (
    box_id INT AUTO_INCREMENT PRIMARY KEY,
    tracking_number VARCHAR(25) NOT NULL UNIQUE,
    booking_id INT NOT NULL,
    recipient_id INT NOT NULL,
    size ENUM('Mini', 'Regular', 'Mega') NOT NULL,
    declared_contents VARCHAR(200) NOT NULL,
    status ENUM('booked', 'picked up', 'in transit', 'customs', 'out for delivery', 'delivered') NOT NULL DEFAULT 'booked',
    batch_id INT NULL,
    created_at DATE NOT NULL,
    CONSTRAINT fk_boxes_booking FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE,
    CONSTRAINT fk_boxes_recipient FOREIGN KEY (recipient_id) REFERENCES recipients(recipient_id),
    CONSTRAINT fk_boxes_batch FOREIGN KEY (batch_id) REFERENCES batches(batch_id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id INT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    method ENUM('GCash', 'bank transfer', 'cash') NOT NULL,
    reference_number VARCHAR(30) NOT NULL,
    status ENUM('pending', 'verified', 'rejected') NOT NULL DEFAULT 'pending',
    verified_by INT NULL,
    verified_at DATE NULL,
    rejection_reason VARCHAR(255) NULL,
    payment_date DATE NOT NULL,
    UNIQUE KEY uq_payments_method_ref (method, reference_number),
    CONSTRAINT chk_payments_amount CHECK (amount > 0),
    CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE,
    CONSTRAINT fk_payments_verifier FOREIGN KEY (verified_by) REFERENCES users(user_id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS activity_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    box_id INT NULL,
    batch_id INT NULL,
    action VARCHAR(50) NOT NULL,
    old_status VARCHAR(40) NULL,
    new_status VARCHAR(40) NULL,
    old_batch VARCHAR(30) NULL,
    new_batch VARCHAR(30) NULL,
    changed_by INT NOT NULL,
    changed_by_role VARCHAR(30) NOT NULL,
    remarks VARCHAR(255) NOT NULL DEFAULT '',
    timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_logs_box FOREIGN KEY (box_id) REFERENCES boxes(box_id) ON DELETE SET NULL,
    CONSTRAINT fk_logs_batch FOREIGN KEY (batch_id) REFERENCES batches(batch_id) ON DELETE SET NULL,
    CONSTRAINT fk_logs_user FOREIGN KEY (changed_by) REFERENCES users(user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS undo_history (
    undo_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    action_type VARCHAR(50) NOT NULL,
    label VARCHAR(180) NOT NULL,
    payload_json MEDIUMTEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_undo_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS seed_meta (
    meta_key VARCHAR(50) PRIMARY KEY,
    meta_value VARCHAR(255) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS app_settings (
    setting_id TINYINT PRIMARY KEY,
    company_name VARCHAR(120) NOT NULL DEFAULT 'PadalaPauwi Cargo',
    support_hotline VARCHAR(40) NOT NULL DEFAULT '+63 2 8555 0199',
    rate_mini DECIMAL(10, 2) NOT NULL DEFAULT 2800.00,
    rate_regular DECIMAL(10, 2) NOT NULL DEFAULT 4500.00,
    rate_mega DECIMAL(10, 2) NOT NULL DEFAULT 6200.00,
    default_max_boxes INT NOT NULL DEFAULT 200,
    auto_close_full_batch TINYINT(1) NOT NULL DEFAULT 1,
    require_payment_verification TINYINT(1) NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

const DROP_TABLES = [
  "DROP TABLE IF EXISTS app_settings",
  "DROP TABLE IF EXISTS seed_meta",
  "DROP TABLE IF EXISTS undo_history",
  "DROP TABLE IF EXISTS activity_logs",
  "DROP TABLE IF EXISTS payments",
  "DROP TABLE IF EXISTS boxes",
  "DROP TABLE IF EXISTS bookings",
  "DROP TABLE IF EXISTS batches",
  "DROP TABLE IF EXISTS recipients",
  "DROP TABLE IF EXISTS users",
];

module.exports = {
  CREATE_TABLES,
  DROP_TABLES,
};
