import { Injectable, inject } from '@angular/core';
import { ApiError, ApiService } from './api.service';
import type { AccountStatus, AuthUser } from '../models/auth.model';

export interface AccountUpdateResult {
  ok: boolean;
  account?: AuthUser;
  error?: string;
}

/**
 * Gọi các API quản lý tài khoản trên NodeJS (chỉ quản trị viên đã được duyệt mới gọi được).
 * Việc phê duyệt/từ chối/khóa luôn do máy chủ kiểm tra lại vai trò và trạng thái.
 */
@Injectable({
  providedIn: 'root'
})
export class AccountService {
  private readonly api = inject(ApiService);

  list(): Promise<AuthUser[]> {
    return this.api.get<AuthUser[]>('/accounts');
  }

  async updateStatus(userId: number, status: AccountStatus): Promise<AccountUpdateResult> {
    try {
      const account = await this.api.patch<AuthUser>(`/accounts/${userId}/status`, { status });
      return { ok: true, account };
    } catch (error) {
      if (error instanceof ApiError) {
        return { ok: false, error: error.message || 'Không thể cập nhật trạng thái tài khoản.' };
      }
      return { ok: false, error: 'Không thể cập nhật trạng thái tài khoản.' };
    }
  }
}
