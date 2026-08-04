'use strict';
const pool = require('../config/db');

/**
 * Tenant middleware — attaches companyId to every request from the JWT payload.
 * Must run AFTER authMiddleware so req.user is already populated.
 * Also checks company subscription status.
 */
const tenantMiddleware = async (req, res, next) => {
  try {
    const companyId = req.user?.companyId;

    if (!companyId) {
      return res.status(403).json({
        success: false,
        message: 'No company context. Please log in again.'
      });
    }

    // Fetch company status
    const [rows] = await pool.query(
      'SELECT company_id, company_name, subscription_status, trial_ends_at, max_employees, setup_complete FROM companies WHERE company_id = ?',
      [companyId]
    );

    if (!rows.length) {
      return res.status(403).json({ success: false, message: 'Company not found.' });
    }

    const company = rows[0];

    // Check suspension
    if (company.subscription_status === 'Suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your company account has been suspended. Please contact support.',
        code: 'COMPANY_SUSPENDED'
      });
    }

    // Check trial expiry
    if (company.subscription_status === 'Trial' && company.trial_ends_at && new Date(company.trial_ends_at) < new Date()) {
      return res.status(403).json({
        success: false,
        message: 'Your free trial has expired. Please upgrade your subscription.',
        code: 'TRIAL_EXPIRED'
      });
    }

    req.companyId = companyId;
    req.company = company;
    next();
  } catch (err) {
    console.error('TenantMiddleware error:', err);
    return res.status(500).json({ success: false, message: 'Tenant validation error' });
  }
};

module.exports = tenantMiddleware;
