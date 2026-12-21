const AppError = require('../../utils/app-error');
const { store } = require('../../data/store');
const { publicUser, findById } = require('../auth/auth.service');

const ALLOWED_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'DISABLED'];

/** Danh sách toàn bộ tài khoản (không kèm mật khẩu) — chỉ quản trị viên gọi được */
function list() {
  return store.users.map(publicUser);
}

/** Cập nhật trạng thái phê duyệt của một tài khoản — chỉ quản trị viên */
function updateStatus(actorId, userId, status) {
  if (!ALLOWED_STATUSES.includes(status)) {
    throw new AppError(422, 'Trạng thái tài khoản không hợp lệ.', null, 'INVALID_STATUS');
  }

  const user = findById(userId);
  if (!user) {
    throw new AppError(404, 'Không tìm thấy tài khoản.', null, 'ACCOUNT_NOT_FOUND');
  }

  if (user.userId === actorId) {
    throw new AppError(409, 'Bạn không thể tự thay đổi trạng thái tài khoản của chính mình.', null, 'SELF_STATUS_CHANGE');
  }

  user.status = status;
  user.updatedAt = new Date().toISOString();
  return publicUser(user);
}

module.exports = { list, updateStatus, ALLOWED_STATUSES };
