'use strict';
const nodemailer = require('nodemailer');
require('dotenv').config();

// Create transporter — uses env config or falls back to Ethereal test account
let transporter;

const getTransporter = async () => {
  if (transporter) return transporter;
  
  if (process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  } else {
    // Ethereal test account for development
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      auth: { user: testAccount.user, pass: testAccount.pass }
    });
    console.log('📧 Using Ethereal test email. Preview at: https://ethereal.email');
  }
  return transporter;
};

const emailTemplates = {
  leaveApplied: (data) => ({
    subject: `Leave Application Submitted - ${data.employeeName} (${data.leaveType})`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f8fafc;border-radius:12px;overflow:hidden">
        <div style="background:linear-gradient(135deg,#1e40af,#3b82f6);padding:28px 32px">
          <h1 style="color:white;margin:0;font-size:20px">📋 Leave Application</h1>
          <p style="color:#bfdbfe;margin:4px 0 0;font-size:13px">HR Payroll Management System</p>
        </div>
        <div style="padding:28px 32px;background:white">
          <p style="color:#374151;font-size:15px">Hello <strong>${data.managerName || 'Manager'}</strong>,</p>
          <p style="color:#6b7280"><strong>${data.employeeName}</strong> has submitted a leave application for your approval.</p>
          <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:16px;margin:20px 0">
            <table style="width:100%;border-collapse:collapse">
              <tr><td style="color:#6b7280;padding:6px 0;font-size:13px">Leave Type</td><td style="font-weight:600;color:#1e40af">${data.leaveType}</td></tr>
              <tr><td style="color:#6b7280;padding:6px 0;font-size:13px">From Date</td><td style="font-weight:600">${data.fromDate}</td></tr>
              <tr><td style="color:#6b7280;padding:6px 0;font-size:13px">To Date</td><td style="font-weight:600">${data.toDate}</td></tr>
              <tr><td style="color:#6b7280;padding:6px 0;font-size:13px">Total Days</td><td style="font-weight:600;color:#059669">${data.totalDays} day(s)</td></tr>
              <tr><td style="color:#6b7280;padding:6px 0;font-size:13px">Reason</td><td style="font-weight:600">${data.reason}</td></tr>
            </table>
          </div>
          <div style="text-align:center;margin:24px 0">
            <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/leave/approvals" 
               style="background:#1e40af;color:white;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px">Review Application →</a>
          </div>
        </div>
        <div style="background:#f8fafc;padding:16px 32px;text-align:center">
          <p style="color:#9ca3af;font-size:12px;margin:0">This is an automated email from HR Payroll System.</p>
        </div>
      </div>
    `
  }),

  leaveStatusUpdate: (data) => ({
    subject: `Leave ${data.status} - ${data.leaveType} (${data.fromDate} to ${data.toDate})`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f8fafc;border-radius:12px;overflow:hidden">
        <div style="background:${data.status === 'approved' ? 'linear-gradient(135deg,#065f46,#059669)' : data.status === 'rejected' ? 'linear-gradient(135deg,#7f1d1d,#dc2626)' : 'linear-gradient(135deg,#1e40af,#3b82f6)'};padding:28px 32px">
          <h1 style="color:white;margin:0;font-size:20px">${data.status === 'approved' ? '✅ Leave Approved' : data.status === 'rejected' ? '❌ Leave Rejected' : '⏳ Leave Update'}</h1>
        </div>
        <div style="padding:28px 32px;background:white">
          <p>Hello <strong>${data.employeeName}</strong>,</p>
          <p>Your leave application has been <strong>${data.status}</strong>.</p>
          <div style="background:#f9fafb;border-radius:8px;padding:16px;margin:20px 0">
            <table style="width:100%;border-collapse:collapse">
              <tr><td style="color:#6b7280;padding:6px 0;font-size:13px">Leave Type</td><td style="font-weight:600">${data.leaveType}</td></tr>
              <tr><td style="color:#6b7280;padding:6px 0;font-size:13px">Period</td><td style="font-weight:600">${data.fromDate} to ${data.toDate} (${data.totalDays} days)</td></tr>
              ${data.comment ? `<tr><td style="color:#6b7280;padding:6px 0;font-size:13px">Comment</td><td style="font-style:italic">${data.comment}</td></tr>` : ''}
            </table>
          </div>
          <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/leave" 
             style="background:#1e40af;color:white;padding:10px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px">View My Leaves →</a>
        </div>
      </div>
    `
  }),

  hrNotification: (data) => ({
    subject: `[HR Action Required] Leave ${data.managerStatus} by Manager - ${data.employeeName}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <div style="background:linear-gradient(135deg,#4c1d95,#7c3aed);padding:28px 32px;border-radius:12px 12px 0 0">
          <h1 style="color:white;margin:0;font-size:20px">🔔 HR Action Required</h1>
        </div>
        <div style="padding:28px 32px;background:white">
          <p>Manager has <strong>${data.managerStatus}</strong> a leave request from <strong>${data.employeeName}</strong>.</p>
          <p>Please review and take final action.</p>
          <div style="background:#faf5ff;border:1px solid #e9d5ff;border-radius:8px;padding:16px;margin:20px 0">
            <table style="width:100%;border-collapse:collapse">
              <tr><td style="color:#6b7280;padding:6px 0;font-size:13px">Employee</td><td style="font-weight:600">${data.employeeName}</td></tr>
              <tr><td style="color:#6b7280;padding:6px 0;font-size:13px">Leave Type</td><td style="font-weight:600">${data.leaveType}</td></tr>
              <tr><td style="color:#6b7280;padding:6px 0;font-size:13px">Period</td><td style="font-weight:600">${data.fromDate} to ${data.toDate}</td></tr>
              <tr><td style="color:#6b7280;padding:6px 0;font-size:13px">Manager Comment</td><td style="font-style:italic">${data.managerComment || 'None'}</td></tr>
            </table>
          </div>
          <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/leave/hr" 
             style="background:#7c3aed;color:white;padding:10px 24px;border-radius:8px;text-decoration:none;font-weight:600">Review Now →</a>
        </div>
      </div>
    `
  })
};

const sendEmail = async (to, templateName, data) => {
  try {
    const transport = await getTransporter();
    const template = emailTemplates[templateName]?.(data);
    if (!template) throw new Error(`Unknown email template: ${templateName}`);

    const info = await transport.sendMail({
      from: process.env.SMTP_FROM || '"HR Payroll System" <hr@company.com>',
      to,
      subject: template.subject,
      html: template.html
    });

    // Log preview URL for Ethereal
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) console.log(`📧 Email preview: ${previewUrl}`);
    
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.error('Email send error:', err.message);
    return { success: false, error: err.message };
  }
};

module.exports = { sendEmail, emailTemplates };
