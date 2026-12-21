const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/api-response');
const firebaseAdmin = require('../../config/firebase-admin');
const authService = require('./auth.service');

exports.login = asyncHandler(async (req, res) => ok(res, await authService.login(req.validated), 200, 'Đăng nhập thành công.'));

exports.register = asyncHandler(async (req, res) =>
  created(res, await authService.register(req.validated), 'Đăng ký thành công. Tài khoản đang chờ quản trị viên phê duyệt.')
);

exports.google = asyncHandler(async (req, res) =>
  ok(res, await authService.loginWithGoogle(req.firebaseIdentity), 200, 'Đăng nhập Google thành công.')
);

exports.me = asyncHandler(async (req, res) => ok(res, { user: authService.getProfile(req.auth.userId) }));

exports.logout = asyncHandler(async (req, res) => {
  // Thu hồi refresh token của Firebase UID: các ID Token cũ của phiên này sẽ bị Admin SDK từ chối.
  await firebaseAdmin.revokeFirebaseTokens(req.auth.firebaseUid);
  return ok(res, { loggedOut: true }, 200, 'Đã đăng xuất.');
});
