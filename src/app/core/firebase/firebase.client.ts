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

/** Cấu hình Firestore có sẵn sàng không (cần projectId + apiKey) */
export function isFirestoreConfigured(): boolean {
  const cfg = environment.firebase;
  return !!(cfg.apiKey && cfg.projectId);
}
