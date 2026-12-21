import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-feature-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="feature">
      <header class="page-head">
        <div>
          <h1 class="display">{{ title }}</h1>
          <p class="lede">{{ description }}</p>
        </div>
        <a class="btn btn-ghost" routerLink="/admin/dashboard">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
          Về tổng quan
        </a>
      </header>

      <div class="placeholder">
        <span class="ph-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 5.5h5.5A2.5 2.5 0 0 1 12 8v11a2 2 0 0 0-2-2H4Z" />
            <path d="M20 5.5h-5.5A2.5 2.5 0 0 0 12 8v11a2 2 0 0 1 2-2h6Z" />
          </svg>
        </span>
        <h2 class="display">Tính năng đang được hoàn thiện</h2>
        <p class="ph-desc">Giao diện của mục này đã sẵn sàng để kết nối với tầng dữ liệu. Khi hoàn tất, bạn sẽ có thể:</p>
        <ul class="ph-list">
          @for (item of items; track item) {
            <li>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m5 12.5 4.2 4.2L19 7" />
              </svg>
              {{ item }}
            </li>
          }
        </ul>
      </div>
    </section>
  `,
  styles: [`
    :host { display: block; }

    .feature { display: grid; gap: 26px; }

    .placeholder {
      max-width: 720px;
      padding: 40px 38px 42px;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: var(--radius-md);
    }

    .ph-icon {
      width: 44px;
      height: 44px;
      display: grid;
      place-items: center;
      margin-bottom: 22px;
      border-radius: 11px;
      background: var(--accent-tint);
      color: var(--accent-strong);
    }

    .ph-icon svg { width: 22px; height: 22px; }

    .placeholder h2 { font-size: 28px; }

    .ph-desc {
      margin-top: 10px;
      max-width: 52ch;
      color: var(--muted);
      font-size: 13.5px;
      line-height: 1.7;
    }

    .ph-list {
      display: grid;
      gap: 11px;
      margin-top: 22px;
      padding-top: 22px;
      border-top: 1px solid var(--line);
    }

    .ph-list li {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      color: var(--ink-soft);
      font-size: 13.5px;
      line-height: 1.55;
    }

    .ph-list svg {
      width: 17px;
      height: 17px;
      flex: none;
      margin-top: 2px;
      color: var(--accent);
    }

    @media (max-width: 560px) {
      .placeholder { padding: 28px 22px 30px; }
      .placeholder h2 { font-size: 24px; }
    }
  `]
})
export class FeaturePageComponent {
  private route = inject(ActivatedRoute);

  get title(): string { return this.route.snapshot.data['title'] ?? 'Chức năng'; }
  get description(): string { return this.route.snapshot.data['description'] ?? ''; }
  get items(): string[] { return this.route.snapshot.data['items'] ?? []; }
}
