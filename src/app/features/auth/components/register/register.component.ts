import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css'
})
export class RegisterComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  name = '';
  email = '';
  password = '';
  confirmPassword = '';
  error = '';
  loading = false;
  googleLoading = false;

  /** Đăng ký xong: tài khoản ở trạng thái chờ duyệt nên chưa vào được hệ thống */
  success = false;
  successMessage = '';

  get busy(): boolean {
    return this.loading || this.googleLoading;
  }

  async submit(): Promise<void> {
    this.error = '';
    const name = this.name.trim();
    const email = this.email.trim();

    if (!name || !email || !this.password || !this.confirmPassword) {
      this.error = 'Vui lòng nhập đầy đủ thông tin.';
      return;
    }
    if (name.length < 2) {
      this.error = 'Họ và tên cần ít nhất 2 ký tự.';
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.error = 'Email không đúng định dạng.';
      return;
    }
    if (this.password.length < 6) {
      this.error = 'Mật khẩu cần có ít nhất 6 ký tự.';
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.error = 'Mật khẩu xác nhận không khớp.';
      return;
    }

    this.loading = true;
    const result = await this.auth.register(name, email, this.password);
    this.loading = false;
    this.cdr.markForCheck();

    if (!result.ok) {
      this.error = result.error ?? 'Đăng ký thất bại.';
      return;
    }

    this.success = true;
    this.successMessage =
      'Tài khoản đã được tạo và đang chờ quản trị viên phê duyệt. Bạn có thể đăng nhập ngay khi tài khoản được duyệt.';
    this.password = '';
    this.confirmPassword = '';
    this.cdr.markForCheck();
  }

  /** Đăng ký/đăng nhập bằng Google đi qua cùng luồng phê duyệt của máy chủ */
  async registerWithGoogle(): Promise<void> {
    this.error = '';
    this.googleLoading = true;
    const result = await this.auth.loginWithGoogle();
    this.googleLoading = false;
    this.cdr.markForCheck();

    if (!result.ok) {
      this.error = result.error ?? 'Đăng ký bằng Google thất bại.';
      return;
    }

    // Chỉ tới đây khi tài khoản Google đã được quản trị viên phê duyệt từ trước
    await this.router.navigate([this.auth.isAdmin ? '/admin/dashboard' : '/admin/profile']);
  }
}
