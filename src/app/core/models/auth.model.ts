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

/** Phiên đăng nhập do máy chủ cấp sau khi xác thực thành công */
export interface AuthSession {
  token: string;
  expiresAt: string;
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
