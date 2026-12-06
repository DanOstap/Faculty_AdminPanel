import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Student } from '../../core/models/faculty.models';
import { AdminStoreService } from '../../core/services/admin-store.service';
import { FacultyApiService } from '../../core/services/faculty-api.service';
import { ToastService } from '../../core/services/toast.service';
import { downloadCsv, getInitials } from '../../core/utils/api-mappers';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal.component';

@Component({
  selector: 'app-students-page',
  standalone: true,
  imports: [FormsModule, ConfirmModalComponent],
  template: `
    <section>
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Directory &bull; /Students</div>
          <h2>Students ({{ filteredStudents().length }})</h2>
        </div>
        <div class="page-actions">
          @if (selectedIds().size > 0) {
            <button
              type="button"
              class="btn btn-sm btn-outline-red"
              (click)="bulkDeleteConfirmOpen.set(true)"
            >
              Delete ({{ selectedIds().size }})
            </button>
          }
          <button type="button" class="btn btn-sm" (click)="exportCsv()">Export CSV</button>
          <button type="button" class="btn btn-green" (click)="openCreateModal()">
            + Add Student
          </button>
        </div>
      </div>

      <div class="toolbar">
        <div class="filter-pills">
          <button
            type="button"
            class="filter-pill"
            [class.active-black]="groupFilter() === 'ALL'"
            (click)="groupFilter.set('ALL')"
          >
            All ({{ store.totalStudents() }})
          </button>
          @for (grp of availableGroups(); track grp) {
            <button
              type="button"
              class="filter-pill"
              [class.active-green]="groupFilter() === grp"
              (click)="groupFilter.set(grp)"
            >
              {{ grp }}
            </button>
          }
        </div>

        <div style="display: flex; gap: 0.45rem; align-items: center; flex-wrap: wrap">
          <input
            type="search"
            class="form-control"
            style="width: 260px"
            placeholder="Search name, email, or group..."
            [ngModel]="searchQuery()"
            (ngModelChange)="onSearchChange($event)"
          />
          @if (store.backendState() !== 'demo') {
            <button
              type="button"
              class="btn btn-sm"
              [disabled]="!searchQuery().trim() || searchingServer()"
              (click)="runServerSearch()"
            >
              {{ searchingServer() ? 'Searching...' : 'Query /Students/search' }}
            </button>
          }
          @if (serverSearchResults() !== null) {
            <button type="button" class="btn btn-sm" (click)="clearServerSearch()">Clear</button>
          }
        </div>
      </div>

      @if (filteredStudents().length === 0) {
        <div class="empty-state">
          <div class="empty-state-title">No students found</div>
          <p class="empty-state-desc">
            Try switching the group filter, clearing search, or adding a student.
          </p>
        </div>
      } @else {
        <div class="table-card">
          <div class="table-scroll">
            <table class="admin-table">
              <thead>
                <tr>
                  <th style="width: 40px">
                    <input
                      type="checkbox"
                      aria-label="Select all visible students"
                      [checked]="allVisibleSelected()"
                      (change)="toggleSelectAll($event)"
                    />
                  </th>
                  <th>ID</th>
                  <th>Student</th>
                  <th>Group</th>
                  <th>Email</th>
                  <th>Courses</th>
                  <th>Source</th>
                  <th style="text-align: right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (student of filteredStudents(); track student.id) {
                  <tr>
                    <td>
                      <input
                        type="checkbox"
                        [aria-label]="'Select ' + student.name"
                        [checked]="selectedIds().has(student.id)"
                        (change)="toggleSelect(student.id)"
                      />
                    </td>
                    <td>
                      <div style="display: flex; flex-direction: column; gap: 0.2rem; align-items: flex-start">
                        <span class="code-chip">{{ student.code }}</span>
                        <span class="mono" style="font-size: 0.7rem; color: var(--ink-muted)">
                          #{{ student.apiId ?? 'local' }}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div style="display: flex; align-items: center; gap: 0.7rem">
                        <span class="avatar-circle student">{{ initials(student.name) }}</span>
                        <div>
                          <div style="font-weight: 600">{{ student.name }}</div>
                          <div style="font-size: 0.75rem; color: var(--ink-muted)">
                            {{ student.department }}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span class="legend-badge green">{{ student.group }}</span>
                    </td>
                    <td class="mono" style="font-size: 0.8rem">{{ student.email }}</td>
                    <td>
                      <span class="legend-badge neutral tabular">
                        {{ enrolledSubjects(student.id).length }} courses
                      </span>
                    </td>
                    <td>
                      <span
                        class="legend-badge"
                        [class.green]="student.source === 'api'"
                        [class.neutral]="student.source !== 'api'"
                      >
                        {{ student.source === 'api' ? 'API' : 'Demo' }}
                      </span>
                    </td>
                    <td style="text-align: right">
                      <div style="display: inline-flex; gap: 0.35rem">
                        <button
                          type="button"
                          class="btn btn-xs"
                          (click)="inspectingStudent.set(student)"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          class="btn btn-xs"
                          (click)="openEditModal(student)"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          class="btn btn-xs btn-outline-red"
                          (click)="deletingStudent.set(student)"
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
            <span class="legend-badge green" style="margin-bottom: 0.6rem">
              {{ editingStudent() ? 'Edit Student' : 'New Student' }}
            </span>
            <h3 style="font-size: 1.15rem; font-weight: 600; margin-bottom: 1rem">
              {{ editingStudent() ? 'Update ' + editingStudent()!.name : 'Add Student' }}
            </h3>

            @if (formError()) {
              <div class="alert-banner alert-error" role="alert">{{ formError() }}</div>
            }

            <form (ngSubmit)="submitForm()">
              <div class="form-grid-2">
                <div class="form-group">
                  <label for="s-first">First Name</label>
                  <input
                    id="s-first"
                    name="firstName"
                    type="text"
                    class="form-control"
                    [(ngModel)]="form.firstName"
                    placeholder="e.g. Maria"
                    required
                  />
                </div>
                <div class="form-group">
                  <label for="s-surname">Surname</label>
                  <input
                    id="s-surname"
                    name="surname"
                    type="text"
                    class="form-control"
                    [(ngModel)]="form.surname"
                    placeholder="e.g. Kovaleva"
                    required
                  />
                </div>
              </div>

              <div class="form-group">
                <label for="s-email">Email (Student_Email)</label>
                <input
                  id="s-email"
                  name="email"
                  type="email"
                  class="form-control"
                  [(ngModel)]="form.email"
                  placeholder="student@student.faculty.edu"
                  required
                />
              </div>

              <div class="form-grid-2">
                <div class="form-group">
                  <label for="s-group">Group (Student_Group_Id)</label>
                  <input
                    id="s-group"
                    name="group"
                    type="text"
                    class="form-control"
                    [(ngModel)]="form.group"
                    placeholder="CS-221 • Year 3"
                  />
                </div>
                <div class="form-group">
                  <label for="s-password">
                    {{ editingStudent() ? 'New Password (optional)' : 'Password (min. 6 chars)' }}
                  </label>
                  <input
                    id="s-password"
                    name="password"
                    type="password"
                    class="form-control"
                    [(ngModel)]="form.password"
                    [required]="!editingStudent()"
                    placeholder="••••••"
                  />
                </div>
              </div>

              <div class="form-grid-2">
                <div class="form-group">
                  <label for="s-dept">Department</label>
                  <input
                    id="s-dept"
                    name="department"
                    type="text"
                    class="form-control"
                    [(ngModel)]="form.department"
                  />
                </div>
                <div class="form-group">
                  <label for="s-gpa">GPA / Standing</label>
                  <input
                    id="s-gpa"
                    name="gpa"
                    type="text"
                    class="form-control"
                    [(ngModel)]="form.gpa"
                    placeholder="9.2 / 10"
                  />
                </div>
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
                <button type="submit" class="btn btn-green" [disabled]="submitting()">
                  {{ submitting() ? 'Saving...' : editingStudent() ? 'Save Changes' : 'Create Student' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      @if (inspectingStudent(); as student) {
        <div class="drawer-backdrop" (click)="onDrawerBackdrop($event)">
          <aside class="drawer-panel" aria-label="Student profile inspector">
            <div style="display: flex; justify-content: space-between; align-items: flex-start">
              <div style="display: flex; gap: 0.75rem; align-items: center">
                <span class="avatar-circle student">{{ initials(student.name) }}</span>
                <div>
                  <span class="legend-badge green">Student</span>
                  <h3 style="font-size: 1.1rem; font-weight: 600; margin-top: 0.25rem">
                    {{ student.name }}
                  </h3>
                </div>
              </div>
              <button type="button" class="btn btn-xs" (click)="inspectingStudent.set(null)">
                Close
              </button>
            </div>

            <div class="surface-card" style="padding: 0.9rem; background: var(--bg-page)">
              <div style="font-size: 0.75rem; color: var(--ink-muted)">Email</div>
              <div class="mono" style="font-size: 0.82rem; margin-bottom: 0.5rem">
                {{ student.email }}
              </div>
              <div style="font-size: 0.75rem; color: var(--ink-muted)">Group &amp; Department</div>
              <div style="font-weight: 500; font-size: 0.84rem">
                {{ student.group }} &bull; {{ student.department }}
              </div>
              <div style="font-size: 0.78rem; color: var(--ink-secondary); margin-top: 0.15rem">
                Standing: {{ student.gpa }}
              </div>
            </div>

            <div>
              <h4 style="font-size: 0.82rem; font-weight: 600; margin-bottom: 0.45rem">
                Enrolled Subjects ({{ enrolledSubjects(student.id).length }})
              </h4>
              @for (sub of enrolledSubjects(student.id); track sub.id) {
                <div
                  style="
                    padding: 0.55rem 0.75rem;
                    border: 1px solid var(--student-border-soft);
                    background: var(--student-bg-soft);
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
                <div style="font-size: 0.82rem; color: var(--ink-muted)">
                  Not enrolled in any subjects yet.
                </div>
              }
            </div>
          </aside>
        </div>
      }

      <app-confirm-modal
        [open]="deletingStudent() !== null"
        title="Delete Student?"
        [description]="deleteDescription()"
        confirmLabel="Delete Student"
        [busy]="deleting()"
        (confirmed)="confirmDelete()"
        (cancelled)="deletingStudent.set(null)"
      />

      <app-confirm-modal
        [open]="bulkDeleteConfirmOpen()"
        title="Delete Selected Students?"
        [description]="'Remove ' + selectedIds().size + ' selected student record(s)? This cannot be undone.'"
        confirmLabel="Delete Selected"
        [busy]="deleting()"
        (confirmed)="confirmBulkDelete()"
        (cancelled)="bulkDeleteConfirmOpen.set(false)"
      />
    </section>
  `,
})
export class StudentsPageComponent {
  readonly store = inject(AdminStoreService);
  private readonly api = inject(FacultyApiService);
  private readonly toast = inject(ToastService);

