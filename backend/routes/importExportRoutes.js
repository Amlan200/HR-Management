const express = require('express');
const router = express.Router();
const { importCsv, exportExcel, exportPdf, getCsvTemplate } = require('../controllers/importExportController');
const authMiddleware = require('../middleware/authMiddleware');
const tenantMiddleware = require('../middleware/tenantMiddleware');
const { authorize } = require('../middleware/rbacMiddleware');
const { uploadCsv } = require('../config/multer');

router.use(authMiddleware, tenantMiddleware);
router.post('/import/csv', authorize('admin', 'hr_manager'), uploadCsv.single('csv'), importCsv);
router.get('/import/template', authorize('admin', 'hr_manager'), getCsvTemplate);
router.get('/export/excel', authorize('admin', 'hr_manager'), exportExcel);
router.get('/export/pdf', authorize('admin', 'hr_manager'), exportPdf);

module.exports = router;
