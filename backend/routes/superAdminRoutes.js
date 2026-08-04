const express = require('express');
const router = express.Router();
const sac = require('../controllers/superAdminController');
const superAdminMiddleware = require('../middleware/superAdminMiddleware');

// Public
router.post('/login', sac.login);

// Protected super-admin routes
router.use(superAdminMiddleware);
router.get('/companies', sac.listCompanies);
router.post('/companies', sac.createCompany);
router.patch('/companies/:id/suspend', sac.suspendCompany);
router.patch('/companies/:id/activate', sac.activateCompany);
router.get('/companies/:id/usage', sac.getCompanyUsage);
router.post('/companies/:id/reset-password', sac.resetAdminPassword);

module.exports = router;
