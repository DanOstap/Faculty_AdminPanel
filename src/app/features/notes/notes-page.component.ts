import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LectureNote } from '../../core/models/faculty.models';
import { AdminStoreService } from '../../core/services/admin-store.service';
import { FacultyApiService } from '../../core/services/faculty-api.service';
import { ToastService } from '../../core/services/toast.service';
import { getTodayISO } from '../../core/utils/api-mappers';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal.component';

@Component({
  selector: 'app-notes-page',
  standalone: true,
  imports: [FormsModule, ConfirmModalComponent],
  template: `
    <section>
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Content &amp; Moderation &bull; /Notes</div>
          <h2>Lecture Notes ({{ visibleNotes().length }})</h2>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" (click)="openPublishModal()">
            + Publish Note
          </button>
        </div>
      </div>

      <div class="toolbar">
        <div style="display: flex; gap: 0.45rem; flex-wrap: wrap; align-items: center">
          <input
            type="search"
            class="form-control"
            style="width: 230px"
            placeholder="Search title or content..."
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
          />

          <select
            class="form-control"
            style="width: 200px"
            aria-label="Filter by subject"
            [ngModel]="subjectFilter()"
            (ngModelChange)="subjectFilter.set($event)"
          >
            <option value="ALL">All Subjects</option>
            @for (sub of store.subjects(); track sub.id) {
              <option [value]="sub.id">{{ sub.code }} · {{ sub.title }}</option>
            }
          </select>

          <div class="date-box">
            <label for="note-date-filter" class="date-label">Date</label>
            <input
              id="note-date-filter"
              type="date"
              class="form-control"
              style="width: auto; padding: 0.32rem 0.5rem; font-size: 0.8rem"
              [ngModel]="dateFilter()"
              (ngModelChange)="onDateFilterChange($event)"
            />
            @if (dateFilter()) {
              <button type="button" class="btn btn-xs" (click)="clearDateFilter()">Clear</button>
            }
          </div>
        </div>

        <span class="legend-badge neutral">
          {{ apiDateNotes() !== null ? 'Filtered via /Notes/by-date' : 'Synced & local' }}
        </span>
      </div>

      @if (loadingByDate()) {
        <div class="empty-state">
          <div class="empty-state-title">Querying /Notes/by-date/{{ dateFilter() }}...</div>
        </div>
      } @else if (visibleNotes().length === 0) {
        <div class="empty-state">
          <div class="empty-state-title">No lecture notes found</div>
          <p class="empty-state-desc">
            Clear your active filters or publish a new lecture note.
          </p>
        </div>
      } @else {
        <div class="table-card">
          <div class="table-scroll">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Code / Date</th>
                  <th>Title &amp; Summary</th>
                  <th>Author</th>
                  <th>Subject</th>
                  <th>Comments</th>
                  <th>Source</th>
                  <th style="text-align: right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (note of visibleNotes(); track note.id) {
                  <tr>
                    <td>
                      <div style="display: flex; flex-direction: column; gap: 0.2rem; align-items: flex-start">
                        <span class="code-chip">{{ note.code }}</span>
                        <span class="mono" style="font-size: 0.72rem; color: var(--ink-muted)">
                          {{ note.isoDate }}
                        </span>
                      </div>
                    </td>
                    <td style="max-width: 350px">
                      <div style="font-weight: 600">{{ note.title }}</div>
                      <div style="font-size: 0.77rem; color: var(--ink-muted); margin-top: 0.15rem">
                        {{ note.summary }}
                      </div>
                    </td>
                    <td>
                      <span class="legend-badge red">
                        {{ resolveAuthor(note.authorId, note.teacherApiId) }}
                      </span>
                    </td>
                    <td>
                      <span class="code-chip subtle">{{ resolveSubjectCode(note.subjectId) }}</span>
                    </td>
                    <td>
                      <span class="legend-badge green tabular">{{ note.comments.length }}</span>
                    </td>
                    <td>
                      <span
                        class="legend-badge"
                        [class.green]="note.source === 'api'"
                        [class.neutral]="note.source !== 'api'"
                      >
                        {{ note.source === 'api' ? 'API' : 'Demo' }}
                      </span>
                    </td>
                    <td style="text-align: right">
                      <div style="display: inline-flex; gap: 0.35rem">
                        <button
                          type="button"
                          class="btn btn-xs"
                          (click)="inspectingNote.set(note)"
                        >
                          Read
                        </button>
                        <button
                          type="button"
                          class="btn btn-xs btn-outline-red"
                          (click)="deletingNote.set(note)"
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

      @if (publishModalOpen()) {
        <div class="modal-backdrop" (click)="onPublishBackdrop($event)">
          <div class="modal-card" role="dialog" aria-modal="true">
            <span class="legend-badge blue" style="margin-bottom: 0.55rem">Publish /Notes</span>
            <h3 style="font-size: 1.15rem; font-weight: 600; margin-bottom: 1rem">
              New Lecture Note
            </h3>

            @if (publishError()) {
              <div class="alert-banner alert-error" role="alert">{{ publishError() }}</div>
            }

            <form (ngSubmit)="submitPublish()">
              <div class="form-grid-3">
                <div class="form-group">
                  <label for="n-cat">Type</label>
                  <select id="n-cat" name="category" class="form-control" [(ngModel)]="form.category">
                    <option value="Lecture Note">Lecture Note</option>
                    <option value="Lab Note">Lab Note</option>
                    <option value="Study Note / Code">Study Note / Code</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="n-date">Date (Note_Create_Date)</label>
                  <input
                    id="n-date"
                    name="isoDate"
                    type="date"
                    class="form-control"
                    [(ngModel)]="form.isoDate"
                    required
                  />
                </div>
                <div class="form-group">
                  <label for="n-read">Read Time</label>
                  <input
                    id="n-read"
                    name="readTime"
                    type="text"
                    class="form-control"
                    [(ngModel)]="form.readTime"
                  />
                </div>
              </div>

              <div class="form-grid-2">
                <div class="form-group">
                  <label for="n-teacher">Author Teacher</label>
                  <select
                    id="n-teacher"
                    name="teacherId"
                    class="form-control"
                    [(ngModel)]="form.teacherId"
                    required
                  >
                    @for (t of store.teachers(); track t.id) {
                      <option [value]="t.id">{{ t.name }} (#{{ t.apiId ?? 'local' }})</option>
                    }
                  </select>
                </div>
                <div class="form-group">
                  <label for="n-subject">Subject (Optional)</label>
                  <select
                    id="n-subject"
                    name="subjectId"
                    class="form-control"
                    [(ngModel)]="form.subjectId"
                  >
                    <option value="">-- General --</option>
                    @for (sub of store.subjects(); track sub.id) {
                      <option [value]="sub.id">{{ sub.code }} · {{ sub.title }}</option>
                    }
                  </select>
                </div>
              </div>

              <div class="form-group">
                <label for="n-title">Title (Note_Title)</label>
                <input
                  id="n-title"
                  name="title"
                  type="text"
                  class="form-control"
                  [(ngModel)]="form.title"
                  placeholder="e.g. Lecture 04: Red-Black Trees"
                  required
                />
              </div>

              <div class="form-group">
                <label for="n-summary">Summary</label>
                <input
                  id="n-summary"
                  name="summary"
                  type="text"
                  class="form-control"
                  [(ngModel)]="form.summary"
                  placeholder="1-2 sentence overview..."
                />
              </div>

              <div class="form-group">
                <label for="n-content">Content (Note_Content)</label>
                <textarea
                  id="n-content"
                  name="content"
                  rows="4"
                  class="form-control"
                  [(ngModel)]="form.content"
                  required
                ></textarea>
              </div>

              <div class="form-group">
                <label for="n-code">Code Snippet (Optional)</label>
                <textarea
                  id="n-code"
                  name="codeSnippet"
                  rows="2"
                  class="form-control mono"
                  [(ngModel)]="form.codeSnippet"
                  placeholder="// Optional code block"
                ></textarea>
              </div>

              <div style="display: flex; gap: 0.55rem; justify-content: flex-end">
                <button type="button" class="btn" (click)="publishModalOpen.set(false)">
                  Cancel
                </button>
                <button type="submit" class="btn btn-primary" [disabled]="submitting()">
                  {{ submitting() ? 'Publishing...' : 'Publish Note' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      @if (liveInspectingNote(); as note) {
        <div class="drawer-backdrop" (click)="onDrawerBackdrop($event)">
          <aside class="drawer-panel" aria-label="Note reader and comment moderation">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem">
              <div>
                <div style="display: flex; gap: 0.4rem; align-items: center; flex-wrap: wrap">
                  <span class="legend-badge green">{{ note.category }}</span>
                  <span class="code-chip">{{ note.code }}</span>
                </div>
                <h3 style="font-size: 1.14rem; font-weight: 600; margin-top: 0.45rem">
                  {{ note.title }}
                </h3>
                <div style="font-size: 0.78rem; color: var(--teacher-accent-dark); font-weight: 500">
                  {{ resolveAuthor(note.authorId, note.teacherApiId) }} &bull;
                  {{ note.displayDate }} &bull; {{ note.readTime }}
                </div>
              </div>
              <button type="button" class="btn btn-xs" (click)="inspectingNote.set(null)">
                Close
              </button>
            </div>

            @if (note.summary) {
              <div
                style="
                  padding: 0.7rem 0.9rem;
                  background: var(--bg-page);
                  border-left: 2px solid var(--primary-accent);
                  border-radius: var(--radius-sm);
                  font-size: 0.85rem;
                  color: var(--ink-secondary);
                "
              >
                {{ note.summary }}
              </div>
            }

            <div style="white-space: pre-line; font-size: 0.88rem; line-height: 1.65">
              {{ note.content }}
            </div>

            @if (note.codeSnippet) {
              <pre class="material-pre"><code>{{ note.codeSnippet }}</code></pre>
            }

            <div style="border-top: 1px solid var(--border-light); padding-top: 0.95rem">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.65rem">
                <h4 style="font-size: 0.86rem; font-weight: 600">
                  Student Comments ({{ note.comments.length }})
                </h4>
                <span class="legend-badge green">Moderation</span>
              </div>

              @for (c of note.comments; track c.id) {
                <div
                  style="
                    background: var(--bg-page);
                    border: 1px solid var(--border-light);
                    border-radius: var(--radius-md);
                    padding: 0.7rem 0.85rem;
                    margin-bottom: 0.55rem;
                  "
                >
                  <div style="display: flex; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.25rem">
                    <span style="font-weight: 600; font-size: 0.81rem">
                      {{ c.authorName }}
                      <span style="color: var(--student-accent-dark); font-weight: 500">
                        &bull; {{ c.group }}
                      </span>
                    </span>
                    <button
                      type="button"
                      class="btn-link-danger"
                      (click)="store.deleteComment(note, c.id)"
                    >
                      Remove
                    </button>
                  </div>
                  <div style="font-size: 0.84rem; color: var(--ink-primary)">{{ c.text }}</div>
                </div>
              } @empty {
                <div style="font-size: 0.82rem; color: var(--ink-muted)">
                  No student comments on this note.
                </div>
              }
            </div>
          </aside>
        </div>
      }

      <app-confirm-modal
        [open]="deletingNote() !== null"
        title="Delete Lecture Note?"
        [description]="deleteDescription()"
        confirmLabel="Delete Note"
        [busy]="deleting()"
        (confirmed)="confirmDelete()"
        (cancelled)="deletingNote.set(null)"
      />
    </section>
  `,
  styles: [
    `
      .date-box {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        background: var(--bg-surface);
        border: 1px solid var(--border-light);
        border-radius: var(--radius-sm);
        padding: 0.2rem 0.45rem;
      }

      .date-label {
        font-size: 0.74rem;
        font-weight: 500;
        color: var(--ink-muted);
      }
    `,
  ],
})
export class NotesPageComponent {
  readonly store = inject(AdminStoreService);
  private readonly api = inject(FacultyApiService);
  private readonly toast = inject(ToastService);

