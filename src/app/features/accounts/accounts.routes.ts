import { Routes } from '@angular/router';
import { roleGuard } from '../../core/guards/role.guard';
import { AccountListComponent } from './components/account-list/account-list.component';
import { AccountProfileComponent } from './components/account-profile/account-profile.component';

/** Các route tài khoản (đặt dưới /admin, đã qua authGuard) */
export const accountsRoutes: Routes = [
  {
    path: '',
    component: AccountListComponent,
    canActivate: [roleGuard],
    data: { roles: ['ADMIN'] }
  },
  {
    path: 'profile',
    component: AccountProfileComponent
  }
];
