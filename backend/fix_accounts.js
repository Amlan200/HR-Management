const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function fix() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'root',
    database: process.env.DB_NAME || 'hr_payroll'
  });
  
  const adminHash = await bcrypt.hash('admin123', 12);
  const hrHash = await bcrypt.hash('hr123', 12);
  const empHash = await bcrypt.hash('emp123', 12);
  
  // Update admin
  await pool.query('UPDATE users SET password_hash = ? WHERE username = ?', [adminHash, 'admin']);
  
  // Update hr_manager to hrmanager and set password
  await pool.query('UPDATE users SET username = ?, password_hash = ? WHERE id = ?', ['hrmanager', hrHash, 2]);
  
  // Insert employee1 if not exists
  const [rows] = await pool.query('SELECT id FROM users WHERE username = ?', ['employee1']);
  if (rows.length === 0) {
    await pool.query('INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)', 
      ['employee1', 'employee1@hrpayroll.com', empHash, 'employee']);
  } else {
    await pool.query('UPDATE users SET password_hash = ? WHERE username = ?', [empHash, 'employee1']);
  }
  
  console.log('Accounts fixed successfully to match frontend Demo Accounts!');
  process.exit(0);
}

fix().catch(err => {
    console.error(err);
    process.exit(1);
});
