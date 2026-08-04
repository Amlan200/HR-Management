const pool = require('../config/db');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

const getDateRange = (type, date) => {
  const d = date ? new Date(date) : new Date();
  let start, end;
  if (type === 'daily') {
    start = new Date(d); start.setHours(0, 0, 0, 0);
    end = new Date(d); end.setHours(23, 59, 59, 999);
  } else if (type === 'weekly') {
    const day = d.getDay();
    start = new Date(d); start.setDate(d.getDate() - day); start.setHours(0, 0, 0, 0);
    end = new Date(start); end.setDate(start.getDate() + 6); end.setHours(23, 59, 59, 999);
  } else { // monthly
    start = new Date(d.getFullYear(), d.getMonth(), 1);
    end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
  }
  return { start, end };
};

exports.getReport = async (req, res) => {
  try {
    const type = req.query.type || 'daily';
    const date = req.query.date;
    const department = req.query.department || '';
    const { start, end } = getDateRange(type, date);

    let conditions = ['al.marked_at BETWEEN ? AND ?', 'al.company_id = ?'];
    let params = [start, end, req.companyId];
    if (department) { conditions.push('d.name = ?'); params.push(department); }
    const where = 'WHERE ' + conditions.join(' AND ');

    const [rows] = await pool.query(
      `SELECT
        e.id as employee_db_id,
        e.employee_id as emp_code,
        e.full_name,
        d.name as department,
        DATE(al.marked_at) as attendance_date,
        MAX(CASE WHEN al.type='check_in' THEN TIME(al.marked_at) END) as check_in_time,
        MAX(CASE WHEN al.type='check_out' THEN TIME(al.marked_at) END) as check_out_time,
        MAX(al.is_late) as is_late,
        MAX(al.is_early_departure) as is_early_departure,
        MAX(al.work_mode) as work_mode,
        COUNT(al.id) as total_records
       FROM attendance_logs al
       LEFT JOIN employees e ON al.employee_id = e.id
       LEFT JOIN departments d ON e.department_id = d.id
       ${where}
       GROUP BY e.id, DATE(al.marked_at)
       ORDER BY attendance_date DESC, e.full_name ASC`,
      params
    );

    // Summary stats including work mode breakdown
    const stats = {
      total_present: rows.length,
      total_late: rows.filter(r => r.is_late).length,
      total_early: rows.filter(r => r.is_early_departure).length,
      by_work_mode: {
        office: rows.filter(r => r.work_mode === 'office').length,
        wfh: rows.filter(r => r.work_mode === 'wfh').length,
        field: rows.filter(r => r.work_mode === 'field').length,
      },
      date_range: { start: start.toISOString(), end: end.toISOString(), type }
    };

    return res.json({ success: true, data: rows, stats });
  } catch (err) {
    console.error('getReport error:', err);
    return res.status(500).json({ success: false, message: 'Failed to generate report' });
  }
};

exports.exportReportExcel = async (req, res) => {
  try {
    const type = req.query.type || 'monthly';
    const date = req.query.date;
    const { start, end } = getDateRange(type, date);

    const [rows] = await pool.query(
      `SELECT
        e.employee_id as emp_code, e.full_name, d.name as department,
        DATE(al.marked_at) as attendance_date,
        MAX(CASE WHEN al.type='check_in' THEN TIME(al.marked_at) END) as check_in_time,
        MAX(CASE WHEN al.type='check_out' THEN TIME(al.marked_at) END) as check_out_time,
        MAX(al.is_late) as is_late,
        MAX(al.is_early_departure) as is_early_departure,
        MAX(al.work_mode) as work_mode
       FROM attendance_logs al
       LEFT JOIN employees e ON al.employee_id = e.id
       LEFT JOIN departments d ON e.department_id = d.id
       WHERE al.marked_at BETWEEN ? AND ? AND al.company_id = ?
       GROUP BY e.id, DATE(al.marked_at)
       ORDER BY attendance_date DESC, e.full_name ASC`,
      [start, end, req.companyId]
    );

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'HR Payroll System';

    // Sheet 1: Detailed report
    const sheet = workbook.addWorksheet('Attendance Report');
    sheet.columns = [
      { header: 'Employee ID', key: 'emp_code', width: 15 },
      { header: 'Full Name', key: 'full_name', width: 25 },
      { header: 'Department', key: 'department', width: 20 },
      { header: 'Date', key: 'attendance_date', width: 15 },
      { header: 'Check In', key: 'check_in_time', width: 12 },
      { header: 'Check Out', key: 'check_out_time', width: 12 },
      { header: 'Work Mode', key: 'work_mode', width: 12 },
      { header: 'Late', key: 'is_late', width: 8 },
      { header: 'Early Departure', key: 'is_early_departure', width: 15 },
    ];
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } };
    rows.forEach(row => sheet.addRow({
      ...row,
      is_late: row.is_late ? 'Yes' : 'No',
      is_early_departure: row.is_early_departure ? 'Yes' : 'No',
      work_mode: (row.work_mode || 'office').toUpperCase()
    }));

    // Sheet 2: Work mode summary
    const summarySheet = workbook.addWorksheet('Work Mode Summary');
    summarySheet.columns = [
      { header: 'Work Mode', key: 'mode', width: 15 },
      { header: 'Count', key: 'count', width: 10 },
    ];
    summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    summarySheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } };
    const modeMap = { office: 0, wfh: 0, field: 0 };
    rows.forEach(r => { if (modeMap[r.work_mode] !== undefined) modeMap[r.work_mode]++; });
    Object.entries(modeMap).forEach(([mode, count]) => summarySheet.addRow({ mode: mode.toUpperCase(), count }));

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=attendance-report-${type}-${Date.now()}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('exportReportExcel error:', err);
    return res.status(500).json({ success: false, message: 'Failed to export Excel' });
  }
};

