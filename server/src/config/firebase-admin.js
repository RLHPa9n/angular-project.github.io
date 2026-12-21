const fs = require('fs');
const path = require('path');
const AppError = require('../utils/app-error');

/**
 * Firebase Admin SDK dùng để xác thực Firebase ID Token ở máy chủ.
 * Thứ tự ưu tiên cấu hình (xem server/.env.example):
 *   1) FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 *   2) FIREBASE_SERVICE_ACCOUNT_PATH trỏ tới tệp JSON service account
 *      (mặc định cục bộ: ../firebase-keys/library-service-account.json cạnh thư mục dự án)
 *   3) GOOGLE_APPLICATION_CREDENTIALS trỏ tới tệp JSON service account (Application Default Credentials)
 * Không có thông tin xác thực => các luồng cần Firebase bị từ chối (503), không bỏ qua kiểm tra.
 */

// Tiền tố UID cho tài khoản nội bộ (email/mật khẩu) đăng nhập qua Firebase custom token.
// Token Google thật có UID do Firebase/Google sinh nên không bao giờ bắt đầu bằng tiền tố này.
const LOCAL_UID_PREFIX = 'bookspace-local-';

let adminAuth = null;

/** Đọc service account từ 3 biến môi trường FIREBASE_* */
function readEnvServiceAccount() {
  const projectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  if (projectId && clientEmail && privateKey) {
    return { projectId, clientEmail, privateKey };
  }
  return null;
}

