'use strict';
const nodemailer = require('nodemailer');
const pool = require('../config/db');

function generateOTP() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function getTransporter() {
  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  }
  // Fallback to Ethereal for development
  const testAccount = await nodemailer.createTestAccount();
  return nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    auth: { user: testAccount.user, pass: testAccount.pass }
  });
}

/**
 * Generate OTP, store in DB, send to user's email.
 * Returns: { sent: true, previewUrl } or throws
 */
async function sendOTP(userId, email, username) {
  const otp = generateOTP();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1050); // 5 minutes
  
  console.log(`🔐 [DEVELOPMENT OTP] Code for ${username} (${email}): ${otp}`);

  await pool.query(
    'UPDATE users SET otp_code=?, otp_expires_at=?, otp_attempts=0, otp_locked_until=NULL WHERE id=?',
    [otp, expiresAt, userId]
  );

  const transporter = await getTransporter();
  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM || '"HR System" <noreply@hrpayroll.com>',
    to: email,
    subject: '🔐 Your Login OTP — HR Payroll System',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden">
        <div style="background:linear-gradient(135deg,#1e3a5f,#2563eb);padding:28px;text-align:center">
          <h2 style="color:#fff;margin:0;font-size:20px">HR Payroll System</h2>
          <p style="color:#93c5fd;margin:6px 0 0">Two-Factor Authentication</p>
        </div>
        <div style="padding:32px">
          <p style="color:#374151;margin:0 0 8px">Hello <strong>${username}</strong>,</p>
          <p style="color:#6b7280;margin:0 0 24px;font-size:14px">Your one-time login code is:</p>
          <div style="background:#f3f4f6;border-radius:8px;padding:20px;text-align:center;letter-spacing:12px;font-size:36px;font-weight:700;color:#1e3a5f">${otp}</div>
          <p style="color:#ef4444;font-size:13px;margin:16px 0 0;text-align:center">⏱ Expires in <strong>5 minutes</strong>. Max 3 attempts.</p>
          <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
          <p style="color:#9ca3af;font-size:12px;margin:0">If you did not attempt to log in, please contact your administrator immediately.</p>
        </div>
      </div>
    `
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) console.log('📧 OTP Preview URL:', previewUrl);

  return { sent: true, previewUrl };
}

/**
 * Verify OTP for a user. Returns { valid: true } or throws with reason.
 */
async function verifyOTP(userId, submittedOtp) {
  const [rows] = await pool.query(
    'SELECT otp_code, otp_expires_at, otp_attempts, otp_locked_until FROM users WHERE id=?',
    [userId]
  );
  if (!rows.length) throw new Error('User not found');

  const user = rows[0];

  if (user.otp_locked_until && new Date(user.otp_locked_until) > new Date()) {
    const mins = Math.ceil((new Date(user.otp_locked_until) - new Date()) / 60000);
    throw new Error(`OTP locked. Try again in ${mins} minute(s).`);
  }

  if (!user.otp_code || !user.otp_expires_at) throw new Error('No OTP requested');
  if (new Date(user.otp_expires_at) < new Date()) throw new Error('OTP has expired. Please login again.');

  if (user.otp_code !== submittedOtp) {
    const newAttempts = (user.otp_attempts || 0) + 1;
    if (newAttempts >= 3) {
      const lockUntil = new Date(Date.now() + 30 * 60 * 1000);
      await pool.query(
        'UPDATE users SET otp_attempts=?, otp_locked_until=?, otp_code=NULL WHERE id=?',
        [newAttempts, lockUntil, userId]
      );
      throw new Error('Too many OTP attempts. Account OTP locked for 30 minutes.');
    }
    await pool.query('UPDATE users SET otp_attempts=? WHERE id=?', [newAttempts, userId]);
    throw new Error(`Invalid OTP. ${3 - newAttempts} attempt(s) remaining.`);
  }

  // Clear OTP on success
  await pool.query(
    'UPDATE users SET otp_code=NULL, otp_expires_at=NULL, otp_attempts=0 WHERE id=?',
    [userId]
  );

  return { valid: true };
}

module.exports = { sendOTP, verifyOTP };
