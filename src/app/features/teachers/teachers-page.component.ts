import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Teacher } from '../../core/models/faculty.models';
import { AdminStoreService } from '../../core/services/admin-store.service';
import { FacultyApiService } from '../../core/services/faculty-api.service';
import { ToastService } from '../../core/services/toast.service';
import { downloadCsv, getInitials } from '../../core/utils/api-mappers';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal.component';

@Component({
  selector: 'app-teachers-page',
  standalone: true,
  imports: [FormsModule, ConfirmModalComponent],
  template: `
    <section>
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Directory &bull; /Teachers</div>
          <h2>Teachers ({{ filteredTeachers().length }})</h2>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-sm" (click)="exportCsv()">Export CSV</button>
          <button type="button" class="btn btn-red" (click)="openCreateModal()">
            + Add Teacher
          </button>
        </div>
      </div>

      <div class="toolbar">
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; flex: 1">
          <input
            type="search"
            class="form-control"
            style="max-width: 320px"
            placeholder="Search name, email, or subject..."
            [ngModel]="searchQuery()"
            (ngModelChange)="onSearchChange($event)"
          />

          @if (store.backendState() !== 'demo') {
            <button
              type="button"
              class="btn btn-sm"
              [disabled]="!searchQuery().trim() || searchingServer()"
              (click)="runServerSearch()"
              title="Execute GET /Teachers/search/{target} against WARP_Project"
            >
              {{ searchingServer() ? 'Searching...' : 'Query /Teachers/search' }}
            </button>
          }

          @if (serverSearchResults() !== null) {
            <button type="button" class="btn btn-sm" (click)="clearServerSearch()">
              Clear
            </button>
          }
        </div>

        <span class="legend-badge red tabular">{{ store.totalTeachers() }} Total</span>
      </div>

      @if (filteredTeachers().length === 0) {
        <div class="empty-state">
          <div class="empty-state-title">No teachers found</div>
          <p class="empty-state-desc">
            @if (searchQuery().trim()) {
              No records match "{{ searchQuery() }}".
            } @else {
              Create a teacher account using "+ Add Teacher".
            }
          </p>
        </div>
      } @else {
        <div class="table-card">
          <div class="table-scroll">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Instructor</th>
                  <th>Email</th>
                  <th>Subject / Department</th>
                  <th>Courses</th>
                  <th>Source</th>
                  <th style="text-align: right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (teacher of filteredTeachers(); track teacher.id) {
                  <tr>
                    <td>
                      <div style="display: flex; flex-direction: column; gap: 0.2rem; align-items: flex-start">
                        <span class="code-chip">{{ teacher.code }}</span>
                        <span class="mono" style="font-size: 0.7rem; color: var(--ink-muted)">
                          #{{ teacher.apiId ?? 'local' }}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div style="display: flex; align-items: center; gap: 0.7rem">
                        <span class="avatar-circle teacher">{{ initials(teacher.name) }}</span>
                        <div>
                          <div style="font-weight: 600">{{ teacher.name }}</div>
                          <div style="font-size: 0.76rem; color: var(--ink-muted)">
                            {{ teacher.title }}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td class="mono" style="font-size: 0.8rem">{{ teacher.email }}</td>
                    <td>
                      <div style="font-weight: 500; font-size: 0.83rem">
                        {{ teacher.subjectName || 'General Faculty' }}
                      </div>
                      <div style="font-size: 0.75rem; color: var(--ink-muted)">
                        {{ teacher.department }}
                      </div>
                    </td>
                    <td>
                      <span class="legend-badge red tabular">
                        {{ assignedSubjectsCount(teacher.id) }} courses
                      </span>
                    </td>
                    <td>
                      <span
                        class="legend-badge"
                        [class.green]="teacher.source === 'api'"
                        [class.neutral]="teacher.source !== 'api'"
                      >
                        {{ teacher.source === 'api' ? 'API' : 'Demo' }}
                      </span>
                    </td>
                    <td style="text-align: right">
                      <div style="display: inline-flex; gap: 0.35rem">
                        <button
                          type="button"
                          class="btn btn-xs"
                          (click)="inspectingTeacher.set(teacher)"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          class="btn btn-xs"
                          (click)="openEditModal(teacher)"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          class="btn btn-xs btn-outline-red"
                          (click)="deletingTeacher.set(teacher)"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @if (formModalOpen()) {
        <div class="modal-backdrop" (click)="onModalBackdrop($event)">
          <div class="modal-card" role="dialog" aria-modal="true">
            <span class="legend-badge red" style="margin-bottom: 0.6rem">
              {{ editingTeacher() ? 'Edit Teacher' : 'New Teacher' }}
            </span>
            <h3 style="font-size: 1.15rem; font-weight: 600; margin-bottom: 1rem">
              {{ editingTeacher() ? 'Update ' + editingTeacher()!.name : 'Add Teacher' }}
            </h3>

            @if (formError()) {
              <div class="alert-banner alert-error" role="alert">{{ formError() }}</div>
            }

            <form (ngSubmit)="submitForm()">
              <div class="form-grid-2">
                <div class="form-group">
                  <label for="t-first">First Name</label>
                  <input
                    id="t-first"
                    name="firstName"
                    type="text"
                    class="form-control"
                    [(ngModel)]="form.firstName"
                    placeholder="e.g. Elena"
                    required
                  />
                </div>
                <div class="form-group">
                  <label for="t-surname">Surname</label>
                  <input
                    id="t-surname"
                    name="surname"
                    type="text"
                    class="form-control"
                    [(ngModel)]="form.surname"
                    placeholder="e.g. Sokolova"
                    required
                  />
                </div>
              </div>

              <div class="form-group">
                <label for="t-email">Email (Teacher_Email)</label>
                <input
                  id="t-email"
                  name="email"
                  type="email"
                  class="form-control"
                  [(ngModel)]="form.email"
                  placeholder="instructor@faculty.edu"
                  required
                />
              </div>

              <div class="form-grid-2">
                <div class="form-group">
                  <label for="t-subject">Subject Name</label>
                  <input
                    id="t-subject"
                    name="subjectName"
                    type="text"
                    class="form-control"
                    [(ngModel)]="form.subjectName"
                    placeholder="e.g. Distributed Systems"
                  />
                </div>
                <div class="form-group">
                  <label for="t-password">
                    {{ editingTeacher() ? 'New Password (optional)' : 'Password (min. 6 chars)' }}
                  </label>
                  <input
                    id="t-password"
                    name="password"
                    type="password"
                    class="form-control"
                    [(ngModel)]="form.password"
                    [required]="!editingTeacher()"
                    placeholder="••••••"
                  />
                </div>
              </div>

              <div class="form-grid-2">
                <div class="form-group">
                  <label for="t-dept">Department</label>
                  <input
                    id="t-dept"
                    name="department"
                    type="text"
                    class="form-control"
                    [(ngModel)]="form.department"
                  />
                </div>
                <div class="form-group">
                  <label for="t-office">Office</label>
                  <input
                    id="t-office"
                    name="office"
                    type="text"
                    class="form-control"
                    [(ngModel)]="form.office"
                  />
                </div>
              </div>

              <div class="form-group">
                <label for="t-bio">Bio</label>
                <textarea
                  id="t-bio"
                  name="bio"
                  rows="2"
                  class="form-control"
                  [(ngModel)]="form.bio"
                ></textarea>
              </div>

              <div style="display: flex; gap: 0.55rem; justify-content: flex-end; margin-top: 1rem">
                <button
                  type="button"
                  class="btn"
                  [disabled]="submitting()"
                  (click)="closeFormModal()"
                >
                  Cancel
                </button>
                <button type="submit" class="btn btn-red" [disabled]="submitting()">
                  {{ submitting() ? 'Saving...' : editingTeacher() ? 'Save Changes' : 'Create Teacher' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      @if (inspectingTeacher(); as teacher) {
        <div class="drawer-backdrop" (click)="onDrawerBackdrop($event)">
          <aside class="drawer-panel" aria-label="Teacher profile inspector">
            <div style="display: flex; justify-content: space-between; align-items: flex-start">
              <div style="display: flex; gap: 0.75rem; align-items: center">
                <span class="avatar-circle teacher">{{ initials(teacher.name) }}</span>
                <div>
                  <span class="legend-badge red">Teacher</span>
                  <h3 style="font-size: 1.1rem; font-weight: 600; margin-top: 0.25rem">
                    {{ teacher.name }}
                  </h3>
                </div>
              </div>
              <button type="button" class="btn btn-xs" (click)="inspectingTeacher.set(null)">
                Close
              </button>
            </div>

            <div class="surface-card" style="padding: 0.9rem; background: var(--bg-page)">
              <div style="font-size: 0.75rem; color: var(--ink-muted)">Email</div>
              <div class="mono" style="font-size: 0.82rem; margin-bottom: 0.5rem">{{ teacher.email }}</div>
              <div style="font-size: 0.75rem; color: var(--ink-muted)">Department &amp; Office</div>
              <div style="font-size: 0.84rem; font-weight: 500">{{ teacher.department }}</div>
              <div style="font-size: 0.8rem; color: var(--ink-secondary)">{{ teacher.office }}</div>
            </div>

            @if (teacher.bio) {
              <div>
                <h4 style="font-size: 0.82rem; font-weight: 600; margin-bottom: 0.3rem">Bio</h4>
                <p style="font-size: 0.84rem; color: var(--ink-secondary)">{{ teacher.bio }}</p>
              </div>
            }

            <div>
              <h4 style="font-size: 0.82rem; font-weight: 600; margin-bottom: 0.45rem">
                Assigned Subjects ({{ teacherSubjects(teacher.id).length }})
              </h4>
              @for (sub of teacherSubjects(teacher.id); track sub.id) {
                <div
                  style="
                    padding: 0.55rem 0.75rem;
                    border: 1px solid var(--border-light);
                    border-radius: var(--radius-sm);
                    margin-bottom: 0.4rem;
                  "
                >
                  <span class="code-chip">{{ sub.code }}</span>
                  <span style="font-weight: 500; font-size: 0.84rem; margin-left: 0.45rem">
                    {{ sub.title }}
                  </span>
                </div>
              } @empty {
                <div style="font-size: 0.82rem; color: var(--ink-muted)">No assigned subjects.</div>
              }
            </div>

            <div>
              <h4 style="font-size: 0.82rem; font-weight: 600; margin-bottom: 0.45rem">
                Authored Notes ({{ teacherNotes(teacher).length }})
              </h4>
              @for (note of teacherNotes(teacher); track note.id) {
                <div
                  style="
                    padding: 0.55rem 0.75rem;
                    background: var(--bg-page);
                    border: 1px solid var(--border-light);
                    border-radius: var(--radius-sm);
                    margin-bottom: 0.4rem;
                  "
                >
                  <div style="font-weight: 500; font-size: 0.83rem">{{ note.title }}</div>
                  <div style="font-size: 0.74rem; color: var(--ink-muted)">
                    {{ note.displayDate }} &bull; {{ note.category }}
                  </div>
                </div>
              } @empty {
                <div style="font-size: 0.82rem; color: var(--ink-muted)">No authored notes yet.</div>
              }
            </div>
          </aside>
        </div>
      }

      <app-confirm-modal
        [open]="deletingTeacher() !== null"
        title="Delete Teacher?"
        [description]="deleteDescription()"
        confirmLabel="Delete Teacher"
        [busy]="deleting()"
        (confirmed)="confirmDelete()"
        (cancelled)="deletingTeacher.set(null)"
      />
    </section>
  `,
})
export class TeachersPageComponent {
  readonly store = inject(AdminStoreService);
  private readonly api = inject(FacultyApiService);
  private readonly toast = inject(ToastService);

