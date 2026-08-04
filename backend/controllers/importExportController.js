const pool = require('../config/db');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { parseCsvFile } = require('../utils/csvParser');
const { generateEmployeeId } = require('../utils/employeeIdGenerator');
const { logAudit } = require('../utils/auditLogger');
const fs = require('fs');

// POST /api/import/csv
exports.importCsv = async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No CSV file uploaded' });
  try {
    const { records, errors } = await parseCsvFile(req.file.path);

    const results = { success: 0, failed: 0, errors: [...errors] };

    for (const record of records) {
      try {
        // Resolve department name to ID
        let department_id = null;
        if (record.department) {
          const [deptRows] = await pool.query('SELECT id FROM departments WHERE name = ? AND company_id = ?', [record.department, req.companyId]);
          if (deptRows.length) department_id = deptRows[0].id;
        }
        let salary_grade_id = null;
        if (record.salary_grade) {
          const [gradeRows] = await pool.query('SELECT id FROM salary_grades WHERE grade = ? AND company_id = ?', [record.salary_grade, req.companyId]);
          if (gradeRows.length) salary_grade_id = gradeRows[0].id;
        }

        const employee_id = await generateEmployeeId();
        const [result] = await pool.query(
          `INSERT INTO employees 
            (employee_id, full_name, email, phone, department_id, designation,
             date_of_joining, salary_grade_id, bank_account_number, pan_number,
             emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, company_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [employee_id, record.full_name, record.email, record.phone, department_id, record.designation,
           record.date_of_joining, salary_grade_id, record.bank_account_number, record.pan_number,
           record.emergency_contact_name, record.emergency_contact_phone, record.emergency_contact_relationship, req.companyId]
        );
        await logAudit({ tableName: 'employees', recordId: result.insertId, action: 'CREATE', newValues: record, performedBy: req.user, req });
        results.success++;
      } catch (rowErr) {
        results.failed++;
        results.errors.push({ row: record._row, errors: [rowErr.message], data: record });
      }
    }

    // Cleanup uploaded file
    fs.unlink(req.file.path, () => {});

    return res.json({ success: true, message: `Imported ${results.success} employees`, results });
  } catch (err) {
    console.error('importCsv error:', err);
    return res.status(500).json({ success: false, message: 'Failed to process CSV file' });
  }
};

// GET /api/export/excel
exports.exportExcel = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT e.employee_id, e.full_name, e.email, e.phone, e.address,
              d.name AS department, e.designation, e.date_of_joining,
              sg.grade AS salary_grade, e.bank_account_number, e.pan_number,
              e.emergency_contact_name, e.emergency_contact_phone,
              e.emergency_contact_relationship, e.status, e.created_at
       FROM employees e
       LEFT JOIN departments d ON e.department_id = d.id
       LEFT JOIN salary_grades sg ON e.salary_grade_id = sg.id
       WHERE e.deleted_at IS NULL AND e.company_id = ?
       ORDER BY e.employee_id`,
      [req.companyId]
    );

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'HR Payroll System';
    const sheet = workbook.addWorksheet('Employees');

    sheet.columns = [
      { header: 'Employee ID', key: 'employee_id', width: 18 },
      { header: 'Full Name', key: 'full_name', width: 25 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Phone', key: 'phone', width: 15 },
      { header: 'Department', key: 'department', width: 20 },
      { header: 'Designation', key: 'designation', width: 20 },
      { header: 'Date of Joining', key: 'date_of_joining', width: 15 },
      { header: 'Salary Grade', key: 'salary_grade', width: 12 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Bank Account', key: 'bank_account_number', width: 20 },
      { header: 'PAN Number', key: 'pan_number', width: 15 },
      { header: 'Emergency Contact', key: 'emergency_contact_name', width: 25 },
      { header: 'Emergency Phone', key: 'emergency_contact_phone', width: 15 },
    ];

    // Style header row
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } };
    sheet.getRow(1).alignment = { horizontal: 'center' };

    rows.forEach(row => sheet.addRow(row));

    // Alternating row colors
    for (let i = 2; i <= rows.length + 1; i++) {
      if (i % 2 === 0) {
        sheet.getRow(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F4FF' } };
      }
    }

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=employees-${Date.now()}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('exportExcel error:', err);
    return res.status(500).json({ success: false, message: 'Failed to export Excel' });
  }
};

// GET /api/export/pdf
exports.exportPdf = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT e.employee_id, e.full_name, e.email, d.name AS department,
              e.designation, e.date_of_joining, sg.grade AS salary_grade, e.status
       FROM employees e
       LEFT JOIN departments d ON e.department_id = d.id
       LEFT JOIN salary_grades sg ON e.salary_grade_id = sg.id
       WHERE e.deleted_at IS NULL AND e.company_id = ?
       ORDER BY e.employee_id`,
      [req.companyId]
    );

    const doc = new PDFDocument({ margin: 30, size: 'A4', layout: 'landscape' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=employees-${Date.now()}.pdf`);
    doc.pipe(res);

    // Title
    doc.fontSize(18).fillColor('#1E40AF').text('Employee Directory', { align: 'center' });
    doc.fontSize(10).fillColor('#6B7280').text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
    doc.moveDown();

    // Table headers
    const colWidths = [90, 140, 100, 90, 100, 80, 60, 60];
    const headers = ['Employee ID', 'Full Name', 'Email', 'Department', 'Designation', 'Date of Joining', 'Grade', 'Status'];
    let x = 30, y = doc.y;

    doc.font('Helvetica-Bold').fontSize(9).fillColor('#FFFFFF');
    doc.rect(30, y - 4, 780, 18).fill('#1E40AF');
    headers.forEach((h, i) => {
      doc.fillColor('#FFFFFF').text(h, x, y, { width: colWidths[i], align: 'left' });
      x += colWidths[i];
    });
    doc.moveDown();

    // Table rows
    doc.font('Helvetica').fontSize(8);
    rows.forEach((row, idx) => {
      y = doc.y;
      x = 30;
      if (idx % 2 === 0) {
        doc.rect(30, y - 2, 780, 14).fill('#F0F4FF').stroke();
      }
      const values = [
        row.employee_id, row.full_name, row.email, row.department || '',
        row.designation || '', row.date_of_joining ? new Date(row.date_of_joining).toLocaleDateString() : '',
        row.salary_grade || '', row.status
      ];
      values.forEach((v, i) => {
        doc.fillColor('#1F2937').text(String(v || ''), x, y, { width: colWidths[i], align: 'left' });
        x += colWidths[i];
      });
      doc.moveDown(0.3);
      if (doc.y > 550) { doc.addPage({ layout: 'landscape' }); }
    });

    doc.end();
  } catch (err) {
    console.error('exportPdf error:', err);
    return res.status(500).json({ success: false, message: 'Failed to export PDF' });
  }
};

// GET /api/import/template — CSV template download
exports.getCsvTemplate = async (req, res) => {
  const headers = 'full_name,email,phone,department,designation,date_of_joining,salary_grade,bank_account_number,pan_number,emergency_contact_name,emergency_contact_phone,emergency_contact_relationship';
  const example = 'John Doe,john.doe@example.com,9876543210,Engineering,Software Engineer,2024-01-15,G3,1234567890123456,ABCDE1234F,Jane Doe,9876543211,Spouse';
  const csv = `${headers}\n${example}`;
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=employee-import-template.csv');
  return res.send(csv);
};
