// Role hierarchy: admin > hr_manager > employee
const ROLE_LEVELS = {
  admin: 3,
  hr_manager: 2,
  employee: 1,
};

/**
 * Allow only specific roles
 * Usage: authorize('admin', 'hr_manager')
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${roles.join(' or ')}`
      });
    }
    next();
  };
};

/**
 * Allow if user is admin/hr_manager OR accessing their own record
 */
const authorizeOrSelf = (paramKey = 'id') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    const isAdminOrHR = ['admin', 'hr_manager'].includes(req.user.role);
    const isSelf = req.user.employee_id && req.user.employee_id.toString() === req.params[paramKey];
    if (isAdminOrHR || isSelf) return next();
    return res.status(403).json({ success: false, message: 'Access denied' });
  };
};

module.exports = { authorize, authorizeOrSelf };
