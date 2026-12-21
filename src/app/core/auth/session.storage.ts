import type { AuthSession } from '../models/auth.model';

/**
 * Lưu hồ sơ phiên đăng nhập trong localStorage (chỉ để hiển thị và gợi ý trạng thái đăng nhập).
 * Token thật (Firebase ID Token) do Firebase SDK quản lý và được lấy mới ở ApiService/interceptor;
 * quyền truy cập thật luôn do NodeJS API xác minh Firebase ID Token + đọc vai trò/trạng thái từ kho dữ liệu.
 */

export const SESSION_KEY = 'bookspace_session_v2';
export const SESSION_EXPIRED_EVENT = 'bookspace:session-expired';

/** Khóa cũ (demo và phiên HMAC trước đây) — luôn xóa để không còn tác dụng */
const LEGACY_KEYS = ['library_demo_user', 'bookspace_session_v1'];

export interface SessionLoadResult {
  session: AuthSession | null;
  expired: boolean;
}

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isValidSession(value: unknown): value is AuthSession {
  const candidate = value as Partial<AuthSession> | null;
  return !!(
    candidate &&
    candidate.user &&
    typeof candidate.user.userId === 'number' &&
    typeof candidate.user.email === 'string' &&
    typeof candidate.user.role === 'string'
  );
}

export function loadSession(): SessionLoadResult {
  const storage = getStorage();
  if (!storage) return { session: null, expired: false };

  try {
    // Luôn dọn khóa cũ, kể cả khi không có phiên hiện tại
    for (const key of LEGACY_KEYS) storage.removeItem(key);

    const raw = storage.getItem(SESSION_KEY);
    if (!raw) return { session: null, expired: false };

    const parsed: unknown = JSON.parse(raw);
    if (!isValidSession(parsed)) {
      clearSession();
      return { session: null, expired: false };
    }

    return { session: parsed, expired: false };
  } catch {
    clearSession();
    return { session: null, expired: false };
  }
}

export function writeSession(session: AuthSession): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Trình duyệt chặn localStorage: phiên chỉ tồn tại trong bộ nhớ của tab hiện tại
  }
}

export function clearSession(): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.removeItem(SESSION_KEY);
    for (const key of LEGACY_KEYS) storage.removeItem(key);
  } catch {
    // Bỏ qua
  }
}

/** Báo cho AuthService biết phiên đã bị máy chủ từ chối (401) để đưa người dùng về trang đăng nhập */
export function notifySessionExpired(code: string | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { code } }));
}
