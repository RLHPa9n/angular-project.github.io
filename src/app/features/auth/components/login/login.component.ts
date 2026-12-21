import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';

/** Thông điệp hiển thị khi quay lại trang đăng nhập từ guard / xử lý phiên hết hạn */
const REASON_MESSAGES: Record<string, string> = {
  expired: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  pending: 'Tài khoản của bạn đang chờ quản trị viên phê duyệt.',
  rejected: 'Yêu cầu truy cập đã bị quản trị viên từ chối.',
  disabled: 'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.',
  offline: 'Không kết nối được máy chủ xác thực. Hãy chắc chắn NodeJS API (server/) đang chạy rồi thử lại.',
  forbidden: 'Bạn không có quyền truy cập trang quản trị.'
};

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly cdr = inject(ChangeDetectorRef);

  email = '';
  password = '';
  error = '';
  loading = false;
  googleLoading = false;

  get busy(): boolean {
    return this.loading || this.googleLoading;
  }

  ngOnInit(): void {
    const reason = this.route.snapshot.queryParamMap.get('reason');
    if (reason && REASON_MESSAGES[reason]) {
      this.error = REASON_MESSAGES[reason];
    }
  }

  async submit(): Promise<void> {
    this.error = '';
    const email = this.email.trim();

    if (!email || !this.password) {
      this.error = 'Vui lòng nhập đầy đủ email và mật khẩu.';
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.error = 'Email không đúng định dạng.';
      return;
    }

    this.loading = true;
    const result = await this.auth.login(email, this.password);
    this.loading = false;
    this.cdr.markForCheck();

    if (!result.ok) {
      this.error = result.error ?? 'Email hoặc mật khẩu không đúng.';
      return;
    }

    await this.navigateAfterLogin();
  }

  async loginWithGoogle(): Promise<void> {
    this.error = '';
    this.googleLoading = true;
    const result = await this.auth.loginWithGoogle();
    this.googleLoading = false;
    this.cdr.markForCheck();

    if (!result.ok) {
      this.error = result.error ?? 'Đăng nhập Google thất bại.';
      return;
    }

    await this.navigateAfterLogin();
  }

  /** Chỉ quay lại đường dẫn nội bộ trong /admin sau khi đăng nhập thành công */
  private async navigateAfterLogin(): Promise<void> {
    const redirect = this.route.snapshot.queryParamMap.get('redirect');
    const target = redirect && redirect.startsWith('/admin') ? redirect : null;

    if (target) {
      await this.router.navigateByUrl(target);
      return;
    }

    await this.router.navigate([this.auth.isAdmin ? '/admin/dashboard' : '/admin/profile']);
  }
}
