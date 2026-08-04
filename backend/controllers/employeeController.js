const pool = require('../config/db');
const { logAudit } = require('../utils/auditLogger');
const { generateEmployeeId } = require('../utils/employeeIdGenerator');
const path = require('path');
const fs = require('fs');

// Helper to build employee select query
const EMPLOYEE_SELECT = `
  SELECT 
    e.id, e.employee_id, e.full_name, e.email, e.phone, e.address,
    e.department_id, d.name AS department_name,
    e.designation, e.date_of_joining,
    e.salary_grade_id, sg.grade AS salary_grade_name, sg.min_salary, sg.max_salary,
    e.bank_account_number, e.pan_number,
    e.emergency_contact_name, e.emergency_contact_phone, e.emergency_contact_relationship,
    e.profile_photo, e.status, e.deleted_at,
    e.created_at, e.updated_at
  FROM employees e
  LEFT JOIN departments d ON e.department_id = d.id
  LEFT JOIN salary_grades sg ON e.salary_grade_id = sg.id
`;

// GET /api/employees — list with search, filter, pagination
exports.getAllEmployees = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 10);
    const offset = (page - 1) * limit;
    const search = req.query.search || '';
    const department = req.query.department || '';
    const status = req.query.status || '';
    const designation = req.query.designation || '';
    const sortBy = ['full_name', 'employee_id', 'date_of_joining', 'created_at'].includes(req.query.sortBy)
      ? req.query.sortBy : 'created_at';
    const sortOrder = req.query.sortOrder === 'asc' ? 'ASC' : 'DESC';

    let conditions = ['e.deleted_at IS NULL', 'e.company_id = ?'];
    let params = [req.companyId];

    if (search) {
      conditions.push('(e.full_name LIKE ? OR e.employee_id LIKE ? OR e.email LIKE ? OR e.designation LIKE ?)');
      const s = `%${search}%`;
      params.push(s, s, s, s);
    }
    if (department) { conditions.push('d.name = ?'); params.push(department); }
    if (status) { conditions.push('e.status = ?'); params.push(status); }
    if (designation) { conditions.push('e.designation LIKE ?'); params.push(`%${designation}%`); }

    const whereClause = 'WHERE ' + conditions.join(' AND ');

    const [countRows] = await pool.query(
      `SELECT COUNT(*) as total FROM employees e LEFT JOIN departments d ON e.department_id = d.id ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `${EMPLOYEE_SELECT} ${whereClause} ORDER BY e.${sortBy} ${sortOrder} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.json({
      success: true,
      data: rows,
      pagination: {
        page, limit, total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1
      }
    });
  } catch (err) {
    console.error('getAllEmployees error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch employees' });
  }
};

// GET /api/employees/:id
exports.getEmployee = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `${EMPLOYEE_SELECT} WHERE e.id = ? AND e.company_id = ?`,
      [req.params.id, req.companyId]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Employee not found' });
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('getEmployee error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch employee' });
  }
};

