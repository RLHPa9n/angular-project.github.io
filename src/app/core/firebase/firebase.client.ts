import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import { environment } from '../../../environments/environment';

/** true khi environment.firebase đã được điền đủ thông tin Web app config */
export function isFirebaseConfigured(): boolean {
  const cfg = environment.firebase;
  return !!(cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
}

/** Khởi tạo (hoặc lấy lại) Firebase App theo cấu hình môi trường — không tạo app trùng */
export function getFirebaseApp(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(environment.firebase);
}

/** Lấy Firebase Auth của app hiện tại (chỉ dùng trong trình duyệt) */
export async function getFirebaseAuth(): Promise<Auth> {
  const { getAuth } = await import('firebase/auth');
  return getAuth(getFirebaseApp());
}

/**
 * Lấy Firebase ID Token hợp lệ của người dùng đang đăng nhập Firebase.
 * Firebase SDK tự làm mới ID Token khi gần hết hạn (dùng refresh token) trước khi trả về.
 * Trả về null nếu chưa đăng nhập / chưa cấu hình / đang chạy ngoài trình duyệt.
 */
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  if (!isFirebaseConfigured() || typeof window === 'undefined') return null;

  try {
    const auth = await getFirebaseAuth();
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) return null;
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

/**
 * Firestore chỉ dùng khi bật rõ ràng bằng environment.useFirestore.
 * Mặc định tắt để dữ liệu thư viện đi qua NodeJS API (nơi kiểm tra đăng nhập/quyền ở máy chủ).
 */
export function isFirestoreConfigured(): boolean {
  const cfg = environment.firebase;
  return environment.useFirestore === true && !!(cfg.apiKey && cfg.projectId);
}
