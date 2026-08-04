const express = require('express');
const router = express.Router();
const cc = require('../controllers/companyController');
const authMiddleware = require('../middleware/authMiddleware');
const tenantMiddleware = require('../middleware/tenantMiddleware');
const { authorize } = require('../middleware/rbacMiddleware');

// Public — company self-registration
router.post('/register', cc.registerCompany);

// Protected — company profile management (admin only)
router.use(authMiddleware, tenantMiddleware);
router.get('/profile', cc.getCompanyProfile);
router.put('/profile', authorize('admin'), cc.updateCompanyProfile);
router.post('/setup-complete', authorize('admin'), cc.markSetupComplete);
router.get('/stats', cc.getCompanyStats);

module.exports = router;
