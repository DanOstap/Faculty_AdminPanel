import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminStoreService } from '../../core/services/admin-store.service';
import { FacultyApiService } from '../../core/services/faculty-api.service';

@Component({
  selector: 'app-overview-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section>
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Workspace</div>
          <h1>Overview</h1>
        </div>
        <div class="page-actions">
          <a routerLink="/teachers" class="btn btn-sm">Teachers</a>
          <a routerLink="/students" class="btn btn-sm">Students</a>
          <a routerLink="/notes" class="btn btn-sm btn-primary">Publish Note</a>
        </div>
      </div>

      <div
        class="alert-banner"
        [class.alert-success]="store.backendState() === 'connected'"
        [class.alert-warn]="store.backendState() === 'partial'"
        [class.alert-info]="store.backendState() === 'demo'"
      >
        <div>
          <strong>
            @if (store.backendState() === 'connected') {
              WARP_Project Online:
            } @else if (store.backendState() === 'partial') {
              Core API Online:
            } @else {
              Demo Mode:
            }
          </strong>
          <span> {{ store.syncNotice() }}</span>
        </div>
        <div style="display: flex; gap: 0.45rem; flex-wrap: wrap">
          <button
            type="button"
            class="btn btn-xs"
            [disabled]="store.isSyncing()"
            (click)="store.syncWithBackend()"
          >
            {{ store.isSyncing() ? 'Checking...' : 'Retry Sync' }}
          </button>
          <a routerLink="/diagnostics" class="btn btn-xs">Diagnostics</a>
        </div>
      </div>

      <div class="kpi-strip">
        <a routerLink="/teachers" class="kpi-cell">
          <div class="kpi-head">
            <span class="kpi-label"><span class="dot indigo"></span>Teachers</span>
            <span class="mono kpi-route">/Teachers</span>
          </div>
          <div class="kpi-value tabular">{{ store.totalTeachers() }}</div>
          <div class="kpi-sub">Instructors &amp; lecturers</div>
        </a>

        <a routerLink="/students" class="kpi-cell">
          <div class="kpi-head">
            <span class="kpi-label"><span class="dot teal"></span>Students</span>
            <span class="mono kpi-route">/Students</span>
          </div>
          <div class="kpi-value tabular">{{ store.totalStudents() }}</div>
          <div class="kpi-sub">{{ store.studentGroupDistribution().length }} groups</div>
        </a>

        <a routerLink="/subjects" class="kpi-cell">
          <div class="kpi-head">
            <span class="kpi-label"><span class="dot blue"></span>Subjects</span>
            <span class="mono kpi-route">/Subjects</span>
          </div>
          <div class="kpi-value tabular">{{ store.totalSubjects() }}</div>
          <div class="kpi-sub">{{ store.totalEnrollments() }} enrollments</div>
        </a>

        <a routerLink="/notes" class="kpi-cell">
          <div class="kpi-head">
            <span class="kpi-label"><span class="dot slate"></span>Lecture Notes</span>
            <span class="mono kpi-route">/Notes</span>
          </div>
          <div class="kpi-value tabular">{{ store.totalNotes() }}</div>
          <div class="kpi-sub">{{ store.totalComments() }} comments</div>
        </a>
      </div>

      <div class="overview-grid">
        <div class="surface-card panel-pad">
          <div class="panel-head">
            <div>
              <h3>Course Coverage</h3>
              <p>Enrollments and lecture notes by subject</p>
            </div>
            <a routerLink="/subjects" class="btn btn-xs">Rosters</a>
          </div>

          <div class="coverage-list">
            @for (row of store.subjectStats(); track row.subject.id) {
              <div class="coverage-row">
                <div>
                  <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap">
                    <span class="code-chip">{{ row.subject.code }}</span>
                    <span style="font-weight: 500">{{ row.subject.title }}</span>
                  </div>
                  <div style="font-size: 0.76rem; color: var(--ink-muted); margin-top: 0.2rem">
                    {{ row.leadTeacher?.name || 'Unassigned' }} &bull;
                    {{ row.studentCount }} students &bull; {{ row.noteCount }} notes
                  </div>
                </div>
                <div class="bar-track">
                  <div
                    class="bar-fill teal"
                    [style.width.%]="enrollmentPct(row.studentCount)"
                  ></div>
                </div>
              </div>
            } @empty {
              <div class="empty-state-desc">No subjects available.</div>
            }
          </div>
        </div>

        <div class="surface-card panel-pad">
          <div class="panel-head">
            <div>
              <h3>Student Cohorts</h3>
              <p>Grouped by <code class="mono">Student_Group_Id</code></p>
            </div>
            <a routerLink="/students" class="btn btn-xs">Students</a>
          </div>

          <div class="coverage-list">
            @for (item of store.studentGroupDistribution(); track item.group) {
              <div class="coverage-row">
                <div style="display: flex; justify-content: space-between; font-size: 0.82rem">
                  <span style="font-weight: 500">{{ item.group }}</span>
                  <span class="mono tabular" style="color: var(--ink-muted)">{{ item.count }}</span>
                </div>
                <div class="bar-track">
                  <div
                    class="bar-fill blue"
                    [style.width.%]="groupPct(item.count)"
                  ></div>
                </div>
              </div>
            } @empty {
              <div class="empty-state-desc">No student groups recorded.</div>
            }
          </div>
        </div>
      </div>

      <div class="overview-grid" style="margin-top: 1.15rem">
        <div class="surface-card panel-pad">
          <div class="panel-head">
            <div>
              <h3>Recent Lecture Notes</h3>
              <p>Latest publications across courses</p>
            </div>
            <a routerLink="/notes" class="btn btn-xs">View All</a>
          </div>

          <div class="recent-list">
            @for (note of recentNotes(); track note.id) {
              <div class="recent-item">
                <div style="min-width: 0">
                  <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap">
                    <span class="code-chip">{{ note.code }}</span>
                    <span style="font-weight: 500; font-size: 0.85rem">{{ note.title }}</span>
                  </div>
                  <div style="font-size: 0.75rem; color: var(--ink-muted); margin-top: 0.18rem">
                    {{ resolveAuthorName(note.authorId, note.teacherApiId) }} &bull;
                    {{ note.displayDate }} &bull; {{ note.comments.length }} comments
                  </div>
                </div>
                <span class="legend-badge neutral">{{ note.category }}</span>
              </div>
            } @empty {
              <div class="empty-state-desc">No lecture notes published yet.</div>
            }
          </div>
        </div>

        <div class="surface-card panel-pad">
          <div class="panel-head">
            <div>
              <h3>HTTP Activity</h3>
              <p>Requests through <code class="mono">{{ api.apiBase() }}</code></p>
            </div>
            <a routerLink="/diagnostics" class="btn btn-xs">Console</a>
          </div>

          <div class="recent-list">
            @for (entry of recentLogs(); track entry.id) {
              <div class="recent-item">
                <div style="min-width: 0">
                  <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap">
                    <span class="code-chip">{{ entry.method }}</span>
                    <span class="mono" style="font-size: 0.77rem">{{ entry.path }}</span>
                  </div>
                  <div style="font-size: 0.74rem; color: var(--ink-muted); margin-top: 0.18rem">
                    {{ entry.timestamp }} &bull; {{ entry.durationMs }}ms &bull; {{ entry.detail }}
                  </div>
                </div>
                <span
                  class="legend-badge tabular"
                  [class.green]="entry.ok"
                  [class.danger]="!entry.ok"
                >
                  {{ entry.status || 'OFFLINE' }}
                </span>
              </div>
            } @empty {
              <div class="empty-state-desc">
                No HTTP calls recorded yet. Use &ldquo;Retry Sync&rdquo; to probe WARP_Project.
              </div>
            }
          </div>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .kpi-strip {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        background: var(--bg-surface);
        border: 1px solid var(--border-light);
        border-radius: var(--radius-lg);
        margin-bottom: 1.15rem;
        overflow: hidden;
      }

      @media (max-width: 860px) {
        .kpi-strip {
          grid-template-columns: repeat(2, 1fr);
        }
      }

      @media (max-width: 500px) {
        .kpi-strip {
          grid-template-columns: 1fr;
        }
      }

      .kpi-cell {
        padding: 1.1rem 1.2rem;
        border-right: 1px solid var(--border-light);
        transition: background-color 0.12s ease;
        display: block;
      }

      .kpi-cell:last-child {
        border-right: none;
      }

      .kpi-cell:hover {
        background: var(--bg-hover);
      }

      .kpi-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.4rem;
      }

      .kpi-label {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        font-size: 0.78rem;
        font-weight: 500;
        color: var(--ink-secondary);
      }

      .dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
      }

      .dot.indigo {
        background: var(--teacher-accent);
      }

      .dot.teal {
        background: var(--student-accent);
      }

      .dot.blue {
        background: var(--primary-accent);
      }

      .dot.slate {
        background: var(--ink-muted);
      }

      .kpi-route {
        font-size: 0.7rem;
        color: var(--ink-muted);
      }

      .kpi-value {
        font-size: 1.85rem;
        font-weight: 600;
        letter-spacing: -0.03em;
        line-height: 1.15;
        margin: 0.55rem 0 0.2rem;
      }

      .kpi-sub {
        font-size: 0.76rem;
        color: var(--ink-muted);
      }

      .overview-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1.15rem;
      }

      @media (max-width: 960px) {
        .overview-grid {
          grid-template-columns: 1fr;
        }
      }

      .panel-pad {
        padding: 1.2rem;
      }

      .panel-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 0.75rem;
        margin-bottom: 1rem;
      }

      .panel-head h3 {
        font-size: 0.96rem;
        font-weight: 600;
      }

      .panel-head p {
        font-size: 0.78rem;
        color: var(--ink-muted);
      }

      .coverage-list,
      .recent-list {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }

      .coverage-row {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
      }

      .bar-track {
        width: 100%;
        height: 4px;
        border-radius: var(--radius-pill);
        background: var(--bg-subtle);
        overflow: hidden;
      }

      .bar-fill {
        height: 100%;
        border-radius: var(--radius-pill);
        transition: width 0.25s ease;
      }

      .bar-fill.teal {
        background: var(--student-accent);
      }

      .bar-fill.blue {
        background: var(--primary-accent);
      }

      .recent-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.65rem 0.8rem;
        border-radius: var(--radius-md);
        border: 1px solid var(--border-light);
        background: var(--bg-page);
      }
    `,
  ],
})
export class OverviewPageComponent {
  readonly store = inject(AdminStoreService);
  readonly api = inject(FacultyApiService);

  readonly recentNotes = computed(() => this.store.notes().slice(0, 5));
  readonly recentLogs = computed(() => this.api.auditLogs().slice(0, 6));

  enrollmentPct(studentCount: number): number {
    const total = Math.max(1, this.store.totalStudents());
    return Math.min(100, Math.round((studentCount / total) * 100));
  }

  groupPct(count: number): number {
    const total = Math.max(1, this.store.totalStudents());
    return Math.min(100, Math.round((count / total) * 100));
  }

  resolveAuthorName(authorId: string | null, teacherApiId: number | null): string {
    return this.store.findTeacher(authorId, teacherApiId)?.name ?? 'Faculty Instructor';
  }
}
