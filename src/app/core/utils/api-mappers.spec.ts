import {
  formatDisplayDate,
  getInitials,
  mapCommentFromApi,
  mapNoteFromApi,
  mapStudentFromApi,
  mapSubjectFromApi,
  mapTeacherFromApi,
} from './api-mappers';

describe('api-mappers', () => {
  it('maps camelCase WARP_Project TeacherResponse DTO cleanly', () => {
    const teacher = mapTeacherFromApi({
      teacher_Id: 7,
      teacher_Name: 'Elena',
      teacher_Surname: 'Sokolova',
      teacher_Subject_Name: 'Operating Systems',
      teacher_Email: 'e.sokolova@faculty.edu',
    });

    expect(teacher.id).toBe('teacher-7');
    expect(teacher.apiId).toBe(7);
    expect(teacher.code).toBe('TCH-07');
    expect(teacher.name).toBe('Elena Sokolova');
    expect(teacher.subjectName).toBe('Operating Systems');
    expect(teacher.source).toBe('api');
  });

  it('maps PascalCase StudentResponse DTO and falls back email handle when name empty', () => {
    const student = mapStudentFromApi({
      Student_Id: 12,
      Student_Name: '',
      Student_Surname: '',
      Student_Group_Id: '',
      Student_Email: 'new.student@faculty.edu',
    });

    expect(student.id).toBe('student-12');
    expect(student.apiId).toBe(12);
    expect(student.code).toBe('STD-012');
    expect(student.name).toBe('new.student');
    expect(student.group).toBe('Unassigned Group');
  });

  it('maps Note DTO from WARP_Project NoteController', () => {
    const note = mapNoteFromApi({
      id: 4,
      note_Title: 'Raft Consensus',
      note_Content: 'Leader election and log replication walkthrough.',
      note_Create_Date: '2026-11-26',
      teacher_Id: 2,
      subject_Id: 3,
    });

    expect(note.id).toBe('note-4');
    expect(note.apiId).toBe(4);
    expect(note.code).toBe('NOTE-04');
    expect(note.authorId).toBe('teacher-2');
    expect(note.subjectId).toBe('sub-3');
    expect(note.displayDate).toBe('Nov 26, 2026');
  });

  it('maps Subject DTO cleanly', () => {
    const subject = mapSubjectFromApi({
      id: 5,
      subject_Name: 'Compiler Design',
      teacher_Id: 4,
      code: 'CS-410',
    });

    expect(subject.id).toBe('sub-5');
    expect(subject.code).toBe('CS-410');
    expect(subject.leadTeacherId).toBe('teacher-4');
  });

  it('formats initials ignoring academic titles', () => {
    expect(getInitials('Prof. Alexander Volkov')).toBe('AV');
    expect(getInitials('Dr. Elena Sokolova')).toBe('ES');
    expect(formatDisplayDate('2026-10-14')).toBe('Oct 14, 2026');
  });

  it('maps CommentResponse DTO from WARP_Project CommentsController', () => {
    const comment = mapCommentFromApi({
      comments_Id: 3,
      comments_Context: 'Great explanation!',
      comment_Date_Create: '2026-10-15T14:20:00Z',
      teacher_Id: 1,
      student_Id: 2,
      student: {
        student_Id: 2,
        student_Name: 'Maria',
        student_Surname: 'Kovaleva',
        student_Group_Id: 'CS-221 • Year 3',
        student_Email: 'm.kovaleva@student.faculty.edu',
      },
    });

    expect(comment.id).toBe('comment-3');
    expect(comment.apiId).toBe(3);
    expect(comment.teacherApiId).toBe(1);
    expect(comment.studentApiId).toBe(2);
    expect(comment.authorId).toBe('student-2');
    expect(comment.authorName).toBe('Maria Kovaleva');
    expect(comment.group).toBe('CS-221 • Year 3');
    expect(comment.text).toBe('Great explanation!');
  });
});
