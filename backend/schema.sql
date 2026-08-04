-- HR Payroll System - Employee Management Schema
-- Run this file against your MySQL database to set up the schema

CREATE DATABASE IF NOT EXISTS hr_payroll CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE hr_payroll;

-- Departments lookup table
CREATE TABLE IF NOT EXISTS departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Salary grades lookup table
CREATE TABLE IF NOT EXISTS salary_grades (
  id INT AUTO_INCREMENT PRIMARY KEY,
  grade VARCHAR(20) NOT NULL UNIQUE,
  min_salary DECIMAL(12,2) NOT NULL,
  max_salary DECIMAL(12,2) NOT NULL,
  description VARCHAR(200),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Employees table (core)
CREATE TABLE IF NOT EXISTS employees (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id VARCHAR(20) NOT NULL UNIQUE,  -- e.g. EMP-2024-00001
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(20),
  address TEXT,
  department_id INT,
  designation VARCHAR(100),
  date_of_joining DATE NOT NULL,
  salary_grade_id INT,
  bank_account_number VARCHAR(50),
  pan_number VARCHAR(20),
  emergency_contact_name VARCHAR(150),
  emergency_contact_phone VARCHAR(20),
  emergency_contact_relationship VARCHAR(50),
  profile_photo VARCHAR(255),
  status ENUM('active', 'inactive', 'terminated') DEFAULT 'active',
  deleted_at TIMESTAMP NULL DEFAULT NULL,   -- soft delete
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
  FOREIGN KEY (salary_grade_id) REFERENCES salary_grades(id) ON DELETE SET NULL,
  INDEX idx_employee_id (employee_id),
  INDEX idx_deleted_at (deleted_at),
  INDEX idx_department (department_id),
  INDEX idx_status (status)
);

-- Users table (authentication)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'hr_manager', 'employee') NOT NULL DEFAULT 'employee',
  employee_id INT NULL,                    -- linked employee record
  is_active BOOLEAN DEFAULT TRUE,
  last_login TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE SET NULL
);

-- Audit logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  table_name VARCHAR(50) NOT NULL,
  record_id INT NOT NULL,
  action ENUM('CREATE', 'UPDATE', 'DELETE', 'RESTORE') NOT NULL,
  old_values JSON,
  new_values JSON,
  changed_fields JSON,
  performed_by_user_id INT,
  performed_by_username VARCHAR(100),
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_table_record (table_name, record_id),
  INDEX idx_performed_by (performed_by_user_id),
  INDEX idx_action (action),
  INDEX idx_created_at (created_at)
);

-- View for active employees
CREATE OR REPLACE VIEW active_employees AS
SELECT 
  e.*,
  d.name AS department_name,
  sg.grade AS salary_grade_name,
  sg.min_salary,
  sg.max_salary
FROM employees e
LEFT JOIN departments d ON e.department_id = d.id
LEFT JOIN salary_grades sg ON e.salary_grade_id = sg.id
WHERE e.deleted_at IS NULL;

-- View for archived (soft-deleted) employees  
CREATE OR REPLACE VIEW archived_employees AS
SELECT 
  e.*,
  d.name AS department_name,
  sg.grade AS salary_grade_name
FROM employees e
LEFT JOIN departments d ON e.department_id = d.id
LEFT JOIN salary_grades sg ON e.salary_grade_id = sg.id
WHERE e.deleted_at IS NOT NULL;
