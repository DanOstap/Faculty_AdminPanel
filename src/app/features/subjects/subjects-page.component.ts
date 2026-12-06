import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject } from '../../core/models/faculty.models';
import { AdminStoreService } from '../../core/services/admin-store.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal.component';

@Component({
  selector: 'app-subjects-page',
  standalone: true,
  imports: [FormsModule, ConfirmModalComponent],
  template: `
    <section>
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Curriculum &bull; /Subjects</div>
          <h2>Subjects &amp; Rosters ({{ filteredSubjects().length }})</h2>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" (click)="openCreateModal()">
            + Create Subject
          </button>
        </div>
      </div>

      @if (!store.subjectsApiAvailable()) {
        <div class="alert-banner alert-warn">
          <div>
            <strong>SubjectController Pending:</strong>
            <code class="mono">/Subjects</code> is not mapped in
            <code class="mono">WARP_Project</code> yet — managing subjects locally.
          </div>
        </div>
      }

      <div class="toolbar">
        <input
          type="search"
          class="form-control"
          style="max-width: 320px"
          placeholder="Search code, title, or department..."
          [ngModel]="searchQuery()"
          (ngModelChange)="searchQuery.set($event)"
        />
        <span class="legend-badge neutral tabular">
          {{ store.totalEnrollments() }} enrollments
        </span>
      </div>

      @if (filteredSubjects().length === 0) {
        <div class="empty-state">
          <div class="empty-state-title">No subjects match your search</div>
          <p class="empty-state-desc">Create a new subject or clear the filter.</p>
        </div>
      } @else {
        <div class="subjects-grid">
          @for (sub of filteredSubjects(); track sub.id) {
            <article class="subject-card">
              <div>
                <div class="subject-top">
                  <span class="code-chip">{{ sub.code }}</span>
                  <span style="font-size: 0.75rem; color: var(--ink-muted)">{{ sub.credits }}</span>
                </div>

                <h3 style="font-size: 1.04rem; font-weight: 600; margin: 0.65rem 0 0.25rem">
                  {{ sub.title }}
                </h3>
                <div style="font-size: 0.76rem; color: var(--ink-muted); margin-bottom: 0.5rem">
                  {{ sub.semester }}
                </div>
                <p style="font-size: 0.83rem; color: var(--ink-secondary)">
                  {{ sub.description }}
                </p>

                <div class="teacher-box">
                  <div style="font-size: 0.71rem; font-weight: 600; color: var(--teacher-accent-dark)">
                    Lead Instructor
                  </div>
                  <div style="font-weight: 600; font-size: 0.86rem">
                    {{ leadTeacherName(sub.leadTeacherId) }}
                  </div>
                  @if (sub.coTeacherIds.length > 0) {
                    <div style="font-size: 0.76rem; color: var(--ink-secondary); margin-top: 0.15rem">
                      Co-Instructors: {{ coTeacherNames(sub.coTeacherIds) }}
                    </div>
                  }
                </div>

                <div class="roster-meta">
                  <span class="legend-badge green tabular">{{ sub.studentIds.length }} students</span>
                  <span class="legend-badge neutral tabular">
                    {{ notesForSubject(sub.id).length }} notes
                  </span>
                </div>
              </div>

              <div class="subject-actions">
                <button type="button" class="btn btn-sm" (click)="openRosterModal(sub)">
                  Manage Roster
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-outline-red"
                  (click)="deletingSubject.set(sub)"
                >
                  Delete
                </button>
              </div>
            </article>
          }
        </div>
      }

      @if (createModalOpen()) {
        <div class="modal-backdrop" (click)="onCreateBackdrop($event)">
          <div class="modal-card" role="dialog" aria-modal="true">
            <span class="legend-badge blue" style="margin-bottom: 0.55rem">New Subject</span>
            <h3 style="font-size: 1.15rem; font-weight: 600; margin-bottom: 1rem">
              Create Academic Subject
            </h3>

            <form (ngSubmit)="submitCreate()">
              <div class="form-grid-2">
                <div class="form-group">
                  <label for="sub-code">Subject Code</label>
                  <input
                    id="sub-code"
                    name="code"
                    type="text"
                    class="form-control"
                    [(ngModel)]="createForm.code"
                    placeholder="e.g. CS-410"
                    required
                  />
                </div>
                <div class="form-group">
                  <label for="sub-credits">Credits</label>
                  <input
                    id="sub-credits"
                    name="credits"
                    type="text"
                    class="form-control"
                    [(ngModel)]="createForm.credits"
                    placeholder="5 ECTS"
                  />
                </div>
              </div>

              <div class="form-group">
                <label for="sub-title">Title (Subject_Name)</label>
                <input
                  id="sub-title"
                  name="title"
                  type="text"
                  class="form-control"
                  [(ngModel)]="createForm.title"
                  placeholder="e.g. Compiler Design"
                  required
                />
              </div>

              <div class="form-grid-2">
                <div class="form-group">
                  <label for="sub-teacher">Lead Instructor</label>
                  <select
                    id="sub-teacher"
                    name="leadTeacherId"
                    class="form-control"
                    [(ngModel)]="createForm.leadTeacherId"
                  >
                    <option value="">-- Unassigned --</option>
                    @for (t of store.teachers(); track t.id) {
                      <option [value]="t.id">{{ t.name }} ({{ t.code }})</option>
                    }
                  </select>
                </div>
                <div class="form-group">
                  <label for="sub-semester">Semester &amp; Schedule</label>
                  <input
                    id="sub-semester"
                    name="semester"
                    type="text"
                    class="form-control"
                    [(ngModel)]="createForm.semester"
                  />
                </div>
              </div>

              <div class="form-group">
                <label for="sub-dept">Department</label>
                <input
                  id="sub-dept"
                  name="department"
                  type="text"
                  class="form-control"
                  [(ngModel)]="createForm.department"
                />
              </div>

              <div class="form-group">
                <label for="sub-desc">Description</label>
                <textarea
                  id="sub-desc"
                  name="description"
                  rows="3"
                  class="form-control"
                  [(ngModel)]="createForm.description"
                  required
                ></textarea>
              </div>

              <div style="display: flex; gap: 0.55rem; justify-content: flex-end">
                <button type="button" class="btn" (click)="createModalOpen.set(false)">
                  Cancel
                </button>
                <button type="submit" class="btn btn-primary" [disabled]="submitting()">
                  {{ submitting() ? 'Creating...' : 'Create Subject' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      @if (rosterSubject(); as sub) {
        <div class="modal-backdrop" (click)="onRosterBackdrop($event)">
          <div class="modal-card" role="dialog" aria-modal="true">
            <span class="legend-badge neutral" style="margin-bottom: 0.5rem">
              {{ sub.code }} &bull; Roster
            </span>
            <h3 style="font-size: 1.12rem; font-weight: 600; margin-bottom: 1rem">
              {{ sub.title }}
            </h3>

            <form (ngSubmit)="saveRosterChanges()">
              <div class="form-grid-2">
                <div class="form-group">
                  <label for="edit-sub-code">Code</label>
                  <input
                    id="edit-sub-code"
                    name="editCode"
                    type="text"
                    class="form-control"
                    [(ngModel)]="rosterForm.code"
                    required
                  />
                </div>
                <div class="form-group">
                  <label for="edit-sub-lead">Lead Instructor</label>
                  <select
                    id="edit-sub-lead"
                    name="editLead"
                    class="form-control"
                    [(ngModel)]="rosterForm.leadTeacherId"
                  >
                    <option value="">-- Unassigned --</option>
                    @for (t of store.teachers(); track t.id) {
                      <option [value]="t.id">{{ t.name }}</option>
                    }
                  </select>
                </div>
              </div>

              <div class="form-group">
                <label for="edit-sub-title">Title</label>
                <input
                  id="edit-sub-title"
                  name="editTitle"
                  type="text"
                  class="form-control"
                  [(ngModel)]="rosterForm.title"
                  required
                />
              </div>

              <div class="form-group">
                <label for="edit-sub-semester">Semester &amp; Schedule</label>
                <input
                  id="edit-sub-semester"
                  name="editSemester"
                  type="text"
                  class="form-control"
                  [(ngModel)]="rosterForm.semester"
                />
              </div>

              <div class="form-group">
                <label>Co-Instructors ({{ rosterCoTeachers.size }})</label>
                <div class="checklist-box">
                  @for (t of store.teachers(); track t.id) {
                    @if (t.id !== rosterForm.leadTeacherId) {
                      <label class="check-row">
                        <input
                          type="checkbox"
                          [checked]="rosterCoTeachers.has(t.id)"
                          (change)="toggleSetMember(rosterCoTeachers, t.id)"
                        />
                        <span>{{ t.name }}</span>
                        <span class="mono" style="font-size: 0.72rem; color: var(--ink-muted)">
                          {{ t.code }}
                        </span>
                      </label>
                    }
                  }
                </div>
              </div>

              <div class="form-group">
                <label>Enrolled Students ({{ rosterStudents.size }})</label>
                <div class="checklist-box">
                  @for (st of store.students(); track st.id) {
                    <label class="check-row">
                      <input
                        type="checkbox"
                        [checked]="rosterStudents.has(st.id)"
                        (change)="toggleSetMember(rosterStudents, st.id)"
                      />
                      <span>{{ st.name }}</span>
                      <span class="mono" style="font-size: 0.72rem; color: var(--ink-muted)">
                        {{ st.group }}
                      </span>
                    </label>
                  } @empty {
                    <div style="font-size: 0.8rem; color: var(--ink-muted)">No students loaded.</div>
                  }
                </div>
              </div>

              <div style="display: flex; gap: 0.55rem; justify-content: flex-end; margin-top: 1rem">
                <button type="button" class="btn" (click)="rosterSubject.set(null)">Cancel</button>
                <button type="submit" class="btn btn-primary">Save Roster</button>
              </div>
            </form>
          </div>
        </div>
      }

      <app-confirm-modal
        [open]="deletingSubject() !== null"
        title="Delete Subject?"
        [description]="deleteDescription()"
        confirmLabel="Delete Subject"
        [busy]="deleting()"
        (confirmed)="confirmDelete()"
        (cancelled)="deletingSubject.set(null)"
      />
    </section>
  `,
  styles: [
    `
      .subjects-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
        gap: 1rem;
      }

      .subject-card {
        background: var(--bg-surface);
        border: 1px solid var(--border-light);
        border-radius: var(--radius-lg);
        padding: 1.2rem;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }

      .subject-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      .teacher-box {
        background: var(--teacher-bg-soft);
        border: 1px solid var(--teacher-border-soft);
        border-radius: var(--radius-sm);
        padding: 0.6rem 0.8rem;
        margin: 0.85rem 0;
      }

      .roster-meta {
        display: flex;
        gap: 0.4rem;
        flex-wrap: wrap;
        margin-top: 0.45rem;
      }

      .subject-actions {
        display: flex;
        gap: 0.5rem;
        margin-top: 1rem;
        padding-top: 0.85rem;
        border-top: 1px solid var(--border-light);
      }

      .checklist-box {
        max-height: 145px;
        overflow-y: auto;
        border: 1px solid var(--border-light);
        border-radius: var(--radius-sm);
        background: var(--bg-page);
        padding: 0.4rem 0.65rem;
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
      }

      .check-row {
        display: flex !important;
        align-items: center;
        gap: 0.5rem;
        margin-bottom: 0 !important;
        font-weight: 500 !important;
        cursor: pointer;
      }
    `,
  ],
})
export class SubjectsPageComponent {
  readonly store = inject(AdminStoreService);
  private readonly toast = inject(ToastService);

