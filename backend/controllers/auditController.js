const pool = require('../config/db');

exports.getAuditLogs = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;
    const action = req.query.action || '';
    const username = req.query.username || '';
    const startDate = req.query.startDate || '';
    const endDate = req.query.endDate || '';

    let conditions = ['company_id = ?'];
    let params = [req.companyId];

    if (action) { conditions.push('action = ?'); params.push(action); }
    if (username) { conditions.push('performed_by_username LIKE ?'); params.push(`%${username}%`); }
    if (startDate) { conditions.push('created_at >= ?'); params.push(startDate); }
    if (endDate) { conditions.push('created_at <= ?'); params.push(endDate + ' 23:59:59'); }

    const whereClause = 'WHERE ' + conditions.join(' AND ');

    const [countRows] = await pool.query(`SELECT COUNT(*) as total FROM audit_logs ${whereClause}`, params);
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT * FROM audit_logs ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  } catch (err) {
    console.error('getAuditLogs error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch audit logs' });
  }
};

exports.getEmployeeAuditLogs = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM audit_logs WHERE table_name = 'employees' AND record_id = ? AND company_id = ? ORDER BY created_at DESC`,
      [req.params.employeeId, req.companyId]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getEmployeeAuditLogs error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch audit logs' });
  }
};
