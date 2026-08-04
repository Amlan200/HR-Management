/**
 * Payroll DB Migration Script
 * Run: node migrations/runPayrollMigration.js
 */
'use strict';
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function runMigration() {
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST     || 'localhost',
    user:     process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || 'root',
    database: process.env.DB_NAME     || 'hr_payroll',
  });

  console.log('✅ Connected to MySQL:', process.env.DB_NAME || 'hr_payroll');

  // ── salary_structures ────────────────────────────────────────────────────
  await conn.query(`
    CREATE TABLE IF NOT EXISTS salary_structures (
      id INT AUTO_INCREMENT PRIMARY KEY,
      employee_id INT NOT NULL,
      effective_from DATE NOT NULL,
      ctc_annual DECIMAL(12,2) NOT NULL,
      basic_pay_monthly DECIMAL(12,2) NOT NULL,
      hra_monthly DECIMAL(12,2) NOT NULL,
      conveyance_allowance DECIMAL(12,2) NOT NULL DEFAULT 1600,
      medical_allowance DECIMAL(12,2) NOT NULL DEFAULT 1250,
      special_allowance DECIMAL(12,2) NOT NULL DEFAULT 0,
      variable_pay_pct DECIMAL(5,2) NOT NULL DEFAULT 0,
      city_type ENUM('metro','non_metro') NOT NULL DEFAULT 'metro',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (employee_id) REFERENCES employees(id),
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_employee_active (employee_id, is_active),
      INDEX idx_effective (employee_id, effective_from)
    )
  `);
  console.log('  ✓ salary_structures');

  // ── payroll_runs ─────────────────────────────────────────────────────────
  await conn.query(`
    CREATE TABLE IF NOT EXISTS payroll_runs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      run_month VARCHAR(7) NOT NULL UNIQUE,
      status ENUM('draft','pending_approval','approved','disbursed') NOT NULL DEFAULT 'draft',
      total_employees INT DEFAULT 0,
      total_gross DECIMAL(15,2) DEFAULT 0,
      total_deductions DECIMAL(15,2) DEFAULT 0,
      total_net DECIMAL(15,2) DEFAULT 0,
      prepared_by INT,
      approved_by INT,
      approved_at TIMESTAMP NULL,
      disbursed_by INT,
      disbursed_at TIMESTAMP NULL,
      locked_at TIMESTAMP NULL,
      notes TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (prepared_by) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (disbursed_by) REFERENCES users(id) ON DELETE SET NULL
    )
  `);
  console.log('  ✓ payroll_runs');

  // ── payslips ─────────────────────────────────────────────────────────────
  await conn.query(`
    CREATE TABLE IF NOT EXISTS payslips (
      id INT AUTO_INCREMENT PRIMARY KEY,
      payroll_run_id INT NOT NULL,
      employee_id INT NOT NULL,
      salary_structure_id INT,
      working_days INT NOT NULL DEFAULT 26,
      present_days DECIMAL(5,2) NOT NULL DEFAULT 26,
      absent_days DECIMAL(5,2) NOT NULL DEFAULT 0,
      lop_days DECIMAL(5,2) NOT NULL DEFAULT 0,
      basic_pay DECIMAL(12,2) NOT NULL DEFAULT 0,
      hra DECIMAL(12,2) NOT NULL DEFAULT 0,
      conveyance_allowance DECIMAL(12,2) NOT NULL DEFAULT 0,
      medical_allowance DECIMAL(12,2) NOT NULL DEFAULT 0,
      special_allowance DECIMAL(12,2) NOT NULL DEFAULT 0,
      variable_pay DECIMAL(12,2) NOT NULL DEFAULT 0,
      gross_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
      lop_deduction DECIMAL(12,2) NOT NULL DEFAULT 0,
      epf_employee DECIMAL(12,2) NOT NULL DEFAULT 0,
      esi_employee DECIMAL(12,2) NOT NULL DEFAULT 0,
      professional_tax DECIMAL(12,2) NOT NULL DEFAULT 0,
      tds DECIMAL(12,2) NOT NULL DEFAULT 0,
      total_deductions DECIMAL(12,2) NOT NULL DEFAULT 0,
      net_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
      employer_epf DECIMAL(12,2) NOT NULL DEFAULT 0,
      employer_esi DECIMAL(12,2) NOT NULL DEFAULT 0,
      pdf_path VARCHAR(255),
      status ENUM('draft','finalized') NOT NULL DEFAULT 'draft',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_run_employee (payroll_run_id, employee_id),
      FOREIGN KEY (payroll_run_id) REFERENCES payroll_runs(id),
      FOREIGN KEY (employee_id) REFERENCES employees(id),
      FOREIGN KEY (salary_structure_id) REFERENCES salary_structures(id) ON DELETE SET NULL
    )
  `);
  console.log('  ✓ payslips');

  // ── professional_tax_slabs ───────────────────────────────────────────────
  await conn.query(`
    CREATE TABLE IF NOT EXISTS professional_tax_slabs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      state VARCHAR(50) NOT NULL,
      min_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
      max_salary DECIMAL(12,2),
      monthly_tax DECIMAL(8,2) NOT NULL DEFAULT 0,
      is_feb_exception BOOLEAN DEFAULT FALSE,
      feb_tax DECIMAL(8,2) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log('  ✓ professional_tax_slabs');

  // ── payroll_approvals ────────────────────────────────────────────────────
  await conn.query(`
    CREATE TABLE IF NOT EXISTS payroll_approvals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      payroll_run_id INT NOT NULL,
      action ENUM('submit','approve','reject','disburse') NOT NULL,
      performed_by INT,
      note TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (payroll_run_id) REFERENCES payroll_runs(id),
      FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL
    )
  `);
  console.log('  ✓ payroll_approvals');

  // ── Seed Maharashtra PT slabs ────────────────────────────────────────────
  const [existing] = await conn.query(
    `SELECT COUNT(*) as cnt FROM professional_tax_slabs WHERE state = 'Maharashtra'`
  );
  if (existing[0].cnt === 0) {
    await conn.query(`
      INSERT INTO professional_tax_slabs
        (state, min_salary, max_salary, monthly_tax, is_feb_exception, feb_tax)
      VALUES
        ('Maharashtra', 0,     7500,       0,   FALSE, 0),
        ('Maharashtra', 7501,  10000,      175, FALSE, 175),
        ('Maharashtra', 10001, 999999999,  200, TRUE,  300)
    `);
    console.log('  ✓ Seeded Maharashtra PT slabs');
  } else {
    console.log('  ⚠ Maharashtra PT slabs already seeded — skipped');
  }

  // ── Create uploads/payslips directory ───────────────────────────────────
  const payslipsDir = path.join(__dirname, '..', 'uploads', 'payslips');
  if (!fs.existsSync(payslipsDir)) {
    fs.mkdirSync(payslipsDir, { recursive: true });
    console.log('  ✓ Created uploads/payslips directory');
  } else {
    console.log('  ⚠ uploads/payslips already exists — skipped');
  }

  await conn.end();
  console.log('\n🎉 Payroll migration completed successfully!\n');
}

runMigration().catch(err => {
  console.error('\n❌ Migration failed:', err.message);
  if (err.sqlMessage) console.error('   SQL Error:', err.sqlMessage);
  process.exit(1);
});
