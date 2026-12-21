const fs = require('fs');
const path = require('path');
const AppError = require('../utils/app-error');

/**
 * Khởi tạo Firebase Admin theo nhu cầu (lazy) để xác thực Google ID token ở máy chủ.
 * Thứ tự ưu tiên cấu hình (xem server/.env.example):
 *   1) FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 *   2) FIREBASE_SERVICE_ACCOUNT_PATH trỏ tới tệp JSON service account
 *      (mặc định cục bộ: ../firebase-keys/library-service-account.json cạnh thư mục dự án)
 *   3) GOOGLE_APPLICATION_CREDENTIALS trỏ tới tệp JSON service account (Application Default Credentials)
 * Không có thông tin xác thực => tính năng đăng nhập Google bị từ chối (503), không bỏ qua kiểm tra.
 */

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
      'Máy chủ chưa được cấu hình Firebase Admin để xác thực đăng nhập Google.',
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
      'Máy chủ chưa được cấu hình Firebase Admin để xác thực đăng nhập Google.',
      null,
      'FIREBASE_NOT_CONFIGURED'
    );
  }
}

/**
 * Xác minh Google ID token thật bằng Firebase Admin SDK.
 * Trả về { uid, email, name } đã được Firebase xác thực.
 */
async function verifyFirebaseIdToken(idToken) {
  const auth = getAdminAuth();

  let decoded;
  try {
    decoded = await auth.verifyIdToken(idToken, true);
  } catch {
    throw new AppError(401, 'Token Google không hợp lệ hoặc đã hết hạn.', null, 'INVALID_TOKEN');
  }

  const email = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';
  if (!email) {
    throw new AppError(401, 'Tài khoản Google không cung cấp email hợp lệ.', null, 'INVALID_TOKEN');
  }

  return {
    uid: decoded.uid,
    email,
    name: typeof decoded.name === 'string' ? decoded.name.trim() : ''
  };
}

module.exports = {
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken
};
