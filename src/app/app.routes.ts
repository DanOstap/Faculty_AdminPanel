import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { AdminAuthService } from './core/services/admin-auth.service';
import { DiagnosticsPageComponent } from './features/diagnostics/diagnostics-page.component';
import { AdminLoginComponent } from './features/login/admin-login.component';
import { NotesPageComponent } from './features/notes/notes-page.component';
import { OverviewPageComponent } from './features/overview/overview-page.component';
import { AdminShellComponent } from './features/shell/admin-shell.component';
import { StudentsPageComponent } from './features/students/students-page.component';
import { SubjectsPageComponent } from './features/subjects/subjects-page.component';
import { TeachersPageComponent } from './features/teachers/teachers-page.component';

export const adminAuthGuard: CanActivateFn = () => {
  const auth = inject(AdminAuthService);
  const router = inject(Router);
  return auth.isAuthenticated() ? true : router.createUrlTree(['/login']);
};

export const guestOnlyGuard: CanActivateFn = () => {
  const auth = inject(AdminAuthService);
  const router = inject(Router);
  return auth.isAuthenticated() ? router.createUrlTree(['/overview']) : true;
};

export const routes: Routes = [
  {
    path: 'login',
    component: AdminLoginComponent,
    canActivate: [guestOnlyGuard],
  },
  {
    path: '',
    component: AdminShellComponent,
    canActivate: [adminAuthGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      { path: 'overview', component: OverviewPageComponent },
      { path: 'teachers', component: TeachersPageComponent },
      { path: 'students', component: StudentsPageComponent },
      { path: 'subjects', component: SubjectsPageComponent },
      { path: 'notes', component: NotesPageComponent },
      { path: 'diagnostics', component: DiagnosticsPageComponent },
    ],
  },
  { path: '**', redirectTo: '' },
];