  readonly searchQuery = signal('');
  readonly serverSearchResults = signal<Teacher[] | null>(null);
  readonly searchingServer = signal(false);

  readonly formModalOpen = signal(false);
  readonly editingTeacher = signal<Teacher | null>(null);
  readonly inspectingTeacher = signal<Teacher | null>(null);
  readonly deletingTeacher = signal<Teacher | null>(null);

  readonly submitting = signal(false);
  readonly deleting = signal(false);
  readonly formError = signal('');

  form = {
    firstName: '',
    surname: '',
    email: '',
    password: '',
    subjectName: '',
    department: '',
    office: '',
    bio: '',
  };

  readonly filteredTeachers = computed(() => {
    const server = this.serverSearchResults();
    if (server !== null) return server;

    const q = this.searchQuery().trim().toLowerCase();
    const list = this.store.teachers();
    if (!q) return list;

    return list.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.subjectName.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q)
    );
  });

  readonly deleteDescription = computed(() => {
    const t = this.deletingTeacher();
    return t ? `Permanently remove ${t.name} (${t.email})?` : '';
  });

  initials(name: string): string {
    return getInitials(name);
  }

  assignedSubjectsCount(teacherId: string): number {
    return this.store
      .subjects()
      .filter((s) => s.leadTeacherId === teacherId || s.coTeacherIds.includes(teacherId)).length;
  }

  teacherSubjects(teacherId: string) {
    return this.store
      .subjects()
      .filter((s) => s.leadTeacherId === teacherId || s.coTeacherIds.includes(teacherId));
  }

  teacherNotes(teacher: Teacher) {
    return this.store
      .notes()
      .filter(
        (n) =>
          n.authorId === teacher.id ||
          (teacher.apiId != null && n.teacherApiId === teacher.apiId)
      );
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
    if (!value.trim()) {
      this.serverSearchResults.set(null);
    }
  }

  async runServerSearch(): Promise<void> {
    const query = this.searchQuery().trim();
    if (!query || this.searchingServer()) return;
    this.searchingServer.set(true);
    try {
      const results = await this.api.searchTeachers(query);
      this.serverSearchResults.set(results);
      this.toast.show(`Found ${results.length} teacher(s) on server.`, 'info');
    } catch (err) {
      this.toast.show(
        err instanceof Error ? err.message : 'Teacher search failed.',
        'error'
      );
    } finally {
      this.searchingServer.set(false);
    }
  }

  clearServerSearch(): void {
    this.serverSearchResults.set(null);
    this.searchQuery.set('');
  }

  openCreateModal(): void {
    this.editingTeacher.set(null);
    this.formError.set('');
    this.form = {
      firstName: '',
      surname: '',
      email: '',
      password: '',
      subjectName: '',
      department: 'Faculty of Computer Science',
      office: 'Room 301-MB',
      bio: '',
    };
    this.formModalOpen.set(true);
  }

  openEditModal(teacher: Teacher): void {
    this.editingTeacher.set(teacher);
    this.formError.set('');
    const parts = teacher.name.replace(/^(Prof\.|Dr\.)\s+/i, '').trim().split(/\s+/);
    this.form = {
      firstName: teacher.firstName || parts[0] || '',
      surname: teacher.surname || parts.slice(1).join(' ') || '',
      email: teacher.email,
      password: '',
      subjectName: teacher.subjectName,
      department: teacher.department,
      office: teacher.office,
      bio: teacher.bio,
    };
    this.formModalOpen.set(true);
  }

  closeFormModal(): void {
    if (!this.submitting()) {
      this.formModalOpen.set(false);
    }
  }

  onModalBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeFormModal();
    }
  }

  onDrawerBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.inspectingTeacher.set(null);
    }
  }

  async submitForm(): Promise<void> {
    if (this.submitting()) return;
    this.formError.set('');

    const editing = this.editingTeacher();
    if (!this.form.email.trim()) {
      this.formError.set('Email is required.');
      return;
    }
    if (!editing && this.form.password.length < 6) {
      this.formError.set('Password must be at least 6 characters.');
      return;
    }

    this.submitting.set(true);
    try {
      if (editing) {
        await this.store.updateTeacher(editing, this.form);
      } else {
        await this.store.createTeacher(this.form);
      }
      this.formModalOpen.set(false);
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      this.submitting.set(false);
    }
  }

  async confirmDelete(): Promise<void> {
    const target = this.deletingTeacher();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    try {
      await this.store.deleteTeacher(target);
      this.deletingTeacher.set(null);
      if (this.inspectingTeacher()?.id === target.id) {
        this.inspectingTeacher.set(null);
      }
    } catch (err) {
      this.toast.show(err instanceof Error ? err.message : 'Failed to delete teacher.', 'error');
    } finally {
      this.deleting.set(false);
    }
  }

  exportCsv(): void {
    downloadCsv(
      'faculty-teachers.csv',
      ['Code', 'API_ID', 'Name', 'Email', 'Subject', 'Department', 'Source'],
      this.filteredTeachers().map((t) => [
        t.code,
        t.apiId,
        t.name,
        t.email,
        t.subjectName,
        t.department,
        t.source,
      ])
    );
    this.toast.show('Exported teachers CSV.', 'success');
  }
}
