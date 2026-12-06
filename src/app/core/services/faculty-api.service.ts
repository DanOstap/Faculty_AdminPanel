import { HttpClient, HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import {
  ApiAuditEntry,
  FacultyReportSummary,
  LectureNote,
  NoteComment,
  Student,
  Subject,
  Teacher,
} from '../models/faculty.models';
import {
  mapCommentFromApi,
  mapNoteFromApi,
  mapStudentFromApi,
  mapSubjectFromApi,
  mapTeacherFromApi,
} from '../utils/api-mappers';

const API_BASE_STORAGE_KEY = 'faculty_admin_api_base';
const REQUEST_TIMEOUT_MS = 4500;

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly payload: unknown = null
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

@Injectable({ providedIn: 'root' })
export class FacultyApiService {
  private readonly http = inject(HttpClient);

  readonly apiBase = signal<string>(this.loadApiBase());
  readonly auditLogs = signal<ApiAuditEntry[]>([]);

  private loadApiBase(): string {
    try {
      return (localStorage.getItem(API_BASE_STORAGE_KEY) || '/api').replace(/\/+$/, '') || '/api';
    } catch {
      return '/api';
    }
  }

  setApiBase(nextBase: string): void {
    const normalized = nextBase.trim().replace(/\/+$/, '') || '/api';
    this.apiBase.set(normalized);
    try {
      localStorage.setItem(API_BASE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage failures
    }
  }

  clearAuditLogs(): void {
    this.auditLogs.set([]);
  }

  private recordAudit(entry: Omit<ApiAuditEntry, 'id' | 'timestamp'>): void {
    const item: ApiAuditEntry = {
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
    };
    this.auditLogs.update((logs) => [item, ...logs].slice(0, 60));
  }

  async rawRequest<T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    body?: unknown
  ): Promise<{ status: number; data: T; durationMs: number }> {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const url = `${this.apiBase()}${cleanPath}`;
    const start = performance.now();

    try {
      const obs = this.http
        .request<T>(method, url, {
          body,
          observe: 'response',
          headers: { Accept: 'application/json' },
        })
        .pipe(timeout(REQUEST_TIMEOUT_MS));

      const response: HttpResponse<T> = await firstValueFrom(obs);
      const durationMs = Math.round(performance.now() - start);
      this.recordAudit({
        method,
        path: cleanPath,
        status: response.status,
        ok: true,
        durationMs,
        detail: `${response.status} OK`,
      });
      return {
        status: response.status,
        data: response.body as T,
        durationMs,
      };
    } catch (err) {
      const durationMs = Math.round(performance.now() - start);
      if (err instanceof HttpErrorResponse) {
        const message = this.extractHttpErrorMessage(err);
        this.recordAudit({
          method,
          path: cleanPath,
          status: err.status,
          ok: false,
          durationMs,
          detail: message,
        });
        throw new ApiRequestError(err.status, message, err.error);
      }

      const timeoutMsg = 'Backend request timed out or WARP_Project is offline.';
      this.recordAudit({
        method,
        path: cleanPath,
        status: 0,
        ok: false,
        durationMs,
        detail: timeoutMsg,
      });
      throw new ApiRequestError(0, timeoutMsg);
    }
  }

  private extractHttpErrorMessage(err: HttpErrorResponse): string {
    if (err.status === 0) {
      return 'Unable to reach WARP_Project backend through dev proxy.';
    }
    if (err.error && typeof err.error === 'object') {
      const payload = err.error as Record<string, unknown>;
      const msg = payload['message'] ?? payload['error'] ?? payload['title'];
      if (typeof msg === 'string' && msg.trim()) {
        return msg;
      }
    }
    if (typeof err.error === 'string' && err.error.trim()) {
      return err.error.slice(0, 180);
    }
    return `HTTP ${err.status} ${err.statusText || 'Error'}`.trim();
  }

  // ========================================================================
  // TEACHERS (/Teachers)
  // ========================================================================
  async getTeachers(): Promise<Teacher[]> {
    const { data } = await this.rawRequest<unknown[]>('GET', '/Teachers');
    return Array.isArray(data) ? data.map(mapTeacherFromApi) : [];
  }

  async searchTeachers(target: string): Promise<Teacher[]> {
    const { data } = await this.rawRequest<unknown[]>(
      'GET',
      `/Teachers/search/${encodeURIComponent(target)}`
    );
    return Array.isArray(data) ? data.map(mapTeacherFromApi) : [];
  }

  async createTeacher(
    email: string,
    password: string,
    firstName = '',
    surname = ''
  ): Promise<Teacher> {
    const fallbackName = email.split('@')[0] || 'Faculty';
    const { data } = await this.rawRequest<unknown>('POST', '/Teachers', {
      Teacher_Email: email,
      Teacher_Name: firstName.trim() || fallbackName,
      Teacher_SubName: surname.trim() || 'Instructor',
      Teacher_Password: password,
    });
    return mapTeacherFromApi(data);
  }

  async updateTeacher(
    id: number,
    payload: {
      firstName: string;
      surname: string;
      subjectName: string;
      email: string;
      password?: string;
    }
  ): Promise<Teacher> {
    const { data } = await this.rawRequest<unknown>('PUT', `/Teachers/${id}`, {
      Teacher_Id: id,
      Teacher_Name: payload.firstName,
      Teacher_Surname: payload.surname,
      Teacher_Subject_Name: payload.subjectName,
      Teacher_Email: payload.email,
      Teacher_Password: payload.password ?? '',
    });
    return mapTeacherFromApi(data);
  }

  async deleteTeacher(id: number): Promise<void> {
    await this.rawRequest('DELETE', `/Teachers/${id}`);
  }

  // ========================================================================
  // STUDENTS (/Students)
  // ========================================================================
  async getStudents(): Promise<Student[]> {
    const { data } = await this.rawRequest<unknown[]>('GET', '/Students');
    return Array.isArray(data) ? data.map(mapStudentFromApi) : [];
  }

  async searchStudents(target: string): Promise<Student[]> {
    const { data } = await this.rawRequest<unknown[]>(
      'GET',
      `/Students/search/${encodeURIComponent(target)}`
    );
    return Array.isArray(data) ? data.map(mapStudentFromApi) : [];
  }

  async createStudent(email: string, password: string): Promise<Student> {
    const { data } = await this.rawRequest<unknown>('POST', '/Students', {
      Student_Email: email,
      Student_Password: password,
    });
    return mapStudentFromApi(data);
  }

  async updateStudent(
    id: number,
    payload: {
      firstName: string;
      surname: string;
      group: string;
      email: string;
      password?: string;
    }
  ): Promise<Student> {
    const { data } = await this.rawRequest<unknown>('PUT', `/Students/${id}`, {
      Student_Id: id,
      Student_Name: payload.firstName,
      Student_Surname: payload.surname,
      Student_Group_Id: payload.group,
      Student_Email: payload.email,
      Student_Password: payload.password ?? '',
    });
    return mapStudentFromApi(data);
  }

  async deleteStudent(id: number): Promise<void> {
    await this.rawRequest('DELETE', `/Students/${id}`);
  }

  // ========================================================================
  // NOTES (/Notes)
  // ========================================================================
  async getNotes(): Promise<LectureNote[]> {
    const { data } = await this.rawRequest<unknown[]>('GET', '/Notes');
    return Array.isArray(data) ? data.map(mapNoteFromApi) : [];
  }

  async getNotesByDate(isoDate: string): Promise<LectureNote[]> {
    const { data } = await this.rawRequest<unknown[]>(
      'GET',
      `/Notes/by-date/${encodeURIComponent(isoDate)}`
    );
    return Array.isArray(data) ? data.map(mapNoteFromApi) : [];
  }

  async createNote(payload: {
    title: string;
    content: string;
    isoDate: string;
    teacherApiId: number;
    subjectApiId: number | null;
  }): Promise<LectureNote> {
    const body: Record<string, unknown> = {
      Note_Title: payload.title,
      Note_Content: payload.content,
      Note_Create_Date: payload.isoDate,
      Teacher_Id: payload.teacherApiId,
    };
    if (payload.subjectApiId != null) {
      body['Subject_Id'] = payload.subjectApiId;
    }
    const { data } = await this.rawRequest<unknown>('POST', '/Notes', body);
    return mapNoteFromApi(data);
  }

  async deleteNote(id: number): Promise<void> {
    await this.rawRequest('DELETE', `/Notes/${id}`);
  }

  // ========================================================================
  // COMMENTS (/Comments)
  // ========================================================================
  async getComments(): Promise<NoteComment[]> {
    const { data } = await this.rawRequest<unknown[]>('GET', '/Comments');
    return Array.isArray(data) ? data.map(mapCommentFromApi) : [];
  }

  async createComment(payload: {
    text: string;
    teacherApiId: number;
    studentApiId: number;
  }): Promise<NoteComment> {
    const { data } = await this.rawRequest<unknown>('POST', '/Comments', {
      comments_Context: payload.text,
      teacher_Id: payload.teacherApiId,
      student_Id: payload.studentApiId,
    });
    return mapCommentFromApi(data);
  }

  // ========================================================================
  // REPORTS (/Reports)
  // ========================================================================
  async getReportSummary(): Promise<FacultyReportSummary> {
    const { data } = await this.rawRequest<FacultyReportSummary>('GET', '/Reports/summary');
    return data;
  }

  async recordArticleView(noteApiId: number, studentApiId: number): Promise<void> {
    await this.rawRequest('POST', `/Reports/articles/${noteApiId}/view`, {
      studentId: studentApiId,
    });
  }

  getFacultyPdfUrl(): string {
    return `${this.apiBase()}/Reports/faculty-pdf`;
  }

  // ========================================================================
  // OPTIONAL / PLANNED ENDPOINTS (/Subjects, /Auth, /Notes/{id}/comments)
  // ========================================================================
  async getSubjects(): Promise<Subject[]> {
    const { data } = await this.rawRequest<unknown[]>('GET', '/Subjects');
    return Array.isArray(data) ? data.map(mapSubjectFromApi) : [];
  }

  async createSubject(payload: {
    title: string;
    teacherApiId: number;
    code: string;
    semester: string;
    description: string;
  }): Promise<Subject> {
    const { data } = await this.rawRequest<unknown>('POST', '/Subjects', {
      Subject_Name: payload.title,
      Teacher_Id: payload.teacherApiId,
      Code: payload.code,
      Semester: payload.semester,
      Description: payload.description,
    });
    return mapSubjectFromApi(data);
  }

  async deleteSubject(id: number): Promise<void> {
    await this.rawRequest('DELETE', `/Subjects/${id}`);
  }

  async toggleSubjectEnrollment(subjectApiId: number): Promise<void> {
    await this.rawRequest('POST', `/Subjects/${subjectApiId}/enroll`, {});
  }

  async deleteComment(noteApiId: number, commentId: string): Promise<void> {
    await this.rawRequest('DELETE', `/Notes/${noteApiId}/comments/${encodeURIComponent(commentId)}`);
  }

  async login(email: string, password: string): Promise<Record<string, unknown>> {
    const { data } = await this.rawRequest<Record<string, unknown>>('POST', '/Auth/login', {
      Email: email,
      Password: password,
    });
    return data ?? {};
  }
}
