import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminStoreService } from './admin-store.service';

describe('AdminStoreService', () => {
  let store: AdminStoreService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), AdminStoreService],
    });
    store = TestBed.inject(AdminStoreService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('transitions to partial state when core WARP_Project controllers respond and /Subjects returns 404', async () => {
    const syncPromise = store.syncWithBackend(true);

    httpMock.expectOne('/api/Teachers').flush([
      {
        teacher_Id: 1,
        teacher_Name: 'Alexander',
        teacher_Surname: 'Volkov',
        teacher_Subject_Name: 'Algorithms',
        teacher_Email: 'a.volkov@faculty.edu',
      },
    ]);
    httpMock.expectOne('/api/Students').flush([
      {
        student_Id: 1,
        student_Name: 'Alexey',
        student_Surname: 'Smirnov',
        student_Group_Id: 'CS-221',
        student_Email: 'a.smirnov@student.faculty.edu',
      },
    ]);
    await new Promise((resolve) => setTimeout(resolve, 0));

    httpMock.expectOne('/api/Notes').flush([]);
    httpMock
      .expectOne('/api/Subjects')
      .flush('Not Found', { status: 404, statusText: 'Not Found' });
    httpMock.expectOne('/api/Comments').flush([]);
    httpMock.expectOne('/api/Reports/summary').flush({
      reportNumber: 'REP-001',
      generatedAtUtc: '2026-11-28T00:00:00Z',
      totalTeachers: 1,
      totalStudents: 1,
      totalArticles: 0,
      totalStudentsViewed: 0,
    });

    await syncPromise;

    expect(store.backendState()).toBe('partial');
    expect(store.subjectsApiAvailable()).toBe(false);
    expect(store.teachers().length).toBe(1);
    expect(store.teachers()[0].name).toBe('Alexander Volkov');
    expect(store.students().length).toBe(1);
    expect(store.notes().length).toBe(0);
    expect(store.reportSummary()?.totalTeachers).toBe(1);
  });

  it('falls back to Demo Mode when backend requests fail with network error', async () => {
    const syncPromise = store.syncWithBackend(true);

    httpMock
      .expectOne('/api/Teachers')
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
    httpMock
      .expectOne('/api/Students')
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

    await syncPromise;

    expect(store.backendState()).toBe('demo');
    expect(store.teachers().length).toBe(4);
    expect(store.students().length).toBe(8);
    expect(store.subjects().length).toBe(3);
  });

  it('handles missing PUT /Teachers/{id} gracefully by updating local session state', async () => {
    const syncPromise = store.syncWithBackend(true);
    httpMock.expectOne('/api/Teachers').flush([
      {
        teacher_Id: 5,
        teacher_Name: 'Irina',
        teacher_Surname: 'Morozova',
        teacher_Subject_Name: 'Compilers',
        teacher_Email: 'i.morozova@faculty.edu',
      },
    ]);
    httpMock.expectOne('/api/Students').flush([]);
    await new Promise((resolve) => setTimeout(resolve, 0));

    httpMock.expectOne('/api/Notes').flush([]);
    httpMock.expectOne('/api/Subjects').flush('Not Found', { status: 404, statusText: 'Not Found' });
    httpMock.expectOne('/api/Comments').flush([]);
    httpMock.expectOne('/api/Reports/summary').flush('Not Found', { status: 404, statusText: 'Not Found' });
    await syncPromise;

    const target = store.teachers()[0];
    const updatePromise = store.updateTeacher(target, {
      firstName: 'Irina',
      surname: 'Morozova-Updated',
      email: 'i.morozova@faculty.edu',
      subjectName: 'Formal Verification',
    });

    httpMock
      .expectOne('/api/Teachers/5')
      .flush('Method Not Allowed', { status: 405, statusText: 'Method Not Allowed' });

    await updatePromise;
    expect(store.teachers()[0].surname).toBe('Morozova-Updated');
    expect(store.teachers()[0].subjectName).toBe('Formal Verification');
  });
});
