const bcrypt = require('bcryptjs');
const AppError = require('../../utils/app-error');
const { store, nextId } = require('../../data/store');
const { bcryptRounds } = require('../../config/auth.config');
const firebaseAdmin = require('../../config/firebase-admin');

// Thông điệp chung cho mọi trường hợp sai thông tin đăng nhập (không tiết lộ email có tồn tại hay không)
const INVALID_CREDENTIALS_MESSAGE = 'Email hoặc mật khẩu không đúng.';

// Hash giả để cân bằng thời gian xử lý khi email không tồn tại (chống dò tài khoản qua thời gian phản hồi)
const DUMMY_HASH = bcrypt.hashSync('bookspace-dummy-password', bcryptRounds);

const ACCOUNT_MESSAGES = {
  PENDING: 'Tài khoản của bạn đang chờ quản trị viên phê duyệt.',
  REJECTED: 'Yêu cầu truy cập đã bị quản trị viên từ chối.',
  DISABLED: 'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.'
};

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function findByEmail(email) {
  const normalized = normalizeEmail(email);
  return store.users.find((user) => user.email.toLowerCase() === normalized);
}

function findById(userId) {
  return store.users.find((user) => user.userId === userId);
}

/** Bản công khai của tài khoản: tuyệt đối không trả về passwordHash */
function publicUser(user) {
  return {
    userId: user.userId,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    provider: user.provider,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    note: user.note || ''
  };
}

/** Chặn tài khoản chưa được duyệt hoặc đã bị từ chối/vô hiệu hóa */
function assertAccountActive(user) {
  if (user.status === 'APPROVED') return;

  const code =
    user.status === 'REJECTED'
      ? 'ACCOUNT_REJECTED'
      : user.status === 'DISABLED'
        ? 'ACCOUNT_DISABLED'
        : 'ACCOUNT_PENDING';
  const statusKey = user.status === 'REJECTED' || user.status === 'DISABLED' ? user.status : 'PENDING';

  throw new AppError(403, ACCOUNT_MESSAGES[statusKey], null, code);
}

/**
 * Cấp Firebase custom token sau khi máy chủ đã xác thực mật khẩu bcrypt và trạng thái duyệt.
 * Frontend đổi custom token này thành Firebase ID Token và dùng ID Token trong Authorization header.
 */
async function issueFirebaseLogin(user) {
  user.lastLoginAt = new Date().toISOString();
  const customToken = await firebaseAdmin.createFirebaseCustomToken(user.userId);
  return { customToken, user: publicUser(user) };
}

/** Đăng nhập bằng email + mật khẩu: băm so khớp bcrypt, sau đó mới kiểm tra trạng thái duyệt */
async function login({ email, password }) {
  const user = findByEmail(email);

  if (!user || !user.passwordHash) {
    // Vẫn thực hiện so khớp giả để thời gian phản hồi tương đương trường hợp sai mật khẩu
    await bcrypt.compare(password, DUMMY_HASH);
    throw new AppError(401, INVALID_CREDENTIALS_MESSAGE, null, 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError(401, INVALID_CREDENTIALS_MESSAGE, null, 'INVALID_CREDENTIALS');
  }

  assertAccountActive(user);
  return issueFirebaseLogin(user);
}

/**
 * Đăng ký tài khoản mới bằng email + mật khẩu.
 * Tài khoản mới luôn ở trạng thái PENDING và vai trò READER: chỉ quản trị viên mới có thể phê duyệt.
 */
async function register({ name, email, password }) {
  if (findByEmail(email)) {
    throw new AppError(409, 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác.', null, 'EMAIL_IN_USE');
  }

  const passwordHash = await bcrypt.hash(password, bcryptRounds);
  const now = new Date().toISOString();
  const user = {
    userId: nextId(store.users, 'userId'),
    name,
    email: normalizeEmail(email),
    passwordHash,
    role: 'READER',
    status: 'PENDING',
    provider: 'password',
    createdAt: now,
    lastLoginAt: null,
    note: 'Đăng ký mới, chờ quản trị viên phê duyệt.'
  };

  store.users.push(user);
  return { user: publicUser(user), requiresApproval: true };
}

/**
 * Ánh xạ danh tính Firebase đã được xác minh (bằng Admin SDK) về hồ sơ trong kho dữ liệu máy chủ.
 * - Token nội bộ (custom token): UID có tiền tố bookspace-local-<userId>.
 * - Token Google: tra theo email đã được Firebase xác thực.
 * Không bao giờ tin userId/email/role/status do client tự gửi trong body hay header.
 */
function resolveUserFromFirebase(identity) {
  if (!identity || typeof identity.uid !== 'string') return null;

  const localUserId = firebaseAdmin.parseLocalUserId(identity.uid);
  if (localUserId !== null) {
    return findById(localUserId) || null;
  }

  const email = normalizeEmail(identity.email);
  if (!email) return null;
  return findByEmail(email) || null;
}

/**
 * Đăng nhập bằng Google:
 * 1) Danh tính Google đã được middleware xác minh bằng Firebase Admin SDK từ Authorization header.
 * 2) Tra cứu trạng thái phê duyệt lưu ở máy chủ; tài khoản lạ được tạo ở trạng thái PENDING (không bao giờ tự duyệt).
 * 3) Chỉ tài khoản APPROVED mới được vào hệ thống (frontend vẫn giữ Firebase ID Token để gọi API).
 */
async function loginWithGoogle(identity) {
  const email = normalizeEmail(identity && identity.email);
  if (!email) {
    throw new AppError(401, 'Tài khoản Google không cung cấp email hợp lệ.', null, 'INVALID_TOKEN');
  }

  let user = findByEmail(email);
  if (!user) {
    user = {
      userId: nextId(store.users, 'userId'),
      name: (identity && identity.name) || email.split('@')[0],
      email,
      passwordHash: null,
      role: 'READER',
      status: 'PENDING',
      provider: 'google',
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
      note: 'Tạo tự động từ Google, chờ quản trị viên phê duyệt.'
    };
    store.users.push(user);
  }

  assertAccountActive(user);
  user.lastLoginAt = new Date().toISOString();
  return { user: publicUser(user) };
}

/** Lấy hồ sơ mới nhất từ kho dữ liệu (trạng thái/vai trò có thể đã thay đổi sau khi cấp token) */
function getProfile(userId) {
  const user = findById(userId);
  if (!user) {
    throw new AppError(401, 'Phiên đăng nhập không còn hiệu lực. Vui lòng đăng nhập lại.', null, 'INVALID_TOKEN');
  }
  assertAccountActive(user);
  return publicUser(user);
}

module.exports = {
  login,
  register,
  loginWithGoogle,
  resolveUserFromFirebase,
  getProfile,
  assertAccountActive,
  publicUser,
  findByEmail,
  findById
};
