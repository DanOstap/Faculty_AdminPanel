import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AdminAuthService } from '../../core/services/admin-auth.service';
import { AdminStoreService } from '../../core/services/admin-store.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="login-canvas">
      <div class="login-container">
        <div class="login-header">
          <div class="brand-row" style="justify-content: center; margin-bottom: 1rem">
            <span class="brand-mark" aria-hidden="true">FA</span>
            <span class="brand-title">Faculty Admin</span>
          </div>
          <h1>Academic Control Center</h1>
          <p>
            Minimalist admin workspace for <strong>Faculty</strong> &amp;
            <code class="mono">WARP_Project</code>
          </p>
        </div>

        <div class="login-card">
          @if (errorMsg()) {
            <div class="alert-banner alert-error" role="alert">{{ errorMsg() }}</div>
          }

          <form (ngSubmit)="onSubmit()">
            <div class="form-group">
              <label for="admin-email">Email</label>
              <input
                id="admin-email"
                name="email"
                type="email"
                class="form-control"
                [(ngModel)]="email"
                placeholder="admin@faculty.edu"
                required
              />
            </div>

            <div class="form-group">
              <label for="admin-password">Password</label>
              <input
                id="admin-password"
                name="password"
                type="password"
                class="form-control"
                [(ngModel)]="password"
                placeholder="Enter password (min. 4 chars)"
                required
              />
            </div>

            <button
              type="submit"
              class="btn btn-primary"
              style="width: 100%; margin-top: 0.35rem"
              [disabled]="submitting()"
            >
              {{ submitting() ? 'Signing in...' : 'Sign In' }}
            </button>
          </form>

          <div class="divider"><span>or</span></div>

          <button type="button" class="btn" style="width: 100%" (click)="onDemoEnter()">
            Continue in Demo Session &rarr;
          </button>
        </div>

        <div class="login-foot mono">
          <span>/api &rarr; localhost:5057</span>
          <span>&bull;</span>
          <span>Teachers &bull; Students &bull; Notes</span>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .login-canvas {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1.5rem;
        background-color: var(--bg-page);
        background-image: radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px);
        background-size: 24px 24px;
      }

      .login-container {
        width: 100%;
        max-width: 450px;
      }

      .login-header {
        text-align: center;
        margin-bottom: 1.5rem;
      }

      .login-header h1 {
        font-size: 1.5rem;
        font-weight: 600;
        letter-spacing: -0.025em;
        margin-bottom: 0.35rem;
      }

      .login-header p {
        font-size: 0.92rem;
        color: var(--ink-muted);
      }

      .login-card {
        background: var(--bg-surface);
        border: 1px solid var(--border-light);
        border-radius: var(--radius-lg);
        padding: 1.75rem;
      }

      .divider {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin: 1.1rem 0;
        color: var(--ink-muted);
        font-size: 0.75rem;
      }

      .divider::before,
      .divider::after {
        content: '';
        flex: 1;
        height: 1px;
        background: var(--border-light);
      }

      .login-foot {
        margin-top: 1.15rem;
        display: flex;
        justify-content: center;
        gap: 0.5rem;
        font-size: 0.73rem;
        color: var(--ink-muted);
      }
    `,
  ],
})
export class AdminLoginComponent {
  private readonly auth = inject(AdminAuthService);
  private readonly store = inject(AdminStoreService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  email = 'a.volkov@faculty.edu';
  password = '';
  readonly submitting = signal(false);
  readonly errorMsg = signal('');

  onDemoEnter(): void {
    this.auth.enterDemoAdmin();
    this.store.ensureInitialized();
    this.toast.show('Signed in to Faculty Admin.', 'success');
    void this.router.navigate(['/overview']);
  }

  async onSubmit(): Promise<void> {
    if (this.submitting()) return;
    this.errorMsg.set('');
    this.submitting.set(true);
    try {
      const user = await this.auth.signIn(this.email, this.password);
      this.store.ensureInitialized();
      this.toast.show(`Welcome, ${user.name}.`, 'success');
      await this.router.navigate(['/overview']);
    } catch (err) {
      this.errorMsg.set(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      this.submitting.set(false);
    }
  }
}