/** Tệp JSON service account mặc định nằm trong thư mục firebase-keys cạnh dự án (nếu có) */
function defaultServiceAccountPath() {
  const candidates = [
    path.resolve(__dirname, '../../../../firebase-keys/library-service-account.json'),
    path.resolve(__dirname, '../../../firebase-keys/library-service-account.json'),
    path.resolve(process.cwd(), '../firebase-keys/library-service-account.json')
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

/** Xác định đường dẫn tệp service account: ưu tiên biến môi trường, sau đó tệp cục bộ mặc định */
function resolveServiceAccountPath() {
  if ('FIREBASE_SERVICE_ACCOUNT_PATH' in process.env) {
    const value = (process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '').trim();
    return value || null;
  }
  return defaultServiceAccountPath();
}

/** Đọc tệp JSON service account; lỗi chỉ ghi mã lỗi/đường dẫn, không ghi khóa bí mật */
function readServiceAccountFile(filePath) {
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (parsed && parsed.project_id && parsed.client_email && parsed.private_key) {
      return {
        projectId: parsed.project_id,
        clientEmail: parsed.client_email,
        privateKey: parsed.private_key
      };
    }
    console.error('[auth] Tệp service account Firebase thiếu project_id/client_email/private_key:', filePath);
    return null;
  } catch (error) {
    console.error(
      '[auth] Không đọc được tệp service account Firebase:',
      filePath,
      error && error.code ? error.code : 'lỗi không xác định'
    );
    return null;
  }
}

/** Trả về service account dạng { projectId, clientEmail, privateKey } hoặc null */
function readServiceAccount() {
  const fromEnv = readEnvServiceAccount();
  if (fromEnv) return fromEnv;

  const filePath = resolveServiceAccountPath();
  return filePath ? readServiceAccountFile(filePath) : null;
}

function isFirebaseAdminConfigured() {
  return !!(readServiceAccount() || (process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim());
}

function getAdminAuth() {
  if (adminAuth) return adminAuth;

  const serviceAccount = readServiceAccount();
  const hasApplicationDefault = !!(process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim();
  if (!serviceAccount && !hasApplicationDefault) {
    throw new AppError(
      503,
      'Máy chủ chưa được cấu hình Firebase Admin để xác thực tài khoản.',
      null,
      'FIREBASE_NOT_CONFIGURED'
    );
  }

  try {
    // Tải SDK muộn để server vẫn khởi động bình thường khi không dùng Firebase
    // eslint-disable-next-line global-require
    const { applicationDefault, cert, getApps, initializeApp } = require('firebase-admin/app');
    // eslint-disable-next-line global-require
    const { getAuth } = require('firebase-admin/auth');

    const app = getApps().length
      ? getApps()[0]
      : initializeApp(
          serviceAccount
            ? { credential: cert(serviceAccount), projectId: serviceAccount.projectId }
            : { credential: applicationDefault() }
        );

    adminAuth = getAuth(app);
    return adminAuth;
  } catch (error) {
    console.error('[auth] Không khởi tạo được Firebase Admin:', error && error.code ? error.code : 'lỗi không xác định');
    throw new AppError(
      503,
      'Máy chủ chưa được cấu hình Firebase Admin để xác thực tài khoản.',
      null,
      'FIREBASE_NOT_CONFIGURED'
    );
  }
}

/**
 * Xác minh Firebase ID Token thật bằng Firebase Admin SDK.
 * checkRevoked = true để token của phiên đã đăng xuất (revokeRefreshTokens) bị từ chối ngay.
 * Trả về { uid, email, name } đã được Firebase xác thực.
 */
async function verifyFirebaseIdToken(idToken) {
  if (typeof idToken !== 'string' || !idToken.trim() || idToken.length > 4096) {
    throw new AppError(401, 'Token xác thực không hợp lệ hoặc đã hết hạn.', null, 'INVALID_TOKEN');
  }

  const auth = getAdminAuth();

  let decoded;
  try {
    decoded = await auth.verifyIdToken(idToken.trim(), true);
  } catch (error) {
    const code = error && error.code;
    if (code === 'auth/id-token-expired') {
      throw new AppError(401, 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', null, 'TOKEN_EXPIRED');
    }
    if (code === 'auth/id-token-revoked' || code === 'auth/user-token-expired' || code === 'auth/user-disabled') {
      throw new AppError(401, 'Phiên đăng nhập đã được đăng xuất. Vui lòng đăng nhập lại.', null, 'TOKEN_REVOKED');
    }
    throw new AppError(401, 'Token xác thực không hợp lệ hoặc đã hết hạn.', null, 'INVALID_TOKEN');
  }

  if (!decoded || typeof decoded.uid !== 'string' || !decoded.uid) {
    throw new AppError(401, 'Token xác thực không hợp lệ hoặc đã hết hạn.', null, 'INVALID_TOKEN');
  }

  const email = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';

  return {
    uid: decoded.uid,
    email,
    name: typeof decoded.name === 'string' ? decoded.name.trim() : ''
  };
}

/** UID Firebase cố định cho tài khoản nội bộ; chỉ dùng để ánh xạ token về hồ sơ trong kho dữ liệu */
function localUidFor(userId) {
  return `${LOCAL_UID_PREFIX}${Number(userId)}`;
}

/** Đọc userId từ UID nội bộ; trả về null nếu không phải UID nội bộ hợp lệ */
function parseLocalUserId(uid) {
  if (typeof uid !== 'string' || !uid.startsWith(LOCAL_UID_PREFIX)) return null;
  const raw = uid.slice(LOCAL_UID_PREFIX.length);
  if (!/^[1-9]\d*$/.test(raw)) return null;
  return Number(raw);
}

/** Cấp Firebase custom token cho tài khoản đã được máy chủ xác thực mật khẩu + trạng thái duyệt */
async function createFirebaseCustomToken(userId) {
  const auth = getAdminAuth();
  try {
    return await auth.createCustomToken(localUidFor(userId));
  } catch (error) {
    console.error('[auth] Không tạo được Firebase custom token:', error && error.code ? error.code : 'lỗi không xác định');
    throw new AppError(503, 'Máy chủ chưa thể khởi tạo phiên xác thực Firebase.', null, 'FIREBASE_SESSION_FAILED');
  }
}

/** Thu hồi refresh token của một Firebase UID (dùng khi đăng xuất) */
async function revokeFirebaseTokens(uid) {
  const auth = getAdminAuth();
  try {
    await auth.revokeRefreshTokens(uid);
  } catch (error) {
    console.error('[auth] Không thu hồi được phiên Firebase:', error && error.code ? error.code : 'lỗi không xác định');
    throw new AppError(503, 'Không thể thu hồi phiên xác thực Firebase.', null, 'FIREBASE_SESSION_FAILED');
  }
}

module.exports = {
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken,
  createFirebaseCustomToken,
  revokeFirebaseTokens,
  parseLocalUserId,
  localUidFor
};
