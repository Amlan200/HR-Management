'use strict';
const pool = require('../config/db');
const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');
const { sendEmail } = require('../utils/emailService');
const { getHolidayDates, countLeaveDays, getOrCreateBalance, getEmployeeBalances, processYearEnd } = require('../utils/leaveCalculator');

// ─── LEAVE TYPES ─────────────────────────────────────────────────────────────

exports.getLeaveTypes = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM leave_types WHERE is_active=TRUE AND company_id = ? ORDER BY id', [req.companyId]);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch leave types' });
  }
};

exports.updateLeaveType = async (req, res) => {
  try {
    const { name, days_per_year, accrual_per_month, max_carry_forward, is_encashable,
      is_carry_forward, requires_document, sandwich_rule, is_active } = req.body;
    await pool.query(
      `UPDATE leave_types SET
        name=COALESCE(?,name), days_per_year=COALESCE(?,days_per_year),
        accrual_per_month=COALESCE(?,accrual_per_month), max_carry_forward=COALESCE(?,max_carry_forward),
        is_encashable=COALESCE(?,is_encashable), is_carry_forward=COALESCE(?,is_carry_forward),
        requires_document=COALESCE(?,requires_document), sandwich_rule=COALESCE(?,sandwich_rule),
        is_active=COALESCE(?,is_active)
       WHERE id=? AND company_id=?`,
      [name, days_per_year ?? null, accrual_per_month ?? null, max_carry_forward ?? null,
       is_encashable ?? null, is_carry_forward ?? null, requires_document ?? null,
       sandwich_rule ?? null, is_active ?? null, req.params.id, req.companyId]
    );
    const [rows] = await pool.query('SELECT * FROM leave_types WHERE id=? AND company_id=?', [req.params.id, req.companyId]);
    return res.json({ success: true, data: rows[0], message: 'Leave type updated' });
  } catch (err) {
    console.error('updateLeaveType:', err);
    return res.status(500).json({ success: false, message: 'Failed to update leave type' });
  }
};

// ─── HOLIDAYS ─────────────────────────────────────────────────────────────────

exports.getHolidays = async (req, res) => {
  try {
    const year = req.query.year || new Date().getFullYear();
    const [rows] = await pool.query('SELECT * FROM holidays WHERE year=? AND company_id=? ORDER BY holiday_date', [year, req.companyId]);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch holidays' });
  }
};

exports.createHoliday = async (req, res) => {
  try {
    const { holiday_date, name, holiday_type = 'national' } = req.body;
    if (!holiday_date || !name) return res.status(400).json({ success: false, message: 'holiday_date and name required' });
    const year = new Date(holiday_date).getFullYear();
    const [result] = await pool.query(
      'INSERT INTO holidays (holiday_date, name, holiday_type, year, created_by, company_id) VALUES (?,?,?,?,?,?)',
      [holiday_date, name, holiday_type, year, req.user.id, req.companyId]
    );
    const [rows] = await pool.query('SELECT * FROM holidays WHERE id=? AND company_id=?', [result.insertId, req.companyId]);
    return res.status(201).json({ success: true, data: rows[0], message: 'Holiday added' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Holiday already exists for this date' });
    return res.status(500).json({ success: false, message: 'Failed to create holiday' });
  }
};

exports.deleteHoliday = async (req, res) => {
  try {
    await pool.query('DELETE FROM holidays WHERE id=? AND company_id=?', [req.params.id, req.companyId]);
    return res.json({ success: true, message: 'Holiday deleted' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to delete holiday' });
  }
};

exports.bulkUploadHolidays = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'CSV file required' });
    const { parse } = require('csv-parse/sync');
    const content = fs.readFileSync(req.file.path, 'utf8');
    const records = parse(content, { columns: true, skip_empty_lines: true, trim: true });
    let inserted = 0, skipped = 0;
    for (const row of records) {
      try {
        const d = row.date || row.holiday_date;
        const n = row.name || row.holiday_name;
        if (!d || !n) { skipped++; continue; }
        const year = new Date(d).getFullYear();
        await pool.query(
          'INSERT IGNORE INTO holidays (holiday_date, name, holiday_type, year, created_by, company_id) VALUES (?,?,?,?,?,?)',
          [d, n, row.type || 'national', year, req.user.id, req.companyId]
        );
        inserted++;
      } catch { skipped++; }
    }
    try { fs.unlinkSync(req.file.path); } catch {}
    return res.json({ success: true, message: `${inserted} holidays imported, ${skipped} skipped` });
  } catch (err) {
    console.error('bulkUploadHolidays:', err);
    return res.status(500).json({ success: false, message: 'Failed to import holidays' });
  }
};

