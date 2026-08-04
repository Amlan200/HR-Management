/**
 * Seed demo employees + salary structures for payroll testing
 * Run: node seed_payroll_demo.js
 */
require('dotenv').config();
const pool = require('./config/db');
const bcrypt = require('bcryptjs');

async function seed() {
  console.log('🌱 Seeding demo data...');

  // Departments
  await pool.query(`INSERT IGNORE INTO departments (name, description) VALUES
    ('Engineering','Software development'),
    ('Human Resources','People ops'),
    ('Finance','Financial operations'),
    ('Operations','Business ops')`);

  // Salary grades
  await pool.query(`INSERT IGNORE INTO salary_grades (grade, min_salary, max_salary, description) VALUES
    ('G1',25000,40000,'Entry Level'),
    ('G2',40000,60000,'Junior'),
    ('G3',60000,90000,'Mid-Level'),
    ('G4',90000,130000,'Senior'),
    ('G5',130000,180000,'Lead'),
    ('G6',180000,250000,'Manager')`);

  // 3 demo employees
  const empData = [
    ['EMP-2025-00001','Rahul Sharma','rahul@company.com','9810001111',1,'Senior Developer','2023-01-15',4,'HDFC00012345','RAHULS1234P'],
    ['EMP-2025-00002','Priya Mehta','priya@company.com','9820002222',2,'HR Manager','2022-06-01',5,'ICIC00056789','PRIYAM5678Q'],
    ['EMP-2025-00003','Amit Kumar','amit@company.com','9830003333',3,'Finance Analyst','2024-03-01',3,'SBI000123456','AMITK9012R'],
  ];
  for (const e of empData) {
    await pool.query(
      `INSERT IGNORE INTO employees
       (employee_id,full_name,email,phone,department_id,designation,date_of_joining,salary_grade_id,bank_account_number,pan_number,status)
       VALUES (?,?,?,?,?,?,?,?,?,?,'active')`,
      e
    );
  }
  console.log('✅ Employees inserted');

  // User accounts (password: admin123)
  const hash = await bcrypt.hash('admin123', 10);
  const [emp1Rows] = await pool.query("SELECT id FROM employees WHERE employee_id='EMP-2025-00001'");
  const [emp2Rows] = await pool.query("SELECT id FROM employees WHERE employee_id='EMP-2025-00002'");

  const emp1Id = emp1Rows[0]?.id || null;
  const emp2Id = emp2Rows[0]?.id || null;

  await pool.query(`INSERT INTO users (username,email,password_hash,role,employee_id,is_active)
    VALUES ('admin','admin@hrpayroll.com',?,'admin',NULL,TRUE)
    ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash)`, [hash]);

  await pool.query(`INSERT INTO users (username,email,password_hash,role,employee_id,is_active)
    VALUES ('hrmanager','hr@hrpayroll.com',?,'hr_manager',?,TRUE)
    ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash),employee_id=VALUES(employee_id)`,
    [hash, emp2Id]);

  await pool.query(`INSERT INTO users (username,email,password_hash,role,employee_id,is_active)
    VALUES ('employee1','rahul@company.com',?,'employee',?,TRUE)
    ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash),employee_id=VALUES(employee_id)`,
    [hash, emp1Id]);

  console.log('✅ Users inserted (admin/admin123, hrmanager/admin123, employee1/admin123)');

  // Get employee IDs
  const [e1] = await pool.query("SELECT id FROM employees WHERE employee_id='EMP-2025-00001'");
  const [e2] = await pool.query("SELECT id FROM employees WHERE employee_id='EMP-2025-00002'");
  const [e3] = await pool.query("SELECT id FROM employees WHERE employee_id='EMP-2025-00003'");

  const salaryData = [
    // [empId, effective_from, ctc_annual, basic, hra, conveyance, medical, special, variable_pct, city_type]
    [e1[0].id, '2025-04-01', 840000, 28000, 14000, 1600, 1250, 24150, 10, 'metro'],
    [e2[0].id, '2025-04-01', 720000, 24000, 12000, 1600, 1250, 21150, 8,  'metro'],
    [e3[0].id, '2025-04-01', 480000, 16000,  8000, 1600, 1250, 13150, 5,  'non_metro'],
  ];

  for (const s of salaryData) {
    // Deactivate old
    await pool.query('UPDATE salary_structures SET is_active=FALSE WHERE employee_id=?', [s[0]]);
    // Insert new
    await pool.query(
      `INSERT INTO salary_structures
       (employee_id,effective_from,ctc_annual,basic_pay_monthly,hra_monthly,
        conveyance_allowance,medical_allowance,special_allowance,variable_pay_pct,city_type,is_active)
       VALUES (?,?,?,?,?,?,?,?,?,?,TRUE)`,
      s
    );
  }
  console.log('✅ Salary structures seeded');

  // Verify
  const [structs] = await pool.query(
    `SELECT e.full_name, e.employee_id as emp_code, ss.basic_pay_monthly, ss.hra_monthly, ss.city_type
     FROM salary_structures ss JOIN employees e ON ss.employee_id=e.id
     WHERE ss.is_active=TRUE`
  );
  console.log('\n📊 Active salary structures:');
  structs.forEach(s => {
    const gross = s.basic_pay_monthly + s.hra_monthly + 1600 + 1250;
    console.log(`  ${s.full_name} (${s.emp_code}): Basic ₹${s.basic_pay_monthly.toLocaleString('en-IN')} | City: ${s.city_type}`);
  });

  console.log('\n✅ Demo seeding complete!');
  console.log('👉 Now go to http://localhost:5173/payroll to run your first payroll!');
  process.exit(0);
}

seed().catch(err => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
