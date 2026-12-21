import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { clearSession, notifySessionExpired } from '../auth/session.storage';
import { getFirebaseIdToken } from '../firebase/firebase.client';

export class ApiError extends Error {
  readonly status: number;
  /** Mã lỗi nghiệp vụ do máy chủ trả về (vd: INVALID_CREDENTIALS, ACCOUNT_PENDING...) */
  readonly code: string | null;

  constructor(message: string, status = 0, code: string | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/** Các endpoint chưa cần/không dùng Firebase ID Token */
const NO_AUTH_PATHS = ['/test', '/auth/login', '/auth/register'];

/**
 * Các endpoint không kích hoạt điều hướng "hết phiên" khi trả 401:
 * login/register trả 401 khi sai mật khẩu; /auth/google xử lý đăng xuất Firebase trong AuthService.
 */
const SILENT_401_PATHS = ['/test', '/auth/login', '/auth/register', '/auth/google'];

function matchesPath(path: string, paths: string[]): boolean {
  return paths.some((candidate) => path === candidate || path.startsWith(`${candidate}?`));
}

/**
 * Cầu nối tới NodeJS/Express API (server/).
 * - Luôn lấy Firebase ID Token hợp lệ từ Firebase SDK và gắn Authorization: Bearer <idToken>
 *   cho các endpoint cần xác thực.
 * - Nhận 401 khi đã gửi token => Firebase ID Token bị từ chối/hết hạn/bị thu hồi:
 *   xóa phiên cục bộ và phát sự kiện để đưa về trang đăng nhập.
 * - Các service dữ liệu (sách/độc giả/mượn trả) tự chuyển sang chế độ lưu cục bộ khi API không chạy.
 */
@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private readonly baseUrl = environment.apiUrl.replace(/\/$/, '');
  private probePromise?: Promise<boolean>;

  get configured(): boolean {
    return this.baseUrl.length > 0;
  }

  /** Kiểm tra server có đang chạy không (chỉ gọi 1 lần cho mỗi phiên) */
  probe(): Promise<boolean> {
    if (!this.configured || typeof fetch === 'undefined') {
      return Promise.resolve(false);
    }

    if (!this.probePromise) {
      this.probePromise = this.raw<unknown>('/test', { method: 'GET' }, 1200, null, true)
        .then(() => true)
        .catch(() => false);
    }

    return this.probePromise;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, { method: 'POST', body: JSON.stringify(body) });
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PUT', body: JSON.stringify(body) });
  }

  patch<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    const silent401 = matchesPath(path, SILENT_401_PATHS);
    const needsAuthToken = !matchesPath(path, NO_AUTH_PATHS);
    let token: string | null = null;

    if (needsAuthToken) {
      token = await getFirebaseIdToken();
      if (!token) {
        if (!silent401) {
          clearSession();
          notifySessionExpired('AUTH_REQUIRED');
        }
        throw new ApiError('Bạn cần đăng nhập để tiếp tục.', 401, 'AUTH_REQUIRED');
      }
    }

    try {
      return await this.raw<T>(path, init, 5000, token, silent401);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError('Không kết nối được tới máy chủ NodeJS.', 0);
    }
  }

  private async raw<T>(
    path: string,
    init: RequestInit,
    timeoutMs: number,
    token: string | null,
    silent401: boolean
  ): Promise<T> {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((init.headers as Record<string, string> | undefined) ?? {})
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal: controller?.signal
      });

      const payload = (await response.json().catch(() => null)) as
        | { success?: boolean; data?: T; message?: string; code?: string }
        | null;

      if (!response.ok || !payload || payload.success === false) {
        const code = payload?.code ?? null;

        // Token đã gửi lên nhưng bị từ chối => phiên không còn hợp lệ
        if (response.status === 401 && token && !silent401) {
          clearSession();
          notifySessionExpired(code);
        }

        throw new ApiError(payload?.message ?? `Yêu cầu thất bại (HTTP ${response.status}).`, response.status, code);
      }

      return payload.data as T;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
