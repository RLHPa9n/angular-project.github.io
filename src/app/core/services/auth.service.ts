import { Injectable } from '@angular/core';
import type { Auth } from 'firebase/auth';
import { getFirebaseApp, isFirebaseConfigured } from '../firebase/firebase.client';
import { environment } from '../../../environments/environment';

export interface DemoUser {
  name: string;
  email: string;
  role: 'ADMIN' | 'READER';
  provider?: 'password' | 'google' | 'demo';
}

export interface AuthResult {
  ok: boolean;
  error?: string;
}

const STORAGE_KEY = 'library_demo_user';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private authPromise?: Promise<Auth | null>;

  /** true khi environment.firebase đã được điền cấu hình Firebase thật */
  get firebaseEnabled(): boolean {
    return isFirebaseConfigured();
  }

  private get storageAvailable(): boolean {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  }

  get currentUser(): DemoUser | null {
    if (!this.storageAvailable) return null;

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    try {
      return JSON.parse(raw) as DemoUser;
    } catch {
      return null;
    }
  }

  get isLoggedIn(): boolean {
    return !!this.currentUser;
  }

  async login(email: string, password: string): Promise<AuthResult> {
    const auth = await this.getFirebaseAuth();

    if (!auth) {
      // Chế độ demo: chấp nhận tài khoản bất kỳ sau khi form đã kiểm tra dữ liệu
      this.saveUser({
        name: email.split('@')[0] || 'Administrator',
        email,
        role: 'ADMIN',
        provider: 'demo'
      });
      return { ok: true };
    }

    try {
      const { signInWithEmailAndPassword } = await import('firebase/auth');
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const user = credential.user;
      this.saveUser({
        name: user.displayName || email.split('@')[0] || 'Administrator',
        email: user.email || email,
        role: 'ADMIN',
        provider: 'password'
      });
      return { ok: true };
    } catch (error) {
      return { ok: false, error: this.toMessage(error) };
    }
  }

  async loginWithGoogle(): Promise<AuthResult> {
    const auth = await this.getFirebaseAuth();

    if (!auth) {
      // Chế độ demo: mô phỏng tài khoản Google
      this.saveUser({
        name: 'Minh Khôi',
        email: 'minhkhoi.google@gmail.com',
        role: 'ADMIN',
        provider: 'google'
      });
      return { ok: true };
    }

    try {
      const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
      const credential = await signInWithPopup(auth, new GoogleAuthProvider());
      const user = credential.user;
      this.saveUser({
        name: user.displayName || user.email?.split('@')[0] || 'Google user',
        email: user.email || '',
        role: 'ADMIN',
        provider: 'google'
      });
      return { ok: true };
    } catch (error) {
      return { ok: false, error: this.toMessage(error) };
    }
  }

  async register(name: string, email: string, password: string): Promise<AuthResult> {
    const auth = await this.getFirebaseAuth();

    if (!auth) {
      this.saveUser({ name, email, role: 'READER', provider: 'demo' });
      return { ok: true };
    }

    try {
      const { createUserWithEmailAndPassword, updateProfile } = await import('firebase/auth');
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      if (credential.user.displayName !== name) {
        await updateProfile(credential.user, { displayName: name });
      }
      this.saveUser({ name, email, role: 'READER', provider: 'password' });
      return { ok: true };
    } catch (error) {
      return { ok: false, error: this.toMessage(error) };
    }
  }

  async logout(): Promise<void> {
    this.clearUser();

    const auth = await this.getFirebaseAuth().catch(() => null);
    if (!auth) return;

    try {
      const { signOut } = await import('firebase/auth');
      await signOut(auth);
    } catch {
      // Phiên Firebase đã hết hạn — vẫn hoàn tất đăng xuất cục bộ
    }
  }

  private saveUser(user: DemoUser): void {
    if (!this.storageAvailable) return;

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  private clearUser(): void {
    if (!this.storageAvailable) return;
    window.localStorage.removeItem(STORAGE_KEY);
  }

  /** Khởi tạo Firebase Auth theo nhu cầu (chỉ tải SDK khi đã cấu hình) */
  private getFirebaseAuth(): Promise<Auth | null> {
    if (!this.firebaseEnabled || typeof window === 'undefined') {
      return Promise.resolve(null);
    }

    if (!this.authPromise) {
      this.authPromise = (async () => {
        const { getAuth } = await import('firebase/auth');
        return getAuth(getFirebaseApp());
      })().catch(() => null);
    }

    return this.authPromise;
  }

  private toMessage(error: unknown): string {
    const code = (error as { code?: string } | null)?.code ?? '';
    const messages: Record<string, string> = {
      'auth/invalid-credential': 'Email hoặc mật khẩu không đúng.',
      'auth/invalid-email': 'Email không đúng định dạng.',
      'auth/user-not-found': 'Tài khoản chưa tồn tại.',
      'auth/wrong-password': 'Mật khẩu không đúng.',
      'auth/email-already-in-use': 'Email này đã được đăng ký.',
      'auth/weak-password': 'Mật khẩu cần ít nhất 6 ký tự.',
      'auth/popup-closed-by-user': 'Bạn đã đóng cửa sổ đăng nhập Google.',
      'auth/popup-blocked': 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Hãy cho phép popup và thử lại.',
      'auth/operation-not-allowed': 'Phương thức đăng nhập này chưa được bật trong Firebase Console.',
      'auth/unauthorized-domain': 'Tên miền hiện tại chưa có trong Authorized domains của Firebase.',
      'auth/network-request-failed': 'Không kết nối được máy chủ. Kiểm tra mạng và thử lại.'
    };
    return messages[code] ?? 'Không thể xác thực lúc này. Vui lòng thử lại.';
  }
}
