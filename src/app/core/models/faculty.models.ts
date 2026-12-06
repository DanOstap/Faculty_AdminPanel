export type UserRole = 'teacher' | 'student' | 'admin';
export type DataSourceKind = 'api' | 'demo';
export type BackendConnectionState = 'connected' | 'partial' | 'demo';
export type ModePreference = 'auto' | 'demo';

export interface Teacher {
  id: string;
  apiId: number | null;
  code: string;
  firstName: string;
  surname: string;
  name: string;
  email: string;
  subjectName: string;
  title: string;
  department: string;
  office: string;
  bio: string;
  joinedAt: string;
  source: DataSourceKind;
}

export interface Student {
  id: string;
  apiId: number | null;
  code: string;
  firstName: string;
  surname: string;
  name: string;
  email: string;
  group: string;
  department: string;
  gpa: string;
  source: DataSourceKind;
}

export interface NoteComment {
  id: string;
  apiId?: number | null;
  teacherApiId?: number | null;
  studentApiId?: number | null;
  authorId: string;
  authorName: string;
  group: string;
  createdAt: string;
  text: string;
}

export interface LectureNote {
  id: string;
  apiId: number | null;
  subjectId: string | null;
  subjectApiId: number | null;
  teacherApiId: number | null;
  authorId: string | null;
  category: string;
  code: string;
  title: string;
  summary: string;
  content: string;
  codeSnippet: string;
  isoDate: string;
  displayDate: string;
  readTime: string;
  verified: boolean;
  comments: NoteComment[];
  source: DataSourceKind;
}

export interface Subject {
  id: string;
  apiId: number | null;
  code: string;
  title: string;
  department: string;
  semester: string;
  credits: string;
  leadTeacherId: string | null;
  coTeacherIds: string[];
  studentIds: string[];
  description: string;
  source: DataSourceKind;
}

export interface AdminSessionUser {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
  mode: 'api' | 'demo';
}

export interface ApiAuditEntry {
  id: string;
  timestamp: string;
  method: string;
  path: string;
  status: number;
  ok: boolean;
  durationMs: number;
  detail: string;
}

export interface EndpointContractItem {
  id: string;
  group: 'Teachers' | 'Students' | 'Notes' | 'Subjects' | 'Comments' | 'Reports' | 'Auth & Comments' | 'Docs';
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  probePath?: string;
  implementedInWarp: boolean;
  usedByFaculty: boolean;
  description: string;
  lastStatus: number | null;
  lastCheckedAt: string | null;
  lastLatencyMs: number | null;
  lastNote: string;
}

export interface FacultyReportSummary {
  reportNumber: string;
  generatedAtUtc: string;
  totalTeachers: number;
  totalStudents: number;
  totalArticles: number;
  totalStudentsViewed: number;
}

export interface CreateTeacherInput {
  firstName: string;
  surname: string;
  email: string;
  password: string;
  subjectName: string;
  department?: string;
  office?: string;
  bio?: string;
}

export interface UpdateTeacherInput {
  firstName: string;
  surname: string;
  email: string;
  subjectName: string;
  password?: string;
  department?: string;
  office?: string;
  bio?: string;
}

export interface CreateStudentInput {
  firstName: string;
  surname: string;
  email: string;
  password: string;
  group: string;
  department?: string;
  gpa?: string;
}

export interface UpdateStudentInput {
  firstName: string;
  surname: string;
  email: string;
  group: string;
  password?: string;
  department?: string;
  gpa?: string;
}

export interface CreateSubjectInput {
  code: string;
  title: string;
  department: string;
  semester: string;
  credits: string;
  leadTeacherId: string | null;
  description: string;
}

export interface CreateNoteInput {
  title: string;
  content: string;
  summary: string;
  codeSnippet: string;
  category: string;
  readTime: string;
  isoDate: string;
  teacherId: string;
  subjectId: string | null;
}

export interface ToastMessage {
  id: string;
  text: string;
  kind: 'success' | 'error' | 'info' | 'warn';
}
