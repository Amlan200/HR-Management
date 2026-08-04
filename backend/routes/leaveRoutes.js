'use strict';
const express = require('express');
const router = express.Router();
const lc = require('../controllers/leaveController');
const auth = require('../middleware/authMiddleware');
const tenantMiddleware = require('../middleware/tenantMiddleware');
const { authorize } = require('../middleware/rbacMiddleware');
const { uploadLeaveDoc, uploadCsv } = require('../config/multer');

router.use(auth, tenantMiddleware);

// Summary stats
router.get('/summary', lc.getLeaveSummary);

// Leave Types
router.get('/types', lc.getLeaveTypes);
router.put('/types/:id', authorize('admin', 'hr_manager'), lc.updateLeaveType);

// Holidays
router.get('/holidays', lc.getHolidays);
router.post('/holidays', authorize('admin', 'hr_manager'), lc.createHoliday);
router.delete('/holidays/:id', authorize('admin', 'hr_manager'), lc.deleteHoliday);
router.post('/holidays/bulk', authorize('admin', 'hr_manager'), uploadCsv.single('file'), lc.bulkUploadHolidays);

// Leave Balances
router.get('/balances/me', lc.getMyBalances);
router.get('/balances', authorize('admin', 'hr_manager'), lc.getAllBalances);
router.post('/balances/init', authorize('admin', 'hr_manager'), lc.initBalancesForEmployee);

// Applications
router.post('/apply', uploadLeaveDoc.single('attachment'), lc.applyLeave);
router.get('/my', lc.getMyApplications);
router.get('/all', authorize('admin', 'hr_manager'), lc.getAllApplications);
router.put('/cancel/:id', lc.cancelLeave);

// Approval Workflow
router.get('/approvals', authorize('admin', 'hr_manager'), lc.getPendingApprovals);
router.put('/approvals/:id/manager', authorize('admin', 'hr_manager'), lc.managerAction);
router.put('/approvals/:id/hr', authorize('admin', 'hr_manager'), lc.hrAction);

// Team Calendar (all roles — employees see own, HR sees all)
router.get('/calendar', lc.getTeamCalendar);

// Year-end processing
router.post('/year-end', authorize('admin'), lc.runYearEnd);

// Reports
router.get('/encashment', authorize('admin', 'hr_manager'), lc.getEncashmentReport);
router.get('/encashment/excel', authorize('admin', 'hr_manager'), lc.exportEncashmentExcel);

// Payroll integration — LOP days for a month
router.get('/lop', authorize('admin', 'hr_manager'), lc.getLopDaysForPayroll);

module.exports = router;
