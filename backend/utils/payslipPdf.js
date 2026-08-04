'use strict';
const PDFDocument = require('pdfkit');
const { numberToWords } = require('./payrollCalculator');

/**
 * Generate a payslip PDF as a Buffer.
 * @param {Object} data - { employee, payslip, company, month, year }
 * @returns {Promise<Buffer>}
 */
const generatePayslipPdf = (data) => {
  return new Promise((resolve, reject) => {
    const { employee, payslip, company = {}, month, year } = data;
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    doc.on('data', c => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = 515; // usable width
    const BLUE = '#1E40AF';
    const LIGHT_BLUE = '#EFF6FF';
    const DARK = '#111827';
    const GRAY = '#6B7280';
    const GREEN = '#166534';
    const RED = '#991B1B';

    const monthNames = ['January','February','March','April','May','June',
      'July','August','September','October','November','December'];
    const monthName = monthNames[(parseInt(month) || 1) - 1];
    const fmt = (n) => '₹' + parseFloat(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

    // ── HEADER ──
    doc.rect(40, 40, W, 70).fill(BLUE);
    doc.fillColor('white').font('Helvetica-Bold').fontSize(20)
      .text(company.name || 'HR Payroll Management System', 55, 52, { width: W - 20 });
    doc.font('Helvetica').fontSize(9)
      .text(company.address || '123 Business Park, New Delhi - 110001', 55, 76);
    doc.font('Helvetica-Bold').fontSize(11).fillColor('white')
      .text(`PAYSLIP — ${monthName.toUpperCase()} ${year}`, 55, 92, { width: W - 20, align: 'right' });

    let y = 128;

    // ── EMPLOYEE DETAILS ──
    doc.rect(40, y, W, 16).fill(LIGHT_BLUE);
    doc.fillColor(BLUE).font('Helvetica-Bold').fontSize(9)
      .text('EMPLOYEE DETAILS', 45, y + 4);
    y += 20;

    const empFields = [
      ['Employee Name', employee.full_name || ''],
      ['Employee ID', employee.employee_id || ''],
      ['Designation', employee.designation || ''],
      ['Department', employee.department_name || ''],
      ['Date of Joining', employee.date_of_joining
        ? new Date(employee.date_of_joining).toLocaleDateString('en-IN') : ''],
      ['Bank Account', maskAccount(employee.bank_account_number)],
      ['PAN Number', maskPan(employee.pan_number)],
      ['City Type', payslip.city_type === 'metro' ? 'Metro' : 'Non-Metro'],
    ];

    const colW = W / 2 - 10;
    empFields.forEach((field, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 40 + col * (colW + 20);
      const fy = y + row * 18;
      if (i % 2 === 0 && row % 2 === 0) {
        doc.rect(x - 5, fy - 2, W + 10, 18).fill('#F9FAFB');
      }
      doc.fillColor(GRAY).font('Helvetica').fontSize(8).text(field[0] + ':', x, fy);
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(8).text(field[1], x + 90, fy);
    });
    y += Math.ceil(empFields.length / 2) * 18 + 10;

    // ── ATTENDANCE ──
    doc.rect(40, y, W, 16).fill(LIGHT_BLUE);
    doc.fillColor(BLUE).font('Helvetica-Bold').fontSize(9).text('ATTENDANCE', 45, y + 4);
    y += 20;
    const attFields = [
      ['Total Working Days', payslip.working_days],
      ['Days Present', payslip.present_days],
      ['Days Absent', payslip.absent_days],
      ['Loss of Pay Days', payslip.lop_days],
    ];
    attFields.forEach((f, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 40 + col * (colW + 20);
      const fy = y + row * 18;
      doc.fillColor(GRAY).font('Helvetica').fontSize(8).text(f[0] + ':', x, fy);
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(8).text(String(f[1] || 0), x + 120, fy);
    });
    y += 2 * 18 + 12;

    // ── EARNINGS & DEDUCTIONS TABLES ──
    const halfW = (W - 10) / 2;

    // Table headers
    doc.rect(40, y, halfW, 18).fill(BLUE);
    doc.rect(40 + halfW + 10, y, halfW, 18).fill('#991B1B');
    doc.fillColor('white').font('Helvetica-Bold').fontSize(9);
    doc.text('EARNINGS', 45, y + 5, { width: halfW - 10 });
    doc.text('AMOUNT (₹)', 40 + halfW - 70, y + 5, { width: 70, align: 'right' });
    doc.text('DEDUCTIONS', 45 + halfW + 10, y + 5, { width: halfW - 10 });
    doc.text('AMOUNT (₹)', 40 + halfW + 10 + halfW - 70, y + 5, { width: 70, align: 'right' });
    y += 18;

    const earnings = [
      ['Basic Pay', payslip.basic_pay],
      ['HRA', payslip.hra],
      ['Conveyance Allowance', payslip.conveyance_allowance],
      ['Medical Allowance', payslip.medical_allowance],
      ['Special Allowance', payslip.special_allowance],
      ...(payslip.variable_pay > 0 ? [['Variable Pay', payslip.variable_pay]] : []),
      ...(payslip.lop_deduction > 0 ? [['(-) LOP Deduction', -payslip.lop_deduction]] : []),
    ];

    const deductions = [
      ['EPF (Employee 12%)', payslip.epf_employee],
      ...(payslip.esi_employee > 0 ? [['ESI (Employee 0.75%)', payslip.esi_employee]] : []),
      ...(payslip.professional_tax > 0 ? [['Professional Tax', payslip.professional_tax]] : []),
      ...(payslip.tds > 0 ? [['TDS (Income Tax)', payslip.tds]] : []),
    ];

    const maxRows = Math.max(earnings.length, deductions.length);
    for (let i = 0; i < maxRows; i++) {
      const rowY = y + i * 18;
      if (i % 2 === 0) {
        doc.rect(40, rowY, halfW, 18).fill('#F0F4FF');
        doc.rect(40 + halfW + 10, rowY, halfW, 18).fill('#FFF0F0');
      }
      if (earnings[i]) {
        doc.fillColor(earnings[i][1] < 0 ? RED : DARK).font('Helvetica').fontSize(8)
          .text(earnings[i][0], 45, rowY + 5, { width: halfW - 80 });
        doc.font('Helvetica-Bold').fontSize(8)
          .text(fmt(Math.abs(earnings[i][1])), 40 + halfW - 70, rowY + 5, { width: 65, align: 'right' });
      }
      if (deductions[i]) {
        doc.fillColor(DARK).font('Helvetica').fontSize(8)
          .text(deductions[i][0], 45 + halfW + 10, rowY + 5, { width: halfW - 80 });
        doc.fillColor(RED).font('Helvetica-Bold').fontSize(8)
          .text(fmt(deductions[i][1]), 40 + halfW + 10 + halfW - 70, rowY + 5, { width: 65, align: 'right' });
      }
    }
    y += maxRows * 18;

    // Totals row
    doc.rect(40, y, halfW, 20).fill(BLUE);
    doc.rect(40 + halfW + 10, y, halfW, 20).fill('#7F1D1D');
    doc.fillColor('white').font('Helvetica-Bold').fontSize(9);
    doc.text('GROSS SALARY', 45, y + 6, { width: halfW - 80 });
    doc.text(fmt(payslip.gross_salary), 40 + halfW - 70, y + 6, { width: 65, align: 'right' });
    doc.text('TOTAL DEDUCTIONS', 45 + halfW + 10, y + 6, { width: halfW - 80 });
    doc.text(fmt(payslip.total_deductions), 40 + halfW + 10 + halfW - 70, y + 6, { width: 65, align: 'right' });
    y += 28;

    // ── NET PAY ──
    doc.rect(40, y, W, 48).fill(LIGHT_BLUE);
    doc.rect(40, y, W, 48).stroke('#1E40AF');
    doc.fillColor(BLUE).font('Helvetica-Bold').fontSize(11)
      .text('NET PAY (Take Home)', 55, y + 8);
    doc.fillColor(GREEN).font('Helvetica-Bold').fontSize(20)
      .text(fmt(payslip.net_salary), 55, y + 8, { width: W - 20, align: 'right' });
    doc.fillColor(GRAY).font('Helvetica').fontSize(8)
      .text('Amount in Words: ' + numberToWords(payslip.net_salary), 55, y + 32, { width: W - 20 });
    y += 60;

    // ── EMPLOYER CONTRIBUTIONS ──
    doc.fillColor(GRAY).font('Helvetica').fontSize(7.5)
      .text(
        `Employer PF Contribution: ${fmt(payslip.employer_epf)}    Employer ESI Contribution: ${fmt(payslip.employer_esi || 0)}`,
        40, y, { width: W }
      );
    y += 16;

    // ── FOOTER ──
    doc.moveTo(40, y).lineTo(555, y).stroke('#E5E7EB');
    y += 8;
    doc.fillColor(GRAY).font('Helvetica').fontSize(7)
      .text('This is a computer-generated payslip and does not require a signature.', 40, y, { width: W, align: 'center' })
      .text(`Generated on ${new Date().toLocaleString('en-IN')}`, 40, y + 10, { width: W, align: 'center' });

    doc.end();
  });
};

const maskAccount = (acc) => {
  if (!acc) return 'N/A';
  const s = String(acc);
  return s.length > 4 ? 'XXXX' + s.slice(-4) : s;
};

const maskPan = (pan) => {
  if (!pan) return 'N/A';
  const s = String(pan).toUpperCase();
  return s.length >= 10 ? s.slice(0, 2) + 'XXXXXXX' + s.slice(-1) : s;
};

module.exports = { generatePayslipPdf };
