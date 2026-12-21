import { Component, inject } from '@angular/core';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-account-profile',
  standalone: true,
  templateUrl: './account-profile.component.html',
  styleUrl: './account-profile.component.css'
})
export class AccountProfileComponent {
  readonly auth = inject(AuthService);

  get user() {
    return this.auth.currentUser;
  }

  get displayName(): string {
    const name = this.user?.name?.trim() || 'Quản trị viên';
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  get initials(): string {
    const parts = this.displayName.split(/\s+/).filter(Boolean);
    const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2);
    return letters.toUpperCase();
  }

  get roleLabel(): string {
    return this.user?.role === 'READER' ? 'Độc giả' : 'Quản trị viên';
  }

  get providerLabel(): string {
    const provider = this.user?.provider;
    if (provider === 'google') return 'Google';
    if (provider === 'password') return 'Email & mật khẩu';
    return 'Tài khoản demo (chưa cấu hình Firebase)';
  }

  get platformLabel(): string {
    return this.auth.firebaseEnabled ? 'Firebase Authentication' : 'Chế độ demo — lưu trong trình duyệt';
  }
}
