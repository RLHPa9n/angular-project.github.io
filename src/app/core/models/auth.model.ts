export type UserRole = 'ADMIN' | 'READER';

export type AccountStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'DISABLED';

export type AuthProvider = 'password' | 'google';

/** Người dùng do máy chủ NodeJS trả về (không bao giờ chứa mật khẩu) */
export interface AuthUser {
  userId: number;
  name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  provider: AuthProvider;
  createdAt?: string;
  lastLoginAt?: string | null;
  note?: string;
}

/**
 * Phiên đăng nhập phía client: chỉ lưu hồ sơ hiển thị để biết đã đăng nhập.
 * Không lưu token trong localStorage — mỗi request lấy Firebase ID Token mới từ Firebase SDK
 * và máy chủ luôn xác minh token đó bằng Firebase Admin SDK.
 */
export interface AuthSession {
  user: AuthUser;
}

export interface AuthResult {
  ok: boolean;
  error?: string;
  code?: string;
  user?: AuthUser;
  requiresApproval?: boolean;
}

/** Kết quả kiểm tra phiên với máy chủ (dùng cho route guard) */
export interface SessionCheck {
  state: 'valid' | 'anonymous' | 'expired' | 'invalid' | 'offline';
  code?: string | null;
}
