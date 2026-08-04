-- ============================================================
-- Multi-Tenant SaaS Migration
-- Converts single-tenant HR Payroll to multi-tenant SaaS
-- Run: Get-Content migrations/multitenant_migration.sql | mysql -u root -p hr_payroll
-- ============================================================

USE hr_payroll;

-- ============================================================
-- 1. CREATE companies TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS companies (
  company_id VARCHAR(36) NOT NULL,
  company_name VARCHAR(150) NOT NULL,
  company_logo VARCHAR(255) NULL,
  company_address TEXT NULL,
  subdomain VARCHAR(100) NULL UNIQUE,
  subscription_plan ENUM('Trial','Basic','Pro','Enterprise') NOT NULL DEFAULT 'Trial',
  subscription_status ENUM('Active','Trial','Suspended') NOT NULL DEFAULT 'Trial',
  trial_ends_at TIMESTAMP NULL,
  max_employees INT NOT NULL DEFAULT 10,
  setup_complete BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (company_id),
  INDEX idx_subdomain (subdomain),
  INDEX idx_status (subscription_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 2. CREATE super_admins TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS super_admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  last_login TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 3. INSERT DEFAULT COMPANY (migrate existing data)
-- ============================================================
INSERT IGNORE INTO companies (company_id, company_name, company_address, subscription_plan, subscription_status, max_employees, setup_complete)
VALUES ('00000000-0000-0000-0000-000000000001', 'Demo Company', 'Demo Address', 'Enterprise', 'Active', 9999, TRUE);

-- ============================================================
-- 4. ADD company_id TO users TABLE
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_users;
DELIMITER $$
CREATE PROCEDURE add_company_id_users()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='users' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE users ADD COLUMN company_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL AFTER employee_id;
    ALTER TABLE users ADD INDEX idx_company (company_id);
  END IF;
END$$
DELIMITER ;
CALL add_company_id_users();
DROP PROCEDURE IF EXISTS add_company_id_users;

-- Update existing users to belong to default company
UPDATE users SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;

-- ============================================================
-- 5. ADD company_id TO departments TABLE
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_departments;
DELIMITER $$
CREATE PROCEDURE add_company_id_departments()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='departments' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE departments DROP INDEX name;
    ALTER TABLE departments ADD COLUMN company_id VARCHAR(36) NULL AFTER description;
    ALTER TABLE departments ADD INDEX idx_company (company_id);
    ALTER TABLE departments ADD UNIQUE INDEX idx_company_name (company_id, name);
  END IF;
END$$
DELIMITER ;
CALL add_company_id_departments();
DROP PROCEDURE IF EXISTS add_company_id_departments;

UPDATE departments SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;

-- ============================================================
-- 6. ADD company_id TO salary_grades TABLE
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_salary_grades;
DELIMITER $$
CREATE PROCEDURE add_company_id_salary_grades()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='salary_grades' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE salary_grades ADD COLUMN company_id VARCHAR(36) NULL AFTER description;
    ALTER TABLE salary_grades ADD INDEX idx_company (company_id);
  END IF;
END$$
DELIMITER ;
CALL add_company_id_salary_grades();
DROP PROCEDURE IF EXISTS add_company_id_salary_grades;

UPDATE salary_grades SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;

-- ============================================================
-- 7. ADD company_id TO employees TABLE
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_employees;
DELIMITER $$
CREATE PROCEDURE add_company_id_employees()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='employees' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE employees ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
    ALTER TABLE employees ADD INDEX idx_company (company_id);
    ALTER TABLE employees ADD INDEX idx_company_id_composite (company_id, id);
  END IF;
END$$
DELIMITER ;
CALL add_company_id_employees();
DROP PROCEDURE IF EXISTS add_company_id_employees;

UPDATE employees SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;

-- ============================================================
-- 8. ADD company_id TO audit_logs TABLE
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_audit;
DELIMITER $$
CREATE PROCEDURE add_company_id_audit()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='audit_logs' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE audit_logs ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
    ALTER TABLE audit_logs ADD INDEX idx_company (company_id);
  END IF;
END$$
DELIMITER ;
CALL add_company_id_audit();
DROP PROCEDURE IF EXISTS add_company_id_audit;

UPDATE audit_logs SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;

-- ============================================================
-- 9. ADD company_id TO refresh_tokens TABLE
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_refresh_tokens;
DELIMITER $$
CREATE PROCEDURE add_company_id_refresh_tokens()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='refresh_tokens' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE refresh_tokens ADD COLUMN company_id VARCHAR(36) NULL AFTER user_id;
    ALTER TABLE refresh_tokens ADD INDEX idx_company (company_id);
  END IF;
END$$
DELIMITER ;
CALL add_company_id_refresh_tokens();
DROP PROCEDURE IF EXISTS add_company_id_refresh_tokens;

UPDATE refresh_tokens SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;

-- ============================================================
-- 10. ADD company_id TO attendance TABLE (if exists)
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_attendance;
DELIMITER $$
CREATE PROCEDURE add_company_id_attendance()
BEGIN
  IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='attendance') THEN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='attendance' AND COLUMN_NAME='company_id') THEN
      ALTER TABLE attendance ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
      ALTER TABLE attendance ADD INDEX idx_company (company_id);
      ALTER TABLE attendance ADD INDEX idx_company_date (company_id, check_in_time);
      UPDATE attendance SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
    END IF;
  END IF;
