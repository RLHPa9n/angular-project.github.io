const AppError = require('../utils/app-error');

/** Sinh middleware phân quyền theo vai trò; phải đặt sau requireAuth */
function requireRole(...roles) {
  const allowed = roles.map((role) => String(role).toUpperCase());

  return function roleMiddleware(req, res, next) {
    if (!req.auth) {
      return next(new AppError(401, 'Bạn cần đăng nhập để truy cập tài nguyên này.', null, 'AUTH_REQUIRED'));
    }

    if (!allowed.includes(String(req.auth.role).toUpperCase())) {
      return next(new AppError(403, 'Bạn không có quyền thực hiện chức năng này.', null, 'FORBIDDEN'));
    }

    return next();
  };
}

module.exports = { requireRole };
