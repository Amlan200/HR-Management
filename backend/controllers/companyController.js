'use strict';
const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');

// POST /api/company/register — self-register a new company
exports.registerCompany = async (req, res) => {
  try {
    const { company_name, company_address, subdomain, admin_username, admin_email, admin_password, subscription_plan } = req.body;
    if (!company_name || !admin_email || !admin_password || !admin_username) {
      return res.status(400).json({ success: false, message: 'company_name, admin_email, admin_username, admin_password are required' });
    }
    // Check subdomain unique
    if (subdomain) {
      const [existing] = await pool.query('SELECT company_id FROM companies WHERE subdomain=?', [subdomain]);
      if (existing.length) return res.status(409).json({ success: false, message: 'Subdomain already taken' });
    }
    // Check admin email unique
    const [existingUser] = await pool.query('SELECT id FROM users WHERE email=?', [admin_email]);
    if (existingUser.length) return res.status(409).json({ success: false, message: 'Email already registered' });

    const companyId = uuidv4();
    const plan = subscription_plan || 'Trial';
    const trialEndsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 day trial
    const maxEmployees = plan === 'Enterprise' ? 9999 : plan === 'Pro' ? 200 : plan === 'Basic' ? 50 : 10;

    // Insert company
    await pool.query(
      `INSERT INTO companies (company_id, company_name, company_address, subdomain, subscription_plan, subscription_status, trial_ends_at, max_employees)
       VALUES (?,?,?,?,?,'Trial',?,?)`,
      [companyId, company_name, company_address || null, subdomain || null, plan, trialEndsAt, maxEmployees]
    );

    // Insert default departments
    const defaultDepts = ['Engineering', 'Human Resources', 'Finance', 'Operations', 'Sales', 'Marketing'];
    for (const dept of defaultDepts) {
      await pool.query('INSERT INTO departments (name, company_id) VALUES (?,?)', [dept, companyId]);
    }

    // Create admin user
    const passwordHash = await bcrypt.hash(admin_password, 12);
    await pool.query(
      'INSERT INTO users (username, email, password_hash, role, company_id, is_active) VALUES (?,?,?,?,?,TRUE)',
      [admin_username, admin_email, passwordHash, 'admin', companyId]
    );

    return res.status(201).json({
      success: true,
      message: 'Company registered successfully! Please log in with your admin credentials.',
      companyId,
      trialEndsAt
    });
  } catch (err) {
    console.error('registerCompany error:', err);
    return res.status(500).json({ success: false, message: 'Failed to register company' });
  }
};

// GET /api/company/profile
exports.getCompanyProfile = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT company_id, company_name, company_logo, company_address, subdomain, subscription_plan, subscription_status, trial_ends_at, max_employees, setup_complete, created_at FROM companies WHERE company_id=?',
      [req.companyId]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Company not found' });
    const [empCount] = await pool.query('SELECT COUNT(*) as count FROM employees WHERE company_id=? AND deleted_at IS NULL', [req.companyId]);
    return res.json({ success: true, data: { ...rows[0], employee_count: empCount[0].count } });
  } catch (err) {
    console.error('getCompanyProfile error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch company profile' });
  }
};

// PUT /api/company/profile
exports.updateCompanyProfile = async (req, res) => {
  try {
    const { company_name, company_address, subdomain } = req.body;
    const company_logo = req.file ? req.file.filename : undefined;
    const updateFields = {};
    if (company_name) updateFields.company_name = company_name;
    if (company_address !== undefined) updateFields.company_address = company_address;
    if (subdomain) {
      const [existing] = await pool.query('SELECT company_id FROM companies WHERE subdomain=? AND company_id!=?', [subdomain, req.companyId]);
      if (existing.length) return res.status(409).json({ success: false, message: 'Subdomain already taken' });
      updateFields.subdomain = subdomain;
    }
    if (company_logo) updateFields.company_logo = company_logo;
    if (!Object.keys(updateFields).length) return res.status(400).json({ success: false, message: 'Nothing to update' });
    const setClause = Object.keys(updateFields).map(k => `${k}=?`).join(', ');
    const values = [...Object.values(updateFields), req.companyId];
    await pool.query(`UPDATE companies SET ${setClause} WHERE company_id=?`, values);
    return res.json({ success: true, message: 'Company profile updated' });
  } catch (err) {
    console.error('updateCompanyProfile error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update company profile' });
  }
};

// POST /api/company/setup-complete
exports.markSetupComplete = async (req, res) => {
  try {
    await pool.query('UPDATE companies SET setup_complete=TRUE WHERE company_id=?', [req.companyId]);
    return res.json({ success: true, message: 'Setup marked complete' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update setup status' });
  }
};

// GET /api/company/stats
exports.getCompanyStats = async (req, res) => {
  try {
    const cid = req.companyId;
    const [[empCount]] = await pool.query('SELECT COUNT(*) as total, SUM(status="active") as active FROM employees WHERE company_id=? AND deleted_at IS NULL', [cid]);
    const [[todayAttendance]] = await pool.query('SELECT COUNT(*) as present FROM attendance_logs WHERE company_id=? AND DATE(marked_at)=CURDATE() AND type="check_in"', [cid]);
    const [[pendingLeaves]] = await pool.query('SELECT COUNT(*) as pending FROM leave_applications WHERE company_id=? AND status="pending"', [cid]);
    const [[currentMonthPayroll]] = await pool.query(
      'SELECT COALESCE(SUM(total_net),0) as total FROM payroll_runs WHERE company_id=? AND MONTH(created_at)=MONTH(CURDATE()) AND YEAR(created_at)=YEAR(CURDATE())',
      [cid]
    );
    return res.json({
      success: true,
      data: {
        totalEmployees: empCount.total,
        activeEmployees: empCount.active,
        presentToday: todayAttendance.present,
        pendingLeaves: pendingLeaves.pending,
        currentMonthPayroll: currentMonthPayroll.total
      }
    });
  } catch (err) {
    console.error('getCompanyStats error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch stats' });
  }
};
