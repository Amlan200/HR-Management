'use strict';
const pool = require('../config/db');

/**
 * Get all holidays in a given year as a Set of YYYY-MM-DD strings
 */
const getHolidayDates = async (year) => {
  const [rows] = await pool.query(
    'SELECT holiday_date FROM holidays WHERE year = ?', [year]
  );
  return new Set(rows.map(r => {
    const d = r.holiday_date;
    if (d instanceof Date) return d.toISOString().split('T')[0];
    return String(d).split('T')[0];
  }));
};

/**
 * Count working days between fromDate and toDate (inclusive).
 * Excludes Sundays, Saturdays, and public holidays.
 * If sandwich_rule=true, also counts enclosed weekends/holidays.
 * @param {string} fromDate - YYYY-MM-DD
 * @param {string} toDate - YYYY-MM-DD
 * @param {Set} holidaySet - Set of holiday date strings
 * @param {boolean} sandwichRule - whether to apply sandwich rule
 * @param {boolean} isHalfDay
 * @returns {number} total leave days
 */
const countLeaveDays = (fromDate, toDate, holidaySet = new Set(), sandwichRule = false, isHalfDay = false) => {
  if (isHalfDay) return 0.5;
  
  const start = new Date(fromDate);
  const end = new Date(toDate);
  let days = 0;

  const current = new Date(start);
  while (current <= end) {
    const dayOfWeek = current.getDay(); // 0=Sun, 6=Sat
    const dateStr = current.toISOString().split('T')[0];
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isHoliday = holidaySet.has(dateStr);

    if (sandwichRule) {
      // Count everything between from and to (sandwich rule: enclosed weekends count as leave)
      days += 1;
    } else {
      // Only count working days
      if (!isWeekend && !isHoliday) days += 1;
    }
    current.setDate(current.getDate() + 1);
  }
  return days;
};

/**
 * Get or initialize leave balance for employee+type+year
 */
const getOrCreateBalance = async (employeeId, leaveTypeId, year) => {
  const [rows] = await pool.query(
    'SELECT * FROM leave_balances WHERE employee_id=? AND leave_type_id=? AND year=?',
    [employeeId, leaveTypeId, year]
  );
  if (rows.length > 0) return rows[0];

  // Get leave type defaults
  const [ltRows] = await pool.query('SELECT * FROM leave_types WHERE id=?', [leaveTypeId]);
  const lt = ltRows[0];
  if (!lt) return null;

  const entitled = parseFloat(lt.days_per_year) || 0;
  await pool.query(
    'INSERT INTO leave_balances (employee_id, leave_type_id, year, entitled_days) VALUES (?,?,?,?)',
    [employeeId, leaveTypeId, year, entitled]
  );
  const [newRows] = await pool.query(
    'SELECT * FROM leave_balances WHERE employee_id=? AND leave_type_id=? AND year=?',
    [employeeId, leaveTypeId, year]
  );
  return newRows[0];
};

/**
 * Get all leave balances for an employee for a given year
 */
const getEmployeeBalances = async (employeeId, year) => {
  const [rows] = await pool.query(
    `SELECT lb.*, lt.name as leave_type_name, lt.code, lt.is_lop, lt.is_unlimited,
            lt.is_encashable, lt.is_carry_forward, lt.days_per_year, lt.max_carry_forward
     FROM leave_balances lb
     JOIN leave_types lt ON lb.leave_type_id = lt.id
     WHERE lb.employee_id = ? AND lb.year = ? AND lt.is_active = TRUE
     ORDER BY lt.id`,
    [employeeId, year]
  );
  return rows.map(r => ({
    ...r,
    available_days: r.is_unlimited ? 999 :
      Math.max(0, parseFloat(r.entitled_days) + parseFloat(r.carried_forward) - parseFloat(r.used_days) - parseFloat(r.pending_days))
  }));
};

/**
 * Year-end processing: carry forward Earned Leave, reset CL/SL
 */
const processYearEnd = async (year, performedByUserId) => {
  const nextYear = year + 1;
  const results = [];

  // Get Earned Leave type
  const [elType] = await pool.query("SELECT * FROM leave_types WHERE code='EL'");
  if (!elType.length) return results;
  const el = elType[0];

  // Get all employees
  const [employees] = await pool.query('SELECT id FROM employees WHERE deleted_at IS NULL');

  for (const emp of employees) {
    // Carry forward Earned Leave
    const [elBalance] = await pool.query(
      'SELECT * FROM leave_balances WHERE employee_id=? AND leave_type_id=? AND year=?',
      [emp.id, el.id, year]
    );
    if (elBalance.length > 0) {
      const balance = elBalance[0];
      const available = Math.max(0,
        parseFloat(balance.entitled_days) +
        parseFloat(balance.carried_forward) -
        parseFloat(balance.used_days) -
        parseFloat(balance.pending_days)
      );
      const carryForward = Math.min(available, el.max_carry_forward || 30);
      const encashable = Math.max(0, available - carryForward);

      // Create next year balance with carry forward
      await pool.query(
        `INSERT INTO leave_balances (employee_id, leave_type_id, year, entitled_days, carried_forward)
         VALUES (?,?,?,?,?)
         ON DUPLICATE KEY UPDATE carried_forward=VALUES(carried_forward)`,
        [emp.id, el.id, nextYear, parseFloat(el.accrual_per_month || 1.25) * 12, carryForward]
      );

      results.push({ employeeId: emp.id, carryForward, encashable });
    }

    // Reset CL and SL for next year (re-initialize)
    const [otherTypes] = await pool.query(
      "SELECT * FROM leave_types WHERE code IN ('CL','SL') AND is_active=TRUE"
    );
    for (const lt of otherTypes) {
      await pool.query(
        `INSERT INTO leave_balances (employee_id, leave_type_id, year, entitled_days)
         VALUES (?,?,?,?)
         ON DUPLICATE KEY UPDATE entitled_days=VALUES(entitled_days), used_days=0, pending_days=0`,
        [emp.id, lt.id, nextYear, lt.days_per_year || 12]
      );
    }
  }
  return results;
};

module.exports = { getHolidayDates, countLeaveDays, getOrCreateBalance, getEmployeeBalances, processYearEnd };