// ─── LEAVE BALANCES ───────────────────────────────────────────────────────────

exports.getMyBalances = async (req, res) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const employeeId = req.user.employee_id;
    if (!employeeId) return res.json({ success: true, data: [] });
    const balances = await getEmployeeBalances(employeeId, year);
    return res.json({ success: true, data: balances });
  } catch (err) {
    console.error('getMyBalances:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch balances' });
  }
};

exports.getAllBalances = async (req, res) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const search = req.query.search || '';
    const params = search ? [year, req.companyId, `%${search}%`, `%${search}%`] : [year, req.companyId];
    const [rows] = await pool.query(
      `SELECT lb.*, lt.name as leave_type_name, lt.code, lt.is_unlimited,
              e.full_name, e.employee_id as emp_code, d.name as department_name,
              (lb.entitled_days + lb.carried_forward - lb.used_days - lb.pending_days) as available_days
       FROM leave_balances lb
       JOIN leave_types lt ON lb.leave_type_id = lt.id
       JOIN employees e ON lb.employee_id = e.id
       LEFT JOIN departments d ON e.department_id = d.id
       WHERE lb.year=? AND lb.company_id=? AND e.deleted_at IS NULL AND lt.is_active=TRUE
         ${search ? 'AND (e.full_name LIKE ? OR e.employee_id LIKE ?)' : ''}
       ORDER BY e.full_name, lt.id`,
      params
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getAllBalances:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch balances' });
  }
};

exports.initBalancesForEmployee = async (req, res) => {
  try {
    const { employee_id, year } = req.body;
    const targetYear = year || new Date().getFullYear();
    const [ltRows] = await pool.query('SELECT * FROM leave_types WHERE is_active=TRUE AND company_id=?', [req.companyId]);
    for (const lt of ltRows) {
      await pool.query(
        `INSERT IGNORE INTO leave_balances (employee_id, leave_type_id, year, entitled_days, company_id)
         VALUES (?,?,?,?,?)`,
        [employee_id, lt.id, targetYear, parseFloat(lt.days_per_year) || 0, req.companyId]
      );
    }
    return res.json({ success: true, message: `Leave balances initialized for employee ${employee_id}` });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to init balances' });
  }
};

// ─── LEAVE APPLICATIONS ───────────────────────────────────────────────────────

