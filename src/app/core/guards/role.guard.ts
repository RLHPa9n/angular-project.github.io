import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { loginReasonFor } from './auth.guard';

/**
 * Phân quyền theo vai trò ở phía giao diện (lớp bảo vệ thứ hai, song song với kiểm tra ở máy chủ).
 * Cấu hình ở route: data: { roles: ['ADMIN'] }.
 * - Chưa đăng nhập / phiên hết hạn => về trang đăng nhập.
 * - Đã đăng nhập nhưng không đủ vai trò => về trang tài khoản cá nhân kèm thông báo không đủ quyền.
 */
export const roleGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const check = await auth.ensureSession();
  if (check.state !== 'valid') {
    const reason = loginReasonFor(check);
    return router.createUrlTree(['/auth/login'], {
      queryParams: {
        redirect: '/admin',
        ...(reason ? { reason } : {})
      }
    });
  }

  const allowed = (route.data?.['roles'] as string[] | undefined) ?? [];
  if (allowed.length === 0) return true;

  const role = auth.currentUser?.role;
  if (role && allowed.includes(role)) return true;

  return router.createUrlTree(['/admin/profile'], { queryParams: { denied: '1' } });
};
