const express = require('express');
const router = express.Router();
const cc = require('../controllers/correctionController');
const auth = require('../middleware/authMiddleware');
const tenantMiddleware = require('../middleware/tenantMiddleware');
const { authorize } = require('../middleware/rbacMiddleware');

router.use(auth, tenantMiddleware);

// Employee: submit and view own corrections
router.post('/', cc.submitCorrection);
router.get('/my', cc.getMyCorrections);

// Admin/HR: view all and review
router.get('/', authorize('admin', 'hr_manager'), cc.getAllCorrections);
router.put('/:id/review', authorize('admin', 'hr_manager'), cc.reviewCorrection);

module.exports = router;
