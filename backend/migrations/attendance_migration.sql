-- ============================================================
-- Selfie Attendance System - Database Migration
-- Run: mysql -u root -proot hr_payroll < migrations/attendance_migration.sql
-- ============================================================

-- 1. Office Locations table
CREATE TABLE IF NOT EXISTS office_locations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_name VARCHAR(100) NOT NULL,
  latitude DECIMAL(10,8) NOT NULL,
  longitude DECIMAL(11,8) NOT NULL,
  radius_meters INT NOT NULL DEFAULT 500,
  check_in_cutoff TIME DEFAULT '09:30:00',
  check_out_cutoff TIME DEFAULT '18:00:00',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Attendance Logs table (with work_mode for WFH/Field/Office support)
CREATE TABLE IF NOT EXISTS attendance_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id INT NOT NULL,
  office_location_id INT,
  type ENUM('check_in','check_out') NOT NULL DEFAULT 'check_in',
  work_mode ENUM('office','wfh','field') NOT NULL DEFAULT 'office',
  selfie_path VARCHAR(255),
  latitude DECIMAL(10,8) NOT NULL,
  longitude DECIMAL(11,8) NOT NULL,
  distance_from_office DECIMAL(10,2),
  is_within_geofence BOOLEAN DEFAULT TRUE,
  is_late BOOLEAN DEFAULT FALSE,
  is_early_departure BOOLEAN DEFAULT FALSE,
  ip_address VARCHAR(45),
  user_agent TEXT,
  marked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id),
  FOREIGN KEY (office_location_id) REFERENCES office_locations(id) ON DELETE SET NULL,
  INDEX idx_employee_date (employee_id, marked_at)
);

-- 3. Attendance Corrections table
CREATE TABLE IF NOT EXISTS attendance_corrections (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id INT NOT NULL,
  attendance_date DATE NOT NULL,
  attendance_type ENUM('check_in','check_out') NOT NULL,
  reason TEXT NOT NULL,
  status ENUM('pending','approved','rejected') DEFAULT 'pending',
  reviewed_by INT NULL,
  reviewed_at TIMESTAMP NULL,
  review_note TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id),
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
);

-- 4. Default Head Office location (New Delhi)
INSERT IGNORE INTO office_locations (id, branch_name, latitude, longitude, radius_meters)
VALUES (1, 'Head Office', 28.6139, 77.2090, 500);

-- 5. Add work_mode column if attendance_logs table already existed without it
-- (Safe to run even if column already exists due to IF NOT EXISTS logic)
-- Note: MySQL does not support IF NOT EXISTS for ALTER TABLE ADD COLUMN natively
-- so this uses a stored procedure approach:
DROP PROCEDURE IF EXISTS add_work_mode_column;
DELIMITER //
CREATE PROCEDURE add_work_mode_column()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_logs'
    AND COLUMN_NAME = 'work_mode'
  ) THEN
    ALTER TABLE attendance_logs
    ADD COLUMN work_mode ENUM('office','wfh','field') NOT NULL DEFAULT 'office'
    AFTER type;
  END IF;
END //
DELIMITER ;
CALL add_work_mode_column();
DROP PROCEDURE IF EXISTS add_work_mode_column;

SELECT 'Migration completed successfully!' AS status;
