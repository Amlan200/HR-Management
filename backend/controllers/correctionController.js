const pool = require('../config/db');

exports.submitCorrection = async (req, res) => {
  try {
    const { attendance_date, attendance_type, reason } = req.body;
    const employeeId = req.user.employee_id;

    if (!employeeId) {
      return res.status(400).json({ success: false, message: 'No employee linked to account' });
    }
    if (!attendance_date || !attendance_type || !reason) {
      return res.status(400).json({ success: false, message: 'attendance_date, attendance_type, and reason are required' });
    }

    const [existing] = await pool.query(
      "SELECT id FROM attendance_corrections WHERE employee_id = ? AND attendance_date = ? AND attendance_type = ? AND status = 'pending' AND company_id = ?",
      [employeeId, attendance_date, attendance_type, req.companyId]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'You already have a pending correction request for this date and type'
      });
    }

    const [result] = await pool.query(
      'INSERT INTO attendance_corrections (employee_id, attendance_date, attendance_type, reason, company_id) VALUES (?, ?, ?, ?, ?)',
      [employeeId, attendance_date, attendance_type, reason, req.companyId]
    );

    return res.status(201).json({ success: true, message: 'Correction request submitted', id: result.insertId });
  } catch (err) {
    console.error('submitCorrection error:', err);
    return res.status(500).json({ success: false, message: 'Failed to submit correction' });
  }
};

exports.getMyCorrections = async (req, res) => {
  try {
    const employeeId = req.user.employee_id;
    if (!employeeId) return res.json({ success: true, data: [] });

    const [rows] = await pool.query(
      'SELECT * FROM attendance_corrections WHERE employee_id = ? AND company_id = ? ORDER BY created_at DESC',
      [employeeId, req.companyId]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getMyCorrections error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch corrections' });
  }
};

exports.getAllCorrections = async (req, res) => {
  try {
    const status = req.query.status || '';
    let where = 'WHERE ac.company_id = ?';
    let params = [req.companyId];
    if (status) { where += ' AND ac.status = ?'; params.push(status); }

    const [rows] = await pool.query(
      `SELECT ac.*, e.full_name, e.employee_id as emp_code,
              u.username as reviewed_by_username
       FROM attendance_corrections ac
       LEFT JOIN employees e ON ac.employee_id = e.id
       LEFT JOIN users u ON ac.reviewed_by = u.id
       ${where} ORDER BY ac.created_at DESC`,
      params
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getAllCorrections error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch corrections' });
  }
};

exports.reviewCorrection = async (req, res) => {
  try {
    const { status, review_note } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'status must be approved or rejected' });
    }

    const [existing] = await pool.query('SELECT * FROM attendance_corrections WHERE id = ? AND company_id = ?', [req.params.id, req.companyId]);
    if (!existing.length) return res.status(404).json({ success: false, message: 'Correction request not found' });
    if (existing[0].status !== 'pending') {
      return res.status(400).json({ success: false, message: 'This request has already been reviewed' });
    }

    await pool.query(
      'UPDATE attendance_corrections SET status = ?, reviewed_by = ?, reviewed_at = NOW(), review_note = ? WHERE id = ? AND company_id = ?',
      [status, req.user.id, review_note || null, req.params.id, req.companyId]
    );

    return res.json({ success: true, message: `Correction request ${status}` });
  } catch (err) {
    console.error('reviewCorrection error:', err);
    return res.status(500).json({ success: false, message: 'Failed to review correction' });
  }
};
