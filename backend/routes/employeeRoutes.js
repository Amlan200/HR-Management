const express = require('express');
const router = express.Router();
const ec = require('../controllers/employeeController');
const authMiddleware = require('../middleware/authMiddleware');
const tenantMiddleware = require('../middleware/tenantMiddleware');
const { authorize, authorizeOrSelf } = require('../middleware/rbacMiddleware');
const { uploadPhoto } = require('../config/multer');

router.use(authMiddleware, tenantMiddleware);

router.get('/lookup-data', ec.getLookupData);
router.get('/archived', authorize('admin'), ec.getArchivedEmployees);
router.post('/:id/restore', authorize('admin'), ec.restoreEmployee);

router.get('/', authorize('admin', 'hr_manager'), ec.getAllEmployees);
router.post('/', authorize('admin', 'hr_manager'), uploadPhoto.single('profile_photo'), ec.createEmployee);
router.get('/:id', authorizeOrSelf('id'), ec.getEmployee);
router.put('/:id', authorize('admin', 'hr_manager'), uploadPhoto.single('profile_photo'), ec.updateEmployee);
router.patch('/:id/self', authorizeOrSelf('id'), ec.selfUpdate);
router.delete('/:id', authorize('admin'), ec.softDeleteEmployee);

module.exports = router;
