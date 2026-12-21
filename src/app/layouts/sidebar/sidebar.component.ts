import { Component, inject, output } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css'
})
export class SidebarComponent {
  navigate = output<void>();

  private auth = inject(AuthService);
  private router = inject(Router);

  logout(): void {
    void this.auth.logout();
    this.navigate.emit();
    this.router.navigate(['/auth/login']);
  }
}
