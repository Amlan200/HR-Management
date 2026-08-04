const express = require('express');
const router = express.Router();
const ac = require('../controllers/attendanceController');
const rc = require('../controllers/attendanceReportController');
const auth = require('../middleware/authMiddleware');
const tenantMiddleware = require('../middleware/tenantMiddleware');
const { authorize } = require('../middleware/rbacMiddleware');
const { uploadSelfie } = require('../config/multer');

router.use(auth, tenantMiddleware);

// Report routes (must be before /:id patterns to avoid capture)
router.get('/report', authorize('admin', 'hr_manager'), rc.getReport);
router.get('/report/export/excel', authorize('admin', 'hr_manager'), rc.exportReportExcel);
router.get('/report/export/pdf', authorize('admin', 'hr_manager'), rc.exportReportPdf);

// Summary endpoint for dashboard (admin + hr_manager)
router.get('/summary', authorize('admin', 'hr_manager'), ac.getAttendanceSummary);

// Employee self-service routes
router.get('/today', ac.getTodayAttendance);
router.get('/my', ac.getMyAttendance);
router.post('/', uploadSelfie.single('selfie'), ac.markAttendance);

// Admin — full log
router.get('/', authorize('admin', 'hr_manager'), ac.getAllAttendance);

module.exports = router;