  readonly searchQuery = signal('');
  readonly subjectFilter = signal('ALL');
  readonly dateFilter = signal('');
  readonly apiDateNotes = signal<LectureNote[] | null>(null);
  readonly loadingByDate = signal(false);

  readonly publishModalOpen = signal(false);
  readonly publishError = signal('');
  readonly submitting = signal(false);

  readonly inspectingNote = signal<LectureNote | null>(null);
  readonly deletingNote = signal<LectureNote | null>(null);
  readonly deleting = signal(false);

  form = {
    category: 'Lecture Note',
    isoDate: getTodayISO(),
    readTime: '15 min',
    teacherId: '',
    subjectId: '',
    title: '',
    summary: '',
    content: '',
    codeSnippet: '',
  };

  readonly liveInspectingNote = computed(() => {
    const selected = this.inspectingNote();
    if (!selected) return null;
    return this.store.notes().find((n) => n.id === selected.id) ?? selected;
  });

  readonly visibleNotes = computed(() => {
    const base = this.apiDateNotes() ?? this.store.notes();
    const sub = this.subjectFilter();
    const date = this.dateFilter();
    const q = this.searchQuery().trim().toLowerCase();

    return base.filter((n) => {
      if (sub !== 'ALL' && n.subjectId !== sub) return false;
      if (this.apiDateNotes() === null && date && n.isoDate !== date) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.summary.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.code.toLowerCase().includes(q)
      );
    });
  });

  readonly deleteDescription = computed(() => {
    const n = this.deletingNote();
    return n ? `Permanently delete lecture note "${n.title}"?` : '';
  });

  resolveAuthor(authorId: string | null, teacherApiId: number | null): string {
    return this.store.findTeacher(authorId, teacherApiId)?.name ?? 'Faculty Instructor';
  }

  resolveSubjectCode(subjectId: string | null): string {
    if (!subjectId) return 'GENERAL';
    return this.store.subjects().find((s) => s.id === subjectId)?.code ?? subjectId;
  }

  async onDateFilterChange(isoDate: string): Promise<void> {
    this.dateFilter.set(isoDate);
    if (!isoDate || this.store.backendState() === 'demo') {
      this.apiDateNotes.set(null);
      return;
    }

    this.loadingByDate.set(true);
    try {
      const notes = await this.api.getNotesByDate(isoDate);
      this.apiDateNotes.set(notes);
    } catch {
      this.apiDateNotes.set(null);
    } finally {
      this.loadingByDate.set(false);
    }
  }

  clearDateFilter(): void {
    this.dateFilter.set('');
    this.apiDateNotes.set(null);
  }

  openPublishModal(): void {
    this.publishError.set('');
    this.form = {
      category: 'Lecture Note',
      isoDate: getTodayISO(),
      readTime: '15 min',
      teacherId: this.store.teachers()[0]?.id ?? '',
      subjectId: this.store.subjects()[0]?.id ?? '',
      title: '',
      summary: '',
      content: '',
      codeSnippet: '',
    };
    this.publishModalOpen.set(true);
  }

  onPublishBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.submitting()) {
      this.publishModalOpen.set(false);
    }
  }

  onDrawerBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.inspectingNote.set(null);
    }
  }

  async submitPublish(): Promise<void> {
    if (this.submitting()) return;
    this.publishError.set('');

    if (!this.form.teacherId) {
      this.publishError.set('Please select an author teacher.');
      return;
    }
    if (!this.form.title.trim() || !this.form.content.trim()) {
      this.publishError.set('Title and content are required.');
      return;
    }

    this.submitting.set(true);
    try {
      await this.store.createNote({
        ...this.form,
        subjectId: this.form.subjectId || null,
      });
      this.publishModalOpen.set(false);
    } catch (err) {
      this.publishError.set(err instanceof Error ? err.message : 'Failed to publish note.');
    } finally {
      this.submitting.set(false);
    }
  }

  async confirmDelete(): Promise<void> {
    const target = this.deletingNote();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    try {
      await this.store.deleteNote(target);
      this.deletingNote.set(null);
      if (this.inspectingNote()?.id === target.id) {
        this.inspectingNote.set(null);
      }
    } catch (err) {
      this.toast.show(err instanceof Error ? err.message : 'Failed to delete note.', 'error');
    } finally {
      this.deleting.set(false);
    }
  }
}
