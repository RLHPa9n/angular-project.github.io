import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { roleGuard } from './core/guards/role.guard';
import { AdminLayoutComponent } from './layouts/admin-layout/admin-layout.component';
import { AuthLayoutComponent } from './layouts/auth-layout/auth-layout.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { BookListComponent } from './features/books/components/book-list/book-list.component';
import { ReaderListComponent } from './features/readers/components/reader-list/reader-list.component';
import { BorrowingListComponent } from './features/borrowings/components/borrowing-list/borrowing-list.component';
import { authRoutes } from './features/auth/auth.routes';
import { accountsRoutes } from './features/accounts/accounts.routes';

const ADMIN_ONLY = { roles: ['ADMIN'] };

export const routes: Routes = [
  {
    path: 'auth',
    component: AuthLayoutComponent,
    canActivate: [guestGuard],
    children: authRoutes
  },
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', component: DashboardComponent, canActivate: [roleGuard], data: ADMIN_ONLY },
      { path: 'books', component: BookListComponent, canActivate: [roleGuard], data: ADMIN_ONLY },
      { path: 'readers', component: ReaderListComponent, canActivate: [roleGuard], data: ADMIN_ONLY },
      { path: 'borrowings', component: BorrowingListComponent, canActivate: [roleGuard], data: ADMIN_ONLY },
      { path: 'accounts', children: accountsRoutes },
      { path: 'profile', pathMatch: 'full', redirectTo: 'accounts/profile' },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' }
    ]
  },
  { path: '', pathMatch: 'full', redirectTo: 'auth/login' },
  { path: '**', redirectTo: 'auth/login' }
];
