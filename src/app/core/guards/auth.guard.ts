import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import type { SessionCheck } from '../models/auth.model';

/** Đổi kết quả kiểm tra phiên thất bại thành lý do hiển thị ở trang đăng nhập */
export function loginReasonFor(check: SessionCheck): string | null {
  if (check.state === 'expired') return 'expired';
  if (check.state === 'offline') return 'offline';
  if (check.state === 'invalid') {
    switch (check.code) {
      case 'ACCOUNT_PENDING':
        return 'pending';
      case 'ACCOUNT_REJECTED':
        return 'rejected';
      case 'ACCOUNT_DISABLED':
        return 'disabled';
      default:
        return 'expired';
    }
  }
  return null;
}

/**
 * Chặn người dùng chưa đăng nhập hoặc có phiên không còn hợp lệ.
 * Phiên lưu ở trình duyệt chỉ được chấp nhận sau khi máy chủ xác nhận qua GET /auth/me.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const check = await auth.ensureSession();
  if (check.state === 'valid') return true;

  const reason = loginReasonFor(check);
  return router.createUrlTree(['/auth/login'], {
    queryParams: {
      redirect: state.url,
      ...(reason ? { reason } : {})
    }
  });
};
