'use strict';
const pool = require('../config/db');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const path = require('path');
const { logEvent, getIP, getUA } = require('../utils/auditLogger');
const { decrypt } = require('../utils/encryption');

// ---- Helper: role-based dept filter ----
function getDeptFilter(user) {
  if (user.role === 'admin' || user.role === 'hr_manager') return null; // all depts
  if (user.role === 'manager' && user.department_id) return user.department_id;
  return -1; // no access
}

function formatCurrency(amount) {
  return '₹' + parseFloat(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ---- Audit on download ----
async function auditDownload(req, reportName, format, params) {
  await logEvent({
    userId: req.user.id, username: req.user.username, role: req.user.role,
    action: 'REPORT_DOWNLOAD', tableName: 'reports', recordId: null,
    newValues: { report: reportName, format, params },
    ipAddress: getIP(req), userAgent: getUA(req)
  });
}

// ===== 1. MONTHLY PAYROLL SUMMARY =====
exports.payrollSummary = async (req, res) => {
  try {
    const deptId = getDeptFilter(req.user);
    if (deptId === -1) return res.status(403).json({ success: false, message: 'Access denied' });

    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const format = (req.query.format || 'excel').toLowerCase();

    let sql = `SELECT e.employee_id, e.full_name, d.name as department, e.designation,
                      pr.basic_pay, pr.hra, pr.conveyance_allowance, pr.medical_allowance,
                      pr.special_allowance, pr.variable_pay, pr.gross_salary,
                      pr.epf_employee, pr.esi_employee, pr.professional_tax, pr.tds_amount,
                      pr.total_deductions, pr.net_pay, pr.lop_days, pr.working_days, pr.status
               FROM payroll_runs pr
               JOIN employees e ON pr.employee_id = e.id
               LEFT JOIN departments d ON e.department_id = d.id
               WHERE MONTH(pr.pay_period_start) = ? AND YEAR(pr.pay_period_start) = ? AND pr.company_id = ?`;
    const params = [month, year, req.companyId];
    if (deptId) { sql += ' AND e.department_id = ?'; params.push(deptId); }
    sql += ' ORDER BY d.name, e.full_name';

    const [rows] = await pool.query(sql, params);
    await auditDownload(req, 'Monthly Payroll Summary', format, { month, year });

    if (format === 'pdf') {
      const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=payroll_summary_${year}_${month}.pdf`);
      doc.pipe(res);
      doc.fontSize(16).fillColor('#1e3a5f').text(`Monthly Payroll Summary — ${month}/${year}`, { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(9).fillColor('#333');
      const headers = ['Emp ID', 'Name', 'Dept', 'Basic', 'HRA', 'Gross', 'EPF', 'ESI', 'PT', 'TDS', 'Net Pay'];
      const colW = [60, 90, 70, 55, 50, 60, 50, 45, 40, 55, 65];
      let x = 40, y = doc.y + 10;
      doc.rect(x, y, colW.reduce((a, b) => a + b, 0), 16).fill('#1e3a5f');
      let cx = x;
      headers.forEach((h, i) => {
        doc.fillColor('#fff').text(h, cx + 2, y + 3, { width: colW[i], lineBreak: false });
        cx += colW[i];
      });
      y += 18;
      rows.forEach((r, ri) => {
        if (y > 500) { doc.addPage({ layout: 'landscape' }); y = 40; }
        doc.rect(x, y - 2, colW.reduce((a, b) => a + b, 0), 14).fill(ri % 2 === 0 ? '#f8fafc' : '#fff');
        const vals = [
          r.employee_id, r.full_name, r.department || '',
          formatCurrency(r.basic_pay), formatCurrency(r.hra), formatCurrency(r.gross_salary),
          formatCurrency(r.epf_employee), formatCurrency(r.esi_employee),
          formatCurrency(r.professional_tax), formatCurrency(r.tds_amount), formatCurrency(r.net_pay)
        ];
        cx = x;
        vals.forEach((v, i) => {
          doc.fillColor('#333').text(String(v), cx + 2, y, { width: colW[i] - 2, lineBreak: false });
          cx += colW[i];
        });
        y += 14;
      });
      doc.end();
    } else {
      const wb = new ExcelJS.Workbook();
      wb.creator = 'HR Payroll System';
      const ws = wb.addWorksheet(`Payroll ${month}-${year}`);
      ws.addRow([`Monthly Payroll Summary — ${month}/${year}`]);
      ws.mergeCells('A1:S1');
      ws.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF1e3a5f' } };
      ws.addRow([]);
      const headerRow = ws.addRow([
        'Emp ID', 'Name', 'Department', 'Designation', 'Basic Pay', 'HRA',
        'Conveyance', 'Medical', 'Special Allow', 'Variable Pay', 'Gross Salary',
        'EPF(Emp)', 'ESI(Emp)', 'Prof Tax', 'TDS', 'Total Deductions', 'Net Pay', 'LOP Days', 'Status'
      ]);
      headerRow.eachCell(cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1e3a5f' } };
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      });
      rows.forEach(r => {
        ws.addRow([
          r.employee_id, r.full_name, r.department || '', r.designation || '',
          r.basic_pay, r.hra, r.conveyance_allowance, r.medical_allowance,
          r.special_allowance, r.variable_pay, r.gross_salary,
          r.epf_employee, r.esi_employee, r.professional_tax, r.tds_amount,
          r.total_deductions, r.net_pay, r.lop_days, r.status
        ]);
      });
      ws.columns.forEach(col => { col.width = 14; });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=payroll_summary_${year}_${month}.xlsx`);
      await wb.xlsx.write(res);
      res.end();
    }
  } catch (err) {
    console.error('Payroll summary report error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ===== 2. ATTENDANCE REGISTER =====
exports.attendanceRegister = async (req, res) => {
  try {
    const deptId = getDeptFilter(req.user);
    if (deptId === -1) return res.status(403).json({ success: false, message: 'Access denied' });
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const format = (req.query.format || 'excel').toLowerCase();

    let sql = `SELECT e.employee_id, e.full_name, d.name as department,
                      DATE(a.check_in_time) as date,
                      TIME(a.check_in_time) as check_in,
                      TIME(a.check_out_time) as check_out,
                      a.work_mode, a.status as att_status
               FROM employees e
               LEFT JOIN attendance_logs a ON a.employee_id = e.id AND MONTH(a.check_in_time)=? AND YEAR(a.check_in_time)=? AND a.company_id = ?
               LEFT JOIN departments d ON e.department_id = d.id
               WHERE e.status='active' AND e.deleted_at IS NULL AND e.company_id = ?`;
    const params = [month, year, req.companyId, req.companyId];
    if (deptId) { sql += ' AND e.department_id = ?'; params.push(deptId); }
    sql += ' ORDER BY e.full_name, date';
    const [rows] = await pool.query(sql, params);
    await auditDownload(req, 'Attendance Register', format, { month, year });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(`Attendance ${month}-${year}`);
    ws.addRow([`Attendance Register — ${month}/${year}`]);
    ws.mergeCells('A1:H1');
    ws.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF1e3a5f' } };
    ws.addRow([]);
    const headerRow = ws.addRow(['Emp ID', 'Name', 'Department', 'Date', 'Check In', 'Check Out', 'Work Mode', 'Status']);
    headerRow.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1e3a5f' } };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    });
    rows.forEach(r => {
      const row = ws.addRow([
        r.employee_id, r.full_name, r.department || '',
        r.date || '', r.check_in || '', r.check_out || '',
        r.work_mode || '', r.att_status || ''
      ]);
      if (!r.date) {
        row.eachCell(cell => {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3cd' } };
        });
      }
    });
    ws.columns.forEach(col => { col.width = 16; });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=attendance_register_${year}_${month}.xlsx`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Attendance register error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ===== 3. LEAVE BALANCE SHEET =====
exports.leaveBalanceSheet = async (req, res) => {
  try {
    const deptId = getDeptFilter(req.user);
    if (deptId === -1) return res.status(403).json({ success: false, message: 'Access denied' });
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const format = (req.query.format || 'excel').toLowerCase();

    let sql = `SELECT e.employee_id, e.full_name, d.name as department,
                      lt.name as leave_type, lt.max_days_per_year as entitled,
                      COALESCE(lb.balance, 0) as balance,
                      COALESCE(lb.used, 0) as used,
                      COALESCE(lb.carry_forward, 0) as carry_forward
               FROM employees e
               CROSS JOIN leave_types lt
               LEFT JOIN leave_balances lb ON lb.employee_id = e.id AND lb.leave_type_id = lt.id AND lb.year = ? AND lb.company_id = ?
               LEFT JOIN departments d ON e.department_id = d.id
               WHERE e.status='active' AND e.deleted_at IS NULL AND e.company_id = ? AND lt.company_id = ?`;
    const params = [year, req.companyId, req.companyId, req.companyId];
    if (deptId) { sql += ' AND e.department_id = ?'; params.push(deptId); }
    sql += ' ORDER BY e.full_name, lt.name';
    const [rows] = await pool.query(sql, params);
    await auditDownload(req, 'Leave Balance Sheet', format, { year });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(`Leave Balance ${year}`);
    ws.addRow([`Leave Balance Sheet — ${year}`]);
    ws.mergeCells('A1:H1');
    ws.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF1e3a5f' } };
    ws.addRow([]);
    const headerRow = ws.addRow(['Emp ID', 'Name', 'Department', 'Leave Type', 'Entitled', 'Used', 'Balance', 'Carry Forward']);
    headerRow.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1e3a5f' } };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    });
    rows.forEach(r => {
      ws.addRow([r.employee_id, r.full_name, r.department || '', r.leave_type, r.entitled, r.used, r.balance, r.carry_forward]);
    });
    ws.columns.forEach(col => { col.width = 16; });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=leave_balance_${year}.xlsx`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Leave balance report error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ===== 4. EPF CHALLAN (ECR FORMAT) =====
exports.epfChallan = async (req, res) => {
  try {
    if (getDeptFilter(req.user) === -1) return res.status(403).json({ success: false, message: 'Access denied' });
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const year = parseInt(req.query.year) || new Date().getFullYear();

    const [rows] = await pool.query(
      `SELECT e.employee_id, e.full_name, e.pan_number,
              pr.basic_pay, pr.epf_employee, pr.epf_employer, pr.gross_salary
       FROM payroll_runs pr
       JOIN employees e ON pr.employee_id = e.id
       WHERE MONTH(pr.pay_period_start)=? AND YEAR(pr.pay_period_start)=? AND pr.status='approved' AND pr.company_id = ?
       ORDER BY e.employee_id`,
      [month, year, req.companyId]
    );
    await auditDownload(req, 'EPF Challan', 'excel', { month, year });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('EPF ECR');
    ws.addRow([`EPF Challan (ECR Format) — ${month}/${year}`]);
    ws.mergeCells('A1:G1');
    ws.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF1e3a5f' } };
    ws.addRow([]);
    const headerRow = ws.addRow(['UAN/Emp ID', 'Name', 'PAN', 'Basic Pay', 'EPF (Employee 12%)', 'EPF (Employer 12%)', 'Total EPF']);
    headerRow.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1e3a5f' } };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    });

    let totalEmpEPF = 0, totalErEPF = 0;
    rows.forEach(r => {
      const pan = decrypt(r.pan_number) || '';
      const empEPF = parseFloat(r.epf_employee) || 0;
      const erEPF = parseFloat(r.epf_employer) || 0;
      totalEmpEPF += empEPF;
      totalErEPF += erEPF;
      ws.addRow([
        r.employee_id, r.full_name, pan, r.basic_pay,
        empEPF.toFixed(2), erEPF.toFixed(2), (empEPF + erEPF).toFixed(2)
      ]);
    });

    ws.addRow([]);
    const totRow = ws.addRow([
      'TOTAL', '', '', '',
      totalEmpEPF.toFixed(2), totalErEPF.toFixed(2), (totalEmpEPF + totalErEPF).toFixed(2)
    ]);
    totRow.eachCell(cell => {
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFe8f4fd' } };
    });

    ws.columns.forEach(col => { col.width = 18; });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=epf_challan_${year}_${month}.xlsx`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('EPF challan error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ===== 5. ESI CHALLAN =====
exports.esiChallan = async (req, res) => {
  try {
    if (getDeptFilter(req.user) === -1) return res.status(403).json({ success: false, message: 'Access denied' });
    const month = parseInt(req.query.month) || new Date().getMonth() + 1;
    const year = parseInt(req.query.year) || new Date().getFullYear();

    const [rows] = await pool.query(
      `SELECT e.employee_id, e.full_name, e.pan_number,
              pr.gross_salary, pr.esi_employee, pr.esi_employer
       FROM payroll_runs pr
       JOIN employees e ON pr.employee_id = e.id
       WHERE MONTH(pr.pay_period_start)=? AND YEAR(pr.pay_period_start)=? AND pr.status='approved' AND pr.company_id = ?
         AND pr.esi_employee > 0
       ORDER BY e.employee_id`,
      [month, year, req.companyId]
    );
    await auditDownload(req, 'ESI Challan', 'excel', { month, year });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('ESI Challan');
    ws.addRow([`ESI Challan — ${month}/${year}`]);
    ws.mergeCells('A1:F1');
    ws.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF1e3a5f' } };
    ws.addRow([]);
    const headerRow = ws.addRow(['Emp ID', 'Name', 'PAN', 'Gross Salary', 'ESI (Employee 0.75%)', 'ESI (Employer 3.25%)']);
    headerRow.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1e3a5f' } };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    });

    let totalEmpESI = 0, totalErESI = 0;
    rows.forEach(r => {
      const pan = decrypt(r.pan_number) || '';
      const empESI = parseFloat(r.esi_employee) || 0;
      const erESI = parseFloat(r.esi_employer) || 0;
      totalEmpESI += empESI;
      totalErESI += erESI;
      ws.addRow([r.employee_id, r.full_name, pan, r.gross_salary, empESI.toFixed(2), erESI.toFixed(2)]);
    });

    ws.addRow([]);
    const totRow = ws.addRow(['TOTAL', '', '', '', totalEmpESI.toFixed(2), totalErESI.toFixed(2)]);
    totRow.eachCell(cell => {
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFe8f4fd' } };
    });

    ws.columns.forEach(col => { col.width = 20; });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=esi_challan_${year}_${month}.xlsx`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('ESI challan error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ===== 6. EMPLOYEE MASTER REPORT =====
exports.employeeMaster = async (req, res) => {
  try {
    const deptId = getDeptFilter(req.user);
    if (deptId === -1) return res.status(403).json({ success: false, message: 'Access denied' });
    const format = (req.query.format || 'excel').toLowerCase();

    let sql = `SELECT e.employee_id, e.full_name, e.email, e.phone, e.gender,
                      e.date_of_birth, e.date_of_joining, e.designation, e.employment_type,
                      d.name as department, e.status,
                      e.pan_number, e.bank_account_number
               FROM employees e
               LEFT JOIN departments d ON e.department_id = d.id
               WHERE e.deleted_at IS NULL AND e.company_id = ?`;
    const params = [req.companyId];
    if (deptId) { sql += ' AND e.department_id = ?'; params.push(deptId); }
    sql += ' ORDER BY d.name, e.full_name';

    const [rows] = await pool.query(sql, params);
    await auditDownload(req, 'Employee Master', format, { deptId });

    // Decrypt sensitive fields
    const decryptedRows = rows.map(r => ({
      ...r,
      pan_number: decrypt(r.pan_number) || '',
      bank_account_number: decrypt(r.bank_account_number) || ''
    }));

    const wb = new ExcelJS.Workbook();
    wb.creator = 'HR Payroll System';
    const ws = wb.addWorksheet('Employee Master');
    ws.addRow(['Employee Master Report']);
    ws.mergeCells('A1:M1');
    ws.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF1e3a5f' } };
    ws.addRow([]);
    const headerRow = ws.addRow([
      'Emp ID', 'Full Name', 'Email', 'Phone', 'Gender',
      'Date of Birth', 'Date of Joining', 'Designation', 'Employment Type',
      'Department', 'Status', 'PAN Number', 'Bank Account'
    ]);
    headerRow.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1e3a5f' } };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    });
    decryptedRows.forEach(r => {
      ws.addRow([
        r.employee_id, r.full_name, r.email, r.phone || '', r.gender || '',
        r.date_of_birth || '', r.date_of_joining || '', r.designation || '',
        r.employment_type || '', r.department || '', r.status,
        r.pan_number, r.bank_account_number
      ]);
    });
    ws.columns.forEach(col => { col.width = 18; });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=employee_master.xlsx');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Employee master error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ===== 7. TDS SUMMARY (FORM 24Q DATA) =====
exports.tdsSummary = async (req, res) => {
  try {
    if (getDeptFilter(req.user) === -1) return res.status(403).json({ success: false, message: 'Access denied' });
    const year = parseInt(req.query.year) || new Date().getFullYear();

    const [rows] = await pool.query(
      `SELECT e.employee_id, e.full_name, e.pan_number,
              SUM(pr.gross_salary) as total_gross,
              SUM(pr.tds_amount) as total_tds,
              SUM(pr.net_pay) as total_net,
              COUNT(pr.id) as months_paid
       FROM payroll_runs pr
       JOIN employees e ON pr.employee_id = e.id
       WHERE YEAR(pr.pay_period_start)=? AND pr.status='approved' AND pr.company_id = ?
       GROUP BY e.id, e.employee_id, e.full_name, e.pan_number
       ORDER BY e.employee_id`,
      [year, req.companyId]
    );
    await auditDownload(req, 'TDS Summary', 'excel', { year });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('TDS Summary');
    ws.addRow([`TDS Summary (Form 24Q) — FY ${year}-${year + 1}`]);
    ws.mergeCells('A1:G1');
    ws.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF1e3a5f' } };
    ws.addRow([]);
    const headerRow = ws.addRow(['Emp ID', 'Name', 'PAN', 'Total Gross', 'Total TDS Deducted', 'Total Net Pay', 'Months Paid']);
    headerRow.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1e3a5f' } };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    });

    let grandTDS = 0;
    rows.forEach(r => {
      const pan = decrypt(r.pan_number) || '';
      const tds = parseFloat(r.total_tds) || 0;
      grandTDS += tds;
      ws.addRow([
        r.employee_id, r.full_name, pan,
        parseFloat(r.total_gross).toFixed(2),
        tds.toFixed(2),
        parseFloat(r.total_net).toFixed(2),
        r.months_paid
      ]);
    });

    ws.addRow([]);
    const totRow = ws.addRow(['TOTAL', '', '', '', grandTDS.toFixed(2), '', '']);
    totRow.eachCell(cell => {
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFfef9c3' } };
    });

    ws.columns.forEach(col => { col.width = 20; });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=tds_summary_${year}.xlsx`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('TDS summary error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ===== 8. AUDIT TRAIL REPORT =====
exports.auditTrail = async (req, res) => {
  try {
    // Only admin can access audit trail
    if (req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Admin access required' });

    const from = req.query.from || new Date(new Date().setDate(1)).toISOString().slice(0, 10);
    const to = req.query.to || new Date().toISOString().slice(0, 10);
    const format = (req.query.format || 'excel').toLowerCase();
    const actionFilter = req.query.action || null;

    let sql = `SELECT al.id, al.performed_by_username, al.table_name, al.record_id,
                      al.action, al.old_values, al.new_values,
                      al.ip_address, al.user_agent, al.created_at
               FROM audit_logs al
               WHERE DATE(al.created_at) BETWEEN ? AND ? AND al.company_id = ?`;
    const params = [from, to, req.companyId];
    if (actionFilter) { sql += ' AND al.action = ?'; params.push(actionFilter); }
    sql += ' ORDER BY al.created_at DESC LIMIT 5000';

    const [rows] = await pool.query(sql, params);
    await auditDownload(req, 'Audit Trail', format, { from, to, action: actionFilter });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Audit Trail');
    ws.addRow([`Audit Trail Report — ${from} to ${to}`]);
    ws.mergeCells('A1:J1');
    ws.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF1e3a5f' } };
    ws.addRow([]);
    const headerRow = ws.addRow([
      'ID', 'User', 'Table', 'Record ID', 'Action',
      'Old Values', 'New Values', 'IP Address', 'User Agent', 'Timestamp'
    ]);
    headerRow.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1e3a5f' } };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    });

    const actionColors = {
      'LOGIN': 'FFd1fae5', 'LOGOUT': 'FFe0f2fe',
      'LOGIN_FAILED': 'FFfee2e2', 'ACCOUNT_LOCKED': 'FFfee2e2',
      '2FA_FAILED': 'FFfee2e2', 'DELETE': 'FFfee2e2',
      'CREATE': 'FFd1fae5', 'UPDATE': 'FFfef9c3',
      'PAYROLL_RUN': 'FFede9fe', 'REPORT_DOWNLOAD': 'FFf0f9ff',
      'BACKUP_CREATED': 'FFe8f4fd', 'PASSWORD_CHANGE': 'FFfff7ed'
    };

    rows.forEach(r => {
      const row = ws.addRow([
        r.id, r.performed_by_username || '', r.table_name, r.record_id || '',
        r.action,
        r.old_values ? JSON.stringify(r.old_values).slice(0, 200) : '',
        r.new_values ? JSON.stringify(r.new_values).slice(0, 200) : '',
        r.ip_address || '', r.user_agent ? String(r.user_agent).slice(0, 60) : '',
        r.created_at
      ]);
      const color = actionColors[r.action];
      if (color) {
        row.getCell(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
      }
    });

    ws.columns.forEach((col, i) => {
      col.width = [6, 16, 14, 10, 16, 40, 40, 14, 30, 20][i] || 16;
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=audit_trail_${from}_${to}.xlsx`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Audit trail report error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};
