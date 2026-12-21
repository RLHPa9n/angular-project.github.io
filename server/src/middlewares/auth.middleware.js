const AppError = require('../utils/app-error');
const firebaseAdmin = require('../config/firebase-admin');
const { resolveUserFromFirebase, assertAccountActive } = require('../modules/auth/auth.service');

/** Đọc token Bearer từ header Authorization */
function readBearerToken(req) {
  const header = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match ? match[1].trim() : '';
}

/** Xác minh Firebase ID Token thật bằng Firebase Admin SDK (không tin dữ liệu client gửi kèm) */
async function authenticateFirebaseBearer(req) {
  const token = readBearerToken(req);
  if (!token) {
    throw new AppError(401, 'Bạn cần đăng nhập để truy cập tài nguyên này.', null, 'AUTH_REQUIRED');
  }

  const identity = await firebaseAdmin.verifyFirebaseIdToken(token);
  return { token, identity };
}

/**
 * Bắt buộc có Firebase ID Token hợp lệ đã được Firebase Admin xác minh.
 * Sau đó ánh xạ UID/email đã xác thực sang hồ sơ trong kho dữ liệu máy chủ; vai trò và trạng thái
 * luôn đọc lại từ kho dữ liệu chứ không lấy từ token hay dữ liệu frontend gửi lên.
 */
function requireAuth(req, res, next) {
  authenticateFirebaseBearer(req)
    .then(({ token, identity }) => {
      const user = resolveUserFromFirebase(identity);
      if (!user) {
        throw new AppError(401, 'Phiên đăng nhập không còn hiệu lực. Vui lòng đăng nhập lại.', null, 'INVALID_TOKEN');
      }

      req.auth = {
        userId: user.userId,
        email: user.email,
        role: user.role,
        status: user.status,
        token,
        firebaseUid: identity.uid
      };

      next();
    })
    .catch(next);
}

/**
 * Xác minh Firebase ID Token cho các endpoint chỉ cần danh tính Firebase (vd. /auth/google).
 * Chưa yêu cầu tài khoản đã có trong kho dữ liệu hay đã được duyệt.
 */
function requireFirebaseIdentity(req, res, next) {
  authenticateFirebaseBearer(req)
    .then(({ token, identity }) => {
      req.firebaseIdentity = identity;
      req.firebaseToken = token;
      next();
    })
    .catch(next);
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

module.exports = { requireAuth, requireFirebaseIdentity, requireApproved, readBearerToken };
