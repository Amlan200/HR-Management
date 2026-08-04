'use strict';
const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

// POST /superadmin/login
exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;
    const [rows] = await pool.query('SELECT id, username, email, password_hash, is_active FROM super_admins WHERE username=? OR email=?', [username, username]);
    if (!rows.length) return res.status(401).json({ success: false, message: 'Invalid credentials' });
    const admin = rows[0];
    if (!admin.is_active) return res.status(401).json({ success: false, message: 'Account disabled' });
    const isValid = await bcrypt.compare(password, admin.password_hash);
    if (!isValid) return res.status(401).json({ success: false, message: 'Invalid credentials' });
    await pool.query('UPDATE super_admins SET last_login=NOW() WHERE id=?', [admin.id]);
    const token = jwt.sign(
      { id: admin.id, type: 'super_admin', username: admin.username },
      process.env.SUPER_ADMIN_SECRET || process.env.JWT_SECRET + '_superadmin',
      { expiresIn: '8h' }
    );
    return res.json({ success: true, token, admin: { id: admin.id, username: admin.username, email: admin.email } });
  } catch (err) {
    console.error('SuperAdmin login error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// GET /superadmin/companies
exports.listCompanies = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;
    const search = req.query.search || '';
    let where = '';
    const params = [];
    if (search) { where = 'WHERE c.company_name LIKE ? OR c.subdomain LIKE ?'; params.push(`%${search}%`, `%${search}%`); }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM companies c ${where}`, params);
    const [companies] = await pool.query(
      `SELECT c.company_id, c.company_name, c.company_logo, c.subdomain, c.subscription_plan,
              c.subscription_status, c.trial_ends_at, c.max_employees, c.setup_complete, c.created_at,
              (SELECT COUNT(*) FROM employees e WHERE e.company_id=c.company_id AND e.deleted_at IS NULL) as employee_count,
              (SELECT MAX(last_login) FROM users u WHERE u.company_id=c.company_id) as last_user_login
       FROM companies c ${where} ORDER BY c.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const [[stats]] = await pool.query(
      `SELECT
        COUNT(*) as total_companies,
        SUM(subscription_status='Active') as active,
        SUM(subscription_status='Trial') as trial,
        SUM(subscription_status='Suspended') as suspended
       FROM companies`
    );
    return res.json({ success: true, data: companies, stats, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (err) {
    console.error('listCompanies error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch companies' });
  }
};

// POST /superadmin/companies
exports.createCompany = async (req, res) => {
  try {
    const { company_name, company_address, subdomain, admin_email, admin_username, admin_password, subscription_plan } = req.body;
    if (!company_name || !admin_email || !admin_password || !admin_username) {
      return res.status(400).json({ success: false, message: 'Required fields missing' });
    }
    const companyId = uuidv4();
    const plan = subscription_plan || 'Basic';
    const maxEmployees = plan === 'Enterprise' ? 9999 : plan === 'Pro' ? 200 : 50;
    await pool.query(
      `INSERT INTO companies (company_id, company_name, company_address, subdomain, subscription_plan, subscription_status, max_employees)
       VALUES (?,?,?,?,?,'Active',?)`,
      [companyId, company_name, company_address || null, subdomain || null, plan, maxEmployees]
    );
    const hash = await bcrypt.hash(admin_password, 12);
    await pool.query(
      'INSERT INTO users (username, email, password_hash, role, company_id, is_active) VALUES (?,?,?,?,?,TRUE)',
      [admin_username, admin_email, hash, 'admin', companyId]
    );
    return res.status(201).json({ success: true, message: 'Company created', companyId });
  } catch (err) {
    console.error('createCompany error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create company' });
  }
};

// PATCH /superadmin/companies/:id/suspend
exports.suspendCompany = async (req, res) => {
  try {
    await pool.query("UPDATE companies SET subscription_status='Suspended' WHERE company_id=?", [req.params.id]);
    return res.json({ success: true, message: 'Company suspended' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to suspend company' });
  }
};

// PATCH /superadmin/companies/:id/activate
exports.activateCompany = async (req, res) => {
  try {
    await pool.query("UPDATE companies SET subscription_status='Active' WHERE company_id=?", [req.params.id]);
    return res.json({ success: true, message: 'Company activated' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to activate company' });
  }
};

// GET /superadmin/companies/:id/usage
exports.getCompanyUsage = async (req, res) => {
  try {
    const cid = req.params.id;
    const [[emp]] = await pool.query('SELECT COUNT(*) as count FROM employees WHERE company_id=? AND deleted_at IS NULL', [cid]);
    const [[att]] = await pool.query('SELECT COUNT(*) as count FROM attendance_logs WHERE company_id=?', [cid]);
    const [[pay]] = await pool.query('SELECT COUNT(*) as count FROM payroll_runs WHERE company_id=?', [cid]);
    const [[company]] = await pool.query('SELECT company_name, max_employees, subscription_plan, subscription_status FROM companies WHERE company_id=?', [cid]);
    if (!company) return res.status(404).json({ success: false, message: 'Company not found' });
    return res.json({
      success: true,
      data: { ...company, employee_count: emp.count, attendance_records: att.count, payroll_runs: pay.count }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch usage' });
  }
};

// POST /superadmin/companies/:id/reset-password
exports.resetAdminPassword = async (req, res) => {
  try {
    const { new_password } = req.body;
    if (!new_password || new_password.length < 6) return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    const hash = await bcrypt.hash(new_password, 12);
    const [result] = await pool.query(
      "UPDATE users SET password_hash=? WHERE company_id=? AND role='admin'",
      [hash, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'No admin found for this company' });
    return res.json({ success: true, message: 'Admin password reset successfully' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to reset password' });
  }
};
