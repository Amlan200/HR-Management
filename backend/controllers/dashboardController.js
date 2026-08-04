'use strict';
const pool = require('../config/db');

exports.getSummary = async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const month = new Date().getMonth() + 1;
    const year = new Date().getFullYear();

    // Today's attendance
    const [[{ todayAttendance }]] = await pool.query(
      `SELECT COUNT(*) as todayAttendance FROM attendance_logs WHERE DATE(check_in_time) = ? AND company_id = ?`,
      [today, req.companyId]
    );

    // Total active employees
    const [[{ totalActive }]] = await pool.query(
      `SELECT COUNT(*) as totalActive FROM employees WHERE status='active' AND deleted_at IS NULL AND company_id = ?`,
      [req.companyId]
    );

    // On approved leave today
    const [[{ onLeave }]] = await pool.query(
      `SELECT COUNT(DISTINCT employee_id) as onLeave FROM leave_applications
       WHERE status='approved' AND ? BETWEEN from_date AND to_date AND company_id = ?`,
      [today, req.companyId]
    );

    // Pending approvals (leave + payroll)
    const [[{ pendingLeave }]] = await pool.query(
      `SELECT COUNT(*) as pendingLeave FROM leave_applications WHERE status='pending' AND company_id = ?`,
      [req.companyId]
    );
    const [[{ pendingPayroll }]] = await pool.query(
      `SELECT COUNT(*) as pendingPayroll FROM payroll_runs WHERE status IN ('pending','draft') AND MONTH(pay_period_start)=? AND YEAR(pay_period_start)=? AND company_id = ?`,
      [month, year, req.companyId]
    );

    // Current month payroll status
    const [[payrollStatus]] = await pool.query(
      `SELECT status FROM payroll_runs WHERE MONTH(pay_period_start)=? AND YEAR(pay_period_start)=? AND company_id = ? ORDER BY created_at DESC LIMIT 1`,
      [month, year, req.companyId]
    );

    return res.json({
      success: true,
      data: {
        todayAttendance: parseInt(todayAttendance) || 0,
        totalActive: parseInt(totalActive) || 0,
        onLeave: parseInt(onLeave) || 0,
        pendingApprovals: (parseInt(pendingLeave) || 0) + (parseInt(pendingPayroll) || 0),
        payrollStatus: payrollStatus?.status || 'not_started'
      }
    });
  } catch (err) {
    console.error('Dashboard summary error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getDeptHeadcount = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT d.name as department, COUNT(e.id) as count
       FROM departments d
       LEFT JOIN employees e ON e.department_id = d.id AND e.status='active' AND e.deleted_at IS NULL AND e.company_id = ?
       WHERE d.company_id = ?
       GROUP BY d.id, d.name ORDER BY count DESC`,
      [req.companyId, req.companyId]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getPayrollTrend = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         DATE_FORMAT(pay_period_start, '%b %Y') as label,
         YEAR(pay_period_start) as yr,
         MONTH(pay_period_start) as mo,
         SUM(net_pay) as totalNetPay,
         COUNT(*) as employeeCount
       FROM payroll_runs
       WHERE pay_period_start >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
         AND status != 'cancelled'
         AND company_id = ?
       GROUP BY YEAR(pay_period_start), MONTH(pay_period_start)
       ORDER BY yr ASC, mo ASC`,
      [req.companyId]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getAttendanceHeatmap = async (req, res) => {
  try {
    const month = parseInt(req.query.month) || (new Date().getMonth() + 1);
    const year = parseInt(req.query.year) || new Date().getFullYear();

    const [[{ totalActive }]] = await pool.query(
      `SELECT COUNT(*) as totalActive FROM employees WHERE status='active' AND deleted_at IS NULL AND company_id = ?`,
      [req.companyId]
    );

    const [rows] = await pool.query(
      `SELECT DATE(check_in_time) as date, COUNT(DISTINCT employee_id) as count
       FROM attendance_logs
       WHERE MONTH(check_in_time)=? AND YEAR(check_in_time)=? AND company_id = ?
       GROUP BY DATE(check_in_time) ORDER BY date ASC`,
      [month, year, req.companyId]
    );

    const total = parseInt(totalActive) || 1;
    const heatmap = rows.map(r => ({
      date: r.date,
      count: parseInt(r.count),
      rate: Math.round((parseInt(r.count) / total) * 100)
    }));

    return res.json({ success: true, data: heatmap, totalActive: total });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getLeaveUtilization = async (req, res) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const [rows] = await pool.query(
      `SELECT lt.name as leaveType, lt.color_code as color,
              COUNT(la.id) as applications,
              COALESCE(SUM(la.total_days), 0) as totalDays
       FROM leave_types lt
       LEFT JOIN leave_applications la
         ON la.leave_type_id = lt.id AND YEAR(la.from_date)=? AND la.status='approved' AND la.company_id = ?
       WHERE lt.company_id = ?
       GROUP BY lt.id, lt.name, lt.color_code
       ORDER BY totalDays DESC`,
      [year, req.companyId, req.companyId]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
