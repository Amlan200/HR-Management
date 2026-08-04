-- Leave management migration - adds missing columns using conditional procedure
DROP PROCEDURE IF EXISTS add_col_if_missing;

DELIMITER //
CREATE PROCEDURE add_col_if_missing()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='leave_types' AND COLUMN_NAME='accrual_per_month') THEN
    ALTER TABLE leave_types ADD COLUMN accrual_per_month DECIMAL(6,4) DEFAULT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='leave_types' AND COLUMN_NAME='is_carry_forward') THEN
    ALTER TABLE leave_types ADD COLUMN is_carry_forward BOOLEAN DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='leave_types' AND COLUMN_NAME='requires_document') THEN
    ALTER TABLE leave_types ADD COLUMN requires_document BOOLEAN DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='leave_types' AND COLUMN_NAME='is_lop') THEN
    ALTER TABLE leave_types ADD COLUMN is_lop BOOLEAN DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='leave_types' AND COLUMN_NAME='is_unlimited') THEN
    ALTER TABLE leave_types ADD COLUMN is_unlimited BOOLEAN DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='leave_types' AND COLUMN_NAME='sandwich_rule') THEN
    ALTER TABLE leave_types ADD COLUMN sandwich_rule BOOLEAN DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='leave_types' AND COLUMN_NAME='gender_restricted') THEN
    ALTER TABLE leave_types ADD COLUMN gender_restricted ENUM('all','male','female') DEFAULT 'all';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='leave_types' AND COLUMN_NAME='is_active') THEN
    ALTER TABLE leave_types ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
  END IF;
END //
DELIMITER ;

CALL add_col_if_missing();
DROP PROCEDURE IF EXISTS add_col_if_missing;

-- Make days_per_year nullable
ALTER TABLE leave_types MODIFY COLUMN days_per_year DECIMAL(6,2) DEFAULT NULL;
ALTER TABLE leave_types MODIFY COLUMN max_carry_forward INT DEFAULT 0;

-- Update existing records to set is_active=TRUE
UPDATE leave_types SET is_active = TRUE WHERE is_active IS NULL;

-- Seed leave types
INSERT IGNORE INTO leave_types (name, code, days_per_year, accrual_per_month, max_carry_forward, is_encashable, is_carry_forward, requires_document, is_lop, is_unlimited, sandwich_rule, gender_restricted, is_active)
VALUES
  ('Casual Leave',    'CL',  12,    NULL, 0,  FALSE, FALSE, FALSE, FALSE, FALSE, TRUE,  'all',    TRUE),
  ('Sick Leave',      'SL',  12,    NULL, 0,  FALSE, FALSE, TRUE,  FALSE, FALSE, FALSE, 'all',    TRUE),
  ('Earned Leave',    'EL',  NULL,  1.25, 30, TRUE,  TRUE,  FALSE, FALSE, FALSE, TRUE,  'all',    TRUE),
  ('Maternity Leave', 'ML',  182,   NULL, 0,  FALSE, FALSE, TRUE,  FALSE, FALSE, FALSE, 'female', TRUE),
  ('Paternity Leave', 'PL',  5,     NULL, 0,  FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'male',   TRUE),
  ('Loss of Pay',     'LOP', NULL,  NULL, 0,  FALSE, FALSE, FALSE, TRUE,  TRUE,  FALSE, 'all',    TRUE),
  ('Comp Off',        'CO',  NULL,  NULL, 0,  FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'all',    TRUE);

-- Seed holidays 2025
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

-- Seed 2025 leave balances for existing active employees
INSERT IGNORE INTO leave_balances (employee_id, leave_type_id, year, entitled_days, used_days, pending_days, carried_forward)
SELECT e.id, lt.id, 2025, COALESCE(lt.days_per_year, 0), 0, 0, 0
FROM employees e
CROSS JOIN leave_types lt
WHERE e.deleted_at IS NULL AND lt.is_active = TRUE;
