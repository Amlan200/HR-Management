'use strict';
const { body, param, query, validationResult } = require('express-validator');

/** Middleware: return 422 if any validation failed */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(e => ({ field: e.path, message: e.msg }))
    });
  }
  next();
};

const loginRules = [
  body('username').trim().notEmpty().withMessage('Username is required').isLength({ max: 150 }),
  body('password').notEmpty().withMessage('Password is required').isLength({ max: 200 }),
  validate
];

const verify2FARules = [
  body('userId').isInt({ min: 1 }).withMessage('Valid userId required'),
  body('otp').trim().isLength({ min: 6, max: 6 }).isNumeric().withMessage('OTP must be 6 digits'),
  validate
];

const changePasswordRules = [
  body('currentPassword').notEmpty().withMessage('Current password required'),
  body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 chars'),
  validate
];

const employeeRules = [
  body('full_name').trim().notEmpty().isLength({ max: 150 }).withMessage('Full name required'),
  body('email').trim().isEmail().normalizeEmail().withMessage('Valid email required'),
  body('date_of_joining').isISO8601().withMessage('Valid joining date required'),
  body('phone').optional().trim().isLength({ max: 20 }),
  body('pan_number').optional().trim().isLength({ max: 20 }),
  body('bank_account_number').optional().trim().isLength({ max: 50 }),
  validate
];

const reportRules = [
  query('month').optional().isInt({ min: 1, max: 12 }).withMessage('Month 1-12'),
  query('year').optional().isInt({ min: 2020, max: 2100 }).withMessage('Valid year'),
  query('format').optional().isIn(['pdf', 'excel']).withMessage('Format must be pdf or excel'),
  validate
];

module.exports = {
  validate,
  loginRules,
  verify2FARules,
  changePasswordRules,
  employeeRules,
  reportRules
};