  readonly searchQuery = signal('');
  readonly groupFilter = signal('ALL');
  readonly serverSearchResults = signal<Student[] | null>(null);
  readonly searchingServer = signal(false);

  readonly selectedIds = signal<Set<string>>(new Set());
  readonly formModalOpen = signal(false);
  readonly editingStudent = signal<Student | null>(null);
  readonly inspectingStudent = signal<Student | null>(null);
  readonly deletingStudent = signal<Student | null>(null);
  readonly bulkDeleteConfirmOpen = signal(false);

  readonly submitting = signal(false);
  readonly deleting = signal(false);
  readonly formError = signal('');

  form = {
    firstName: '',
    surname: '',
    email: '',
    password: '',
    group: '',
    department: '',
    gpa: '',
  };

  readonly availableGroups = computed(() => {
    const groups = new Set<string>();
    for (const s of this.store.students()) {
      if (s.group) groups.add(s.group);
    }
    return Array.from(groups).sort();
  });

  readonly filteredStudents = computed(() => {
    const base = this.serverSearchResults() ?? this.store.students();
    const grp = this.groupFilter();
    const q = this.searchQuery().trim().toLowerCase();

    return base.filter((s) => {
      if (grp !== 'ALL' && s.group !== grp) return false;
      if (this.serverSearchResults() !== null || !q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.group.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q)
      );
    });
  });

  readonly allVisibleSelected = computed(() => {
    const visible = this.filteredStudents();
    if (visible.length === 0) return false;
    const selected = this.selectedIds();
    return visible.every((s) => selected.has(s.id));
  });

  readonly deleteDescription = computed(() => {
    const s = this.deletingStudent();
    return s ? `Permanently remove student ${s.name} (${s.email})?` : '';
  });

  initials(name: string): string {
    return getInitials(name);
  }

  enrolledSubjects(studentId: string) {
    return this.store.subjects().filter((sub) => sub.studentIds.includes(studentId));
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
      const results = await this.api.searchStudents(query);
      this.serverSearchResults.set(results);
      this.toast.show(`Found ${results.length} student(s) on server.`, 'info');
    } catch (err) {
      this.toast.show(
        err instanceof Error ? err.message : 'Student search failed.',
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

  toggleSelect(id: string): void {
    this.selectedIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  toggleSelectAll(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (!checked) {
      this.selectedIds.set(new Set());
      return;
    }
    this.selectedIds.set(new Set(this.filteredStudents().map((s) => s.id)));
  }

  openCreateModal(): void {
    this.editingStudent.set(null);
    this.formError.set('');
    this.form = {
      firstName: '',
      surname: '',
      email: '',
      password: '',
      group: 'CS-231 • Year 2',
      department: 'Applied Mathematics & Computer Science',
      gpa: '9.0 / 10',
    };
    this.formModalOpen.set(true);
  }

  openEditModal(student: Student): void {
    this.editingStudent.set(student);
    this.formError.set('');
    const parts = student.name.trim().split(/\s+/);
    this.form = {
      firstName: student.firstName || parts[0] || '',
      surname: student.surname || parts.slice(1).join(' ') || '',
      email: student.email,
      password: '',
      group: student.group,
      department: student.department,
      gpa: student.gpa,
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
      this.inspectingStudent.set(null);
    }
  }

  async submitForm(): Promise<void> {
    if (this.submitting()) return;
    this.formError.set('');

    const editing = this.editingStudent();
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
        await this.store.updateStudent(editing, this.form);
      } else {
        await this.store.createStudent(this.form);
      }
      this.formModalOpen.set(false);
    } catch (err) {
      this.formError.set(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      this.submitting.set(false);
    }
  }

  async confirmDelete(): Promise<void> {
    const target = this.deletingStudent();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    try {
      await this.store.deleteStudent(target);
      this.deletingStudent.set(null);
      this.selectedIds.update((prev) => {
        const next = new Set(prev);
        next.delete(target.id);
        return next;
      });
    } catch (err) {
      this.toast.show(err instanceof Error ? err.message : 'Failed to delete student.', 'error');
    } finally {
      this.deleting.set(false);
    }
  }

  async confirmBulkDelete(): Promise<void> {
    if (this.deleting()) return;
    this.deleting.set(true);
    try {
      await this.store.deleteStudentsBulk(Array.from(this.selectedIds()));
      this.selectedIds.set(new Set());
      this.bulkDeleteConfirmOpen.set(false);
    } catch (err) {
      this.toast.show(err instanceof Error ? err.message : 'Bulk delete failed.', 'error');
    } finally {
      this.deleting.set(false);
    }
  }

  exportCsv(): void {
    downloadCsv(
      'faculty-students.csv',
      ['Code', 'API_ID', 'Name', 'Email', 'Group', 'Department', 'Source'],
      this.filteredStudents().map((s) => [
        s.code,
        s.apiId,
        s.name,
        s.email,
        s.group,
        s.department,
        s.source,
      ])
    );
    this.toast.show('Exported students CSV.', 'success');
  }
}
