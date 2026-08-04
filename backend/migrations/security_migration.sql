-- Security Layer Migration (MySQL 8 compatible)
-- Run: Get-Content security_migration.sql | mysql -u root -p hr_payroll
USE hr_payroll;

-- Procedure to add column if it doesn't exist
DROP PROCEDURE IF EXISTS add_col;
DELIMITER $$
CREATE PROCEDURE add_col(
  tbl VARCHAR(64), col VARCHAR(64), def TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = tbl AND column_name = col
  ) THEN
    SET @sql = CONCAT('ALTER TABLE `', tbl, '` ADD COLUMN `', col, '` ', def);
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$
DELIMITER ;

-- Add security columns to users
CALL add_col('users','failed_login_attempts','INT DEFAULT 0');
CALL add_col('users','locked_until','TIMESTAMP NULL DEFAULT NULL');
CALL add_col('users','refresh_token_hash','VARCHAR(255) NULL');
CALL add_col('users','twofa_enabled','BOOLEAN DEFAULT FALSE');
CALL add_col('users','otp_code','VARCHAR(10) NULL');
CALL add_col('users','otp_expires_at','TIMESTAMP NULL DEFAULT NULL');
CALL add_col('users','otp_attempts','INT DEFAULT 0');
CALL add_col('users','otp_locked_until','TIMESTAMP NULL DEFAULT NULL');
CALL add_col('users','department_id','INT NULL');

DROP PROCEDURE IF EXISTS add_col;

-- Widen audit_logs action ENUM
ALTER TABLE audit_logs MODIFY COLUMN action ENUM(
  'CREATE','UPDATE','DELETE','RESTORE',
  'LOGIN','LOGOUT','LOGIN_FAILED','2FA_SENT','2FA_VERIFIED','2FA_FAILED',
  'PASSWORD_CHANGE','ACCOUNT_LOCKED','PAYROLL_RUN','REPORT_DOWNLOAD','BACKUP_CREATED'
) NOT NULL;

-- Refresh tokens table
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_token_hash (token_hash),
  INDEX idx_user_id (user_id),
  INDEX idx_expires (expires_at)
);

-- Extend field lengths for AES-256 encrypted output
ALTER TABLE employees
  MODIFY COLUMN bank_account_number VARCHAR(500) NULL,
  MODIFY COLUMN pan_number VARCHAR(500) NULL;

SELECT 'Security migration completed successfully!' AS result;
