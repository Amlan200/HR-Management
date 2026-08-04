'use strict';
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const superAdminMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No super admin token provided' });
    }
    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.SUPER_ADMIN_SECRET || process.env.JWT_SECRET + '_superadmin');
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired super admin token' });
    }
    if (decoded.type !== 'super_admin') {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const [rows] = await pool.query('SELECT id, username, email, is_active FROM super_admins WHERE id = ?', [decoded.id]);
    if (!rows.length || !rows[0].is_active) {
      return res.status(401).json({ success: false, message: 'Super admin not found or inactive' });
    }
    req.superAdmin = rows[0];
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Super admin auth error' });
  }
};

module.exports = superAdminMiddleware;
