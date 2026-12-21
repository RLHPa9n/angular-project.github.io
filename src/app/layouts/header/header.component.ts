import { Component, DestroyRef, HostListener, inject, output, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css'
})
export class HeaderComponent {
  toggleSidebar = output<void>();

  readonly menuOpen = signal(false);
  readonly pageTitle = signal('Tổng quan');

  readonly auth = inject(AuthService);
  /** Hồ sơ người dùng lấy trực tiếp từ AuthService (tự cập nhật khi phiên thay đổi) */
  readonly user = this.auth.userSignal;

  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly titles: Record<string, string> = {
    '/admin/dashboard': 'Tổng quan',
    '/admin/books': 'Quản lý sách',
    '/admin/readers': 'Quản lý độc giả',
    '/admin/borrowings': 'Quản lý mượn trả',
    '/admin/accounts': 'Quản lý tài khoản',
    '/admin/accounts/profile': 'Tài khoản của tôi',
    '/admin/profile': 'Tài khoản của tôi'
  };

  constructor() {
    this.syncTitle(this.router.url);

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event) => this.syncTitle(event.urlAfterRedirects));
  }

  get displayName(): string {
    const name = this.user()?.name?.trim() || 'Người dùng';
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  get initials(): string {
    const parts = this.displayName.split(/\s+/).filter(Boolean);
    const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2);
    return letters.toUpperCase();
  }

  get roleLabel(): string {
    return this.user()?.role === 'ADMIN' ? 'Quản trị viên' : 'Độc giả';
  }

  private syncTitle(url: string): void {
    const path = url.split('?')[0].split('#')[0];
    this.pageTitle.set(this.titles[path] ?? 'BookSpace');
    this.menuOpen.set(false);
  }

  toggleMenu(event: Event): void {
    event.stopPropagation();
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  async logout(): Promise<void> {
    this.menuOpen.set(false);
    await this.auth.logout();
    await this.router.navigate(['/auth/login']);
  }

  /** Đưa từ khóa tìm kiếm trên thanh tiêu đề sang trang Quản lý sách */
  submitSearch(value: string): void {
    const keyword = value.trim();
    void this.router.navigate(['/admin/books'], {
      queryParams: keyword ? { q: keyword } : {}
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.menuOpen.set(false);
  }
}
