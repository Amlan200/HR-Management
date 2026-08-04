const pool = require('../config/db');

exports.getOffices = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM office_locations WHERE company_id = ? ORDER BY branch_name', [req.companyId]);
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('getOffices error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch offices' });
  }
};

exports.createOffice = async (req, res) => {
  try {
    const {
      branch_name,
      latitude,
      longitude,
      radius_meters = 500,
      check_in_cutoff = '09:30:00',
      check_out_cutoff = '18:00:00'
    } = req.body;

    if (!branch_name || !latitude || !longitude) {
      return res.status(400).json({ success: false, message: 'branch_name, latitude, and longitude are required' });
    }

    const [result] = await pool.query(
      'INSERT INTO office_locations (branch_name, latitude, longitude, radius_meters, check_in_cutoff, check_out_cutoff, company_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [branch_name, parseFloat(latitude), parseFloat(longitude), parseInt(radius_meters), check_in_cutoff, check_out_cutoff, req.companyId]
    );
    const [rows] = await pool.query('SELECT * FROM office_locations WHERE id = ? AND company_id = ?', [result.insertId, req.companyId]);
    return res.status(201).json({ success: true, data: rows[0], message: 'Office location added' });
  } catch (err) {
    console.error('createOffice error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create office' });
  }
};

exports.updateOffice = async (req, res) => {
  try {
    const { branch_name, latitude, longitude, radius_meters, check_in_cutoff, check_out_cutoff, is_active } = req.body;
    const [existing] = await pool.query('SELECT * FROM office_locations WHERE id = ? AND company_id = ?', [req.params.id, req.companyId]);
    if (!existing.length) return res.status(404).json({ success: false, message: 'Office not found' });

    const o = existing[0];
    await pool.query(
      'UPDATE office_locations SET branch_name=?, latitude=?, longitude=?, radius_meters=?, check_in_cutoff=?, check_out_cutoff=?, is_active=? WHERE id=? AND company_id=?',
      [
        branch_name || o.branch_name,
        latitude !== undefined ? parseFloat(latitude) : o.latitude,
        longitude !== undefined ? parseFloat(longitude) : o.longitude,
        radius_meters !== undefined ? parseInt(radius_meters) : o.radius_meters,
        check_in_cutoff || o.check_in_cutoff,
        check_out_cutoff || o.check_out_cutoff,
        is_active !== undefined ? is_active : o.is_active,
        req.params.id,
        req.companyId
      ]
    );
    const [updated] = await pool.query('SELECT * FROM office_locations WHERE id = ? AND company_id = ?', [req.params.id, req.companyId]);
    return res.json({ success: true, data: updated[0], message: 'Office updated successfully' });
  } catch (err) {
    console.error('updateOffice error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update office' });
  }
};

exports.deleteOffice = async (req, res) => {
  try {
    await pool.query('UPDATE office_locations SET is_active = FALSE WHERE id = ? AND company_id = ?', [req.params.id, req.companyId]);
    return res.json({ success: true, message: 'Office deactivated' });
  } catch (err) {
    console.error('deleteOffice error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete office' });
  }
};
