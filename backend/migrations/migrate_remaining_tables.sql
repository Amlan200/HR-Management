-- Migrate remaining tables
USE hr_payroll;

DROP PROCEDURE IF EXISTS migrate_remaining;
DELIMITER $$
CREATE PROCEDURE migrate_remaining()
BEGIN
  DECLARE done INT DEFAULT 0;
  
  -- attendance_logs
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='attendance_logs' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE attendance_logs ADD COLUMN company_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;
    UPDATE attendance_logs SET company_id='00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
  END IF;

  -- leave_applications
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='leave_applications' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE leave_applications ADD COLUMN company_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;
    UPDATE leave_applications SET company_id='00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
  END IF;

  -- employee_leave_balances
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='employee_leave_balances' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE employee_leave_balances ADD COLUMN company_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;
    UPDATE employee_leave_balances SET company_id='00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
  END IF;

  -- leave_encashments
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='leave_encashments' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE leave_encashments ADD COLUMN company_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;
    UPDATE leave_encashments SET company_id='00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
  END IF;

  -- leave_notifications
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='leave_notifications' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE leave_notifications ADD COLUMN company_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;
    UPDATE leave_notifications SET company_id='00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
  END IF;

  -- comp_offs
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='comp_offs' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE comp_offs ADD COLUMN company_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;
    UPDATE comp_offs SET company_id='00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
  END IF;

  -- payslips
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='payslips' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE payslips ADD COLUMN company_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;
    UPDATE payslips SET company_id='00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
  END IF;

  -- payroll_approvals
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='payroll_approvals' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE payroll_approvals ADD COLUMN company_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;
    UPDATE payroll_approvals SET company_id='00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
  END IF;

  -- system_settings
  IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='hr_payroll' AND TABLE_NAME='system_settings' AND COLUMN_NAME='company_id') THEN
    ALTER TABLE system_settings ADD COLUMN company_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;
    UPDATE system_settings SET company_id='00000000-0000-0000-0000-000000000001' WHERE company_id IS NULL;
  END IF;

END$$
DELIMITER ;
CALL migrate_remaining();
DROP PROCEDURE IF EXISTS migrate_remaining;

SELECT 'All remaining tables migrated!' as status;
SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA='hr_payroll' AND COLUMN_NAME='company_id'
ORDER BY TABLE_NAME;
