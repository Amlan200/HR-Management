'use strict';
const express = require('express');
const router = express.Router();
const auth = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');
const { loginRules, verify2FARules, changePasswordRules } = require('../middleware/validationMiddleware');

router.post('/login', auth.loginLimiter, loginRules, auth.login);
router.post('/verify-2fa', verify2FARules, auth.verify2FA);
router.post('/refresh', auth.refreshToken);
router.post('/logout', authMiddleware, auth.logout);
router.get('/me', authMiddleware, auth.getMe);
router.post('/change-password', authMiddleware, changePasswordRules, auth.changePassword);

module.exports = router;
