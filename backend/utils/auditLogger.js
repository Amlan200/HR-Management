'use strict';
const pool = require('../config/db');

/**
 * Log a security/business event to audit_logs.
 * @param {object} opts
 * @param {number|null} opts.userId - performing user's ID
 * @param {string|null} opts.username - performing user's name
 * @param {string|null} opts.role - performing user's role
 * @param {string} opts.action - e.g. 'LOGIN', 'REPORT_DOWNLOAD', 'CREATE'
 * @param {string} opts.tableName - affected table or module name
 * @param {number|string|null} opts.recordId - affected record ID
 * @param {object|null} opts.oldValues - previous state
 * @param {object|null} opts.newValues - new state
 * @param {string|null} opts.ipAddress - request IP
 * @param {string|null} opts.userAgent - request user-agent
 */
async function logEvent(opts) {
  try {
    const {
      userId = null, username = null, role = null,
      action, tableName, recordId = null,
      oldValues = null, newValues = null,
      ipAddress = null, userAgent = null
    } = opts;

    await pool.query(
      `INSERT INTO audit_logs
        (performed_by_user_id, performed_by_username, table_name, record_id, action,
         old_values, new_values, ip_address, user_agent, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        userId, username || role, tableName, recordId, action,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        ipAddress, userAgent
      ]
    );
  } catch (err) {
    // Never let audit failures crash the main request
    console.error('Audit log error:', err.message);
  }
}

/** Helper: extract client IP from request */
function getIP(req) {
  return (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
}

/** Helper: get user-agent */
function getUA(req) {
  return req.headers['user-agent'] || null;
}

module.exports = { logEvent, getIP, getUA };
