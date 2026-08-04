'use strict';
const express = require('express');
const router = express.Router();
const dc = require('../controllers/dashboardController');
const auth = require('../middleware/authMiddleware');
const tenantMiddleware = require('../middleware/tenantMiddleware');
const { authorize } = require('../middleware/rbacMiddleware');

router.get('/summary', auth, tenantMiddleware, authorize('admin', 'hr_manager', 'employee', 'manager'), dc.getSummary);
router.get('/dept-headcount', auth, tenantMiddleware, authorize('admin', 'hr_manager'), dc.getDeptHeadcount);
router.get('/payroll-trend', auth, tenantMiddleware, authorize('admin', 'hr_manager'), dc.getPayrollTrend);
router.get('/attendance-heatmap', auth, tenantMiddleware, authorize('admin', 'hr_manager'), dc.getAttendanceHeatmap);
router.get('/leave-utilization', auth, tenantMiddleware, authorize('admin', 'hr_manager'), dc.getLeaveUtilization);

module.exports = router;
