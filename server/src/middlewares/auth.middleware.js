const AppError = require('../utils/app-error');
const { verifyToken } = require('../utils/token');
const { findById, assertAccountActive } = require('../modules/auth/auth.service');

/** Đọc token Bearer từ header Authorization */
function readBearerToken(req) {
  const header = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match ? match[1].trim() : '';
}

/**
 * Bắt buộc có phiên đăng nhập hợp lệ.
 * Token chỉ dùng để xác định người dùng; vai trò và trạng thái luôn đọc lại từ kho dữ liệu máy chủ.
 */
function requireAuth(req, res, next) {
  const token = readBearerToken(req);
  if (!token) {
    return next(new AppError(401, 'Bạn cần đăng nhập để truy cập tài nguyên này.', null, 'AUTH_REQUIRED'));
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (error) {
    return next(error);
  }

  const user = findById(payload.sub);
  if (!user) {
    return next(new AppError(401, 'Phiên đăng nhập không còn hiệu lực. Vui lòng đăng nhập lại.', null, 'INVALID_TOKEN'));
  }

  req.auth = {
    userId: user.userId,
    email: user.email,
    role: user.role,
    status: user.status,
    token
  };

  return next();
}

/** Chặn tài khoản chưa được phê duyệt / bị từ chối / bị vô hiệu hóa */
function requireApproved(req, res, next) {
  if (!req.auth) {
    return next(new AppError(401, 'Bạn cần đăng nhập để truy cập tài nguyên này.', null, 'AUTH_REQUIRED'));
  }

  try {
    assertAccountActive(req.auth);
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { requireAuth, requireApproved, readBearerToken };
