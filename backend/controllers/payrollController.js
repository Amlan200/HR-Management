'use strict';
const pool = require('../config/db');
const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');
const { computePayslip, round2 } = require('../utils/payrollCalculator');
const { generatePayslipPdf } = require('../utils/payslipPdf');

const PAYSLIP_DIR = path.join(__dirname, '..', 'uploads', 'payslips');
if (!fs.existsSync(PAYSLIP_DIR)) fs.mkdirSync(PAYSLIP_DIR, { recursive: true });

// ─── SALARY STRUCTURES ────────────────────────────────────────────────────────

/**
 * GET /payroll/structures/:employeeId
 * Returns salary structure history for a specific employee
 */
exports.getSalaryStructures = async (req, res) => {
  try {
    const empId = req.params.employeeId;
    const [rows] = await pool.query(
      `SELECT ss.*, e.full_name, e.employee_id as emp_code
       FROM salary_structures ss
       LEFT JOIN employees e ON ss.employee_id = e.id
       WHERE ss.employee_id = ? AND ss.company_id = ?
       ORDER BY ss.effective_from DESC`,
      [empId, req.companyId]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getSalaryStructures:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch salary structures' });
  }
};

/**
 * POST /payroll/structures
 * Create a new salary structure for an employee (deactivates previous active one)
 */
exports.upsertSalaryStructure = async (req, res) => {
  try {
    const {
      employee_id, effective_from, ctc_annual, basic_pay_monthly, hra_monthly,
      conveyance_allowance = 1600, medical_allowance = 1250, special_allowance = 0,
      variable_pay_pct = 0, city_type = 'metro'
    } = req.body;

    if (!employee_id || !effective_from || !ctc_annual || !basic_pay_monthly) {
      return res.status(400).json({
        success: false,
        message: 'employee_id, effective_from, ctc_annual, basic_pay_monthly are required'
      });
    }

    // Validate HRA is provided
    if (hra_monthly === undefined || hra_monthly === null) {
      return res.status(400).json({ success: false, message: 'hra_monthly is required' });
    }

    // Deactivate previous active structure
    await pool.query(
      'UPDATE salary_structures SET is_active = FALSE WHERE employee_id = ? AND is_active = TRUE AND company_id = ?',
      [employee_id, req.companyId]
    );

    const [result] = await pool.query(
      `INSERT INTO salary_structures
        (employee_id, effective_from, ctc_annual, basic_pay_monthly, hra_monthly,
         conveyance_allowance, medical_allowance, special_allowance, variable_pay_pct,
         city_type, is_active, created_by, company_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?, ?)`,
      [employee_id, effective_from, ctc_annual, basic_pay_monthly, hra_monthly,
       conveyance_allowance, medical_allowance, special_allowance, variable_pay_pct,
       city_type, req.user.id, req.companyId]
    );

    const [rows] = await pool.query('SELECT * FROM salary_structures WHERE id = ? AND company_id = ?', [result.insertId, req.companyId]);
    return res.status(201).json({ success: true, data: rows[0], message: 'Salary structure saved successfully' });
  } catch (err) {
    console.error('upsertSalaryStructure:', err);
    return res.status(500).json({ success: false, message: 'Failed to save salary structure' });
  }
};

/**
 * GET /payroll/structures
 * Returns all active salary structures with pagination + search
 */
exports.getAllSalaryStructures = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || '';

    let where = 'WHERE ss.is_active = TRUE AND ss.company_id = ?';
    const params = [req.companyId];
    if (search) {
      where += ' AND (e.full_name LIKE ? OR e.employee_id LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    const [rows] = await pool.query(
      `SELECT ss.*, e.full_name, e.employee_id as emp_code, e.designation,
              d.name as department_name
       FROM salary_structures ss
       LEFT JOIN employees e ON ss.employee_id = e.id
       LEFT JOIN departments d ON e.department_id = d.id
       ${where}
       ORDER BY e.full_name ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total
       FROM salary_structures ss
       LEFT JOIN employees e ON ss.employee_id = e.id
       ${where}`,
      params
    );
    return res.json({ success: true, data: rows, pagination: { page, limit, total } });
  } catch (err) {
    console.error('getAllSalaryStructures:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch salary structures' });
  }
};

