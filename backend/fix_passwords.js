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
  
  const adminHash = await bcrypt.hash('Admin@123', 12);
  const hrHash = await bcrypt.hash('HRManager@123', 12);
  
  await pool.query('UPDATE users SET password_hash = ? WHERE username = ?', [adminHash, 'admin']);
  await pool.query('UPDATE users SET password_hash = ? WHERE username = ?', [hrHash, 'hr_manager']);
  
  console.log('Passwords fixed successfully!');
  process.exit(0);
}

fix().catch(err => {
    console.error(err);
    process.exit(1);
});
