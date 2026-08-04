'use strict';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../config/db');
const { sendOTP, verifyOTP } = require('../utils/otpService');
const { logEvent, getIP, getUA } = require('../utils/auditLogger');
const rateLimit = require('express-rate-limit');

exports.loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again in 15 minutes' }
});

function signAccessToken(userId, role, companyId) {
  return jwt.sign(
    { userId, role, companyId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
}

function signRefreshToken(userId, companyId) {
  return jwt.sign(
    { userId, companyId, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET + '_refresh',
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' }
  );
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function storeRefreshToken(userId, companyId, refreshToken, req) {
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await pool.query(
    `DELETE FROM refresh_tokens WHERE user_id=? AND id NOT IN (
       SELECT id FROM (SELECT id FROM refresh_tokens WHERE user_id=? ORDER BY created_at DESC LIMIT 4) t
     )`,
    [userId, userId]
  );
  await pool.query(
    'INSERT INTO refresh_tokens (user_id, company_id, token_hash, expires_at, ip_address, user_agent) VALUES (?,?,?,?,?,?)',
    [userId, companyId, tokenHash, expiresAt, getIP(req), getUA(req)]
  );
}

function setRefreshCookie(res, refreshToken) {
  res.cookie('hr_refresh_token', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

async function getCompanyBranding(companyId) {
  if (!companyId) return null;
  try {
    const [rows] = await pool.query(
      'SELECT company_id, company_name, company_logo, subscription_plan, subscription_status, setup_complete FROM companies WHERE company_id = ?',
      [companyId]
    );
    return rows[0] || null;
  } catch { return null; }
}

exports.login = async (req, res) => {
  const ip = getIP(req);
  const ua = getUA(req);
  try {
    const { username, password } = req.body;

    const [rows] = await pool.query(
      'SELECT id, username, email, password_hash, role, employee_id, company_id, is_active, failed_login_attempts, locked_until FROM users WHERE username=? OR email=?',
      [username, username]
    );

    if (!rows.length) {
      await logEvent({ action: 'LOGIN_FAILED', tableName: 'users', recordId: null, ipAddress: ip, userAgent: ua, newValues: { username } });
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const user = rows[0];

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const mins = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
      return res.status(423).json({ success: false, message: `Account locked. Try again in ${mins} minute(s).`, locked: true, lockedUntil: user.locked_until });
    }

    if (!user.is_active) {
      return res.status(401).json({ success: false, message: 'Account is disabled' });
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      const newFails = (user.failed_login_attempts || 0) + 1;
      if (newFails >= 5) {
        const lockUntil = new Date(Date.now() + 30 * 60 * 1000);
        await pool.query('UPDATE users SET failed_login_attempts=?, locked_until=? WHERE id=?', [newFails, lockUntil, user.id]);
        return res.status(423).json({ success: false, message: 'Account locked for 30 minutes after too many failed attempts.', locked: true });
      }
      await pool.query('UPDATE users SET failed_login_attempts=? WHERE id=?', [newFails, user.id]);
      return res.status(401).json({ success: false, message: `Invalid credentials. ${5 - newFails} attempt(s) remaining.` });
    }

    await pool.query('UPDATE users SET failed_login_attempts=0, locked_until=NULL, last_login=NOW() WHERE id=?', [user.id]);

    if (['admin', 'hr_manager'].includes(user.role)) {
      await sendOTP(user.id, user.email, user.username);
      await logEvent({ userId: user.id, username: user.username, role: user.role, action: '2FA_SENT', tableName: 'users', recordId: user.id, ipAddress: ip, userAgent: ua });
      return res.json({ success: true, requires2FA: true, userId: user.id, message: 'OTP sent to your registered email.' });
    }

    const companyBranding = await getCompanyBranding(user.company_id);
    const accessToken = signAccessToken(user.id, user.role, user.company_id);
    const refreshToken = signRefreshToken(user.id, user.company_id);
    await storeRefreshToken(user.id, user.company_id, refreshToken, req);
    setRefreshCookie(res, refreshToken);

    await logEvent({ userId: user.id, username: user.username, role: user.role, action: 'LOGIN', tableName: 'users', recordId: user.id, ipAddress: ip, userAgent: ua });

    return res.json({
      success: true,
      requires2FA: false,
      token: accessToken,
      user: { id: user.id, username: user.username, email: user.email, role: user.role, employeeId: user.employee_id, companyId: user.company_id },
      company: companyBranding
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

exports.verify2FA = async (req, res) => {
  const ip = getIP(req);
  const ua = getUA(req);
  try {
    const { userId, otp } = req.body;
    const [rows] = await pool.query(
      'SELECT id, username, email, role, employee_id, company_id, is_active FROM users WHERE id=?',
      [userId]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'User not found' });
    const user = rows[0];
    await verifyOTP(userId, otp);
    const companyBranding = await getCompanyBranding(user.company_id);
    const accessToken = signAccessToken(user.id, user.role, user.company_id);
    const refreshToken = signRefreshToken(user.id, user.company_id);
    await storeRefreshToken(user.id, user.company_id, refreshToken, req);
    setRefreshCookie(res, refreshToken);
    await logEvent({ userId: user.id, username: user.username, role: user.role, action: '2FA_VERIFIED', tableName: 'users', recordId: user.id, ipAddress: ip, userAgent: ua });
    await logEvent({ userId: user.id, username: user.username, role: user.role, action: 'LOGIN', tableName: 'users', recordId: user.id, ipAddress: ip, userAgent: ua });
    return res.json({
      success: true,
      token: accessToken,
      user: { id: user.id, username: user.username, email: user.email, role: user.role, employeeId: user.employee_id, companyId: user.company_id },
      company: companyBranding
    });
  } catch (err) {
    const userId = req.body?.userId;
    await logEvent({ userId, action: '2FA_FAILED', tableName: 'users', recordId: userId, ipAddress: ip, userAgent: ua, newValues: { error: err.message } });
    return res.status(401).json({ success: false, message: err.message });
  }
};

exports.refreshToken = async (req, res) => {
  try {
    const refreshToken = req.cookies?.hr_refresh_token;
    if (!refreshToken) return res.status(401).json({ success: false, message: 'No refresh token' });
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET + '_refresh');
    } catch {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }
    const tokenHash = hashToken(refreshToken);
    const [rows] = await pool.query(
      'SELECT id FROM refresh_tokens WHERE token_hash=? AND user_id=? AND expires_at > NOW()',
      [tokenHash, decoded.userId]
    );
    if (!rows.length) return res.status(401).json({ success: false, message: 'Refresh token revoked' });
    const [userRows] = await pool.query(
      'SELECT id, username, email, role, employee_id, company_id, is_active FROM users WHERE id=?',
      [decoded.userId]
    );
    if (!userRows.length || !userRows[0].is_active) {
      return res.status(401).json({ success: false, message: 'User not found or inactive' });
    }
    const user = userRows[0];
    const newAccessToken = signAccessToken(user.id, user.role, user.company_id);
    const newRefreshToken = signRefreshToken(user.id, user.company_id);
    await pool.query('DELETE FROM refresh_tokens WHERE token_hash=?', [tokenHash]);
    await storeRefreshToken(user.id, user.company_id, newRefreshToken, req);
    setRefreshCookie(res, newRefreshToken);
    return res.json({
      success: true,
      token: newAccessToken,
      user: { id: user.id, username: user.username, email: user.email, role: user.role, employeeId: user.employee_id, companyId: user.company_id }
    });
  } catch (err) {
    console.error('Refresh error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

exports.logout = async (req, res) => {
  try {
    const refreshToken = req.cookies?.hr_refresh_token;
    if (refreshToken) {
      const tokenHash = hashToken(refreshToken);
      await pool.query('DELETE FROM refresh_tokens WHERE token_hash=?', [tokenHash]);
    }
    res.clearCookie('hr_refresh_token');
    if (req.user) {
      await logEvent({ userId: req.user.id, username: req.user.username, role: req.user.role, action: 'LOGOUT', tableName: 'users', recordId: req.user.id, ipAddress: getIP(req), userAgent: getUA(req) });
    }
    return res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    console.error('Logout error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

exports.getMe = async (req, res) => {
  try {
    let employeeData = null;
    if (req.user.employee_id) {
      const [empRows] = await pool.query(
        `SELECT e.id, e.employee_id, e.full_name, e.email, e.phone, e.department_id,
                e.designation, e.date_of_joining, e.profile_photo, e.status,
                d.name as department_name
         FROM employees e
         LEFT JOIN departments d ON e.department_id = d.id
         WHERE e.id=? AND e.company_id=?`,
        [req.user.employee_id, req.user.company_id]
      );
      employeeData = empRows[0] || null;
    }
    const companyBranding = await getCompanyBranding(req.user.company_id);
    return res.json({
      success: true,
      user: {
        id: req.user.id, username: req.user.username, email: req.user.email,
        role: req.user.role, employeeId: req.user.employee_id, companyId: req.user.company_id, employee: employeeData
      },
      company: companyBranding
    });
  } catch (err) {
    console.error('GetMe error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const [rows] = await pool.query('SELECT password_hash FROM users WHERE id=?', [req.user.id]);
    const isValid = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!isValid) return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    const hash = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE users SET password_hash=? WHERE id=?', [hash, req.user.id]);
    await logEvent({ userId: req.user.id, username: req.user.username, role: req.user.role, action: 'PASSWORD_CHANGE', tableName: 'users', recordId: req.user.id, ipAddress: getIP(req), userAgent: getUA(req) });
    return res.json({ success: true, message: 'Password changed successfully' });
  } catch (err) {
    console.error('ChangePassword error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};