// ─── PAYROLL RUNS ─────────────────────────────────────────────────────────────

/**
 * GET /payroll/runs
 * Returns all payroll runs ordered by month DESC
 */
exports.getPayrollRuns = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT pr.*,
        u1.username as prepared_by_name,
        u2.username as approved_by_name,
        u3.username as disbursed_by_name
       FROM payroll_runs pr
       LEFT JOIN users u1 ON pr.prepared_by = u1.id
       LEFT JOIN users u2 ON pr.approved_by = u2.id
       LEFT JOIN users u3 ON pr.disbursed_by = u3.id
       WHERE pr.company_id = ?
       ORDER BY pr.run_month DESC`,
      [req.companyId]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getPayrollRuns:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch payroll runs' });
  }
};

/**
 * POST /payroll/runs
 * Creates a new draft payroll run for a given month
 */
exports.createPayrollRun = async (req, res) => {
  try {
    const { run_month, notes } = req.body;
    if (!run_month || !/^\d{4}-\d{2}$/.test(run_month)) {
      return res.status(400).json({ success: false, message: 'run_month must be in YYYY-MM format' });
    }

    const [existing] = await pool.query(
      'SELECT id, status FROM payroll_runs WHERE run_month = ? AND company_id = ?',
      [run_month, req.companyId]
    );
    if (existing.length) {
      return res.status(409).json({
        success: false,
        message: 'Payroll run already exists for this month',
        existing: existing[0]
      });
    }

    const [result] = await pool.query(
      'INSERT INTO payroll_runs (run_month, status, prepared_by, notes, company_id) VALUES (?, \'draft\', ?, ?, ?)',
      [run_month, req.user.id, notes || null, req.companyId]
    );
    const [rows] = await pool.query('SELECT * FROM payroll_runs WHERE id = ? AND company_id = ?', [result.insertId, req.companyId]);
    return res.status(201).json({ success: true, data: rows[0], message: 'Payroll run created successfully' });
  } catch (err) {
    console.error('createPayrollRun:', err);
    return res.status(500).json({ success: false, message: 'Failed to create payroll run' });
  }
};

// ─── PROCESS PAYROLL (SSE streaming) ─────────────────────────────────────────

/**
 * POST /payroll/runs/:runId/process
 * Bulk calculates payroll for all active employees via SSE
 */
exports.processPayroll = async (req, res) => {
  const runId = parseInt(req.params.runId);

  // Setup Server-Sent Events
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const send = (data) => {
    try {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    } catch (e) {
      // client disconnected
    }
  };

  try {
    // Validate payroll run
    const [runs] = await pool.query('SELECT * FROM payroll_runs WHERE id = ? AND company_id = ?', [runId, req.companyId]);
    if (!runs.length) {
      send({ type: 'error', error: 'Payroll run not found' });
      return res.end();
    }
    const run = runs[0];

    if (run.status === 'disbursed') {
      send({ type: 'error', error: 'This payroll has been disbursed and cannot be reprocessed' });
      return res.end();
    }
    if (run.locked_at) {
      send({ type: 'error', error: 'This payroll is locked and cannot be reprocessed' });
      return res.end();
    }

    const [year, month] = run.run_month.split('-').map(Number);
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0, 23, 59, 59);
    const workingDays = 26; // standard working days per month

    // Fetch all active employees with their salary structures
    const [employees] = await pool.query(
      `SELECT e.*, d.name as department_name,
              ss.id as structure_id,
              ss.basic_pay_monthly, ss.hra_monthly,
              ss.conveyance_allowance, ss.medical_allowance,
              ss.special_allowance, ss.variable_pay_pct, ss.city_type
       FROM employees e
       LEFT JOIN departments d ON e.department_id = d.id
       LEFT JOIN salary_structures ss ON ss.employee_id = e.id AND ss.is_active = TRUE
       WHERE e.deleted_at IS NULL AND e.company_id = ?
       ORDER BY e.full_name ASC`,
      [req.companyId]
    );

    // Fetch Professional Tax slabs (Maharashtra default)
    const [ptSlabs] = await pool.query(
      `SELECT * FROM professional_tax_slabs WHERE state = 'Maharashtra' AND company_id = ? ORDER BY min_salary ASC`,
      [req.companyId]
    );

    const total = employees.length;
    send({ type: 'start', total, message: `Processing payroll for ${total} employees...` });

    // Delete existing draft payslips for this run (allow reprocessing)
    await pool.query(
      `DELETE FROM payslips WHERE payroll_run_id = ? AND status = 'draft' AND company_id = ?`,
      [runId, req.companyId]
    );

    let processed = 0;
    let failed = 0;
    let totalGross = 0;
    let totalDeductions = 0;
    let totalNet = 0;
    const errors = [];

    for (const emp of employees) {
      try {
        // Skip employees without salary structures
        if (!emp.structure_id) {
          errors.push({ employee: emp.full_name, error: 'No active salary structure configured' });
          failed++;
          send({
            type: 'progress',
            processed: processed + failed,
            total,
            failed,
            current: emp.full_name,
            error: 'No salary structure'
          });
          continue;
        }

        // Fetch attendance data for this month
        const [attRows] = await pool.query(
          `SELECT COUNT(DISTINCT DATE(marked_at)) as present_days
           FROM attendance_logs
           WHERE employee_id = ? AND type = 'check_in'
             AND marked_at BETWEEN ? AND ? AND company_id = ?`,
          [emp.id, monthStart, monthEnd, req.companyId]
        );

        // Default to full working days if no attendance data exists
        const presentDays = attRows[0]?.present_days > 0
          ? attRows[0].present_days
          : workingDays;

        // Calculate payslip
        const calculated = computePayslip(emp, presentDays, workingDays, ptSlabs, month);

        // Generate PDF payslip
        const pdfBuffer = await generatePayslipPdf({
          employee: emp,
          payslip: { ...calculated, city_type: emp.city_type },
          company: {
            name: 'HR Payroll Management System',
            address: '123 Business Park, New Delhi - 110001'
          },
          month,
          year
        });

        const pdfFilename = `payslip_${emp.employee_id}_${run.run_month}.pdf`;
        const pdfPath = path.join(PAYSLIP_DIR, pdfFilename);
        fs.writeFileSync(pdfPath, pdfBuffer);

        // Insert/update payslip record
        await pool.query(
          `INSERT INTO payslips
            (payroll_run_id, employee_id, salary_structure_id, working_days, present_days,
             absent_days, lop_days, basic_pay, hra, conveyance_allowance, medical_allowance,
             special_allowance, variable_pay, gross_salary, lop_deduction, epf_employee,
             esi_employee, professional_tax, tds, total_deductions, net_salary,
             employer_epf, employer_esi, pdf_path, status, company_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)
           ON DUPLICATE KEY UPDATE
            salary_structure_id = VALUES(salary_structure_id),
            working_days        = VALUES(working_days),
            present_days        = VALUES(present_days),
            absent_days         = VALUES(absent_days),
            lop_days            = VALUES(lop_days),
            basic_pay           = VALUES(basic_pay),
            hra                 = VALUES(hra),
            conveyance_allowance = VALUES(conveyance_allowance),
            medical_allowance   = VALUES(medical_allowance),
            special_allowance   = VALUES(special_allowance),
            variable_pay        = VALUES(variable_pay),
            gross_salary        = VALUES(gross_salary),
            lop_deduction       = VALUES(lop_deduction),
            epf_employee        = VALUES(epf_employee),
            esi_employee        = VALUES(esi_employee),
            professional_tax    = VALUES(professional_tax),
            tds                 = VALUES(tds),
            total_deductions    = VALUES(total_deductions),
            net_salary          = VALUES(net_salary),
            employer_epf        = VALUES(employer_epf),
            employer_esi        = VALUES(employer_esi),
            pdf_path            = VALUES(pdf_path),
            status              = 'draft',
            updated_at          = NOW()`,
          [
            runId, emp.id, emp.structure_id, workingDays, presentDays,
            calculated.absent_days, calculated.lop_days, calculated.basic_pay,
            calculated.hra, calculated.conveyance_allowance, calculated.medical_allowance,
            calculated.special_allowance, calculated.variable_pay, calculated.gross_salary,
            calculated.lop_deduction, calculated.epf_employee, calculated.esi_employee,
            calculated.professional_tax, calculated.tds, calculated.total_deductions,
            calculated.net_salary, calculated.employer_epf, calculated.employer_esi,
            pdfFilename, req.companyId
          ]
        );

        totalGross += calculated.gross_salary;
        totalDeductions += calculated.total_deductions;
        totalNet += calculated.net_salary;
        processed++;
        send({
          type: 'progress',
          processed: processed + failed,
          total,
          failed,
          current: emp.full_name,
          net_salary: calculated.net_salary
        });
      } catch (empErr) {
        console.error(`Error processing ${emp.full_name}:`, empErr);
        errors.push({ employee: emp.full_name, error: empErr.message });
        failed++;
        send({
          type: 'progress',
          processed: processed + failed,
          total,
          failed,
          current: emp.full_name,
          error: empErr.message
        });
      }
    }

    // Update payroll run summary
    await pool.query(
      `UPDATE payroll_runs
       SET total_employees = ?,
           total_gross     = ?,
           total_deductions = ?,
           total_net       = ?,
           status          = 'pending_approval',
           updated_at      = NOW()
       WHERE id = ? AND company_id = ?`,
      [processed, round2(totalGross), round2(totalDeductions), round2(totalNet), runId, req.companyId]
    );

    send({
      type: 'complete',
      processed,
      failed,
      total,
      totalGross: round2(totalGross),
      totalDeductions: round2(totalDeductions),
      totalNet: round2(totalNet),
      errors,
      message: `Payroll processed: ${processed} successful, ${failed} failed`
    });
  } catch (err) {
    console.error('processPayroll:', err);
    send({ type: 'error', error: err.message });
  }

  res.end();
};

// ─── PAYSLIPS ─────────────────────────────────────────────────────────────────

/**
 * GET /payroll/runs/:runId/payslips
 * Returns paginated payslips for a payroll run
 */
exports.getPayslips = async (req, res) => {
  try {
    const runId = req.params.runId;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const search = req.query.search || '';

    let where = 'WHERE p.payroll_run_id = ? AND p.company_id = ?';
    const params = [runId, req.companyId];
    if (search) {
      where += ' AND (e.full_name LIKE ? OR e.employee_id LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    const [rows] = await pool.query(
      `SELECT p.*,
              e.full_name, e.employee_id as emp_code,
              e.designation, e.bank_account_number,
              d.name as department_name
       FROM payslips p
       LEFT JOIN employees e ON p.employee_id = e.id
       LEFT JOIN departments d ON e.department_id = d.id
       ${where}
       ORDER BY e.full_name ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total
       FROM payslips p
       LEFT JOIN employees e ON p.employee_id = e.id
       ${where}`,
      params
    );
    return res.json({ success: true, data: rows, pagination: { page, limit, total } });
  } catch (err) {
    console.error('getPayslips:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch payslips' });
  }
};

/**
 * GET /payroll/payslips/:id/pdf
 * Downloads the payslip PDF (generates on-demand if missing)
 */
exports.downloadPayslip = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*,
              e.full_name, e.employee_id as emp_code,
              e.designation, e.bank_account_number,
              e.pan_number, e.date_of_joining,
              d.name as department_name,
              pr.run_month
       FROM payslips p
       LEFT JOIN employees e ON p.employee_id = e.id
       LEFT JOIN departments d ON e.department_id = d.id
       LEFT JOIN payroll_runs pr ON p.payroll_run_id = pr.id
       WHERE p.id = ? AND p.company_id = ?`,
      [req.params.id, req.companyId]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Payslip not found' });
    }

    const payslip = rows[0];

    // Authorization: employee can only download their own payslip
    if (req.user.role === 'employee' && req.user.employee_id !== payslip.employee_id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    // Try to serve existing PDF file
    if (payslip.pdf_path) {
      const pdfPath = path.join(PAYSLIP_DIR, payslip.pdf_path);
      if (fs.existsSync(pdfPath)) {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${payslip.pdf_path}"`);
        return fs.createReadStream(pdfPath).pipe(res);
      }
    }

    // Regenerate PDF on-demand if file is missing
    const [year, month] = payslip.run_month.split('-').map(Number);
    const [ptSlabs] = await pool.query(
      `SELECT * FROM professional_tax_slabs WHERE state = 'Maharashtra' AND company_id = ? ORDER BY min_salary ASC`,
      [req.companyId]
    );
    const [[empRow]] = await pool.query(
      `SELECT e.*, d.name as department_name
       FROM employees e
       LEFT JOIN departments d ON e.department_id = d.id
       WHERE e.id = ? AND e.company_id = ?`,
      [payslip.employee_id, req.companyId]
    );

    const pdfBuffer = await generatePayslipPdf({
      employee: empRow || {},
      payslip,
      company: { name: 'HR Payroll Management System', address: '123 Business Park, New Delhi - 110001' },
      month,
      year
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition',
      `attachment; filename="payslip_${payslip.emp_code}_${payslip.run_month}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    console.error('downloadPayslip:', err);
    return res.status(500).json({ success: false, message: 'Failed to generate payslip PDF' });
  }
};

// ─── APPROVAL WORKFLOW ────────────────────────────────────────────────────────

/**
 * POST /payroll/runs/:runId/action
 * State machine: submit → pending_approval → approved → disbursed
 */
exports.approvePayroll = async (req, res) => {
  try {
    const runId = req.params.runId;
    const { action, note } = req.body; // submit | approve | reject | disburse

    if (!action) {
      return res.status(400).json({ success: false, message: 'action is required' });
    }

    const [runs] = await pool.query('SELECT * FROM payroll_runs WHERE id = ? AND company_id = ?', [runId, req.companyId]);
    if (!runs.length) {
      return res.status(404).json({ success: false, message: 'Payroll run not found' });
    }
    const run = runs[0];

    // State machine transitions
    const transitions = {
      draft:              { submit: 'pending_approval' },
      pending_approval:   { approve: 'approved', reject: 'draft' },
      approved:           { disburse: 'disbursed' },
    };

    if (!transitions[run.status]?.[action]) {
      return res.status(400).json({
        success: false,
        message: `Action '${action}' is not valid for current status '${run.status}'`
      });
    }

    const newStatus = transitions[run.status][action];
    const updates = { status: newStatus };

    if (action === 'approve') {
      updates.approved_by = req.user.id;
      updates.approved_at = new Date();
      updates.locked_at = new Date(); // lock payroll after approval
    }
    if (action === 'disburse') {
      updates.disbursed_by = req.user.id;
      updates.disbursed_at = new Date();
    }

    const setClause = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    await pool.query(
      `UPDATE payroll_runs SET ${setClause}, updated_at = NOW() WHERE id = ? AND company_id = ?`,
      [...Object.values(updates), runId, req.companyId]
    );

    // Finalize payslips when approved
    if (action === 'approve') {
      await pool.query(
        `UPDATE payslips SET status = 'finalized' WHERE payroll_run_id = ? AND company_id = ?`,
        [runId, req.companyId]
      );
    }

    // Log the approval action
    await pool.query(
      'INSERT INTO payroll_approvals (payroll_run_id, action, performed_by, note, company_id) VALUES (?, ?, ?, ?, ?)',
      [runId, action, req.user.id, note || null, req.companyId]
    );

    const [updated] = await pool.query('SELECT * FROM payroll_runs WHERE id = ? AND company_id = ?', [runId, req.companyId]);
    return res.json({
      success: true,
      data: updated[0],
      message: `Payroll ${action}d successfully`
    });
  } catch (err) {
    console.error('approvePayroll:', err);
    return res.status(500).json({ success: false, message: 'Failed to update payroll status' });
  }
};

// ─── BANK TRANSFER SHEET ──────────────────────────────────────────────────────

/**
 * GET /payroll/runs/:runId/bank-sheet
 * Generates an Excel bank transfer file (NEFT format)
 */
exports.getBankSheet = async (req, res) => {
  try {
    const runId = req.params.runId;

    const [payslips] = await pool.query(
      `SELECT e.full_name, e.employee_id as emp_code,
              e.bank_account_number, e.ifsc_code,
              p.net_salary
       FROM payslips p
       LEFT JOIN employees e ON p.employee_id = e.id
       WHERE p.payroll_run_id = ? AND p.company_id = ?
       ORDER BY e.full_name ASC`,
      [runId, req.companyId]
    );

    const [runs] = await pool.query(
      'SELECT run_month FROM payroll_runs WHERE id = ? AND company_id = ?',
      [runId, req.companyId]
    );
    const runMonth = runs[0]?.run_month || '';

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'HR Payroll System';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('NEFT Transfer');
    sheet.columns = [
      { header: 'Sr No',                key: 'sr',       width: 8  },
      { header: 'Employee Name',         key: 'name',     width: 30 },
      { header: 'Employee ID',           key: 'emp_code', width: 15 },
      { header: 'Bank Account Number',   key: 'account',  width: 25 },
      { header: 'IFSC Code',             key: 'ifsc',     width: 15 },
      { header: 'Net Salary (INR)',       key: 'amount',   width: 20 },
      { header: 'Payment Mode',          key: 'mode',     width: 15 },
      { header: 'Remarks',               key: 'remarks',  width: 30 },
    ];

    // Style header row
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } };
    headerRow.alignment = { horizontal: 'center', vertical: 'middle' };
    headerRow.height = 22;

    // Add data rows
    let totalAmount = 0;
    payslips.forEach((row, i) => {
      const net = parseFloat(row.net_salary) || 0;
      totalAmount += net;

      const dataRow = sheet.addRow({
        sr:       i + 1,
        name:     row.full_name,
        emp_code: row.emp_code,
        account:  row.bank_account_number || '',
        ifsc:     row.ifsc_code || '',
        amount:   net,
        mode:     'NEFT',
        remarks:  `Salary - ${runMonth}`
      });

      // Alternate row shading
      if (i % 2 === 0) {
        dataRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F4FF' } };
      }
      dataRow.getCell('amount').numFmt = '#,##0.00';
    });

    // Total row
    const totalRow = sheet.addRow({
      sr: '',
      name: 'TOTAL',
      amount: totalAmount
    });
    totalRow.font = { bold: true };
    totalRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
    totalRow.getCell('amount').numFmt = '#,##0.00';
    totalRow.getCell('amount').border = { top: { style: 'medium' } };

    res.setHeader('Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition',
      `attachment; filename="bank-transfer-${runMonth}.xlsx"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('getBankSheet:', err);
    return res.status(500).json({ success: false, message: 'Failed to generate bank sheet' });
  }
};

// ─── PROFESSIONAL TAX SLABS ───────────────────────────────────────────────────

/**
 * GET /payroll/pt-slabs
 * Returns all professional tax slabs
 */
exports.getPtSlabs = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM professional_tax_slabs WHERE company_id = ? ORDER BY state, min_salary',
      [req.companyId]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getPtSlabs:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch PT slabs' });
  }
};

