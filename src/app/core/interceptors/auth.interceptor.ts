import type { HttpInterceptorFn } from '@angular/common/http';
import { readToken } from '../auth/session.storage';

/**
 * Gắn Bearer token cho các request HttpClient (nếu có).
 * Lưu ý: lớp dữ liệu hiện tại gọi API qua fetch trong ApiService nên token cũng được gắn ở đó;
 * interceptor này giữ cho HttpClient luôn nhất quán nếu về sau có service dùng HttpClient.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.headers.has('Authorization')) return next(req);

  const token = readToken();
  if (!token) return next(req);

  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