END$$
DELIMITER ;
CALL add_company_id_attendance();
DROP PROCEDURE IF EXISTS add_company_id_attendance;

-- ============================================================
-- 11. ADD company_id TO attendance_corrections TABLE (if exists)
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_corrections;
DELIMITER $$
CREATE PROCEDURE add_company_id_corrections()
BEGIN
  IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='attendance_corrections') THEN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='attendance_corrections' AND COLUMN_NAME='company_id') THEN
      ALTER TABLE attendance_corrections ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
      ALTER TABLE attendance_corrections ADD INDEX idx_company (company_id);
      UPDATE attendance_corrections SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
    END IF;
  END IF;
END$$
DELIMITER ;
CALL add_company_id_corrections();
DROP PROCEDURE IF EXISTS add_company_id_corrections;

-- ============================================================
-- 12. ADD company_id TO payroll_runs TABLE (if exists)
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_payroll_runs;
DELIMITER $$
CREATE PROCEDURE add_company_id_payroll_runs()
BEGIN
  IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='payroll_runs') THEN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='payroll_runs' AND COLUMN_NAME='company_id') THEN
      ALTER TABLE payroll_runs ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
      ALTER TABLE payroll_runs ADD INDEX idx_company (company_id);
      UPDATE payroll_runs SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
    END IF;
  END IF;
END$$
DELIMITER ;
CALL add_company_id_payroll_runs();
DROP PROCEDURE IF EXISTS add_company_id_payroll_runs;

-- ============================================================
-- 13. ADD company_id TO payroll_records TABLE (if exists)
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_payroll_records;
DELIMITER $$
CREATE PROCEDURE add_company_id_payroll_records()
BEGIN
  IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='payroll_records') THEN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='payroll_records' AND COLUMN_NAME='company_id') THEN
      ALTER TABLE payroll_records ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
      ALTER TABLE payroll_records ADD INDEX idx_company (company_id);
      UPDATE payroll_records SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
    END IF;
  END IF;
END$$
DELIMITER ;
CALL add_company_id_payroll_records();
DROP PROCEDURE IF EXISTS add_company_id_payroll_records;

-- ============================================================
-- 14. ADD company_id TO salary_structures TABLE (if exists)
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_salary_structures;
DELIMITER $$
CREATE PROCEDURE add_company_id_salary_structures()
BEGIN
  IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='salary_structures') THEN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='salary_structures' AND COLUMN_NAME='company_id') THEN
      ALTER TABLE salary_structures ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
      ALTER TABLE salary_structures ADD INDEX idx_company (company_id);
      UPDATE salary_structures SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
    END IF;
  END IF;
END$$
DELIMITER ;
CALL add_company_id_salary_structures();
DROP PROCEDURE IF EXISTS add_company_id_salary_structures;

-- ============================================================
-- 15. ADD company_id TO leaves TABLE (if exists)
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_leaves;
DELIMITER $$
CREATE PROCEDURE add_company_id_leaves()
BEGIN
  IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='leaves') THEN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='leaves' AND COLUMN_NAME='company_id') THEN
      ALTER TABLE leaves ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
      ALTER TABLE leaves ADD INDEX idx_company (company_id);
      UPDATE leaves SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
    END IF;
  END IF;
END$$
DELIMITER ;
CALL add_company_id_leaves();
DROP PROCEDURE IF EXISTS add_company_id_leaves;

