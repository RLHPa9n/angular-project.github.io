import type { HttpInterceptorFn } from '@angular/common/http';
import { from, switchMap } from 'rxjs';
import { getFirebaseIdToken } from '../firebase/firebase.client';

/**
 * Gắn Authorization: Bearer <Firebase ID Token> cho các request HttpClient.
 * Lưu ý: lớp dữ liệu hiện tại gọi API qua fetch trong ApiService nên token cũng được gắn ở đó;
 * interceptor này giữ cho HttpClient luôn nhất quán nếu về sau có service dùng HttpClient.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.headers.has('Authorization')) return next(req);

  return from(getFirebaseIdToken()).pipe(
    switchMap((token) => {
      if (!token) return next(req);
      return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
    })
  );
};
