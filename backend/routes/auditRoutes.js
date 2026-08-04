const express = require('express');
const router = express.Router();
const { getAuditLogs, getEmployeeAuditLogs } = require('../controllers/auditController');
const authMiddleware = require('../middleware/authMiddleware');
const tenantMiddleware = require('../middleware/tenantMiddleware');
const { authorize } = require('../middleware/rbacMiddleware');

router.use(authMiddleware, tenantMiddleware);
router.get('/', authorize('admin'), getAuditLogs);
router.get('/employee/:employeeId', authorize('admin', 'hr_manager'), getEmployeeAuditLogs);

module.exports = router;
