import { LectureNote, NoteComment, Student, Subject, Teacher } from '../models/faculty.models';

type AnyRecord = Record<string, unknown>;

export function pick<T = unknown>(obj: unknown, ...keys: string[]): T | undefined {
  if (!obj || typeof obj !== 'object') return undefined;
  const rec = obj as AnyRecord;
  for (const key of keys) {
    const val = rec[key];
    if (val !== undefined && val !== null) {
      return val as T;
    }
  }
  return undefined;
}

export function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return 'Today';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getInitials(name: string): string {
  if (!name) return 'AD';
  const cleaned = name.replace(/^(Prof\.|Dr\.)\s+/i, '').trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase() || 'AD';
}

export function mapTeacherFromApi(dto: unknown): Teacher {
  const apiIdRaw = pick<number>(dto, 'teacher_Id', 'Teacher_Id', 'id', 'Id');
  const apiId = typeof apiIdRaw === 'number' ? apiIdRaw : apiIdRaw != null ? Number(apiIdRaw) : null;
  const firstName = String(pick<string>(dto, 'teacher_Name', 'Teacher_Name') ?? '').trim();
  const surname = String(pick<string>(dto, 'teacher_Surname', 'Teacher_Surname') ?? '').trim();
  const email = String(pick<string>(dto, 'teacher_Email', 'Teacher_Email') ?? '').trim();
  const subjectName = String(
    pick<string>(dto, 'teacher_Subject_Name', 'Teacher_Subject_Name') ?? ''
  ).trim();

  const fallbackHandle = email ? email.split('@')[0] : `Teacher #${apiId ?? '?'}`;
  const fullName = [firstName, surname].filter(Boolean).join(' ') || fallbackHandle;

  return {
    id: `teacher-${apiId ?? Date.now()}`,
    apiId,
    code: `TCH-${String(apiId ?? 0).padStart(2, '0')}`,
    firstName,
    surname,
    name: fullName,
    email,
    subjectName,
    title: subjectName ? `Lecturer • ${subjectName}` : 'Faculty Lecturer',
    department: subjectName || 'Faculty of Computer Science',
    office: 'Assigned via WARP_Project',
    bio: '',
    joinedAt: String(new Date().getFullYear()),
    source: 'api',
  };
}

export function mapStudentFromApi(dto: unknown): Student {
  const apiIdRaw = pick<number>(dto, 'student_Id', 'Student_Id', 'id', 'Id');
  const apiId = typeof apiIdRaw === 'number' ? apiIdRaw : apiIdRaw != null ? Number(apiIdRaw) : null;
  const firstName = String(pick<string>(dto, 'student_Name', 'Student_Name') ?? '').trim();
  const surname = String(pick<string>(dto, 'student_Surname', 'Student_Surname') ?? '').trim();
  const email = String(pick<string>(dto, 'student_Email', 'Student_Email') ?? '').trim();
  const group =
    String(pick<string>(dto, 'student_Group_Id', 'Student_Group_Id') ?? '').trim() ||
    'Unassigned Group';

  const fallbackHandle = email ? email.split('@')[0] : `Student #${apiId ?? '?'}`;
  const fullName = [firstName, surname].filter(Boolean).join(' ') || fallbackHandle;

  return {
    id: `student-${apiId ?? Date.now()}`,
    apiId,
    code: `STD-${String(apiId ?? 0).padStart(3, '0')}`,
    firstName,
    surname,
    name: fullName,
    email,
    group,
    department: 'Applied Mathematics & Computer Science',
    gpa: '—',
    source: 'api',
  };
}

export function mapNoteFromApi(dto: unknown): LectureNote {
  const apiIdRaw = pick<number>(dto, 'id', 'Id');
  const apiId = typeof apiIdRaw === 'number' ? apiIdRaw : apiIdRaw != null ? Number(apiIdRaw) : null;
  const title = String(pick<string>(dto, 'note_Title', 'Note_Title', 'title') ?? 'Untitled Note');
  const content = String(pick<string>(dto, 'note_Content', 'Note_Content', 'content') ?? '');
  const isoDate = String(
    pick<string>(dto, 'note_Create_Date', 'Note_Create_Date', 'isoDate') ?? getTodayISO()
  );
  const teacherRaw = pick<number>(dto, 'teacher_Id', 'Teacher_Id', 'authorId');
  const teacherApiId =
    typeof teacherRaw === 'number' ? teacherRaw : teacherRaw != null ? Number(teacherRaw) : null;
  const subjectRaw = pick<number>(dto, 'subject_Id', 'Subject_Id');
  const subjectApiId =
    typeof subjectRaw === 'number' ? subjectRaw : subjectRaw != null ? Number(subjectRaw) : null;

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const computedReadTime = `${Math.max(1, Math.ceil(wordCount / 180))} min`;

  return {
    id: `note-${apiId ?? Date.now()}`,
    apiId,
    subjectId: subjectApiId != null ? `sub-${subjectApiId}` : null,
    subjectApiId,
    teacherApiId,
    authorId: teacherApiId != null ? `teacher-${teacherApiId}` : null,
    category: String(pick<string>(dto, 'category', 'Category') ?? 'Lecture Note'),
    code: `NOTE-${String(apiId ?? 0).padStart(2, '0')}`,
    title,
    summary: String(pick<string>(dto, 'summary', 'Summary') ?? content.slice(0, 140)),
    content,
    codeSnippet: String(pick<string>(dto, 'codeSnippet', 'CodeSnippet') ?? ''),
    isoDate,
    displayDate: formatDisplayDate(isoDate),
    readTime: String(pick<string>(dto, 'readTime', 'ReadTime') ?? computedReadTime),
    verified: true,
    comments: Array.isArray((dto as AnyRecord | undefined)?.['comments'])
      ? ((dto as AnyRecord)['comments'] as LectureNote['comments'])
      : [],
    source: 'api',
  };
}

