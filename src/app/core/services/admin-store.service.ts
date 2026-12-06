import { Injectable, computed, inject, signal } from '@angular/core';
import {
  DEMO_NOTES,
  DEMO_STUDENTS,
  DEMO_SUBJECTS,
  DEMO_TEACHERS,
  WARP_ENDPOINT_CATALOG,
} from '../data/demo-seed.data';
import {
  BackendConnectionState,
  CreateNoteInput,
  CreateStudentInput,
  CreateSubjectInput,
  CreateTeacherInput,
  EndpointContractItem,
  LectureNote,
  ModePreference,
  Student,
  Subject,
  Teacher,
  UpdateStudentInput,
  UpdateTeacherInput,
} from '../models/faculty.models';
import { formatDisplayDate, getTodayISO } from '../utils/api-mappers';
import { ApiRequestError, FacultyApiService } from './faculty-api.service';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class AdminStoreService {
  private readonly api = inject(FacultyApiService);
  private readonly toast = inject(ToastService);

  readonly teachers = signal<Teacher[]>(structuredClone(DEMO_TEACHERS));
  readonly students = signal<Student[]>(structuredClone(DEMO_STUDENTS));
  readonly subjects = signal<Subject[]>(structuredClone(DEMO_SUBJECTS));
  readonly notes = signal<LectureNote[]>(structuredClone(DEMO_NOTES));

  readonly endpointCatalog = signal<EndpointContractItem[]>(
    structuredClone(WARP_ENDPOINT_CATALOG)
  );

  readonly modePreference = signal<ModePreference>('auto');
  readonly backendState = signal<BackendConnectionState>('demo');
  readonly isSyncing = signal<boolean>(false);
  readonly isProbing = signal<boolean>(false);
  readonly lastSyncAt = signal<string | null>(null);
  readonly syncNotice = signal<string>(
    'Initializing connection check to WARP_Project (/api)...'
  );
  readonly subjectsApiAvailable = signal<boolean>(false);
  readonly reportSummary = signal<{
    reportNumber: string;
    totalTeachers: number;
    totalStudents: number;
    totalArticles: number;
    totalStudentsViewed: number;
  } | null>(null);

  // Derived Admin Dashboard Metrics
  readonly totalTeachers = computed(() => this.teachers().length);
  readonly totalStudents = computed(() => this.students().length);
  readonly totalSubjects = computed(() => this.subjects().length);
  readonly totalNotes = computed(() => this.notes().length);
  readonly totalComments = computed(() =>
    this.notes().reduce((acc, note) => acc + note.comments.length, 0)
  );
  readonly totalEnrollments = computed(() =>
    this.subjects().reduce((acc, sub) => acc + sub.studentIds.length, 0)
  );

  readonly studentGroupDistribution = computed(() => {
    const counts = new Map<string, number>();
    for (const student of this.students()) {
      const label = student.group || 'Unassigned Group';
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([group, count]) => ({ group, count }))
      .sort((a, b) => b.count - a.count);
  });

  readonly subjectStats = computed(() =>
    this.subjects().map((sub) => {
      const noteCount = this.notes().filter((n) => n.subjectId === sub.id).length;
      const leadTeacher = this.findTeacher(sub.leadTeacherId) ?? null;
      return {
        subject: sub,
        noteCount,
        studentCount: sub.studentIds.length,
        leadTeacher,
      };
    })
  );

  findTeacher(id: string | null, apiId?: number | null): Teacher | null {
    const list = this.teachers();
    if (id) {
      const exact = list.find((t) => t.id === id);
      if (exact) return exact;
    }
    if (apiId != null) {
      return list.find((t) => t.apiId === apiId) ?? null;
    }
    return null;
  }

  findStudent(id: string | null, apiId?: number | null): Student | null {
    const list = this.students();
    if (id) {
      const exact = list.find((s) => s.id === id);
      if (exact) return exact;
    }
    if (apiId != null) {
      return list.find((s) => s.apiId === apiId) ?? null;
    }
    return null;
  }

  private initialized = false;

  ensureInitialized(): void {
    if (this.initialized) return;
    this.initialized = true;
    void this.syncWithBackend(true);
  }

  setModePreference(mode: ModePreference): void {
    this.modePreference.set(mode);
    if (mode === 'demo') {
      this.loadDemoDataset('Switched to local Demo Mode (Faculty seed data).');
    } else {
      void this.syncWithBackend();
    }
  }

  loadDemoDataset(message = 'Loaded Faculty demo workspace dataset.'): void {
    this.teachers.set(structuredClone(DEMO_TEACHERS));
    this.students.set(structuredClone(DEMO_STUDENTS));
    this.subjects.set(structuredClone(DEMO_SUBJECTS));
    this.notes.set(structuredClone(DEMO_NOTES));
    this.backendState.set('demo');
    this.subjectsApiAvailable.set(false);
    this.syncNotice.set(message);
    this.lastSyncAt.set(new Date().toLocaleTimeString('en-GB', { hour12: false }));
  }

  async syncWithBackend(silent = false): Promise<void> {
    if (this.modePreference() === 'demo') {
      this.loadDemoDataset('Demo Mode is forced in settings.');
      return;
    }

    this.isSyncing.set(true);
    try {
      const [apiTeachers, apiStudents] = await Promise.all([
        this.api.getTeachers(),
        this.api.getStudents(),
      ]);

      const [notesResult, subjectsResult, commentsResult, reportResult] = await Promise.allSettled([
        this.api.getNotes(),
        this.api.getSubjects(),
        this.api.getComments(),
        this.api.getReportSummary(),
      ]);

      this.teachers.set(apiTeachers);
      this.students.set(apiStudents);

      const liveComments = commentsResult.status === 'fulfilled' ? commentsResult.value : [];

      if (notesResult.status === 'fulfilled') {
        const enrichedNotes = notesResult.value.map((note) => ({
          ...note,
          comments: liveComments.filter(
            (c) => note.teacherApiId != null && c.teacherApiId === note.teacherApiId
          ),
        }));
        this.notes.set(enrichedNotes);
      }

      if (reportResult.status === 'fulfilled') {
        this.reportSummary.set(reportResult.value);
      } else {
        this.reportSummary.set(null);
      }

      if (subjectsResult.status === 'fulfilled') {
        this.subjectsApiAvailable.set(true);
        this.subjects.set(subjectsResult.value);
        this.backendState.set('connected');
        this.syncNotice.set(
          'Connected to WARP_Project API: Teachers, Students, Notes, Comments, Reports, and Subjects are live.'
        );
      } else {
        this.subjectsApiAvailable.set(false);
        const teacherIds = apiTeachers.map((t) => t.id);
        const studentIds = apiStudents.map((s) => s.id);
        const mapTeacherId = (legacyId: string | null): string | null => {
          if (!legacyId) return null;
          const m = /^u-t(\d+)$/.exec(legacyId);
          if (m && teacherIds.includes(`teacher-${m[1]}`)) return `teacher-${m[1]}`;
          return teacherIds.includes(legacyId) ? legacyId : teacherIds[0] ?? null;
        };
        const mapStudentIds = (legacyList: string[]): string[] =>
          legacyList
            .map((id) => {
              const m = /^u-s(\d+)$/.exec(id);
              return m ? `student-${m[1]}` : id;
            })
            .filter((id) => studentIds.includes(id));

        const remappedSubjects = structuredClone(DEMO_SUBJECTS).map((sub) => {
          const lead = mapTeacherId(sub.leadTeacherId);
          return {
            ...sub,
            leadTeacherId: lead,
            coTeacherIds: sub.coTeacherIds
              .map((id) => mapTeacherId(id))
              .filter((id): id is string => Boolean(id) && id !== lead),
            studentIds: mapStudentIds(sub.studentIds),
          };
        });

        const knownSubjectIds = new Set(remappedSubjects.map((s) => s.id));
        for (const note of this.notes()) {
          if (note.subjectId && !knownSubjectIds.has(note.subjectId)) {
            knownSubjectIds.add(note.subjectId);
            const author = apiTeachers.find((t) => t.apiId === note.teacherApiId) ?? null;
            remappedSubjects.push({
              id: note.subjectId,
              apiId: note.subjectApiId,
              code: `CS-${400 + (note.subjectApiId ?? remappedSubjects.length)}`,
              title: author?.subjectName || `Academic Course #${note.subjectApiId ?? remappedSubjects.length + 1}`,
              department: author?.department || 'Faculty of Computer Science',
              semester: 'Fall Semester 2026',
              credits: '5 ECTS',
              leadTeacherId: author?.id ?? teacherIds[0] ?? null,
              coTeacherIds: [],
              studentIds: studentIds.slice(0, 4),
              description: 'Course linked from WARP_Project lecture notes.',
              source: 'demo',
            });
          }
        }

        this.subjects.set(remappedSubjects);
        this.backendState.set('partial');
        this.syncNotice.set(
          'Connected to WARP_Project (/Teachers, /Students, /Notes, /Comments, /Reports live). /Subjects controller is not implemented yet — showing linked local Subject catalog.'
        );
      }

      this.lastSyncAt.set(new Date().toLocaleTimeString('en-GB', { hour12: false }));
      if (!silent) {
        this.toast.show('Synchronized with WARP_Project API.', 'success');
      }
    } catch {
      this.loadDemoDataset(
        'WARP_Project backend is offline at /api — running in Demo Mode with Faculty seed data.'
      );
      if (!silent) {
        this.toast.show('Backend offline — switched to Demo Mode.', 'warn');
      }
    } finally {
      this.isSyncing.set(false);
    }
  }

  // ========================================================================
  // TEACHERS CRUD
  // ========================================================================
  async createTeacher(input: CreateTeacherInput): Promise<void> {
    const email = input.email.trim();
    const firstName = input.firstName.trim();
    const surname = input.surname.trim();
    const subjectName = input.subjectName.trim();

    if (this.backendState() !== 'demo') {
      const created = await this.api.createTeacher(email, input.password, firstName, surname);
      let finalTeacher = created;
      let putUnsupported = false;

      if ((firstName || surname || subjectName) && created.apiId != null) {
        try {
          finalTeacher = await this.api.updateTeacher(created.apiId, {
            firstName,
            surname,
            subjectName,
            email,
          });
        } catch (err) {
          if (err instanceof ApiRequestError && (err.status === 404 || err.status === 405)) {
            putUnsupported = true;
            const fullName = [firstName, surname].filter(Boolean).join(' ') || created.name;
            finalTeacher = {
              ...created,
              firstName,
              surname,
              name: fullName,
              subjectName,
              title: subjectName ? `Lecturer • ${subjectName}` : created.title,
              department: input.department?.trim() || subjectName || created.department,
              office: input.office?.trim() || created.office,
              bio: input.bio?.trim() || '',
            };
          } else {
            throw err;
          }
        }
      }

      this.teachers.update((list) => [finalTeacher, ...list]);
      if (putUnsupported) {
        this.toast.show(
          `Created ${finalTeacher.email} in WARP_Project! Note: PUT /Teachers/{id} returned 404/405, so profile fields are cached locally in this session.`,
          'warn',
          6000
        );
      } else {
        this.toast.show(`Created teacher ${finalTeacher.name} on server.`, 'success');
      }
      return;
    }

    const nextNum = this.teachers().length + 1;
    const newTeacher: Teacher = {
      id: `u-t-${Date.now()}`,
      apiId: nextNum + 10,
      code: `TCH-${String(nextNum).padStart(2, '0')}`,
      firstName,
      surname,
      name: [firstName, surname].filter(Boolean).join(' ') || email.split('@')[0],
      email,
      subjectName,
      title: subjectName ? `Lecturer • ${subjectName}` : 'Faculty Lecturer',
      department: input.department?.trim() || 'Faculty of Computer Science',
      office: input.office?.trim() || 'Room 301-MB',
      bio: input.bio?.trim() || 'Faculty member managed from Admin Panel.',
      joinedAt: String(new Date().getFullYear()),
      source: 'demo',
    };
    this.teachers.update((list) => [newTeacher, ...list]);
    this.toast.show(`Created demo teacher ${newTeacher.name}.`, 'success');
  }

  async updateTeacher(teacher: Teacher, input: UpdateTeacherInput): Promise<void> {
    const firstName = input.firstName.trim();
    const surname = input.surname.trim();
    const email = input.email.trim();
    const subjectName = input.subjectName.trim();
    const fullName = [firstName, surname].filter(Boolean).join(' ') || teacher.name;

    if (this.backendState() !== 'demo' && teacher.apiId != null) {
      try {
        const updated = await this.api.updateTeacher(teacher.apiId, {
          firstName,
          surname,
          subjectName,
          email,
          password: input.password,
        });
        this.teachers.update((list) => list.map((t) => (t.id === teacher.id ? updated : t)));
        this.toast.show(`Updated ${updated.name} on server.`, 'success');
        return;
      } catch (err) {
        if (err instanceof ApiRequestError && (err.status === 404 || err.status === 405)) {
          this.teachers.update((list) =>
            list.map((t) =>
              t.id === teacher.id
                ? {
                    ...t,
                    firstName,
                    surname,
                    name: fullName,
                    email,
                    subjectName,
                    title: subjectName ? `Lecturer • ${subjectName}` : t.title,
                    department: input.department?.trim() || t.department,
                    office: input.office?.trim() || t.office,
                    bio: input.bio?.trim() ?? t.bio,
                  }
                : t
            )
          );
          this.toast.show(
            `WARP_Project does not expose PUT /Teachers/${teacher.apiId} yet (HTTP ${err.status}). Applied changes locally for this session.`,
            'warn',
            6000
          );
          return;
        }
        throw err;
      }
    }

    this.teachers.update((list) =>
      list.map((t) =>
        t.id === teacher.id
          ? {
              ...t,
              firstName,
              surname,
              name: fullName,
              email,
              subjectName,
              title: subjectName ? `Lecturer • ${subjectName}` : t.title,
              department: input.department?.trim() || t.department,
              office: input.office?.trim() || t.office,
              bio: input.bio?.trim() ?? t.bio,
            }
          : t
      )
    );
    this.toast.show(`Updated ${fullName}.`, 'success');
  }

  async deleteTeacher(teacher: Teacher): Promise<void> {
    if (this.backendState() !== 'demo' && teacher.apiId != null) {
      await this.api.deleteTeacher(teacher.apiId);
    }
    this.teachers.update((list) => list.filter((t) => t.id !== teacher.id));
    this.subjects.update((subs) =>
      subs.map((s) => ({
        ...s,
        leadTeacherId: s.leadTeacherId === teacher.id ? null : s.leadTeacherId,
        coTeacherIds: s.coTeacherIds.filter((id) => id !== teacher.id),
      }))
    );
    this.toast.show(`Removed teacher ${teacher.name}.`, 'info');
  }

  // ========================================================================
  // STUDENTS CRUD
  // ========================================================================
  async createStudent(input: CreateStudentInput): Promise<void> {
    const email = input.email.trim();
    const firstName = input.firstName.trim();
    const surname = input.surname.trim();
    const group = input.group.trim() || 'Unassigned Group';

    if (this.backendState() !== 'demo') {
      const created = await this.api.createStudent(email, input.password);
      let finalStudent = created;
      let putUnsupported = false;

      if ((firstName || surname || input.group.trim()) && created.apiId != null) {
        try {
          finalStudent = await this.api.updateStudent(created.apiId, {
            firstName,
            surname,
            group,
            email,
          });
        } catch (err) {
          if (err instanceof ApiRequestError && (err.status === 404 || err.status === 405)) {
            putUnsupported = true;
            const fullName = [firstName, surname].filter(Boolean).join(' ') || created.name;
            finalStudent = {
              ...created,
              firstName,
              surname,
              name: fullName,
              group,
              department: input.department?.trim() || created.department,
              gpa: input.gpa?.trim() || created.gpa,
            };
          } else {
            throw err;
          }
        }
      }

      this.students.update((list) => [finalStudent, ...list]);
      if (putUnsupported) {
        this.toast.show(
          `Created ${finalStudent.email} in WARP_Project! Note: PUT /Students/{id} returned 404/405, so profile fields are cached locally.`,
          'warn',
          6000
        );
      } else {
        this.toast.show(`Created student ${finalStudent.name} on server.`, 'success');
      }
      return;
    }

    const nextNum = 100 + this.students().length + 1;
    const newStudent: Student = {
      id: `u-s-${Date.now()}`,
      apiId: nextNum,
      code: `STD-${nextNum}`,
      firstName,
      surname,
      name: [firstName, surname].filter(Boolean).join(' ') || email.split('@')[0],
      email,
      group,
      department: input.department?.trim() || 'Applied Mathematics & Computer Science',
      gpa: input.gpa?.trim() || '9.0 / 10',
      source: 'demo',
    };
    this.students.update((list) => [newStudent, ...list]);
    this.toast.show(`Created demo student ${newStudent.name}.`, 'success');
  }

  async updateStudent(student: Student, input: UpdateStudentInput): Promise<void> {
    const firstName = input.firstName.trim();
    const surname = input.surname.trim();
    const email = input.email.trim();
    const group = input.group.trim() || 'Unassigned Group';
    const fullName = [firstName, surname].filter(Boolean).join(' ') || student.name;

    if (this.backendState() !== 'demo' && student.apiId != null) {
      try {
        const updated = await this.api.updateStudent(student.apiId, {
          firstName,
          surname,
          group,
          email,
          password: input.password,
        });
        this.students.update((list) => list.map((s) => (s.id === student.id ? updated : s)));
        this.toast.show(`Updated ${updated.name} on server.`, 'success');
        return;
      } catch (err) {
        if (err instanceof ApiRequestError && (err.status === 404 || err.status === 405)) {
          this.students.update((list) =>
            list.map((s) =>
              s.id === student.id
                ? {
                    ...s,
                    firstName,
                    surname,
                    name: fullName,
                    email,
                    group,
                    department: input.department?.trim() || s.department,
                    gpa: input.gpa?.trim() || s.gpa,
                  }
                : s
            )
          );
          this.toast.show(
            `WARP_Project does not expose PUT /Students/${student.apiId} yet (HTTP ${err.status}). Applied changes locally for this session.`,
            'warn',
            6000
          );
          return;
        }
        throw err;
      }
    }

    this.students.update((list) =>
      list.map((s) =>
        s.id === student.id
          ? {
              ...s,
              firstName,
              surname,
              name: fullName,
              email,
              group,
              department: input.department?.trim() || s.department,
              gpa: input.gpa?.trim() || s.gpa,
            }
          : s
      )
    );
    this.toast.show(`Updated ${fullName}.`, 'success');
  }

  async deleteStudent(student: Student): Promise<void> {
    if (this.backendState() !== 'demo' && student.apiId != null) {
      await this.api.deleteStudent(student.apiId);
    }
    this.students.update((list) => list.filter((s) => s.id !== student.id));
    this.subjects.update((subs) =>
      subs.map((sub) => ({
        ...sub,
        studentIds: sub.studentIds.filter((id) => id !== student.id),
      }))
    );
    this.toast.show(`Removed student ${student.name}.`, 'info');
  }

  async deleteStudentsBulk(selectedIds: string[]): Promise<void> {
    const targets = this.students().filter((s) => selectedIds.includes(s.id));
    for (const student of targets) {
      await this.deleteStudent(student);
    }
  }

  // ========================================================================
  // SUBJECTS & ENROLLMENTS
  // ========================================================================
  async createSubject(input: CreateSubjectInput): Promise<void> {
    const teacher = this.teachers().find((t) => t.id === input.leadTeacherId) ?? null;

    if (this.subjectsApiAvailable() && teacher?.apiId != null) {
      try {
        const created = await this.api.createSubject({
          title: input.title.trim(),
          teacherApiId: teacher.apiId,
          code: input.code.trim(),
          semester: input.semester.trim(),
          description: input.description.trim(),
        });
        this.subjects.update((list) => [created, ...list]);
        this.toast.show(`Created subject "${created.title}" on server.`, 'success');
        return;
      } catch {
        // Fall back locally if /Subjects isn't implemented
      }
    }

    const created: Subject = {
      id: `sub-${Date.now()}`,
      apiId: null,
      code: input.code.trim() || `CS-${400 + this.subjects().length}`,
      title: input.title.trim(),
      department: input.department.trim() || 'Faculty of Computer Science',
      semester: input.semester.trim() || 'Fall Semester',
      credits: input.credits.trim() || '5 ECTS',
      leadTeacherId: input.leadTeacherId,
      coTeacherIds: [],
      studentIds: [],
      description: input.description.trim(),
      source: 'demo',
    };
    this.subjects.update((list) => [created, ...list]);
    this.toast.show(
      this.subjectsApiAvailable()
        ? `Created subject "${created.title}".`
        : `Created subject "${created.title}" in local catalog (SubjectController not yet in WARP_Project).`,
      'success'
    );
  }

  updateSubjectRoster(
    subjectId: string,
    patch: Partial<Pick<Subject, 'code' | 'title' | 'semester' | 'credits' | 'department' | 'description' | 'leadTeacherId' | 'coTeacherIds' | 'studentIds'>>
  ): void {
    this.subjects.update((list) =>
      list.map((sub) => (sub.id === subjectId ? { ...sub, ...patch } : sub))
    );
    this.toast.show('Updated subject roster & metadata.', 'success');
  }

  async deleteSubject(subject: Subject): Promise<void> {
    if (this.subjectsApiAvailable() && subject.apiId != null) {
      await this.api.deleteSubject(subject.apiId);
    }
    this.subjects.update((list) => list.filter((s) => s.id !== subject.id));
    this.notes.update((list) =>
      list.map((n) => (n.subjectId === subject.id ? { ...n, subjectId: null, subjectApiId: null } : n))
    );
    this.toast.show(`Deleted subject ${subject.code}.`, 'info');
  }

  // ========================================================================
  // LECTURE NOTES & MODERATION
  // ========================================================================
  async createNote(input: CreateNoteInput): Promise<void> {
    const teacher = this.teachers().find((t) => t.id === input.teacherId) ?? null;
    const subject = input.subjectId
      ? this.subjects().find((s) => s.id === input.subjectId) ?? null
      : null;
    const isoDate = input.isoDate || getTodayISO();

    if (this.backendState() !== 'demo' && teacher?.apiId != null) {
      const subjectApiId =
        this.subjectsApiAvailable() && subject?.apiId != null ? subject.apiId : null;
      const created = await this.api.createNote({
        title: input.title.trim(),
        content: input.content.trim(),
        isoDate,
        teacherApiId: teacher.apiId,
        subjectApiId,
      });

      const enriched: LectureNote = {
        ...created,
        subjectId: subject ? subject.id : created.subjectId,
        category: input.category || created.category,
        readTime: input.readTime.trim() || created.readTime,
        summary: input.summary.trim() || created.summary,
        codeSnippet: input.codeSnippet.trim(),
      };
      this.notes.update((list) => [enriched, ...list]);
      this.toast.show(`Published "${enriched.title}" to WARP_Project.`, 'success');
      return;
    }

    const created: LectureNote = {
      id: `mat-${Date.now()}`,
      apiId: null,
      subjectId: subject?.id ?? null,
      subjectApiId: subject?.apiId ?? null,
      teacherApiId: teacher?.apiId ?? null,
      authorId: teacher?.id ?? null,
      category: input.category || 'Lecture Note',
      code: `NOTE-${String(this.notes().length + 1).padStart(2, '0')}`,
      title: input.title.trim(),
      summary: input.summary.trim() || input.content.trim().slice(0, 140),
      content: input.content.trim(),
      codeSnippet: input.codeSnippet.trim(),
      isoDate,
      displayDate: formatDisplayDate(isoDate),
      readTime: input.readTime.trim() || '15 min',
      verified: true,
      comments: [],
      source: 'demo',
    };
    this.notes.update((list) => [created, ...list]);
    this.toast.show(`Published "${created.title}".`, 'success');
  }

  async deleteNote(note: LectureNote): Promise<void> {
    if (this.backendState() !== 'demo' && note.apiId != null) {
      await this.api.deleteNote(note.apiId);
    }
    this.notes.update((list) => list.filter((n) => n.id !== note.id));
    this.toast.show(`Deleted note "${note.title}".`, 'info');
  }

  async deleteComment(note: LectureNote, commentId: string): Promise<void> {
    this.notes.update((list) =>
      list.map((n) =>
        n.id === note.id
          ? { ...n, comments: n.comments.filter((c) => c.id !== commentId) }
          : n
      )
    );
    this.toast.show('Removed comment from view.', 'info');
  }

  // ========================================================================
  // ENDPOINT CONTRACT PROBING (DIAGNOSTICS)
  // ========================================================================
  async probeEndpoints(): Promise<void> {
    this.isProbing.set(true);
    try {
      const items = this.endpointCatalog();
      const updated = await Promise.all(
        items.map(async (item): Promise<EndpointContractItem> => {
          if (!item.probePath) {
            return item;
          }
          const checkedAt = new Date().toLocaleTimeString('en-GB', { hour12: false });
          try {
            const res = await this.api.rawRequest<unknown>('GET', item.probePath);
            return {
              ...item,
              lastStatus: res.status,
              lastCheckedAt: checkedAt,
              lastLatencyMs: res.durationMs,
              lastNote: `Live (${res.status} OK)`,
            };
          } catch (err) {
            if (err instanceof ApiRequestError) {
              return {
                ...item,
                lastStatus: err.status,
                lastCheckedAt: checkedAt,
                lastLatencyMs: null,
                lastNote:
                  err.status === 0
                    ? 'Backend unreachable'
                    : `HTTP ${err.status} (${err.message})`,
              };
            }
            return item;
          }
        })
      );
      this.endpointCatalog.set(updated);
      this.toast.show('Completed endpoint health probe.', 'info');
    } finally {
      this.isProbing.set(false);
    }
  }
}
