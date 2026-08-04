-- Phase 2: Add missing columns to holidays and fix any remaining issues

DROP PROCEDURE IF EXISTS leave_migrate2;
DELIMITER //
CREATE PROCEDURE leave_migrate2()
BEGIN
  -- holidays: add missing columns
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='holidays' AND COLUMN_NAME='holiday_type') THEN
    ALTER TABLE holidays ADD COLUMN holiday_type ENUM('national','regional','optional') DEFAULT 'national';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='holidays' AND COLUMN_NAME='year') THEN
    ALTER TABLE holidays ADD COLUMN year INT NOT NULL DEFAULT 2025;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='holidays' AND COLUMN_NAME='created_by') THEN
    ALTER TABLE holidays ADD COLUMN created_by INT DEFAULT NULL;
  END IF;
  -- holidays: add indexes if missing
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='holidays' AND INDEX_NAME='idx_year') THEN
    ALTER TABLE holidays ADD INDEX idx_year (year);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='holidays' AND INDEX_NAME='idx_date') THEN
    ALTER TABLE holidays ADD INDEX idx_date (holiday_date);
  END IF;
  -- leave_balances: ensure UNIQUE KEY exists
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='leave_balances' AND CONSTRAINT_NAME='uq_emp_type_year') THEN
    ALTER TABLE leave_balances ADD UNIQUE KEY uq_emp_type_year (employee_id, leave_type_id, year);
  END IF;
  -- leave_applications: add missing columns
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='leave_applications' AND COLUMN_NAME='sandwich_days_added') THEN
    ALTER TABLE leave_applications ADD COLUMN sandwich_days_added DECIMAL(4,2) DEFAULT 0;
  END IF;
END //
DELIMITER ;

CALL leave_migrate2();
DROP PROCEDURE IF EXISTS leave_migrate2;

-- Seed holidays 2025 (now holiday_type column exists)
INSERT IGNORE INTO holidays (holiday_date, name, holiday_type, year) VALUES
  ('2025-01-01','New Year Day',           'national', 2025),
  ('2025-01-26','Republic Day',           'national', 2025),
  ('2025-03-25','Holi',                   'national', 2025),
  ('2025-04-14','Dr. Ambedkar Jayanti',   'national', 2025),
  ('2025-08-15','Independence Day',       'national', 2025),
  ('2025-10-02','Gandhi Jayanti',         'national', 2025),
  ('2025-10-24','Dussehra',              'national', 2025),
  ('2025-11-12','Diwali',               'national', 2025),
  ('2025-12-25','Christmas',            'national', 2025);

-- Update year for existing holidays that may be missing it
UPDATE holidays SET year = YEAR(holiday_date) WHERE year = 2025 AND year IS NULL;
UPDATE holidays h SET h.year = YEAR(h.holiday_date) WHERE h.year = 0 OR h.year IS NULL;

-- Seed 2025 leave balances for existing active employees
INSERT IGNORE INTO leave_balances (employee_id, leave_type_id, year, entitled_days, used_days, pending_days, carried_forward)
SELECT e.id, lt.id, 2025, COALESCE(lt.days_per_year, 0), 0, 0, 0
FROM employees e
CROSS JOIN leave_types lt
WHERE e.deleted_at IS NULL AND lt.is_active = TRUE;
