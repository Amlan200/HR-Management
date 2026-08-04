const pool = require('../config/db');

/**
 * Generate a unique Employee ID in format EMP-YYYY-NNNNN
 */
const generateEmployeeId = async () => {
  const year = new Date().getFullYear();
  const prefix = `EMP-${year}-`;

  // Find the highest existing ID for this year
  const [rows] = await pool.query(
    `SELECT employee_id FROM employees 
     WHERE employee_id LIKE ? 
     ORDER BY id DESC LIMIT 1`,
    [`${prefix}%`]
  );

  let nextNum = 1;
  if (rows.length > 0) {
    const lastId = rows[0].employee_id;
    const lastNum = parseInt(lastId.replace(prefix, ''), 10);
    nextNum = lastNum + 1;
  }

  return `${prefix}${String(nextNum).padStart(5, '0')}`;
};

module.exports = { generateEmployeeId };
