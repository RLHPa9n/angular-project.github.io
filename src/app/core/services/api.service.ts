import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Cầu nối tới NodeJS/Express API (server/).
 * Khi environment.apiUrl để trống (GitHub Pages) hoặc server không chạy,
 * các service sẽ tự chuyển sang chế độ lưu cục bộ trong trình duyệt.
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
      this.probePromise = this.raw<unknown>('/test', { method: 'GET' }, 1200)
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

  delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    try {
      return await this.raw<T>(path, init, 5000);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError('Không kết nối được tới máy chủ NodeJS.', 0);
    }
  }

  private async raw<T>(path: string, init: RequestInit, timeoutMs: number): Promise<T> {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
        signal: controller?.signal
      });

      const payload = (await response.json().catch(() => null)) as
        | { success?: boolean; data?: T; message?: string }
        | null;

      if (!response.ok || !payload || payload.success === false) {
        throw new ApiError(payload?.message ?? `Yêu cầu thất bại (HTTP ${response.status}).`, response.status);
      }

      return payload.data as T;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
