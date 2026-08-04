USE hr_payroll;

-- Insert departments
INSERT INTO departments (name, description) VALUES
  ('Engineering', 'Software development and technical operations'),
  ('Human Resources', 'People operations and talent management'),
  ('Finance', 'Financial planning and accounting'),
  ('Marketing', 'Brand and growth marketing'),
  ('Operations', 'Business operations and logistics'),
  ('Sales', 'Revenue generation and client relations'),
  ('Legal', 'Legal and compliance')
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- Insert salary grades
INSERT INTO salary_grades (grade, min_salary, max_salary, description) VALUES
  ('G1', 25000.00, 40000.00, 'Entry Level'),
  ('G2', 40000.00, 60000.00, 'Junior'),
  ('G3', 60000.00, 90000.00, 'Mid-Level'),
  ('G4', 90000.00, 130000.00, 'Senior'),
  ('G5', 130000.00, 180000.00, 'Lead'),
  ('G6', 180000.00, 250000.00, 'Manager'),
  ('G7', 250000.00, 500000.00, 'Director / VP')
ON DUPLICATE KEY UPDATE grade=VALUES(grade);

-- Insert default admin user (password: Admin@123)
-- bcrypt hash of 'Admin@123' with 12 rounds
INSERT INTO users (username, email, password_hash, role) VALUES
  ('admin', 'admin@hrpayroll.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj0oA1V0Vu3a', 'admin')
ON DUPLICATE KEY UPDATE username=VALUES(username);

-- Insert HR Manager user (password: HRManager@123)
INSERT INTO users (username, email, password_hash, role) VALUES
  ('hr_manager', 'hr@hrpayroll.com', '$2a$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'hr_manager')
ON DUPLICATE KEY UPDATE username=VALUES(username);
