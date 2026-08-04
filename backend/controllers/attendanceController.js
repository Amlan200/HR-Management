const pool = require('../config/db');
const path = require('path');

// Haversine distance formula (returns meters)
const haversineDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// POST /api/attendance — mark check-in or check-out
exports.markAttendance = async (req, res) => {
  try {
    const {
      latitude,
      longitude,
      type = 'check_in',
      office_location_id,
      work_mode = 'office'  // 'office' | 'wfh' | 'field'
    } = req.body;
    const employeeId = req.user.employee_id;

    if (!employeeId) {
      return res.status(400).json({ success: false, message: 'No employee record linked to your account' });
    }
    if (!latitude || !longitude) {
      return res.status(400).json({ success: false, message: 'GPS coordinates are required' });
    }

    const validModes = ['office', 'wfh', 'field'];
    if (!validModes.includes(work_mode)) {
      return res.status(400).json({ success: false, message: `work_mode must be one of: ${validModes.join(', ')}` });
    }

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    // Check for duplicate attendance today of same type
    const [existing] = await pool.query(
      `SELECT id, marked_at, selfie_path FROM attendance_logs
       WHERE employee_id = ? AND type = ? AND marked_at BETWEEN ? AND ? AND company_id = ?`,
      [employeeId, type, todayStart, todayEnd, req.companyId]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: `You have already marked ${type.replace('_', ' ')} today`,
        existing: existing[0]
      });
    }

    let officeLocationId = office_location_id || null;
    let distanceFromOffice = null;
    let isWithinGeofence = true;
    let isLate = false;
    let isEarlyDeparture = false;

    // Geofence check: only enforced for 'office' work mode
    let offices;
    if (officeLocationId) {
      [offices] = await pool.query('SELECT * FROM office_locations WHERE id = ? AND is_active = TRUE AND company_id = ?', [officeLocationId, req.companyId]);
    } else {
      [offices] = await pool.query('SELECT * FROM office_locations WHERE is_active = TRUE AND company_id = ? LIMIT 1', [req.companyId]);
    }

    if (offices && offices.length > 0) {
      const office = offices[0];
      officeLocationId = office.id;

      // Always calculate distance for records, but only enforce for 'office' mode
      distanceFromOffice = haversineDistance(lat, lng, parseFloat(office.latitude), parseFloat(office.longitude));

      if (work_mode === 'office') {
        isWithinGeofence = distanceFromOffice <= office.radius_meters;
        if (!isWithinGeofence) {
          return res.status(400).json({
            success: false,
            message: `You are ${Math.round(distanceFromOffice)} meters away from the office. Must be within ${office.radius_meters} meters.`,
            distance: Math.round(distanceFromOffice),
            radius: office.radius_meters
          });
        }
      } else {
        // WFH / Field: geofence is not enforced, mark as within by default
        isWithinGeofence = true;
      }

      // Check late/early flags regardless of work mode — timing still applies
      const now = new Date();
      const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`;
      if (type === 'check_in' && office.check_in_cutoff && nowTime > office.check_in_cutoff) {
        isLate = true;
      }
      if (type === 'check_out' && office.check_out_cutoff && nowTime < office.check_out_cutoff) {
        isEarlyDeparture = true;
      }
    }

    const selfiePath = req.file ? req.file.filename : null;
    const ipAddress = req.ip || req.connection?.remoteAddress;
    const userAgent = req.headers?.['user-agent'];

    const [result] = await pool.query(
      `INSERT INTO attendance_logs
        (employee_id, office_location_id, type, work_mode, selfie_path, latitude, longitude,
         distance_from_office, is_within_geofence, is_late, is_early_departure,
         ip_address, user_agent, company_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [employeeId, officeLocationId, type, work_mode, selfiePath, lat, lng,
       distanceFromOffice ? Math.round(distanceFromOffice) : null,
       isWithinGeofence, isLate, isEarlyDeparture, ipAddress, userAgent, req.companyId]
    );

    const [newRecord] = await pool.query(
      `SELECT al.*, e.full_name, e.employee_id as emp_code, ol.branch_name
       FROM attendance_logs al
       LEFT JOIN employees e ON al.employee_id = e.id
       LEFT JOIN office_locations ol ON al.office_location_id = ol.id
       WHERE al.id = ? AND al.company_id = ?`,
      [result.insertId, req.companyId]
    );

    const modeLabel = work_mode === 'wfh' ? ' (WFH)' : work_mode === 'field' ? ' (Field)' : '';
    return res.status(201).json({
      success: true,
      message: `${type === 'check_in' ? 'Check-in' : 'Check-out'} recorded successfully${modeLabel}${isLate ? ' (Late)' : ''}${isEarlyDeparture ? ' (Early departure)' : ''}`,
      data: newRecord[0],
      flags: { isLate, isEarlyDeparture, work_mode }
    });
  } catch (err) {
    console.error('markAttendance error:', err);
    return res.status(500).json({ success: false, message: 'Failed to mark attendance' });
  }
};

