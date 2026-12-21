import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { AuthService } from '../../../../core/services/auth.service';
import { AccountService } from '../../../../core/services/account.service';
import type { AccountStatus, AuthUser } from '../../../../core/models/auth.model';

@Component({
  selector: 'app-account-list',
  standalone: true,
  templateUrl: './account-list.component.html',
  styleUrl: './account-list.component.css'
})
export class AccountListComponent implements OnInit {
  private readonly accountService = inject(AccountService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly auth = inject(AuthService);

  accounts: AuthUser[] = [];
  loading = true;
  error = '';
  notice = '';
  busyId: number | null = null;

  readonly statusLabels: Record<AccountStatus, string> = {
    APPROVED: 'Đã duyệt',
    PENDING: 'Chờ duyệt',
    REJECTED: 'Bị từ chối',
    DISABLED: 'Đã khóa'
  };

  get pendingCount(): number {
    return this.accounts.filter((account) => account.status === 'PENDING').length;
  }

  get approvedCount(): number {
    return this.accounts.filter((account) => account.status === 'APPROVED').length;
  }

  get blockedCount(): number {
    return this.accounts.filter((account) => account.status === 'REJECTED' || account.status === 'DISABLED').length;
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loading = true;
    this.error = '';

    try {
      this.accounts = await this.accountService.list();
    } catch (error) {
      this.error = error instanceof Error && error.message ? error.message : 'Không tải được danh sách tài khoản.';
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  isSelf(account: AuthUser): boolean {
    return account.userId === this.auth.currentUser?.userId;
  }

  statusClass(account: AuthUser): string {
    switch (account.status) {
      case 'APPROVED':
        return '';
      case 'PENDING':
        return 'warn';
      case 'REJECTED':
        return 'out';
      default:
        return 'neutral';
    }
  }

  providerLabel(account: AuthUser): string {
    return account.provider === 'google' ? 'Google' : 'Mật khẩu';
  }

  async updateStatus(account: AuthUser, status: AccountStatus): Promise<void> {
    if (this.busyId !== null) return;

    this.busyId = account.userId;
    this.error = '';
    this.notice = '';

    const result = await this.accountService.updateStatus(account.userId, status);
    this.busyId = null;

    const updated = result.account;
    if (!result.ok || !updated) {
      this.error = result.error ?? 'Không thể cập nhật trạng thái tài khoản.';
      this.cdr.markForCheck();
      return;
    }

    this.accounts = this.accounts.map((item) => (item.userId === updated.userId ? updated : item));
    this.notice = `Đã cập nhật tài khoản ${updated.email}: ${this.statusLabels[updated.status]}.`;
    this.cdr.markForCheck();
  }

  dismissError(): void {
    this.error = '';
  }

  dismissNotice(): void {
    this.notice = '';
  }
}
