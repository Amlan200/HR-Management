const express = require('express');
const router = express.Router();
const oc = require('../controllers/officeController');
const auth = require('../middleware/authMiddleware');
const tenantMiddleware = require('../middleware/tenantMiddleware');
const { authorize } = require('../middleware/rbacMiddleware');

router.use(auth, tenantMiddleware);

// All authenticated users can view offices (needed for geofence check)
router.get('/', oc.getOffices);

// Admin-only management
router.post('/', authorize('admin'), oc.createOffice);
router.put('/:id', authorize('admin'), oc.updateOffice);
router.delete('/:id', authorize('admin'), oc.deleteOffice);

module.exports = router;
