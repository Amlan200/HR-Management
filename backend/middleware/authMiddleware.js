'use strict';
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const queryToken = req.query.token;
    if (!authHeader && !queryToken) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }
    if (authHeader && !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Invalid token format' });
    }

    const token = queryToken || authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ success: false, message: 'Token expired', code: 'TOKEN_EXPIRED' });
      }
      return res.status(401).json({ success: false, message: 'Invalid token' });
    }

    const [rows] = await pool.query(
      'SELECT id, username, email, role, employee_id, is_active, department_id, company_id FROM users WHERE id = ?',
      [decoded.userId]
    );

    if (!rows.length || !rows[0].is_active) {
      return res.status(401).json({ success: false, message: 'User not found or inactive' });
    }

    req.user = rows[0];
    req.user.companyId = rows[0].company_id; // convenience alias
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Authentication error' });
  }
};

module.exports = authMiddleware;