// POST /api/employees — create
exports.createEmployee = async (req, res) => {
  try {
    const {
      full_name, email, phone, address,
      department_id, designation, date_of_joining,
      salary_grade_id, bank_account_number, pan_number,
      emergency_contact_name, emergency_contact_phone, emergency_contact_relationship
    } = req.body;

    if (!full_name || !email || !date_of_joining) {
      return res.status(400).json({ success: false, message: 'full_name, email, and date_of_joining are required' });
    }

    const employee_id = await generateEmployeeId();
    const profile_photo = req.file ? req.file.filename : null;

    const [result] = await pool.query(
      `INSERT INTO employees 
        (employee_id, full_name, email, phone, address, department_id, designation, 
         date_of_joining, salary_grade_id, bank_account_number, pan_number,
         emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, profile_photo, company_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [employee_id, full_name, email, phone, address, department_id, designation,
       date_of_joining, salary_grade_id, bank_account_number, pan_number,
       emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, profile_photo, req.companyId]
    );

    const [newEmp] = await pool.query(`${EMPLOYEE_SELECT} WHERE e.id = ? AND e.company_id = ?`, [result.insertId, req.companyId]);

    await logAudit({
      tableName: 'employees',
      recordId: result.insertId,
      action: 'CREATE',
      oldValues: null,
      newValues: newEmp[0],
      performedBy: req.user,
      req
    });

    return res.status(201).json({ success: true, data: newEmp[0], message: 'Employee created successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Email already exists' });
    }
    console.error('createEmployee error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create employee' });
  }
};

// PUT /api/employees/:id — full update (Admin/HR)
exports.updateEmployee = async (req, res) => {
  try {
    const [existing] = await pool.query(`${EMPLOYEE_SELECT} WHERE e.id = ? AND e.company_id = ?`, [req.params.id, req.companyId]);
    if (!existing.length) return res.status(404).json({ success: false, message: 'Employee not found' });

    const old = existing[0];
    const {
      full_name, email, phone, address,
      department_id, designation, date_of_joining,
      salary_grade_id, bank_account_number, pan_number,
      emergency_contact_name, emergency_contact_phone, emergency_contact_relationship,
      status
    } = req.body;

    let profile_photo = old.profile_photo;
    if (req.file) {
      // Delete old photo
      if (old.profile_photo) {
        const oldPath = path.join('uploads/photos', old.profile_photo);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      profile_photo = req.file.filename;
    }

    await pool.query(
      `UPDATE employees SET
        full_name=?, email=?, phone=?, address=?, department_id=?, designation=?,
        date_of_joining=?, salary_grade_id=?, bank_account_number=?, pan_number=?,
        emergency_contact_name=?, emergency_contact_phone=?, emergency_contact_relationship=?,
        profile_photo=?, status=?
       WHERE id=? AND company_id=?`,
      [full_name || old.full_name, email || old.email, phone, address,
       department_id, designation, date_of_joining || old.date_of_joining,
       salary_grade_id, bank_account_number, pan_number,
       emergency_contact_name, emergency_contact_phone, emergency_contact_relationship,
       profile_photo, status || old.status,
       req.params.id, req.companyId]
    );

    const [updated] = await pool.query(`${EMPLOYEE_SELECT} WHERE e.id = ? AND e.company_id = ?`, [req.params.id, req.companyId]);

    await logAudit({
      tableName: 'employees',
      recordId: parseInt(req.params.id),
      action: 'UPDATE',
      oldValues: old,
      newValues: updated[0],
      performedBy: req.user,
      req
    });

    return res.json({ success: true, data: updated[0], message: 'Employee updated successfully' });
  } catch (err) {
    console.error('updateEmployee error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update employee' });
  }
};

// PATCH /api/employees/:id/self — employee self-service update
exports.selfUpdate = async (req, res) => {
  try {
    const { phone, address, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship } = req.body;

    const [existing] = await pool.query(`${EMPLOYEE_SELECT} WHERE e.id = ? AND e.company_id = ?`, [req.params.id, req.companyId]);
    if (!existing.length) return res.status(404).json({ success: false, message: 'Employee not found' });
    const old = existing[0];

    await pool.query(
      `UPDATE employees SET phone=?, address=?, 
        emergency_contact_name=?, emergency_contact_phone=?, emergency_contact_relationship=?
       WHERE id=? AND company_id=?`,
      [phone ?? old.phone, address ?? old.address,
       emergency_contact_name ?? old.emergency_contact_name,
       emergency_contact_phone ?? old.emergency_contact_phone,
       emergency_contact_relationship ?? old.emergency_contact_relationship,
       req.params.id, req.companyId]
    );

    const [updated] = await pool.query(`${EMPLOYEE_SELECT} WHERE e.id = ? AND e.company_id = ?`, [req.params.id, req.companyId]);

    await logAudit({
      tableName: 'employees',
      recordId: parseInt(req.params.id),
      action: 'UPDATE',
      oldValues: { phone: old.phone, address: old.address, emergency_contact_name: old.emergency_contact_name, emergency_contact_phone: old.emergency_contact_phone, emergency_contact_relationship: old.emergency_contact_relationship },
      newValues: { phone, address, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship },
      performedBy: req.user,
      req
    });

    return res.json({ success: true, data: updated[0], message: 'Profile updated successfully' });
  } catch (err) {
    console.error('selfUpdate error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update profile' });
  }
};

// DELETE /api/employees/:id — soft delete
exports.softDeleteEmployee = async (req, res) => {
  try {
    const [existing] = await pool.query('SELECT * FROM employees WHERE id = ? AND deleted_at IS NULL AND company_id = ?', [req.params.id, req.companyId]);
    if (!existing.length) return res.status(404).json({ success: false, message: 'Employee not found' });

    await pool.query(
      'UPDATE employees SET deleted_at = NOW(), status = ? WHERE id = ? AND company_id = ?',
      ['terminated', req.params.id, req.companyId]
    );

    await logAudit({
      tableName: 'employees',
      recordId: parseInt(req.params.id),
      action: 'DELETE',
      oldValues: existing[0],
      newValues: { deleted_at: new Date().toISOString(), status: 'terminated' },
      performedBy: req.user,
      req
    });

    return res.json({ success: true, message: 'Employee archived successfully' });
  } catch (err) {
    console.error('softDeleteEmployee error:', err);
    return res.status(500).json({ success: false, message: 'Failed to archive employee' });
  }
};

// GET /api/employees/archived
exports.getArchivedEmployees = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = 10;
    const offset = (page - 1) * limit;

    const [countRows] = await pool.query('SELECT COUNT(*) as total FROM employees WHERE deleted_at IS NOT NULL AND company_id = ?', [req.companyId]);
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `${EMPLOYEE_SELECT} WHERE e.deleted_at IS NOT NULL AND e.company_id = ? ORDER BY e.deleted_at DESC LIMIT ? OFFSET ?`,
      [req.companyId, limit, offset]
    );

    return res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  } catch (err) {
    console.error('getArchivedEmployees error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch archived employees' });
  }
};

// POST /api/employees/:id/restore
exports.restoreEmployee = async (req, res) => {
  try {
    const [existing] = await pool.query('SELECT * FROM employees WHERE id = ? AND deleted_at IS NOT NULL AND company_id = ?', [req.params.id, req.companyId]);
    if (!existing.length) return res.status(404).json({ success: false, message: 'Archived employee not found' });

    await pool.query(
      'UPDATE employees SET deleted_at = NULL, status = ? WHERE id = ? AND company_id = ?',
      ['active', req.params.id, req.companyId]
    );

    await logAudit({
      tableName: 'employees',
      recordId: parseInt(req.params.id),
      action: 'RESTORE',
      oldValues: { deleted_at: existing[0].deleted_at, status: existing[0].status },
      newValues: { deleted_at: null, status: 'active' },
      performedBy: req.user,
      req
    });

    return res.json({ success: true, message: 'Employee restored successfully' });
  } catch (err) {
    console.error('restoreEmployee error:', err);
    return res.status(500).json({ success: false, message: 'Failed to restore employee' });
  }
};

// GET /api/employees/lookup-data — departments + salary grades
exports.getLookupData = async (req, res) => {
  try {
    const [departments] = await pool.query('SELECT id, name FROM departments WHERE company_id = ? ORDER BY name', [req.companyId]);
    const [salaryGrades] = await pool.query('SELECT id, grade, min_salary, max_salary, description FROM salary_grades WHERE company_id = ? ORDER BY grade', [req.companyId]);
    const [designations] = await pool.query('SELECT DISTINCT designation FROM employees WHERE designation IS NOT NULL AND deleted_at IS NULL AND company_id = ? ORDER BY designation', [req.companyId]);
    return res.json({ success: true, data: { departments, salaryGrades, designations: designations.map(d => d.designation) } });
  } catch (err) {
    console.error('getLookupData error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch lookup data' });
  }
};
