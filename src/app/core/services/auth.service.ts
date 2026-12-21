import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiError, ApiService } from './api.service';
import type { AuthResult, AuthSession, AuthUser, SessionCheck } from '../models/auth.model';
import {
  SESSION_EXPIRED_EVENT,
  clearSession,
  loadSession,
  writeSession
} from '../auth/session.storage';
import { getFirebaseApp, isFirebaseConfigured } from '../firebase/firebase.client';

/** Thông điệp lỗi hiển thị cho người dùng (không bao giờ lộ chi tiết nội bộ của máy chủ) */
const AUTH_MESSAGES = {
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.',
  ACCOUNT_PENDING: 'Tài khoản của bạn đang chờ quản trị viên phê duyệt.',
  ACCOUNT_REJECTED: 'Yêu cầu truy cập đã bị quản trị viên từ chối.',
  ACCOUNT_DISABLED: 'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.',
  TOKEN_EXPIRED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  INVALID_TOKEN: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.',
  TOKEN_REVOKED: 'Phiên đăng nhập đã được đăng xuất. Vui lòng đăng nhập lại.',
  AUTH_REQUIRED: 'Bạn cần đăng nhập để tiếp tục.',
  FORBIDDEN: 'Bạn không có quyền thực hiện chức năng này.',
  EMAIL_IN_USE: 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác.',
  SELF_STATUS_CHANGE: 'Bạn không thể tự thay đổi trạng thái tài khoản của chính mình.',
  FIREBASE_NOT_CONFIGURED: 'Máy chủ chưa được cấu hình Firebase Admin để xác thực tài khoản.',
  FIREBASE_SESSION_FAILED: 'Máy chủ chưa thể khởi tạo hoặc thu hồi phiên xác thực Firebase. Vui lòng thử lại.',
  FIREBASE_WEB_NOT_CONFIGURED:
    'Đăng nhập chưa được bật: thiếu cấu hình Firebase Web trong src/environments/environment.ts (xem README).',
  API_UNREACHABLE: 'Không kết nối được máy chủ xác thực. Hãy chắc chắn NodeJS API (server/) đang chạy rồi thử lại.'
} as const;

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  private readonly sessionSignal = signal<AuthSession | null>(null);
  private validation?: Promise<SessionCheck>;
  private validating = false;
  private validated = false;
  private expiredAtLoad = false;

  /** Hồ sơ người dùng hiện tại (dạng signal để giao diện tự cập nhật) */
  readonly userSignal = computed<AuthUser | null>(() => this.sessionSignal()?.user ?? null);

  constructor() {
    const loaded = loadSession();
    this.sessionSignal.set(loaded.session);
    this.expiredAtLoad = loaded.expired;

    if (typeof window !== 'undefined') {
      window.addEventListener(SESSION_EXPIRED_EVENT, (event) => this.onSessionExpired(event));
    }
  }

  get currentUser(): AuthUser | null {
    return this.userSignal();
  }

  /** Có phiên cục bộ hay không (chỉ là gợi ý; quyền truy cập thật do máy chủ quyết định) */
  get isLoggedIn(): boolean {
    return !!this.sessionSignal();
  }

  get isAdmin(): boolean {
    return this.sessionSignal()?.user.role === 'ADMIN';
  }

  /** true khi environment.firebase đã được điền cấu hình Firebase Web app */
  get firebaseEnabled(): boolean {
    return isFirebaseConfigured();
  }

  get apiConfigured(): boolean {
    return this.api.configured;
  }

  /**
   * Đăng nhập bằng email + mật khẩu:
   * 1) NodeJS API xác thực email/mật khẩu bcrypt và trạng thái duyệt (kho dữ liệu máy chủ).
   * 2) Máy chủ cấp Firebase custom token; frontend đổi sang Firebase ID Token bằng Firebase SDK.
   * 3) Gọi /auth/me bằng Firebase ID Token để xác nhận máy chủ xác minh được token trước khi lưu phiên.
   */
  async login(email: string, password: string): Promise<AuthResult> {
    if (!this.firebaseEnabled) {
      return { ok: false, code: 'FIREBASE_WEB_NOT_CONFIGURED', error: AUTH_MESSAGES.FIREBASE_WEB_NOT_CONFIGURED };
    }
    if (!this.api.configured) {
      return { ok: false, code: 'API_UNREACHABLE', error: AUTH_MESSAGES.API_UNREACHABLE };
    }

    let firebaseAuth: import('firebase/auth').Auth | null = null;
    let signedInToFirebase = false;

    try {
      const data = await this.api.post<{ customToken: string; user: AuthUser }>('/auth/login', { email, password });
      if (!data || typeof data.customToken !== 'string' || !data.customToken) {
        throw new ApiError('Máy chủ không trả về mã xác thực Firebase hợp lệ.', 500, 'FIREBASE_SESSION_FAILED');
      }

      const { getAuth, signInWithCustomToken } = await import('firebase/auth');
      firebaseAuth = getAuth(getFirebaseApp());
      const credential = await signInWithCustomToken(firebaseAuth, data.customToken);
      signedInToFirebase = true;
      const idToken = await credential.user.getIdToken(true);
      if (!idToken) {
        throw new ApiError('Không lấy được Firebase ID Token.', 401, 'INVALID_TOKEN');
      }

      const me = await this.api.get<{ user: AuthUser }>('/auth/me');
      const user = me.user;
      this.store({ user }, true);
      return { ok: true, user };
    } catch (error) {
      if (signedInToFirebase && firebaseAuth) {
        try {
          const { signOut } = await import('firebase/auth');
          await signOut(firebaseAuth);
        } catch {
          // Bỏ qua: phiên Firebase đã đóng hoặc không tồn tại
        }
      }

      if (error instanceof ApiError) {
        return this.failure(error, 'Đăng nhập thất bại. Vui lòng thử lại.');
      }
      const code = (error as { code?: string } | null)?.code ?? '';
      if (code.startsWith('auth/')) {
        return { ok: false, code, error: this.firebaseErrorMessage(error) };
      }
      return { ok: false, error: 'Đăng nhập thất bại. Vui lòng thử lại.' };
    }
  }

  /**
   * Đăng nhập bằng Google:
   * Firebase xác thực danh tính -> lấy Firebase ID Token -> gửi trong Authorization header tới /auth/google
   * -> máy chủ xác minh bằng Firebase Admin SDK và tự kiểm tra trạng thái phê duyệt.
   * Frontend không quyết định quyền truy cập.
   */
  async loginWithGoogle(): Promise<AuthResult> {
    if (!this.firebaseEnabled) {
      return { ok: false, code: 'FIREBASE_WEB_NOT_CONFIGURED', error: AUTH_MESSAGES.FIREBASE_WEB_NOT_CONFIGURED };
    }
    if (!this.api.configured) {
      return { ok: false, code: 'API_UNREACHABLE', error: AUTH_MESSAGES.API_UNREACHABLE };
    }

    let firebaseAuth: import('firebase/auth').Auth | null = null;

    try {
      const { GoogleAuthProvider, getAuth, signInWithPopup } = await import('firebase/auth');
      firebaseAuth = getAuth(getFirebaseApp());

      const credential = await signInWithPopup(firebaseAuth, new GoogleAuthProvider());
      await credential.user.getIdToken(true);
      const data = await this.api.post<{ user: AuthUser }>('/auth/google', {});

      this.store({ user: data.user }, true);
      return { ok: true, user: data.user };
    } catch (error) {
      // Chưa được máy chủ cho phép vào hệ thống => không giữ lại phiên Firebase trên trình duyệt
      if (firebaseAuth) {
        try {
          const { signOut } = await import('firebase/auth');
          await signOut(firebaseAuth);
        } catch {
          // Bỏ qua: phiên Firebase đã đóng hoặc không tồn tại
        }
      }

      if (error instanceof ApiError) {
        return this.failure(error, 'Đăng nhập Google thất bại. Vui lòng thử lại.');
      }
      return { ok: false, error: this.firebaseErrorMessage(error) };
    }
  }

  /**
   * Đăng ký tài khoản email + mật khẩu. Tài khoản mới ở trạng thái PENDING (chờ quản trị viên phê duyệt)
   * nên không được cấp phiên đăng nhập ngay.
   */
  async register(name: string, email: string, password: string): Promise<AuthResult> {
    try {
      const data = await this.api.post<{ user: AuthUser; requiresApproval: boolean }>('/auth/register', {
        name,
        email,
        password
      });
      return { ok: true, requiresApproval: data.requiresApproval, user: data.user };
    } catch (error) {
      return this.failure(error, 'Đăng ký thất bại. Vui lòng thử lại.');
    }
  }

  /** Đăng xuất: thu hồi token ở máy chủ (nếu gọi được), đóng phiên Firebase và xóa phiên cục bộ */
  async logout(): Promise<void> {
    if (this.sessionSignal() && this.api.configured) {
      try {
        await this.api.post('/auth/logout', {});
      } catch {
        // Token đã hết hạn hoặc server không phản hồi: vẫn xóa phiên cục bộ bên dưới
      }
    }

    if (this.firebaseEnabled) {
      try {
        const { getAuth, signOut } = await import('firebase/auth');
        await signOut(getAuth(getFirebaseApp()));
      } catch {
        // Bỏ qua
      }
    }

    this.clear();
  }

  /**
   * Xác minh phiên hiện tại với máy chủ (gọi GET /auth/me bằng Firebase ID Token hiện tại).
   * - Không có phiên => anonymous (hoặc expired nếu phiên lưu trước đó đã hết hạn).
   * - Máy chủ từ chối (401/403) => xóa phiên, trả về expired/invalid kèm mã lỗi.
   * - Không kết nối được máy chủ => offline (không cho vào trang được bảo vệ).
   */
  async ensureSession(): Promise<SessionCheck> {
    const session = this.sessionSignal();
    if (!session) {
      return { state: this.expiredAtLoad ? 'expired' : 'anonymous' };
    }

    if (this.validated) {
      return { state: 'valid' };
    }

    if (!this.validation) {
      this.validation = this.validateSession(session);
    }

    const result = await this.validation;
    if (result.state !== 'valid') {
      this.validation = undefined;
    }
    return result;
  }

  /** Làm mới hồ sơ người dùng từ máy chủ (dùng sau khi quản trị viên đổi trạng thái) */
  async refreshProfile(): Promise<AuthUser | null> {
    const session = this.sessionSignal();
    if (!session) return null;

    try {
      const data = await this.api.get<{ user: AuthUser }>('/auth/me');
      if (this.sessionSignal() !== session) return null;
      this.store({ user: data.user }, true);
      return data.user;
    } catch {
      return null;
    }
  }

  private async validateSession(session: AuthSession): Promise<SessionCheck> {
    this.validating = true;

    try {
      const data = await this.api.get<{ user: AuthUser }>('/auth/me');
      if (this.sessionSignal() !== session) {
        return { state: 'expired' };
      }
      this.store({ user: data.user }, true);
      return { state: 'valid' };
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        this.clear();
        return { state: 'expired', code: error.code };
      }
      if (error instanceof ApiError && error.status === 403) {
        this.clear();
        return { state: 'invalid', code: error.code ?? 'ACCOUNT_PENDING' };
      }
      return { state: 'offline' };
    } finally {
      this.validating = false;
    }
  }

  private onSessionExpired(event: Event): void {
    this.clear();
    this.expiredAtLoad = true;

    // Khi guard đang kiểm tra phiên, guard sẽ tự điều hướng; tránh điều hướng trùng lặp
    if (this.validating) return;
    if (typeof window !== 'undefined' && window.location.pathname.includes('/auth/')) return;

    void this.router.navigate(['/auth/login'], { queryParams: { reason: 'expired' } });
  }

  private store(session: AuthSession, validated: boolean): void {
    writeSession(session);
    this.sessionSignal.set(session);
    this.expiredAtLoad = false;
    this.validated = validated;
    this.validation = undefined;
  }

  private clear(): void {
    clearSession();
    this.sessionSignal.set(null);
    this.validation = undefined;
    this.validated = false;
  }

  private failure(error: unknown, fallback: string): AuthResult {
    if (error instanceof ApiError) {
      return {
        ok: false,
        code: error.code ?? undefined,
        error: this.messageFor(error) ?? fallback
      };
    }
    return { ok: false, error: fallback };
  }

  private messageFor(error: ApiError): string | null {
    if (error.code && error.code in AUTH_MESSAGES) {
      return AUTH_MESSAGES[error.code as keyof typeof AUTH_MESSAGES];
    }
    if (error.status === 0 || error.status === 404) {
      return AUTH_MESSAGES.API_UNREACHABLE;
    }
    if (error.status >= 500) {
      return 'Máy chủ xác thực đang gặp sự cố. Vui lòng thử lại sau.';
    }
    return error.message || null;
  }

  private firebaseErrorMessage(error: unknown): string {
    const code = (error as { code?: string } | null)?.code ?? '';
    const messages: Record<string, string> = {
      'auth/invalid-credential': 'Email hoặc mật khẩu không đúng.',
      'auth/invalid-email': 'Email không đúng định dạng.',
      'auth/invalid-custom-token': 'Máy chủ đã cấp mã xác thực Firebase không hợp lệ.',
      'auth/custom-token-mismatch': 'Mã xác thực Firebase không thuộc dự án hiện tại.',
      'auth/popup-closed-by-user': 'Bạn đã đóng cửa sổ đăng nhập Google.',
      'auth/cancelled-popup-request': 'Bạn đã đóng cửa sổ đăng nhập Google.',
      'auth/popup-blocked': 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Hãy cho phép popup và thử lại.',
      'auth/operation-not-allowed':
        'Phương thức đăng nhập này chưa được bật trong Firebase Console (Authentication > Sign-in method).',
      'auth/configuration-not-found':
        'Firebase Authentication chưa được thiết lập cho dự án librarysystem-5b00c. Hãy bật Authentication và nhà cung cấp đăng nhập trong Firebase Console.',
      'auth/unauthorized-domain': 'Tên miền hiện tại chưa có trong Authorized domains của Firebase.',
      'auth/network-request-failed': 'Không kết nối được máy chủ xác thực. Kiểm tra mạng và thử lại.'
    };
    return messages[code] ?? 'Không thể xác thực với Firebase lúc này. Vui lòng thử lại.';
  }
}
