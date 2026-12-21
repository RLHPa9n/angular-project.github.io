import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  email = '';
  password = '';
  error = '';
  loading = false;
  googleLoading = false;

  get busy(): boolean {
    return this.loading || this.googleLoading;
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
      this.error = result.error ?? 'Đăng nhập thất bại.';
      return;
    }

    await this.router.navigate(['/admin/dashboard']);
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

    await this.router.navigate(['/admin/dashboard']);
  }
}
