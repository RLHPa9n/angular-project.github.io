import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import type { AccountStatus } from '../../../../core/models/auth.model';

@Component({
  selector: 'app-account-profile',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './account-profile.component.html',
  styleUrl: './account-profile.component.css'
})
export class AccountProfileComponent {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  /** true khi bị roleGuard chuyển hướng về đây vì không đủ vai trò */
  readonly denied = this.route.snapshot.queryParamMap.get('denied') === '1';

  readonly statusLabels: Record<AccountStatus, string> = {
    APPROVED: 'Đã được phê duyệt',
    PENDING: 'Đang chờ phê duyệt',
    REJECTED: 'Bị từ chối',
    DISABLED: 'Đã bị khóa'
  };

  get user() {
    return this.auth.currentUser;
  }

  get displayName(): string {
    const name = this.user?.name?.trim() || 'Người dùng';
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  get initials(): string {
    const parts = this.displayName.split(/\s+/).filter(Boolean);
    const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2);
    return letters.toUpperCase();
  }

  get roleLabel(): string {
    return this.user?.role === 'ADMIN' ? 'Quản trị viên' : 'Độc giả';
  }

  get statusLabel(): string {
    const status = this.user?.status;
    return status ? this.statusLabels[status] : '—';
  }

  get providerLabel(): string {
    const provider = this.user?.provider;
    if (provider === 'google') return 'Google';
    if (provider === 'password') return 'Email & mật khẩu';
    return '—';
  }

  get platformLabel(): string {
    return 'NodeJS/Express API + Firebase ID Token — xác thực và phân quyền phía máy chủ';
  }
}