export function mapSubjectFromApi(dto: unknown): Subject {
  const apiIdRaw = pick<number>(dto, 'id', 'Id');
  const apiId = typeof apiIdRaw === 'number' ? apiIdRaw : apiIdRaw != null ? Number(apiIdRaw) : null;
  const title = String(pick<string>(dto, 'subject_Name', 'Subject_Name', 'title') ?? 'Untitled Subject');
  const teacherRaw = pick<number>(dto, 'teacher_Id', 'Teacher_Id');
  const teacherApiId =
    typeof teacherRaw === 'number' ? teacherRaw : teacherRaw != null ? Number(teacherRaw) : null;
  const rec = (dto && typeof dto === 'object' ? dto : {}) as AnyRecord;

  return {
    id: `sub-${apiId ?? Date.now()}`,
    apiId,
    code: String(pick<string>(dto, 'code', 'Code') ?? `SUB-${apiId ?? 0}`),
    title,
    department: String(pick<string>(dto, 'department', 'Department') ?? 'Faculty of Computer Science'),
    semester: String(pick<string>(dto, 'semester', 'Semester') ?? 'Current Semester'),
    credits: String(pick<string>(dto, 'credits', 'Credits') ?? '5 ECTS'),
    leadTeacherId: teacherApiId != null ? `teacher-${teacherApiId}` : null,
    coTeacherIds: Array.isArray(rec['coTeacherIds']) ? (rec['coTeacherIds'] as string[]) : [],
    studentIds: Array.isArray(rec['studentIds']) ? (rec['studentIds'] as string[]) : [],
    description: String(
      pick<string>(dto, 'description', 'Description') ??
        'University course featuring lectures, seminars, and lab assignments.'
    ),
    source: 'api',
  };
}

export function mapCommentFromApi(dto: unknown): NoteComment {
  const apiIdRaw = pick<number>(dto, 'comments_Id', 'Comments_Id', 'id', 'Id');
  const apiId = typeof apiIdRaw === 'number' ? apiIdRaw : apiIdRaw != null ? Number(apiIdRaw) : null;
  const text = String(pick<string>(dto, 'comments_Context', 'Comments_Context', 'text', 'Text') ?? '');
  const rawDate = pick<string>(dto, 'comment_Date_Create', 'Comment_Date_Create', 'createdAt');
  const teacherRaw = pick<number>(dto, 'teacher_Id', 'Teacher_Id');
  const teacherApiId =
    typeof teacherRaw === 'number' ? teacherRaw : teacherRaw != null ? Number(teacherRaw) : null;
  const studentRaw = pick<number>(dto, 'student_Id', 'Student_Id');
  const studentApiId =
    typeof studentRaw === 'number' ? studentRaw : studentRaw != null ? Number(studentRaw) : null;
  const studentDto = pick<unknown>(dto, 'student', 'Student');

  let authorName = `Student #${studentApiId ?? '?'}`;
  let group = 'Student';
  if (studentDto) {
    const mapped = mapStudentFromApi(studentDto);
    authorName = mapped.name;
    group = mapped.group || 'Student';
  }

  let createdAt = 'Just now';
  if (rawDate) {
    const parsed = new Date(rawDate);
    if (!Number.isNaN(parsed.getTime())) {
      createdAt = parsed.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    } else {
      createdAt = String(rawDate);
    }
  }

  return {
    id: `comment-${apiId ?? Date.now()}`,
    apiId,
    teacherApiId,
    studentApiId,
    authorId: studentApiId != null ? `student-${studentApiId}` : '',
    authorName,
    group,
    createdAt,
    text,
  };
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | null)[][]): void {
  const escapeCell = (value: string | number | null): string => {
    const str = value == null ? '' : String(value);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join(
    '\n'
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
