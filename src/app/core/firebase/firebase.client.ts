import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { environment } from '../../../environments/environment';

/** true khi environment.firebase đã được điền đủ thông tin Web app config */
export function isFirebaseConfigured(): boolean {
  const cfg = environment.firebase;
  return !!(cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
}

/** Khởi tạo (hoặc lấy lại) Firebase App theo cấu hình môi trường */
export function getFirebaseApp(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(environment.firebase);
}

/**
 * Firestore chỉ dùng khi bật rõ ràng bằng environment.useFirestore.
 * Mặc định tắt để dữ liệu thư viện đi qua NodeJS API (nơi kiểm tra đăng nhập/quyền ở máy chủ).
 */
export function isFirestoreConfigured(): boolean {
  const cfg = environment.firebase;
  return environment.useFirestore === true && !!(cfg.apiKey && cfg.projectId);
}
