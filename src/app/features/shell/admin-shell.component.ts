import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminAuthService } from '../../core/services/admin-auth.service';
import { AdminStoreService } from '../../core/services/admin-store.service';
import { FacultyApiService } from '../../core/services/faculty-api.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="admin-layout">
      @if (mobileMenuOpen()) {
        <div class="sidebar-backdrop" (click)="mobileMenuOpen.set(false)"></div>
      }

      <aside class="admin-sidebar" [class.open]="mobileMenuOpen()">
        <div>
          <div class="sidebar-brand" routerLink="/overview" (click)="mobileMenuOpen.set(false)">
            <span class="brand-mark" aria-hidden="true">FA</span>
            <div>
              <div class="brand-title">Faculty Admin</div>
              <div class="mono" style="font-size: 0.7rem; color: var(--ink-muted)">
                WARP_Project
              </div>
            </div>
          </div>

          <div class="sidebar-section-label">Workspace</div>
          <nav class="sidebar-nav" aria-label="Workspace navigation">
            <a
              routerLink="/overview"
              routerLinkActive="active"
              class="sidebar-link"
              (click)="mobileMenuOpen.set(false)"
            >
              <span>Overview</span>
            </a>
          </nav>

          <div class="sidebar-section-label">Directory &amp; Content</div>
          <nav class="sidebar-nav" aria-label="Directory and content">
            <a
              routerLink="/teachers"
              routerLinkActive="active"
              class="sidebar-link"
              (click)="mobileMenuOpen.set(false)"
            >
              <span class="link-dot-row">
                <span class="mini-dot teacher"></span>
                Teachers
              </span>
              <span class="sidebar-count mono tabular">{{ store.totalTeachers() }}</span>
            </a>
            <a
              routerLink="/students"
              routerLinkActive="active"
              class="sidebar-link"
              (click)="mobileMenuOpen.set(false)"
            >
              <span class="link-dot-row">
                <span class="mini-dot student"></span>
                Students
              </span>
              <span class="sidebar-count mono tabular">{{ store.totalStudents() }}</span>
            </a>
            <a
              routerLink="/subjects"
              routerLinkActive="active"
              class="sidebar-link"
              (click)="mobileMenuOpen.set(false)"
            >
              <span class="link-dot-row">
                <span class="mini-dot primary"></span>
                Subjects
              </span>
              <span class="sidebar-count mono tabular">{{ store.totalSubjects() }}</span>
            </a>
            <a
              routerLink="/notes"
              routerLinkActive="active"
              class="sidebar-link"
              (click)="mobileMenuOpen.set(false)"
            >
              <span class="link-dot-row">
                <span class="mini-dot neutral"></span>
                Lecture Notes
              </span>
              <span class="sidebar-count mono tabular">{{ store.totalNotes() }}</span>
            </a>
          </nav>

          <div class="sidebar-section-label">System</div>
          <nav class="sidebar-nav" aria-label="System">
            <a
              routerLink="/diagnostics"
              routerLinkActive="active"
              class="sidebar-link"
              (click)="mobileMenuOpen.set(false)"
            >
              <span>API Diagnostics</span>
              <span class="sidebar-count mono tabular">{{ api.auditLogs().length }}</span>
            </a>
            <a
              [href]="api.getFacultyPdfUrl()"
              target="_blank"
              rel="noopener noreferrer"
              class="sidebar-link"
              title="Download QuestPDF Faculty Report from WARP_Project"
            >
              <span>Export PDF Report</span>
              <span class="sidebar-count mono">PDF</span>
            </a>
          </nav>
        </div>

        <div class="sidebar-footer">
          <div class="sidebar-meta">
            <div class="mono" style="font-size: 0.72rem; color: var(--ink-secondary)">
              {{ api.apiBase() }} &rarr; :5057
            </div>
            @if (store.lastSyncAt()) {
              <div style="font-size: 0.71rem; color: var(--ink-muted); margin-top: 0.2rem">
                Synced {{ store.lastSyncAt() }}
              </div>
            }
          </div>
        </div>
      </aside>

      <div class="admin-main-col">
        <header class="topbar">
          <div class="topbar-left">
            <button
              type="button"
              class="btn btn-sm mobile-menu-btn"
              (click)="mobileMenuOpen.set(!mobileMenuOpen())"
              aria-label="Toggle navigation menu"
            >
              Menu
            </button>

            <span
              class="status-dot-pill"
              [class.online]="store.backendState() === 'connected'"
              [class.partial]="store.backendState() === 'partial'"
              [title]="store.syncNotice()"
            >
              <span class="status-dot"></span>
              {{ statusLabel() }}
            </span>

            <button
              type="button"
              class="btn btn-sm"
              [disabled]="store.isSyncing()"
              (click)="store.syncWithBackend()"
            >
              {{ store.isSyncing() ? 'Syncing...' : 'Sync API' }}
            </button>
          </div>

          <div class="topbar-right">
            <span class="legend-badge blue">Admin</span>
            <span style="font-size: 0.84rem; font-weight: 500; color: var(--ink-secondary)">
              {{ auth.sessionUser()?.name || 'Administrator' }}
            </span>
            <button type="button" class="btn btn-sm" (click)="onSignOut()">Sign Out</button>
          </div>
        </header>

        <main class="admin-content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [
    `
      .admin-layout {
        min-height: 100vh;
        display: grid;
        grid-template-columns: 262px 1fr;
        background: var(--bg-page);
      }

      .admin-sidebar {
        background: var(--bg-surface);
        border-right: 1px solid var(--border-light);
        padding: 1rem 0.75rem;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        position: sticky;
        top: 0;
        height: 100vh;
        overflow-y: auto;
      }

      .sidebar-brand {
        display: flex;
        align-items: center;
        gap: 0.68rem;
        padding: 0.35rem 0.5rem 0.95rem;
        border-bottom: 1px solid var(--border-light);
        margin-bottom: 0.65rem;
        cursor: pointer;
      }

      .sidebar-section-label {
        font-size: 0.74rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--ink-muted);
        padding: 0.8rem 0.55rem 0.35rem;
      }

      .sidebar-nav {
        display: flex;
        flex-direction: column;
        gap: 0.18rem;
      }

      .sidebar-link {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0.52rem 0.65rem;
        border-radius: var(--radius-sm);
        font-size: 0.92rem;
        font-weight: 500;
        color: var(--ink-secondary);
        transition: background-color 0.12s ease, color 0.12s ease;
      }

      .sidebar-link:hover {
        background: var(--bg-subtle);
        color: var(--ink-primary);
      }

      .sidebar-link.active {
        background: var(--primary-bg-soft);
        color: var(--primary-accent-dark);
        font-weight: 600;
      }

      .link-dot-row {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
      }

      .mini-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
      }

      .mini-dot.teacher {
        background: var(--teacher-accent);
      }

      .mini-dot.student {
        background: var(--student-accent);
      }

      .mini-dot.primary {
        background: var(--primary-accent);
      }

      .mini-dot.neutral {
        background: var(--ink-muted);
      }

      .sidebar-count {
        font-size: 0.72rem;
        color: var(--ink-muted);
      }

      .sidebar-link.active .sidebar-count {
        color: var(--primary-accent-dark);
      }

      .sidebar-footer {
        padding-top: 0.85rem;
        border-top: 1px solid var(--border-light);
      }

      .sidebar-meta {
        padding: 0.35rem 0.55rem;
      }

      .admin-main-col {
        min-width: 0;
        display: flex;
        flex-direction: column;
      }

      .topbar {
        position: sticky;
        top: 0;
        z-index: 30;
        height: 60px;
        background: rgba(17, 17, 20, 0.86);
        backdrop-filter: blur(10px);
        border-bottom: 1px solid var(--border-light);
        padding: 0 1.75rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }

      .topbar-left,
      .topbar-right {
        display: flex;
        align-items: center;
        gap: 0.55rem;
      }

      .mobile-menu-btn {
        display: none;
      }

      .sidebar-backdrop {
        display: none;
      }

      .admin-content {
        max-width: 1360px;
        width: 100%;
        margin: 0 auto;
        padding: 1.75rem 1.75rem 3.5rem;
      }

      @media (max-width: 960px) {
        .admin-layout {
          grid-template-columns: 1fr;
        }

        .mobile-menu-btn {
          display: inline-flex;
        }

        .sidebar-backdrop {
          display: block;
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.65);
          z-index: 45;
        }

        .admin-sidebar {
          position: fixed;
          left: 0;
          top: 0;
          width: 262px;
          z-index: 50;
          transform: translateX(-100%);
          transition: transform 0.2s ease;
        }

        .admin-sidebar.open {
          transform: translateX(0);
        }

        .admin-content {
          padding: 1.25rem 1rem 3rem;
        }

        .topbar {
          padding: 0 1rem;
        }
      }
    `,
  ],
})
export class AdminShellComponent implements OnInit {
  readonly auth = inject(AdminAuthService);
  readonly store = inject(AdminStoreService);
  readonly api = inject(FacultyApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly mobileMenuOpen = signal(false);

  readonly statusLabel = computed(() => {
    const state = this.store.backendState();
    if (state === 'connected') return 'API Live';
    if (state === 'partial') return 'Core API Live';
    return 'Demo Mode';
  });

  ngOnInit(): void {
    this.store.ensureInitialized();
  }

  onSignOut(): void {
    this.auth.signOut();
    this.toast.show('Signed out.', 'info');
    void this.router.navigate(['/login']);
  }
}