/**
 * POST /payroll/pt-slabs
 * Creates a new professional tax slab
 */
exports.upsertPtSlab = async (req, res) => {
  try {
    const {
      state, min_salary, max_salary, monthly_tax,
      is_feb_exception = false, feb_tax = 0
    } = req.body;

    if (!state || min_salary === undefined || monthly_tax === undefined) {
      return res.status(400).json({
        success: false,
        message: 'state, min_salary, monthly_tax are required'
      });
    }

    const [result] = await pool.query(
      `INSERT INTO professional_tax_slabs
        (state, min_salary, max_salary, monthly_tax, is_feb_exception, feb_tax, company_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [state, min_salary, max_salary || null, monthly_tax, is_feb_exception, feb_tax, req.companyId]
    );

    const [rows] = await pool.query(
      'SELECT * FROM professional_tax_slabs WHERE id = ? AND company_id = ?',
      [result.insertId, req.companyId]
    );
    return res.status(201).json({ success: true, data: rows[0], message: 'PT slab created' });
  } catch (err) {
    console.error('upsertPtSlab:', err);
    return res.status(500).json({ success: false, message: 'Failed to create PT slab' });
  }
};

// ─── PAYROLL SUMMARY ──────────────────────────────────────────────────────────

/**
 * GET /payroll/summary
 * Returns aggregate payroll statistics
 */
exports.getPayrollSummary = async (req, res) => {
  try {
    const [[stats]] = await pool.query(`
      SELECT
        COUNT(*)                                                        AS total_runs,
        COALESCE(SUM(total_net), 0)                                     AS total_disbursed,
        COALESCE(SUM(total_employees), 0)                               AS total_employee_months,
        COALESCE(SUM(CASE WHEN status = 'disbursed' THEN total_net ELSE 0 END), 0)
                                                                        AS disbursed_amount,
        COALESCE(SUM(CASE WHEN status = 'approved'  THEN total_net ELSE 0 END), 0)
                                                                        AS pending_disbursal_amount,
        MAX(run_month)                                                  AS last_run_month
      FROM payroll_runs
      WHERE company_id = ?
    `, [req.companyId]);

    const [latest] = await pool.query(
      'SELECT * FROM payroll_runs WHERE company_id = ? ORDER BY run_month DESC LIMIT 1',
      [req.companyId]
    );

    const [[structureStats]] = await pool.query(`
      SELECT COUNT(*) AS employees_with_structures
      FROM salary_structures WHERE is_active = TRUE AND company_id = ?
    `, [req.companyId]);

    return res.json({
      success: true,
      data: {
        ...stats,
        latest_run: latest[0] || null,
        employees_with_structures: structureStats.employees_with_structures
      }
    });
  } catch (err) {
    console.error('getPayrollSummary:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch payroll summary' });
  }
};

/**
 * GET /payroll/runs/:runId
 * Returns details of a specific payroll run
 */
exports.getPayrollRun = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT pr.*,
        u1.username as prepared_by_name,
        u2.username as approved_by_name,
        u3.username as disbursed_by_name
       FROM payroll_runs pr
       LEFT JOIN users u1 ON pr.prepared_by = u1.id
       LEFT JOIN users u2 ON pr.approved_by = u2.id
       LEFT JOIN users u3 ON pr.disbursed_by = u3.id
       WHERE pr.id = ? AND pr.company_id = ?`,
      [req.params.runId, req.companyId]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Payroll run not found' });
    }

    // Include approval history
    const [approvals] = await pool.query(
      `SELECT pa.*, u.username as performed_by_name
       FROM payroll_approvals pa
       LEFT JOIN users u ON pa.performed_by = u.id
       WHERE pa.payroll_run_id = ? AND pa.company_id = ?
       ORDER BY pa.created_at ASC`,
      [req.params.runId, req.companyId]
    );

    return res.json({ success: true, data: { ...rows[0], approvals } });
  } catch (err) {
    console.error('getPayrollRun:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch payroll run' });
  }
};