exports.applyLeave = async (req, res) => {
  try {
    const { leave_type_id, from_date, to_date, reason, is_half_day, half_day_session } = req.body;
    const employeeId = req.user.employee_id;
    if (!employeeId) return res.status(400).json({ success: false, message: 'No employee record linked to your account' });
    if (!leave_type_id || !from_date || !to_date || !reason) {
      return res.status(400).json({ success: false, message: 'leave_type_id, from_date, to_date, reason are required' });
    }
    if (new Date(to_date) < new Date(from_date)) {
      return res.status(400).json({ success: false, message: 'To date cannot be before from date' });
    }

    const year = new Date(from_date).getFullYear();
    const holidays = await getHolidayDates(year);

    const [ltRows] = await pool.query('SELECT * FROM leave_types WHERE id=? AND is_active=TRUE AND company_id=?', [leave_type_id, req.companyId]);
    if (!ltRows.length) return res.status(400).json({ success: false, message: 'Invalid leave type' });
    const lt = ltRows[0];

    const isHalfDay = is_half_day === 'true' || is_half_day === true;
    const totalDays = countLeaveDays(from_date, to_date, holidays, lt.sandwich_rule, isHalfDay);
    if (totalDays <= 0) return res.status(400).json({ success: false, message: 'No working days in selected date range' });

    if (lt.requires_document && !req.file) {
      return res.status(400).json({ success: false, message: `${lt.name} requires a document attachment` });
    }

    // Balance check
    if (!lt.is_lop && !lt.is_unlimited) {
      const balance = await getOrCreateBalance(employeeId, parseInt(leave_type_id), year);
      if (!balance) return res.status(400).json({ success: false, message: 'Balance record not found' });
      const available = Math.max(0,
        parseFloat(balance.entitled_days) + parseFloat(balance.carried_forward) -
        parseFloat(balance.used_days) - parseFloat(balance.pending_days)
      );
      if (totalDays > available) {
        return res.status(400).json({
          success: false,
          message: `Insufficient ${lt.name} balance. Available: ${available.toFixed(1)} days, Requested: ${totalDays} days`
        });
      }
    }

    // Overlap check
    const [overlapping] = await pool.query(
      `SELECT id FROM leave_applications
       WHERE employee_id=? AND status NOT IN ('rejected','rejected_by_manager','cancelled') AND company_id=?
         AND NOT (to_date < ? OR from_date > ?)`,
      [employeeId, req.companyId, from_date, to_date]
    );
    if (overlapping.length > 0) {
      return res.status(409).json({ success: false, message: 'You already have an active leave application for overlapping dates' });
    }

    const [empRows] = await pool.query(
      `SELECT e.*, u.email as user_email
       FROM employees e LEFT JOIN users u ON u.employee_id=e.id WHERE e.id=? AND e.company_id=?`,
      [employeeId, req.companyId]
    );
    const employee = empRows[0];
    const attachmentPath = req.file ? req.file.filename : null;

    const [result] = await pool.query(
      `INSERT INTO leave_applications
        (employee_id, leave_type_id, from_date, to_date, total_days, reason,
         attachment_path, is_half_day, half_day_session, status, company_id)
       VALUES (?,?,?,?,?,?,?,?,?,'pending',?)`,
      [employeeId, leave_type_id, from_date, to_date, totalDays, reason,
       attachmentPath, isHalfDay, half_day_session || null, req.companyId]
    );
    const applicationId = result.insertId;

    // Update pending balance
    if (!lt.is_lop && !lt.is_unlimited) {
      await pool.query(
        'UPDATE leave_balances SET pending_days=pending_days+? WHERE employee_id=? AND leave_type_id=? AND year=? AND company_id=?',
        [totalDays, employeeId, leave_type_id, year, req.companyId]
      );
    }

    // Send emails (non-fatal)
    try {
      const [hrUsers] = await pool.query("SELECT email FROM users WHERE role IN ('admin','hr_manager') AND is_active=TRUE AND company_id=?", [req.companyId]);
      const hrEmails = hrUsers.map(u => u.email).filter(Boolean);
      for (const email of hrEmails) {
        await sendEmail(email, 'leaveApplied', {
          employeeName: employee?.full_name || 'Employee',
          managerName: 'Manager / HR',
          leaveType: lt.name, fromDate: from_date, toDate: to_date, totalDays, reason
        });
      }
      if (employee?.user_email) {
        await sendEmail(employee.user_email, 'leaveStatusUpdate', {
          employeeName: employee.full_name, status: 'submitted for review',
          leaveType: lt.name, fromDate: from_date, toDate: to_date, totalDays
        });
      }
    } catch (emailErr) { console.error('Email error (non-fatal):', emailErr.message); }

    const [newApp] = await pool.query(
      'SELECT la.*, lt.name as leave_type_name FROM leave_applications la JOIN leave_types lt ON la.leave_type_id=lt.id WHERE la.id=? AND la.company_id=?',
      [applicationId, req.companyId]
    );
    return res.status(201).json({ success: true, data: newApp[0], message: 'Leave application submitted successfully' });
  } catch (err) {
    console.error('applyLeave:', err);
    return res.status(500).json({ success: false, message: 'Failed to submit leave application' });
  }
};