exports.exportReportPdf = async (req, res) => {
  try {
    const type = req.query.type || 'monthly';
    const date = req.query.date;
    const { start, end } = getDateRange(type, date);

    const [rows] = await pool.query(
      `SELECT
        e.employee_id as emp_code, e.full_name, d.name as department,
        DATE(al.marked_at) as attendance_date,
        MAX(CASE WHEN al.type='check_in' THEN TIME(al.marked_at) END) as check_in_time,
        MAX(CASE WHEN al.type='check_out' THEN TIME(al.marked_at) END) as check_out_time,
        MAX(al.is_late) as is_late,
        MAX(al.work_mode) as work_mode
       FROM attendance_logs al
       LEFT JOIN employees e ON al.employee_id = e.id
       LEFT JOIN departments d ON e.department_id = d.id
       WHERE al.marked_at BETWEEN ? AND ? AND al.company_id = ?
       GROUP BY e.id, DATE(al.marked_at)
       ORDER BY attendance_date DESC, e.full_name ASC`,
      [start, end, req.companyId]
    );

    const doc = new PDFDocument({ margin: 30, size: 'A4', layout: 'landscape' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=attendance-report-${Date.now()}.pdf`);
    doc.pipe(res);

    doc.fontSize(16).fillColor('#1E40AF').text('Attendance Report', { align: 'center' });
    doc.fontSize(10).fillColor('#6B7280').text(
      `Period: ${start.toDateString()} - ${end.toDateString()} | Generated: ${new Date().toLocaleString()}`,
      { align: 'center' }
    );
    doc.moveDown();

    const colWidths = [75, 120, 90, 70, 60, 60, 55, 50];
    const headers = ['Emp ID', 'Full Name', 'Department', 'Date', 'Check In', 'Check Out', 'Mode', 'Late'];
    let x = 30, y = doc.y;
    doc.font('Helvetica-Bold').fontSize(9);
    doc.rect(30, y - 4, 780, 18).fill('#1E40AF');
    headers.forEach((h, i) => {
      doc.fillColor('#FFFFFF').text(h, x, y, { width: colWidths[i] });
      x += colWidths[i];
    });
    doc.moveDown();
    doc.font('Helvetica').fontSize(8);
    rows.forEach((row, idx) => {
      y = doc.y; x = 30;
      if (idx % 2 === 0) doc.rect(30, y - 2, 780, 14).fill('#F0F4FF').stroke();
      const vals = [
        row.emp_code,
        row.full_name,
        row.department || '',
        row.attendance_date ? new Date(row.attendance_date).toLocaleDateString() : '',
        row.check_in_time || '-',
        row.check_out_time || '-',
        (row.work_mode || 'office').toUpperCase(),
        row.is_late ? 'Yes' : 'No'
      ];
      vals.forEach((v, i) => {
        doc.fillColor('#1F2937').text(String(v || ''), x, y, { width: colWidths[i] });
        x += colWidths[i];
      });
      doc.moveDown(0.3);
      if (doc.y > 550) doc.addPage({ layout: 'landscape' });
    });
    doc.end();
  } catch (err) {
    console.error('exportReportPdf error:', err);
    return res.status(500).json({ success: false, message: 'Failed to export PDF' });
  }
};
