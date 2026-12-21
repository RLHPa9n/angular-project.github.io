import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Người đã có phiên hợp lệ không cần vào lại trang đăng nhập/đăng ký */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn) return true;

  const check = await auth.ensureSession();
  if (check.state !== 'valid') return true;

  return router.createUrlTree([auth.isAdmin ? '/admin/dashboard' : '/admin/profile']);
};