// GET /api/attendance/today — today's attendance for current user
exports.getTodayAttendance = async (req, res) => {
  try {
    const employeeId = req.user.employee_id;
    if (!employeeId) return res.json({ success: true, data: { check_in: null, check_out: null } });

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const [rows] = await pool.query(
      `SELECT al.*, ol.branch_name FROM attendance_logs al
       LEFT JOIN office_locations ol ON al.office_location_id = ol.id
       WHERE al.employee_id = ? AND al.marked_at BETWEEN ? AND ? AND al.company_id = ?
       ORDER BY al.marked_at ASC`,
      [employeeId, todayStart, todayEnd, req.companyId]
    );

    const checkIn = rows.find(r => r.type === 'check_in') || null;
    const checkOut = rows.find(r => r.type === 'check_out') || null;

    return res.json({ success: true, data: { check_in: checkIn, check_out: checkOut } });
  } catch (err) {
    console.error('getTodayAttendance error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch today attendance' });
  }
};

// GET /api/attendance/my — employee's own history
exports.getMyAttendance = async (req, res) => {
  try {
    const employeeId = req.user.employee_id;
    if (!employeeId) return res.json({ success: true, data: [] });

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = 30;
    const offset = (page - 1) * limit;
    const month = req.query.month; // YYYY-MM

    let conditions = ['al.employee_id = ?', 'al.company_id = ?'];
    let params = [employeeId, req.companyId];

    if (month) {
      conditions.push("DATE_FORMAT(al.marked_at, '%Y-%m') = ?");
      params.push(month);
    }

    const where = 'WHERE ' + conditions.join(' AND ');
    const [countRows] = await pool.query(`SELECT COUNT(*) as total FROM attendance_logs al ${where}`, params);
    const [rows] = await pool.query(
      `SELECT al.*, ol.branch_name FROM attendance_logs al
       LEFT JOIN office_locations ol ON al.office_location_id = ol.id
       ${where} ORDER BY al.marked_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total: countRows[0].total, totalPages: Math.ceil(countRows[0].total / limit) }
    });
  } catch (err) {
    console.error('getMyAttendance error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch attendance' });
  }
};

// GET /api/attendance — Admin: all logs
exports.getAllAttendance = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;
    const date = req.query.date;
    const employeeSearch = req.query.employee || '';
    const department = req.query.department || '';
    const type = req.query.type || '';
    const flagFilter = req.query.flag || '';
    const workModeFilter = req.query.work_mode || '';

    let conditions = ['al.id IS NOT NULL', 'al.company_id = ?'];
    let params = [req.companyId];

    if (date) { conditions.push('DATE(al.marked_at) = ?'); params.push(date); }
    if (employeeSearch) {
      conditions.push('(e.full_name LIKE ? OR e.employee_id LIKE ?)');
      params.push(`%${employeeSearch}%`, `%${employeeSearch}%`);
    }
    if (department) { conditions.push('d.name = ?'); params.push(department); }
    if (type) { conditions.push('al.type = ?'); params.push(type); }
    if (workModeFilter) { conditions.push('al.work_mode = ?'); params.push(workModeFilter); }
    if (flagFilter === 'late') { conditions.push('al.is_late = TRUE'); }
    if (flagFilter === 'early') { conditions.push('al.is_early_departure = TRUE'); }
    if (flagFilter === 'outside') { conditions.push('al.is_within_geofence = FALSE'); }

    const where = 'WHERE ' + conditions.join(' AND ');

    const [countRows] = await pool.query(
      `SELECT COUNT(*) as total FROM attendance_logs al
       LEFT JOIN employees e ON al.employee_id = e.id
       LEFT JOIN departments d ON e.department_id = d.id
       ${where}`, params
    );

    const [rows] = await pool.query(
      `SELECT al.*, e.full_name, e.employee_id as emp_code, d.name as department_name,
              ol.branch_name
       FROM attendance_logs al
       LEFT JOIN employees e ON al.employee_id = e.id
       LEFT JOIN departments d ON e.department_id = d.id
       LEFT JOIN office_locations ol ON al.office_location_id = ol.id
       ${where} ORDER BY al.marked_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total: countRows[0].total, totalPages: Math.ceil(countRows[0].total / limit) }
    });
  } catch (err) {
    console.error('getAllAttendance error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch attendance logs' });
  }
};

// GET /api/attendance/summary — Today's aggregate summary for dashboard
exports.getAttendanceSummary = async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const [rows] = await pool.query(
      `SELECT
        COUNT(DISTINCT employee_id) as total,
        SUM(CASE WHEN work_mode = 'office' THEN 1 ELSE 0 END) as office,
        SUM(CASE WHEN work_mode = 'wfh' THEN 1 ELSE 0 END) as wfh,
        SUM(CASE WHEN work_mode = 'field' THEN 1 ELSE 0 END) as field,
        SUM(CASE WHEN is_late = TRUE THEN 1 ELSE 0 END) as late,
        SUM(CASE WHEN is_early_departure = TRUE THEN 1 ELSE 0 END) as early
       FROM attendance_logs
       WHERE marked_at BETWEEN ? AND ? AND type = 'check_in' AND company_id = ?`,
      [todayStart, todayEnd, req.companyId]
    );

    return res.json({
      success: true,
      today: {
        total: rows[0].total || 0,
        office: rows[0].office || 0,
        wfh: rows[0].wfh || 0,
        field: rows[0].field || 0,
        late: rows[0].late || 0,
        early: rows[0].early || 0,
      }
    });
  } catch (err) {
    console.error('getAttendanceSummary error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch attendance summary' });
  }
};
