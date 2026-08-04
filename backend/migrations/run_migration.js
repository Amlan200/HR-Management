/**
 * Attendance System DB Migration Script
 * Run: node migrations/run_migration.js
 */

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const pool = require('../config/db');

async function runMigration() {
  console.log('🔄 Starting attendance system migration...\n');
  
  const queries = [
    {
      name: 'Create office_locations table',
      sql: `CREATE TABLE IF NOT EXISTS office_locations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        branch_name VARCHAR(100) NOT NULL,
        latitude DECIMAL(10,8) NOT NULL,
        longitude DECIMAL(11,8) NOT NULL,
        radius_meters INT NOT NULL DEFAULT 500,
        check_in_cutoff TIME DEFAULT '09:30:00',
        check_out_cutoff TIME DEFAULT '18:00:00',
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )`
    },
    {
      name: 'Create attendance_logs table',
      sql: `CREATE TABLE IF NOT EXISTS attendance_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id INT NOT NULL,
        office_location_id INT,
        type ENUM('check_in','check_out') NOT NULL DEFAULT 'check_in',
        work_mode ENUM('office','wfh','field') NOT NULL DEFAULT 'office',
        selfie_path VARCHAR(255),
        latitude DECIMAL(10,8) NOT NULL,
        longitude DECIMAL(11,8) NOT NULL,
        distance_from_office DECIMAL(10,2),
        is_within_geofence BOOLEAN DEFAULT TRUE,
        is_late BOOLEAN DEFAULT FALSE,
        is_early_departure BOOLEAN DEFAULT FALSE,
        ip_address VARCHAR(45),
        user_agent TEXT,
        marked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (employee_id) REFERENCES employees(id),
        FOREIGN KEY (office_location_id) REFERENCES office_locations(id) ON DELETE SET NULL,
        INDEX idx_employee_date (employee_id, marked_at)
      )`
    },
    {
      name: 'Create attendance_corrections table',
      sql: `CREATE TABLE IF NOT EXISTS attendance_corrections (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id INT NOT NULL,
        attendance_date DATE NOT NULL,
        attendance_type ENUM('check_in','check_out') NOT NULL,
        reason TEXT NOT NULL,
        status ENUM('pending','approved','rejected') DEFAULT 'pending',
        reviewed_by INT NULL,
        reviewed_at TIMESTAMP NULL,
        review_note TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (employee_id) REFERENCES employees(id),
        FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
      )`
    },
    {
      name: 'Insert default Head Office location',
      sql: `INSERT IGNORE INTO office_locations (id, branch_name, latitude, longitude, radius_meters)
            VALUES (1, 'Head Office', 28.6139, 77.2090, 500)`
    }
  ];

  // Add work_mode column if attendance_logs already existed without it
  const alterQuery = {
    name: 'Add work_mode column (if missing)',
    sql: null,
    custom: async (conn) => {
      const [cols] = await conn.query(
        `SELECT COLUMN_NAME FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'attendance_logs' AND COLUMN_NAME = 'work_mode'`,
        [process.env.DB_NAME || 'hr_payroll']
      );
      if (cols.length === 0) {
        await conn.query(
          `ALTER TABLE attendance_logs ADD COLUMN work_mode ENUM('office','wfh','field') NOT NULL DEFAULT 'office' AFTER type`
        );
        console.log('   ✅ Added work_mode column');
      } else {
        console.log('   ℹ️  work_mode column already exists, skipping');
      }
    }
  };

  const conn = await pool.getConnection();
  try {
    for (const q of queries) {
      try {
        await conn.query(q.sql);
        console.log(`   ✅ ${q.name}`);
      } catch (err) {
        if (err.code === 'ER_TABLE_EXISTS_ERROR') {
          console.log(`   ℹ️  ${q.name} — already exists`);
        } else {
          console.error(`   ❌ ${q.name}: ${err.message}`);
        }
      }
    }

    await alterQuery.custom(conn);
    console.log('\n✅ Migration completed successfully!');
    console.log('   Tables: office_locations, attendance_logs, attendance_corrections');
    console.log('   Default office: Head Office (New Delhi, 28.6139, 77.2090, 500m radius)');
  } catch (err) {
    console.error('\n❌ Migration failed:', err.message);
    process.exit(1);
  } finally {
    conn.release();
    process.exit(0);
  }
}

runMigration();