exports.getMyApplications = async (req, res) => {
  try {
    const employeeId = req.user.employee_id;
    if (!employeeId) return res.json({ success: true, data: [] });
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const [rows] = await pool.query(
      `SELECT la.*, lt.name as leave_type_name, lt.code
       FROM leave_applications la
       JOIN leave_types lt ON la.leave_type_id = lt.id
       WHERE la.employee_id=? AND YEAR(la.from_date)=? AND la.company_id=?
       ORDER BY la.created_at DESC`,
      [employeeId, year, req.companyId]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch applications' });
  }
};

exports.getAllApplications = async (req, res) => {
  try {
    const { status, search, year } = req.query;
    const targetYear = parseInt(year) || new Date().getFullYear();
    let conditions = ['YEAR(la.from_date)=?', 'la.company_id=?'];
    let params = [targetYear, req.companyId];
    if (status && status !== 'all') { conditions.push('la.status=?'); params.push(status); }
    if (search) { conditions.push('(e.full_name LIKE ? OR e.employee_id LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const [rows] = await pool.query(
      `SELECT la.*, lt.name as leave_type_name, lt.code, lt.is_lop,
              e.full_name, e.employee_id as emp_code, d.name as department_name,
              u.email as employee_email
       FROM leave_applications la
       JOIN leave_types lt ON la.leave_type_id=lt.id
       JOIN employees e ON la.employee_id=e.id
       LEFT JOIN departments d ON e.department_id=d.id
       LEFT JOIN users u ON u.employee_id=e.id
       ${where} ORDER BY la.created_at DESC`,
      params
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getAllApplications:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch applications' });
  }
};

exports.cancelLeave = async (req, res) => {
  try {
    const employeeId = req.user.employee_id;
    const isHR = ['admin', 'hr_manager'].includes(req.user.role);
    const [rows] = await pool.query('SELECT * FROM leave_applications WHERE id=? AND company_id=?', [req.params.id, req.companyId]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Application not found' });
    const app = rows[0];
    if (!isHR && app.employee_id !== employeeId) return res.status(403).json({ success: false, message: 'Access denied' });
    if (!['pending', 'approved_by_manager'].includes(app.status)) {
      return res.status(400).json({ success: false, message: 'Cannot cancel a finalized application' });
    }
    await pool.query("UPDATE leave_applications SET status='cancelled', updated_at=NOW() WHERE id=? AND company_id=?", [req.params.id, req.companyId]);
    const [ltRows] = await pool.query('SELECT * FROM leave_types WHERE id=? AND company_id=?', [app.leave_type_id, req.companyId]);
    const lt = ltRows[0];
    if (lt && !lt.is_lop && !lt.is_unlimited) {
      const year = new Date(app.from_date).getFullYear();
      await pool.query(
        'UPDATE leave_balances SET pending_days=GREATEST(0,pending_days-?) WHERE employee_id=? AND leave_type_id=? AND year=? AND company_id=?',
        [app.total_days, app.employee_id, app.leave_type_id, year, req.companyId]
      );
    }
    return res.json({ success: true, message: 'Leave application cancelled' });
  } catch (err) {
    console.error('cancelLeave:', err);
    return res.status(500).json({ success: false, message: 'Failed to cancel application' });
  }
};

// ─── APPROVAL WORKFLOW ────────────────────────────────────────────────────────

exports.getPendingApprovals = async (req, res) => {
  try {
    let where = `WHERE la.status IN ('pending','approved_by_manager','rejected_by_manager') AND la.company_id=?`;
    const params = [req.companyId];
    if (req.query.status && req.query.status !== 'all') {
      where = `WHERE la.status=? AND la.company_id=?`;
      params.push(req.query.status, req.companyId);
    }
    const [rows] = await pool.query(
      `SELECT la.*, lt.name as leave_type_name, lt.code, lt.is_lop,
              e.full_name, e.employee_id as emp_code, d.name as department_name,
              u.email as employee_email
       FROM leave_applications la
       JOIN leave_types lt ON la.leave_type_id=lt.id
       JOIN employees e ON la.employee_id=e.id
       LEFT JOIN departments d ON e.department_id=d.id
       LEFT JOIN users u ON u.employee_id=e.id
       ${where} ORDER BY la.created_at DESC`,
      params
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getPendingApprovals:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch approvals' });
  }
};

exports.managerAction = async (req, res) => {
  try {
    const { action, comment } = req.body;
    if (!['approve', 'reject'].includes(action)) return res.status(400).json({ success: false, message: 'action must be approve or reject' });
    const [rows] = await pool.query(
      `SELECT la.*, lt.name as leave_type_name, lt.is_lop, lt.is_unlimited,
              e.full_name, u.email as employee_email
       FROM leave_applications la
       JOIN leave_types lt ON la.leave_type_id=lt.id
       JOIN employees e ON la.employee_id=e.id
       LEFT JOIN users u ON u.employee_id=e.id
       WHERE la.id=? AND la.company_id=?`, [req.params.id, req.companyId]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Application not found' });
    const app = rows[0];
    if (app.status !== 'pending') return res.status(400).json({ success: false, message: `Application is already ${app.status}` });
    const newStatus = action === 'approve' ? 'approved_by_manager' : 'rejected_by_manager';
    await pool.query(
      'UPDATE leave_applications SET status=?, manager_comment=?, manager_action_at=NOW() WHERE id=? AND company_id=?',
      [newStatus, comment || null, req.params.id, req.companyId]
    );
    if (action === 'reject' && !app.is_lop && !app.is_unlimited) {
      const year = new Date(app.from_date).getFullYear();
      await pool.query(
        'UPDATE leave_balances SET pending_days=GREATEST(0,pending_days-?) WHERE employee_id=? AND leave_type_id=? AND year=? AND company_id=?',
        [app.total_days, app.employee_id, app.leave_type_id, year, req.companyId]
      );
    }
    try {
      if (app.employee_email) {
        await sendEmail(app.employee_email, 'leaveStatusUpdate', {
          employeeName: app.full_name, status: action === 'approve' ? 'approved by manager (pending HR)' : 'rejected by manager',
          leaveType: app.leave_type_name, fromDate: app.from_date, toDate: app.to_date, totalDays: app.total_days, comment
        });
      }
      if (action === 'approve') {
        const [hrUsers] = await pool.query("SELECT email FROM users WHERE role IN ('admin','hr_manager') AND is_active=TRUE AND company_id=?", [req.companyId]);
        for (const hr of hrUsers) {
          await sendEmail(hr.email, 'hrNotification', {
            employeeName: app.full_name, managerStatus: 'approved',
            leaveType: app.leave_type_name, fromDate: app.from_date, toDate: app.to_date, managerComment: comment
          });
        }
      }
    } catch (e) { console.error('Email error:', e.message); }
    return res.json({ success: true, message: `Leave ${action}d by manager` });
  } catch (err) {
    console.error('managerAction:', err);
    return res.status(500).json({ success: false, message: 'Failed to process action' });
  }
};

exports.hrAction = async (req, res) => {
  try {
    const { action, comment } = req.body;
    if (!['approve', 'reject'].includes(action)) return res.status(400).json({ success: false, message: 'action must be approve or reject' });
    const [rows] = await pool.query(
      `SELECT la.*, lt.name as leave_type_name, lt.is_lop, lt.is_unlimited,
              e.full_name, u.email as employee_email
       FROM leave_applications la
       JOIN leave_types lt ON la.leave_type_id=lt.id
       JOIN employees e ON la.employee_id=e.id
       LEFT JOIN users u ON u.employee_id=e.id
       WHERE la.id=? AND la.company_id=?`, [req.params.id, req.companyId]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Application not found' });
    const app = rows[0];
    if (!['pending', 'approved_by_manager'].includes(app.status)) {
      return res.status(400).json({ success: false, message: `Application is already ${app.status}` });
    }
    const newStatus = action === 'approve' ? 'approved' : 'rejected';
    await pool.query(
      'UPDATE leave_applications SET status=?, hr_comment=?, hr_action_by=?, hr_action_at=NOW() WHERE id=? AND company_id=?',
      [newStatus, comment || null, req.user.id, req.params.id, req.companyId]
    );
    const year = new Date(app.from_date).getFullYear();
    if (action === 'approve' && !app.is_lop && !app.is_unlimited) {
      await pool.query(
        'UPDATE leave_balances SET used_days=used_days+?, pending_days=GREATEST(0,pending_days-?) WHERE employee_id=? AND leave_type_id=? AND year=? AND company_id=?',
        [app.total_days, app.total_days, app.employee_id, app.leave_type_id, year, req.companyId]
      );
    } else if (action === 'reject' && !app.is_lop && !app.is_unlimited) {
      await pool.query(
        'UPDATE leave_balances SET pending_days=GREATEST(0,pending_days-?) WHERE employee_id=? AND leave_type_id=? AND year=? AND company_id=?',
        [app.total_days, app.employee_id, app.leave_type_id, year, req.companyId]
      );
    }
    try {
      if (app.employee_email) {
        await sendEmail(app.employee_email, 'leaveStatusUpdate', {
          employeeName: app.full_name, status: newStatus,
          leaveType: app.leave_type_name, fromDate: app.from_date, toDate: app.to_date, totalDays: app.total_days, comment
        });
      }
    } catch (e) { console.error('Email error:', e.message); }
    return res.json({ success: true, message: `Leave ${action}d by HR` });
  } catch (err) {
    console.error('hrAction:', err);
    return res.status(500).json({ success: false, message: 'Failed to process HR action' });
  }
};

// ─── TEAM CALENDAR ────────────────────────────────────────────────────────────

exports.getTeamCalendar = async (req, res) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const startDate = `${year}-${String(month).padStart(2,'0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0];
    const isHR = ['admin','hr_manager'].includes(req.user.role);
    let whereExtra = isHR ? '' : `AND la.employee_id=${parseInt(req.user.employee_id) || 0}`;
    const [rows] = await pool.query(
      `SELECT la.employee_id, la.from_date, la.to_date, la.total_days,
              la.is_half_day, la.half_day_session,
              lt.name as leave_type, lt.code, lt.is_lop,
              e.full_name, d.name as department_name
       FROM leave_applications la
       JOIN employees e ON la.employee_id=e.id
       LEFT JOIN departments d ON e.department_id=d.id
       JOIN leave_types lt ON la.leave_type_id=lt.id
       WHERE la.status='approved' AND la.company_id=?
         AND NOT (la.to_date < ? OR la.from_date > ?)
         ${whereExtra}
       ORDER BY la.from_date, e.full_name`,
      [req.companyId, startDate, endDate]
    );
    const [holidays] = await pool.query('SELECT * FROM holidays WHERE year=? AND company_id=? ORDER BY holiday_date', [year, req.companyId]);
    return res.json({ success: true, data: rows, holidays, month, year });
  } catch (err) {
    console.error('getTeamCalendar:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch calendar' });
  }
};

// ─── YEAR-END PROCESSING ──────────────────────────────────────────────────────

exports.runYearEnd = async (req, res) => {
  try {
    const year = parseInt(req.body.year) || new Date().getFullYear();
    const results = await processYearEnd(year, req.user.id);
    return res.json({ success: true, data: results, message: `Year-end processing completed for ${year}. ${results.length} employees processed.` });
  } catch (err) {
    console.error('runYearEnd:', err);
    return res.status(500).json({ success: false, message: 'Year-end processing failed' });
  }
};

// ─── ENCASHMENT REPORT ────────────────────────────────────────────────────────

exports.getEncashmentReport = async (req, res) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const [rows] = await pool.query(
      `SELECT lb.*, e.full_name, e.employee_id as emp_code,
              ss.basic_pay_monthly,
              (lb.entitled_days + lb.carried_forward - lb.used_days - lb.pending_days) as available_days
       FROM leave_balances lb
       JOIN employees e ON lb.employee_id=e.id
       JOIN leave_types lt ON lb.leave_type_id=lt.id
       LEFT JOIN salary_structures ss ON ss.employee_id=e.id AND ss.is_active=TRUE
       WHERE lb.year=? AND lb.company_id=? AND lt.is_encashable=TRUE AND e.deleted_at IS NULL
       ORDER BY e.full_name`,
      [year, req.companyId]
    );
    const enriched = rows.map(r => {
      const available = Math.max(0, parseFloat(r.available_days || 0));
      const encashableDays = Math.max(0, available - 30);
      const perDaySalary = Math.round(parseFloat(r.basic_pay_monthly || 0) / 26);
      return { ...r, available_days: available, encashable_days: encashableDays, per_day_salary: perDaySalary, encash_amount: Math.round(encashableDays * perDaySalary) };
    });
    return res.json({ success: true, data: enriched });
  } catch (err) {
    console.error('getEncashmentReport:', err);
    return res.status(500).json({ success: false, message: 'Failed to generate report' });
  }
};

exports.exportEncashmentExcel = async (req, res) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const [rows] = await pool.query(
      `SELECT e.full_name, e.employee_id as emp_code,
              (lb.entitled_days + lb.carried_forward - lb.used_days - lb.pending_days) as available_days,
              ss.basic_pay_monthly
       FROM leave_balances lb
       JOIN employees e ON lb.employee_id=e.id
       JOIN leave_types lt ON lb.leave_type_id=lt.id
       LEFT JOIN salary_structures ss ON ss.employee_id=e.id AND ss.is_active=TRUE
       WHERE lb.year=? AND lb.company_id=? AND lt.is_encashable=TRUE AND e.deleted_at IS NULL
       ORDER BY e.full_name`, [year, req.companyId]
    );
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Leave Encashment');
    sheet.columns = [
      { header: 'Employee Name', key: 'name', width: 30 },
      { header: 'Employee ID', key: 'code', width: 15 },
      { header: 'EL Balance (days)', key: 'balance', width: 20 },
      { header: 'Encashable Days', key: 'encashable', width: 18 },
      { header: 'Per Day Salary (₹)', key: 'per_day', width: 22 },
      { header: 'Encashment Amount (₹)', key: 'amount', width: 24 },
    ];
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } };
    rows.forEach(r => {
      const avail = Math.max(0, parseFloat(r.available_days || 0));
      const encashable = Math.max(0, avail - 30);
      const perDay = Math.round(parseFloat(r.basic_pay_monthly || 0) / 26);
      sheet.addRow({ name: r.full_name, code: r.emp_code, balance: avail, encashable, per_day: perDay, amount: Math.round(encashable * perDay) });
    });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=leave-encashment-${year}.xlsx`);
    await workbook.xlsx.write(res);
    return res.end();
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Export failed' });
  }
};

// ─── LOP PAYROLL INTEGRATION ──────────────────────────────────────────────────

exports.getLopDaysForPayroll = async (req, res) => {
  try {
    const { run_month } = req.query; // YYYY-MM
    if (!run_month) return res.status(400).json({ success: false, message: 'run_month query param required (YYYY-MM)' });
    const [year, month] = run_month.split('-').map(Number);
    const startDate = `${year}-${String(month).padStart(2,'0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0];
    const [rows] = await pool.query(
      `SELECT la.employee_id, SUM(la.total_days) as lop_days,
              e.full_name, e.employee_id as emp_code
       FROM leave_applications la
       JOIN employees e ON la.employee_id=e.id
       JOIN leave_types lt ON la.leave_type_id=lt.id
       WHERE lt.is_lop=TRUE AND la.status='approved' AND la.company_id=?
         AND NOT (la.to_date < ? OR la.from_date > ?)
       GROUP BY la.employee_id`,
      [req.companyId, startDate, endDate]
    );
    return res.json({ success: true, data: rows, run_month });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch LOP data' });
  }
};

// ─── SUMMARY STATS ────────────────────────────────────────────────────────────

exports.getLeaveSummary = async (req, res) => {
  try {
    const [pending] = await pool.query("SELECT COUNT(*) as cnt FROM leave_applications WHERE status='pending' AND company_id=?", [req.companyId]);
    const [mgrApproved] = await pool.query("SELECT COUNT(*) as cnt FROM leave_applications WHERE status='approved_by_manager' AND company_id=?", [req.companyId]);
    const [approved] = await pool.query("SELECT COUNT(*) as cnt FROM leave_applications WHERE status='approved' AND YEAR(from_date)=YEAR(NOW()) AND company_id=?", [req.companyId]);
    const [onLeave] = await pool.query("SELECT COUNT(DISTINCT employee_id) as cnt FROM leave_applications WHERE status='approved' AND ? BETWEEN from_date AND to_date AND company_id=?", [new Date().toISOString().split('T')[0], req.companyId]);
    return res.json({ success: true, data: { pending_approvals: pending[0].cnt, mgr_approved: mgrApproved[0].cnt, approved_ytd: approved[0].cnt, on_leave_today: onLeave[0].cnt } });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch summary' });
  }
};