  readonly searchQuery = signal('');
  readonly createModalOpen = signal(false);
  readonly rosterSubject = signal<Subject | null>(null);
  readonly deletingSubject = signal<Subject | null>(null);
  readonly submitting = signal(false);
  readonly deleting = signal(false);

  createForm = {
    code: '',
    title: '',
    department: 'Faculty of Computer Science',
    semester: 'Fall Semester • Mon/Wed 12:00',
    credits: '5 ECTS',
    leadTeacherId: '',
    description: '',
  };

  rosterForm = {
    code: '',
    title: '',
    semester: '',
    leadTeacherId: '',
  };
  rosterCoTeachers = new Set<string>();
  rosterStudents = new Set<string>();

  readonly filteredSubjects = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.store.subjects();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q)
    );
  });

  readonly deleteDescription = computed(() => {
    const s = this.deletingSubject();
    return s ? `Delete subject "${s.code}: ${s.title}"?` : '';
  });

  leadTeacherName(teacherId: string | null): string {
    return this.store.findTeacher(teacherId)?.name ?? 'Unassigned Instructor';
  }

  coTeacherNames(ids: string[]): string {
    return ids.map((id) => this.store.findTeacher(id)?.name ?? id).join(', ');
  }

  notesForSubject(subjectId: string) {
    return this.store.notes().filter((n) => n.subjectId === subjectId);
  }

  openCreateModal(): void {
    this.createForm = {
      code: '',
      title: '',
      department: 'Faculty of Computer Science',
      semester: 'Fall Semester • Tue/Thu 12:00',
      credits: '5 ECTS',
      leadTeacherId: this.store.teachers()[0]?.id ?? '',
      description: '',
    };
    this.createModalOpen.set(true);
  }

  onCreateBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.submitting()) {
      this.createModalOpen.set(false);
    }
  }

  onRosterBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.rosterSubject.set(null);
    }
  }

  async submitCreate(): Promise<void> {
    if (!this.createForm.title.trim() || this.submitting()) return;
    this.submitting.set(true);
    try {
      await this.store.createSubject({
        ...this.createForm,
        leadTeacherId: this.createForm.leadTeacherId || null,
      });
      this.createModalOpen.set(false);
    } catch (err) {
      this.toast.show(err instanceof Error ? err.message : 'Failed to create subject.', 'error');
    } finally {
      this.submitting.set(false);
    }
  }

  openRosterModal(sub: Subject): void {
    this.rosterSubject.set(sub);
    this.rosterForm = {
      code: sub.code,
      title: sub.title,
      semester: sub.semester,
      leadTeacherId: sub.leadTeacherId ?? '',
    };
    this.rosterCoTeachers = new Set(sub.coTeacherIds);
    this.rosterStudents = new Set(sub.studentIds);
  }

  toggleSetMember(target: Set<string>, id: string): void {
    if (target.has(id)) {
      target.delete(id);
    } else {
      target.add(id);
    }
  }

  saveRosterChanges(): void {
    const sub = this.rosterSubject();
    if (!sub) return;
    const leadId = this.rosterForm.leadTeacherId || null;
    if (leadId) {
      this.rosterCoTeachers.delete(leadId);
    }
    this.store.updateSubjectRoster(sub.id, {
      code: this.rosterForm.code.trim(),
      title: this.rosterForm.title.trim(),
      semester: this.rosterForm.semester.trim(),
      leadTeacherId: leadId,
      coTeacherIds: Array.from(this.rosterCoTeachers),
      studentIds: Array.from(this.rosterStudents),
    });
    this.rosterSubject.set(null);
  }

  async confirmDelete(): Promise<void> {
    const sub = this.deletingSubject();
    if (!sub || this.deleting()) return;
    this.deleting.set(true);
    try {
      await this.store.deleteSubject(sub);
      this.deletingSubject.set(null);
    } catch (err) {
      this.toast.show(err instanceof Error ? err.message : 'Failed to delete subject.', 'error');
    } finally {
      this.deleting.set(false);
    }
  }
}
