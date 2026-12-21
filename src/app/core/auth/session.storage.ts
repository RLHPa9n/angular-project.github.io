import type { AuthSession } from '../models/auth.model';

/**
 * Lưu phiên đăng nhập (token + hồ sơ người dùng) trong localStorage.
 * Đây chỉ là bộ nhớ đệm phía client để hiển thị và gửi token lên máy chủ;
 * quyền truy cập thật luôn do NodeJS API kiểm tra lại ở từng yêu cầu.
 */

export const SESSION_KEY = 'bookspace_session_v1';
export const SESSION_EXPIRED_EVENT = 'bookspace:session-expired';

/** Khóa cũ của chế độ demo trước đây — luôn xóa để không còn tác dụng */
const LEGACY_KEYS = ['library_demo_user'];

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
    typeof candidate.token === 'string' &&
    candidate.token.length > 0 &&
    candidate.user &&
    typeof candidate.user.email === 'string' &&
    typeof candidate.user.role === 'string'
  );
}

export function loadSession(): SessionLoadResult {
  const storage = getStorage();
  if (!storage) return { session: null, expired: false };

  try {
    // Luôn dọn khóa demo cũ, kể cả khi không có phiên hiện tại
    for (const key of LEGACY_KEYS) storage.removeItem(key);

    const raw = storage.getItem(SESSION_KEY);
    if (!raw) return { session: null, expired: false };

    const parsed: unknown = JSON.parse(raw);
    if (!isValidSession(parsed)) {
      clearSession();
      return { session: null, expired: false };
    }

    if (parsed.expiresAt && Date.parse(parsed.expiresAt) <= Date.now()) {
      clearSession();
      return { session: null, expired: true };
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

/** Token hiện tại để gắn vào header Authorization (null nếu chưa đăng nhập/hết hạn) */
export function readToken(): string | null {
  return loadSession().session?.token ?? null;
}

/** Báo cho AuthService biết phiên đã bị máy chủ từ chối (401) để đưa người dùng về trang đăng nhập */
export function notifySessionExpired(code: string | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { code } }));
}