-- ============================================================
-- 16. ADD company_id TO leave_balances TABLE (if exists)
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_leave_balances;
DELIMITER $$
CREATE PROCEDURE add_company_id_leave_balances()
BEGIN
  IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='leave_balances') THEN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='leave_balances' AND COLUMN_NAME='company_id') THEN
      ALTER TABLE leave_balances ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
      ALTER TABLE leave_balances ADD INDEX idx_company (company_id);
      UPDATE leave_balances SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
    END IF;
  END IF;
END$$
DELIMITER ;
CALL add_company_id_leave_balances();
DROP PROCEDURE IF EXISTS add_company_id_leave_balances;

-- ============================================================
-- 17. ADD company_id TO leave_types TABLE (if exists)
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_leave_types;
DELIMITER $$
CREATE PROCEDURE add_company_id_leave_types()
BEGIN
  IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='leave_types') THEN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='leave_types' AND COLUMN_NAME='company_id') THEN
      ALTER TABLE leave_types ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
      ALTER TABLE leave_types ADD INDEX idx_company (company_id);
      UPDATE leave_types SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
    END IF;
  END IF;
END$$
DELIMITER ;
CALL add_company_id_leave_types();
DROP PROCEDURE IF EXISTS add_company_id_leave_types;

-- ============================================================
-- 18. ADD company_id TO office_locations TABLE (if exists)
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_offices;
DELIMITER $$
CREATE PROCEDURE add_company_id_offices()
BEGIN
  IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='office_locations') THEN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='office_locations' AND COLUMN_NAME='company_id') THEN
      ALTER TABLE office_locations ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
      ALTER TABLE office_locations ADD INDEX idx_company (company_id);
      UPDATE office_locations SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
    END IF;
  END IF;
END$$
DELIMITER ;
CALL add_company_id_offices();
DROP PROCEDURE IF EXISTS add_company_id_offices;

-- ============================================================
-- 19. ADD company_id TO holidays TABLE (if exists)
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_holidays;
DELIMITER $$
CREATE PROCEDURE add_company_id_holidays()
BEGIN
  IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='holidays') THEN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='holidays' AND COLUMN_NAME='company_id') THEN
      ALTER TABLE holidays ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
      ALTER TABLE holidays ADD INDEX idx_company (company_id);
      UPDATE holidays SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
    END IF;
  END IF;
END$$
DELIMITER ;
CALL add_company_id_holidays();
DROP PROCEDURE IF EXISTS add_company_id_holidays;

-- ============================================================
-- 20. ADD company_id TO professional_tax_slabs TABLE (if exists)
-- ============================================================
DROP PROCEDURE IF EXISTS add_company_id_pt;
DELIMITER $$
CREATE PROCEDURE add_company_id_pt()
BEGIN
  IF EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='professional_tax_slabs') THEN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='professional_tax_slabs' AND COLUMN_NAME='company_id') THEN
      ALTER TABLE professional_tax_slabs ADD COLUMN company_id VARCHAR(36) NULL AFTER id;
      ALTER TABLE professional_tax_slabs ADD INDEX idx_company (company_id);
      UPDATE professional_tax_slabs SET company_id = '00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
    END IF;
  END IF;
END$$
DELIMITER ;
CALL add_company_id_pt();
DROP PROCEDURE IF EXISTS add_company_id_pt;

-- ============================================================
-- 21. Insert Default Super Admin
-- Password: SuperAdmin@123 (bcrypt hash below - change in production!)
-- To generate: node -e "const b=require('bcryptjs'); b.hash('SuperAdmin@123',12).then(console.log)"
-- ============================================================
INSERT IGNORE INTO super_admins (username, email, password_hash, is_active)
VALUES ('superadmin', 'superadmin@hrpayroll.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj0oA1V0Vu3a', TRUE);

-- ============================================================
-- 22. Verification Queries
-- ============================================================
SELECT 'Migration complete!' as status;
SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA='hr_payroll' AND COLUMN_NAME='company_id'
ORDER BY TABLE_NAME;

SELECT 'Companies:' as info, COUNT(*) as count FROM companies;
SELECT 'Super Admins:' as info, COUNT(*) as count FROM super_admins;
SELECT 'Users with company_id:' as info, COUNT(*) as count FROM users WHERE company_id IS NOT NULL;
SELECT 'Employees with company_id:' as info, COUNT(*) as count FROM employees WHERE company_id IS NOT NULL;
