import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import type {AuthUser} from '@/core/auth/authTypes';
import {useAuthStore} from '@/core/auth/authStore';
import * as academicsApi from '@/features/academics/api';
import type {
  AcademicPeriod,
  AcademicYear,
  ExaminationType,
  SchoolClass,
  Subject,
} from '@/features/academics/types';
import * as attendanceApi from '@/features/attendance/api';
import type {TeacherResponsibilities} from '@/features/attendance/types';
import * as marksApi from '@/features/marks/api';
import {TeacherMarksDashboardScreen} from '@/features/marks/screens/TeacherMarksDashboardScreen';
import type {
  ExamResultsHistory,
  ExamResultsListing,
  ExamResultsOverview,
  ExamResultsStudentDetail,
  ExamResultsStudentRow,
  MarkCorrectionRequest,
  TeacherExamination,
  TeacherExaminationsRead,
} from '@/features/marks/types';
import {
  MARKS_EXPORT_RESULTS_NOTE,
  MARKS_REPORT_CARD_NOTE,
} from '@/features/marks/utils';

function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    userId: 7,
    role: 'teacher',
    schoolId: 1,
    linkedPersonId: null,
    username: 'teacher',
    email: 'teacher@example.com',
    displayName: 'Ms. Teacher',
    schoolName: 'Schoolers',
    schoolLogoUrl: null,
    features: null,
    markingSystem: null,
    ...overrides,
  };
}

function makeResponsibilities(
  overrides: Partial<TeacherResponsibilities> = {},
): TeacherResponsibilities {
  return {
    staff_id: 1,
    class_teacher_classes: [{class_id: 3}],
    subject_assignments: [],
    permissions: [],
    ...overrides,
  };
}

function makeYear(overrides: Partial<AcademicYear> = {}): AcademicYear {
  return {
    year_id: 2,
    school_id: 1,
    name: '2026-27',
    start_date: '2026-06-01',
    end_date: '2027-04-30',
    is_active: true,
    is_founding: false,
    ...overrides,
  };
}

function makePeriod(overrides: Partial<AcademicPeriod> = {}): AcademicPeriod {
  return {
    period_id: 4,
    year_id: 2,
    name: 'Term 1',
    start_date: '2026-06-01',
    end_date: '2026-09-30',
    is_active: true,
    ...overrides,
  };
}

function makeExamType(
  overrides: Partial<ExaminationType> = {},
): ExaminationType {
  return {
    type_id: 5,
    school_id: 1,
    name: 'Midterm',
    description: null,
    default_max_marks: 100,
    is_active: true,
    ...overrides,
  };
}

function makeClass(overrides: Partial<SchoolClass> = {}): SchoolClass {
  return {
    class_id: 3,
    school_id: 1,
    name: 'Grade 5 - A',
    class_teacher_staff_id: null,
    class_teacher_id: null,
    student_count: 20,
    ...overrides,
  };
}

function makeSubject(overrides: Partial<Subject> = {}): Subject {
  return {
    subject_id: 4,
    school_id: 1,
    name: 'Mathematics',
    code: 'MATH',
    description: null,
    is_active: true,
    classes_assigned: 3,
    ...overrides,
  };
}

function makeExamination(
  overrides: Partial<TeacherExamination> = {},
): TeacherExamination {
  return {
    exam_id: 101,
    name: 'Midterm',
    exam_type: 'Midterm',
    academic_year: '2026-27',
    academic_period: 'Term 1',
    exam_date: '2026-03-15',
    status: 'scheduled',
    result_format: 'marks',
    grade_scale_id: null,
    sessions: [
      {
        session_id: 201,
        class_id: 3,
        class_name: 'Grade 5 - A',
        subject_id: 4,
        subject_name: 'Mathematics',
        date: '2026-03-14',
        exam_date: '2026-03-14',
        start_time: '09:00',
        end_time: '10:30',
        max_marks: 100,
        passing_marks: 35,
        status: 'scheduled',
        workflow_status: 'draft',
        can_enter: true,
        total_students: 20,
        entered: 0,
        missing: 20,
        draft: 0,
        submitted: 0,
        published: 0,
        pending_corrections: 0,
      },
    ],
    pending_corrections: 0,
    ...overrides,
  };
}

function makeExaminationsRead(
  overrides: Partial<TeacherExaminationsRead> = {},
): TeacherExaminationsRead {
  return {
    examinations: [makeExamination()],
    summary: {
      total_examinations: 1,
      upcoming: 3,
      active: 0,
      pending_marks: 2,
      drafts: 1,
      submitted: 4,
      published: 5,
      pending_corrections: 6,
    },
    ...overrides,
  };
}

function makeCorrection(
  overrides: Partial<MarkCorrectionRequest> = {},
): MarkCorrectionRequest {
  return {
    request_id: 21,
    mark_id: 31,
    requested_score: 72,
    requested_grade_level_id: null,
    requested_assessment_status: 'present',
    reason: 'Recheck answer sheet',
    status: 'pending',
    requested_by: 7,
    requested_by_staff: 1,
    decided_by: null,
    decision_note: null,
    created_at: '2026-03-20T10:30:00',
    student_id: 1,
    student_name: 'Asha Rao',
    admission_no: 'ADM001',
    class_name: 'Grade 5 - A',
    exam_name: 'Midterm',
    subject_name: 'Mathematics',
    previous_score: 60,
    ...overrides,
  };
}

function makeStudentResult(
  overrides: Partial<ExamResultsStudentRow> = {},
): ExamResultsStudentRow {
  return {
    student_id: 1,
    admission_no: 'ADM001',
    name: 'Asha Rao',
    class_id: 3,
    class_name: 'Grade 5 - A',
    marks_obtained: 82,
    maximum_marks: 100,
    percentage: 82,
    grade: 'A',
    result_status: 'published',
    is_withheld: false,
    ...overrides,
  };
}

function makeOverview(
  overrides: Partial<ExamResultsOverview> = {},
): ExamResultsOverview {
  return {
    exam_id: 102,
    exam_name: 'Final',
    exam_status: 'published',
    total_students: 40,
    results_published: 30,
    incomplete_results: 10,
    class_average: 72.456,
    highest_score: 98,
    ...overrides,
  };
}

function makeListing(
  items: ExamResultsStudentRow[],
  overrides: Partial<ExamResultsListing> = {},
): ExamResultsListing {
  return {
    exam_id: 102,
    exam_name: 'Final',
    exam_status: 'published',
    items,
    total: items.length,
    page: 1,
    page_size: 25,
    total_pages: 1,
    ...overrides,
  };
}

function makeStudentDetail(
  overrides: Partial<ExamResultsStudentDetail> = {},
): ExamResultsStudentDetail {
  return {
    exam_id: 102,
    exam_name: 'Final',
    exam_status: 'published',
    student_id: 1,
    admission_no: 'ADM001',
    name: 'Asha Rao',
    class_id: 3,
    class_name: 'Grade 5 - A',
    subjects: [
      {
        subject_id: 4,
        subject_name: 'Mathematics',
        max_marks: 100,
        score: 82,
        percentage: 82,
        grade: 'A',
        assessment_status: 'present',
        result_status: 'published',
        workflow_status: 'published',
        is_withheld: false,
      },
    ],
    overall: {
      percentage: 82,
      grade: 'A',
      subjects_counted: 1,
      subjects_total: 1,
    },
    remarks: 'Good work',
    ...overrides,
  };
}

function makeHistory(
  overrides: Partial<ExamResultsHistory> = {},
): ExamResultsHistory {
  return {
    student_id: 1,
    admission_no: 'ADM001',
    name: 'Asha Rao',
    class_id: 3,
    class_name: 'Grade 5 - A',
    history: [
      {
        exam_id: 102,
        exam_name: 'Final',
        exam_status: 'published',
        academic_year: '2026-27',
        period: 'Term 2',
        overall_percentage: 82,
        overall_grade: 'A',
        result_status: 'published',
      },
    ],
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return {promise, resolve, reject};
}

const clients: QueryClient[] = [];

async function renderScreen(
  navigation: {navigate: jest.Mock} = {navigate: jest.fn()},
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {retry: false, gcTime: 0},
      mutations: {retry: false},
    },
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <TeacherMarksDashboardScreen navigation={navigation} />
    </QueryClientProvider>,
  );
  return {queryClient, navigation, ...utils};
}

type Screen = Awaited<ReturnType<typeof renderScreen>>;

function openModal(screen: Screen) {
  const modals = screen.root!.queryAll(
    node =>
      node.type === 'Modal' &&
      (node.props as {visible?: boolean}).visible !== false,
  );
  if (modals.length) {
    return within(modals[modals.length - 1] as never);
  }
  const backdrops = screen.queryAllByLabelText('Close options');
  if (backdrops.length) {
    return within(backdrops[backdrops.length - 1]);
  }
  throw new Error('No open modal found');
}

async function chooseDropdown(
  screen: Screen,
  testID: string,
  optionLabel: string,
) {
  await fireEvent.press(screen.getByTestId(testID));
  const modal = openModal(screen);
  await fireEvent.press(await modal.findByText(optionLabel));
}

function mockLookups() {
  jest
    .spyOn(academicsApi, 'listAcademicYears')
    .mockResolvedValue([
      makeYear({year_id: 1, name: '2025-26', is_active: false}),
      makeYear(),
    ]);
  jest
    .spyOn(academicsApi, 'listAcademicPeriods')
    .mockResolvedValue([makePeriod()]);
  jest
    .spyOn(academicsApi, 'listExaminationTypes')
    .mockResolvedValue([makeExamType()]);
  jest
    .spyOn(academicsApi, 'listClasses')
    .mockResolvedValue([
      makeClass(),
      makeClass({class_id: 4, name: 'Grade 6 - B'}),
    ]);
  jest
    .spyOn(academicsApi, 'listSubjects')
    .mockResolvedValue([
      makeSubject(),
      makeSubject({subject_id: 5, name: 'Science', code: 'SCI'}),
    ]);
  jest
    .spyOn(attendanceApi, 'getMyTeacherResponsibilities')
    .mockResolvedValue(makeResponsibilities());
}

function mockResultsDefaults() {
  jest
    .spyOn(marksApi, 'examResultsOverview')
    .mockResolvedValue(makeOverview());
  jest
    .spyOn(marksApi, 'examResultsListing')
    .mockResolvedValue(makeListing([makeStudentResult()]));
  jest
    .spyOn(marksApi, 'examResultsStudentDetail')
    .mockResolvedValue(makeStudentDetail());
  jest
    .spyOn(marksApi, 'examResultsHistory')
    .mockResolvedValue(makeHistory());
}

describe('TeacherMarksDashboardScreen', () => {
  beforeEach(() => {
    useAuthStore.setState({
      status: 'authenticated',
      user: makeUser(),
      meStatus: 'success',
    });
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
    useAuthStore.setState({
      status: 'bootstrapping',
      user: null,
      meStatus: 'idle',
    });
  });

  it('shows responsibilities errors, keeps Enter Marks disabled while loading and retries', async () => {
    mockLookups();
    mockResultsDefaults();
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(
        makeExaminationsRead({examinations: [], summary: {...makeExaminationsRead().summary, total_examinations: 0}}),
      );
    jest.spyOn(marksApi, 'listMarkCorrectionRequests').mockResolvedValue([]);
    const pending = deferred<TeacherResponsibilities>();
    const responsibilitiesSpy = jest
      .spyOn(attendanceApi, 'getMyTeacherResponsibilities')
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(makeResponsibilities());

    const screen = await renderScreen();

    expect(
      screen.getByTestId('teacher-marks-enter').props.accessibilityState
        .disabled,
    ).toBe(true);

    pending.reject(new Error('Responsibilities down'));

    expect(
      await screen.findByTestId('teacher-marks-responsibilities-error'),
    ).toBeTruthy();
    expect(
      await screen.findByText(
        'Could not load teacher responsibilities: Responsibilities down',
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestId('teacher-marks-enter').props.accessibilityState
        .disabled,
    ).toBe(false);

    await fireEvent.press(
      screen.getByTestId('teacher-marks-responsibilities-error-retry'),
    );

    await waitFor(() => {
      expect(
        screen.queryByTestId('teacher-marks-responsibilities-error'),
      ).toBeNull();
    });
    expect(responsibilitiesSpy).toHaveBeenCalledTimes(2);
  });

  it('renders summary cards, session rows, actions and exam details', async () => {
    mockLookups();
    mockResultsDefaults();
    const sessionRow = makeExamination().sessions[0];
    const payload = makeExaminationsRead({
      examinations: [
        makeExamination({
          sessions: [
            sessionRow,
            {
              ...sessionRow,
              session_id: 202,
              entered: 4,
              pending_corrections: 2,
            },
          ],
          pending_corrections: 2,
        }),
      ],
    });
    jest.spyOn(marksApi, 'teacherExaminations').mockResolvedValue(payload);
    jest.spyOn(marksApi, 'listMarkCorrectionRequests').mockResolvedValue([]);

    const navigation = {navigate: jest.fn()};
    const screen = await renderScreen(navigation);

    expect(await screen.findByTestId('marks-session-row-201')).toBeTruthy();

    const summaryKeys = [
      'upcoming',
      'pending_marks',
      'drafts',
      'submitted',
      'published',
      'pending_corrections',
    ] as const;
    const expected: Record<(typeof summaryKeys)[number], string> = {
      upcoming: '3',
      pending_marks: '2',
      drafts: '1',
      submitted: '4',
      published: '5',
      pending_corrections: '6',
    };
    summaryKeys.forEach(key => {
      expect(
        screen.getByTestId(`marks-summary-${key}-value`).props.children,
      ).toBe(expected[key]);
    });

    expect(screen.getByTestId('marks-session-row-201')).toBeTruthy();
    expect(screen.getByTestId('marks-session-row-202')).toBeTruthy();
    expect(screen.getAllByText('Midterm').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Grade 5 - A/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Mathematics/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByTestId('marks-session-action-201')).toBeTruthy();
    expect(
      within(screen.getByTestId('marks-session-action-201')).getByText(
        'Enter Marks',
      ),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('marks-session-action-202')).getByText(
        'Continue Draft',
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('teacher-marks-enter'));
    expect(navigation.navigate).toHaveBeenCalledWith('TeacherMarksEntry', {
      sessionId: 201,
    });

    await fireEvent.press(screen.getByTestId('marks-session-action-202'));
    expect(navigation.navigate).toHaveBeenLastCalledWith(
      'TeacherMarksEntry',
      {sessionId: 202},
    );

    await fireEvent.press(screen.getByTestId('marks-session-more-201'));
    const sheet = within(await screen.findByTestId('exam-details-sheet'));
    expect(sheet.getAllByText('Midterm').length).toBeGreaterThanOrEqual(1);
    expect(sheet.getByText('Term 1')).toBeTruthy();
    expect(sheet.getByText('Academic Year')).toBeTruthy();
    expect(sheet.getByText('Examination Type')).toBeTruthy();
    expect(sheet.getByText('Sessions')).toBeTruthy();
    expect(sheet.getByTestId('exam-details-session-201')).toBeTruthy();
    expect(sheet.getByTestId('exam-details-session-202')).toBeTruthy();

    await fireEvent.press(sheet.getByTestId('exam-details-action-202'));
    expect(navigation.navigate).toHaveBeenLastCalledWith(
      'TeacherMarksEntry',
      {sessionId: 202},
    );
    await waitFor(() => {
      expect(screen.queryByTestId('exam-details-sheet')).toBeNull();
    });

    await fireEvent.press(screen.getByTestId('marks-session-more-201'));
    await fireEvent.press(
      within(await screen.findByTestId('exam-details-sheet')).getByTestId(
        'exam-details-corrections-202',
      ),
    );
    expect(await screen.findByTestId('marks-corrections-panel')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('teacher-marks-tab-overview'));
    await fireEvent.press(screen.getByTestId('marks-session-corrections-202'));
    expect(await screen.findByTestId('marks-corrections-panel')).toBeTruthy();
  });

  it('offers roster access for published sessions on rows and exam details while keeping View Results', async () => {
    mockLookups();
    mockResultsDefaults();
    const published = makeExamination({
      exam_id: 102,
      name: 'Final',
      status: 'published',
      sessions: [
        {
          ...makeExamination().sessions[0],
          session_id: 203,
          workflow_status: 'published',
          can_enter: false,
        },
      ],
    });
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(
        makeExaminationsRead({examinations: [published]}),
      );
    jest.spyOn(marksApi, 'listMarkCorrectionRequests').mockResolvedValue([]);

    const navigation = {navigate: jest.fn()};
    const screen = await renderScreen(navigation);
    expect(await screen.findByTestId('marks-session-row-203')).toBeTruthy();
    expect(
      within(screen.getByTestId('marks-session-action-203')).getByText(
        'View Results',
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-session-roster-203'));
    expect(navigation.navigate).toHaveBeenLastCalledWith('TeacherMarksEntry', {
      sessionId: 203,
    });

    await fireEvent.press(screen.getByTestId('marks-session-more-203'));
    let sheet = within(await screen.findByTestId('exam-details-sheet'));
    await fireEvent.press(sheet.getByTestId('exam-details-roster-203'));
    expect(navigation.navigate).toHaveBeenLastCalledWith('TeacherMarksEntry', {
      sessionId: 203,
    });
    expect(navigation.navigate).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(screen.queryByTestId('exam-details-sheet')).toBeNull();
    });

    await fireEvent.press(screen.getByTestId('marks-session-more-203'));
    sheet = within(await screen.findByTestId('exam-details-sheet'));
    await fireEvent.press(sheet.getByTestId('exam-details-action-203'));
    expect(await screen.findByTestId('marks-results-panel')).toBeTruthy();
    expect(navigation.navigate).toHaveBeenCalledTimes(2);
  });

  it('shows correction history refresh failures in the sheet and clears them on retry', async () => {
    mockLookups();
    mockResultsDefaults();
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(
        makeExaminationsRead({
          examinations: [],
          summary: {
            ...makeExaminationsRead().summary,
            total_examinations: 0,
          },
        }),
      );
    const request = makeCorrection();
    const listSpy = jest
      .spyOn(marksApi, 'listMarkCorrectionRequests')
      .mockResolvedValueOnce([request])
      .mockRejectedValueOnce(new Error('Refresh down'))
      .mockResolvedValueOnce([
        {...request, student_name: 'Asha Rao Updated'},
      ]);

    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('teacher-marks-tab-corrections'));
    expect(await screen.findByTestId('marks-correction-row-21')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-correction-view-21'));
    let sheet = within(await screen.findByTestId('correction-request-sheet'));
    await fireEvent.press(sheet.getByTestId('correction-request-refresh'));
    expect(
      await screen.findByTestId('correction-request-refresh-error'),
    ).toBeTruthy();
    expect(
      await within(screen.getByTestId('correction-request-sheet')).findByText(
        'Could not refresh correction request: Refresh down',
      ),
    ).toBeTruthy();
    sheet = within(screen.getByTestId('correction-request-sheet'));
    expect(sheet.getByTestId('correction-request-student').props.children).toBe(
      'Asha Rao',
    );

    await fireEvent.press(sheet.getByTestId('correction-request-refresh'));
    await waitFor(() => {
      expect(
        within(screen.getByTestId('correction-request-sheet')).getByText(
          'Asha Rao Updated',
        ),
      ).toBeTruthy();
    });
    expect(
      within(screen.getByTestId('correction-request-sheet')).queryByTestId(
        'correction-request-refresh-error',
      ),
    ).toBeNull();
    expect(listSpy).toHaveBeenCalledTimes(3);
  });

  it('preserves a selected published exam while the unfiltered list is still loading', async () => {
    mockLookups();
    mockResultsDefaults();
    const first = makeExamination({
      exam_id: 101,
      name: 'Midterm',
      status: 'published',
      sessions: [
        {
          ...makeExamination().sessions[0],
          session_id: 201,
          workflow_status: 'published',
          can_enter: false,
        },
      ],
    });
    const second = makeExamination({
      exam_id: 102,
      name: 'Final',
      status: 'published',
      sessions: [
        {
          ...makeExamination().sessions[0],
          session_id: 202,
          workflow_status: 'published',
          can_enter: false,
        },
      ],
    });
    const payload = makeExaminationsRead({examinations: [first, second]});
    const unfiltered = deferred<TeacherExaminationsRead>();
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockImplementation(filters =>
        Object.keys(filters ?? {}).length > 0
          ? Promise.resolve(payload)
          : unfiltered.promise,
      );
    jest.spyOn(marksApi, 'listMarkCorrectionRequests').mockResolvedValue([]);
    jest
      .spyOn(marksApi, 'examResultsListing')
      .mockImplementation(async examId =>
        examId === 102
          ? makeListing([
              makeStudentResult({
                student_id: 2,
                name: 'Rahul Shah',
                admission_no: 'ADM002',
              }),
            ])
          : makeListing([makeStudentResult()]),
      );

    const screen = await renderScreen();
    await chooseDropdown(screen, 'marks-class-filter', 'Grade 5 - A');
    expect(await screen.findByTestId('marks-session-row-202')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-session-action-202'));
    unfiltered.resolve(payload);

    expect(await screen.findByTestId('marks-result-row-2')).toBeTruthy();
    expect(screen.queryByTestId('marks-result-row-1')).toBeNull();
    expect(
      screen.getByTestId('marks-results-exam').props.accessibilityValue.text,
    ).toBe('Final');
    expect(marksApi.examResultsListing).toHaveBeenCalledWith(
      102,
      expect.objectContaining({result_status: 'published'}),
    );
  });

  it('switches the selected results exam when another published session action is pressed', async () => {
    mockLookups();
    mockResultsDefaults();
    const first = makeExamination({
      exam_id: 101,
      name: 'Midterm',
      status: 'published',
      sessions: [
        {
          ...makeExamination().sessions[0],
          session_id: 201,
          workflow_status: 'published',
          can_enter: false,
        },
      ],
    });
    const second = makeExamination({
      exam_id: 102,
      name: 'Final',
      status: 'published',
      sessions: [
        {
          ...makeExamination().sessions[0],
          session_id: 202,
          workflow_status: 'published',
          can_enter: false,
        },
      ],
    });
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(
        makeExaminationsRead({examinations: [first, second]}),
      );
    jest.spyOn(marksApi, 'listMarkCorrectionRequests').mockResolvedValue([]);
    const listingSpy = jest
      .spyOn(marksApi, 'examResultsListing')
      .mockImplementation(async examId =>
        examId === 102
          ? makeListing([
              makeStudentResult({
                student_id: 2,
                name: 'Rahul Shah',
                admission_no: 'ADM002',
              }),
            ])
          : makeListing([makeStudentResult()]),
      );

    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('teacher-marks-tab-results'));
    expect(await screen.findByTestId('marks-result-row-1')).toBeTruthy();
    expect(
      screen.getByTestId('marks-results-exam').props.accessibilityValue.text,
    ).toBe('Midterm');
    expect(listingSpy).toHaveBeenCalledWith(
      101,
      expect.objectContaining({result_status: 'published'}),
    );

    await fireEvent.press(screen.getByTestId('teacher-marks-tab-overview'));
    await fireEvent.press(screen.getByTestId('marks-session-action-202'));

    expect(await screen.findByTestId('marks-result-row-2')).toBeTruthy();
    expect(screen.queryByTestId('marks-result-row-1')).toBeNull();
    expect(
      screen.getByTestId('marks-results-exam').props.accessibilityValue.text,
    ).toBe('Final');
    expect(listingSpy).toHaveBeenCalledWith(
      102,
      expect.objectContaining({result_status: 'published'}),
    );
  });

  it('filters examinations via the server query and local search, then resets', async () => {
    mockLookups();
    mockResultsDefaults();
    const first = makeExamination();
    const published = makeExamination({
      exam_id: 102,
      name: 'Final',
      status: 'published',
      sessions: [
        {
          ...first.sessions[0],
          session_id: 202,
          class_id: 4,
          class_name: 'Grade 6 - B',
          subject_id: 5,
          subject_name: 'Science',
          workflow_status: 'published',
          can_enter: false,
        },
      ],
    });
    const payload = makeExaminationsRead({examinations: [first, published]});
    const examsSpy = jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(payload);
    jest.spyOn(marksApi, 'listMarkCorrectionRequests').mockResolvedValue([]);

    const screen = await renderScreen();
    await screen.findByTestId('marks-session-row-201');
    expect(screen.getByTestId('marks-session-row-202')).toBeTruthy();

    await chooseDropdown(screen, 'marks-class-filter', 'Grade 5 - A');
    await waitFor(() => {
      expect(examsSpy).toHaveBeenCalledWith({class_id: 3});
    });
    await waitFor(() => {
      expect(screen.queryByTestId('marks-exams-loading')).toBeNull();
    });
    expect(screen.getByTestId('marks-session-row-201')).toBeTruthy();
    expect(screen.queryByTestId('marks-session-row-202')).toBeNull();

    await fireEvent.press(screen.getByTestId('marks-reset-filters'));
    await waitFor(() => {
      expect(screen.queryByTestId('marks-exams-loading')).toBeNull();
    });
    await waitFor(() => {
      expect(screen.getByTestId('marks-session-row-202')).toBeTruthy();
    });

    await chooseDropdown(screen, 'marks-status-filter', 'Scheduled');
    await waitFor(() => {
      expect(examsSpy).toHaveBeenCalledWith({status: 'scheduled'});
    });
    await waitFor(() => {
      expect(screen.queryByTestId('marks-exams-loading')).toBeNull();
    });
    expect(screen.queryByTestId('marks-session-row-202')).toBeNull();

    await fireEvent.press(screen.getByTestId('marks-reset-filters'));
    await waitFor(() => {
      expect(screen.queryByTestId('marks-exams-loading')).toBeNull();
    });
    await fireEvent.changeText(screen.getByTestId('marks-search'), 'final');
    await waitFor(() => {
      expect(screen.queryByTestId('marks-session-row-201')).toBeNull();
    });
    expect(screen.getByTestId('marks-session-row-202')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('marks-search'), 'nothing');
    expect(await screen.findByTestId('marks-exams-empty')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-reset-filters'));
    await chooseDropdown(screen, 'marks-year-filter', '2025-26');
    await waitFor(() => {
      expect(examsSpy).toHaveBeenCalledWith({year_id: 1});
    });
    expect(academicsApi.listAcademicPeriods).toHaveBeenCalledWith(1);
  });

  it('shows examination errors and retries the query', async () => {
    mockLookups();
    mockResultsDefaults();
    const pending = deferred<TeacherExaminationsRead>();
    const examsSpy = jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(makeExaminationsRead());
    jest.spyOn(marksApi, 'listMarkCorrectionRequests').mockResolvedValue([]);

    const screen = await renderScreen();
    expect(screen.getByTestId('marks-exams-loading')).toBeTruthy();
    expect(
      screen.getByTestId('marks-summary-upcoming-value').props.children,
    ).toBe('—');

    pending.reject(new Error('Exams down'));
    expect(await screen.findByTestId('marks-exams-error')).toBeTruthy();
    expect(
      await screen.findByText('Could not load examinations: Exams down'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-exams-error-retry'));
    expect(await screen.findByTestId('marks-session-row-201')).toBeTruthy();
    expect(examsSpy).toHaveBeenCalledTimes(2);
  });

  it('lists correction requests, filters them and refreshes an open request', async () => {
    mockLookups();
    mockResultsDefaults();
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(
        makeExaminationsRead({
          examinations: [],
          summary: {...makeExaminationsRead().summary, total_examinations: 0},
        }),
      );
    const requests = [
      makeCorrection({
        audit_trail: [
          {
            audit_id: 1,
            action: 'Requested',
            actor_name: 'Ms. Teacher',
            created_at: '2026-03-20T10:30:00',
            note: 'Please recheck',
          },
        ],
      }),
      makeCorrection({
        request_id: 22,
        mark_id: 32,
        student_id: null,
        student_name: null,
        status: 'approved',
        requested_score: 90,
        previous_score: 80,
      }),
      makeCorrection({
        request_id: 23,
        mark_id: 33,
        student_id: 3,
        student_name: 'Rahul Shah',
        status: 'rejected',
        requested_grade_label: 'A',
        requested_score: null,
      }),
    ];
    const listSpy = jest
      .spyOn(marksApi, 'listMarkCorrectionRequests')
      .mockResolvedValueOnce(requests)
      .mockResolvedValueOnce([
        {...requests[0], status: 'approved', student_name: 'Asha Rao Updated'},
        requests[1],
        requests[2],
      ]);

    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('teacher-marks-tab-corrections'));

    expect(await screen.findByTestId('marks-correction-row-21')).toBeTruthy();
    const expected: Record<string, string> = {
      total: '3',
      approved: '1',
      rejected: '1',
      pending: '1',
    };
    Object.entries(expected).forEach(([key, value]) => {
      expect(
        screen.getByTestId(`marks-correction-${key}-value`).props.children,
      ).toBe(value);
    });
    expect(screen.getByTestId('marks-correction-row-22')).toBeTruthy();
    expect(screen.getByTestId('marks-correction-row-23')).toBeTruthy();
    expect(screen.getByText('Mark #32')).toBeTruthy();

    await chooseDropdown(screen, 'marks-correction-status-filter', 'approved');
    await waitFor(() => {
      expect(screen.queryByTestId('marks-correction-row-21')).toBeNull();
    });
    expect(screen.getByTestId('marks-correction-row-22')).toBeTruthy();

    await chooseDropdown(screen, 'marks-correction-status-filter', 'All statuses');
    await waitFor(() => {
      expect(screen.getByTestId('marks-correction-row-21')).toBeTruthy();
    });
    await fireEvent.press(screen.getByTestId('marks-correction-view-21'));
    const sheet = within(await screen.findByTestId('correction-request-sheet'));
    expect(sheet.getByTestId('correction-request-student').props.children).toBe(
      'Asha Rao',
    );
    expect(
      within(sheet.getByTestId('correction-request-exam')).getByText('Midterm'),
    ).toBeTruthy();
    expect(
      within(sheet.getByTestId('correction-request-subject')).getByText(
        'Mathematics',
      ),
    ).toBeTruthy();
    expect(
      within(sheet.getByTestId('correction-request-date')).getByText('—'),
    ).toBeTruthy();
    expect(
      sheet.getByTestId('correction-request-previous').props.children,
    ).toBe('60');
    expect(
      sheet.getByTestId('correction-request-requested').props.children,
    ).toBe('72');
    expect(sheet.getByTestId('correction-request-change').props.children).toBe(
      '+12',
    );
    expect(sheet.getByTestId('correction-audit-0')).toBeTruthy();
    expect(sheet.getByText(/Correction decisions are admin-only/)).toBeTruthy();

    await fireEvent.press(sheet.getByTestId('correction-request-refresh'));
    await waitFor(() => {
      expect(
        within(screen.getByTestId('correction-request-sheet')).getByText(
          'Asha Rao Updated',
        ),
      ).toBeTruthy();
    });
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('shows correction request errors and retries them', async () => {
    mockLookups();
    mockResultsDefaults();
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(
        makeExaminationsRead({
          examinations: [],
          summary: {...makeExaminationsRead().summary, total_examinations: 0},
        }),
      );
    const listSpy = jest
      .spyOn(marksApi, 'listMarkCorrectionRequests')
      .mockRejectedValueOnce(new Error('Corrections down'))
      .mockResolvedValueOnce([]);

    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('teacher-marks-tab-corrections'));

    expect(await screen.findByTestId('marks-corrections-error')).toBeTruthy();
    expect(
      await screen.findByText(
        'Could not load correction requests: Corrections down',
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-corrections-error-retry'));
    expect(await screen.findByTestId('marks-corrections-empty')).toBeTruthy();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('selects the preferred results exam, renders analytics and opens student details', async () => {
    mockLookups();
    const scheduled = makeExamination();
    const published = makeExamination({
      exam_id: 102,
      name: 'Final',
      status: 'published',
      sessions: [
        {
          ...scheduled.sessions[0],
          session_id: 203,
          workflow_status: 'published',
          can_enter: false,
        },
      ],
    });
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(
        makeExaminationsRead({examinations: [scheduled, published]}),
      );
    jest.spyOn(marksApi, 'listMarkCorrectionRequests').mockResolvedValue([]);
    const overviewSpy = jest
      .spyOn(marksApi, 'examResultsOverview')
      .mockResolvedValue(makeOverview());
    const listingSpy = jest
      .spyOn(marksApi, 'examResultsListing')
      .mockResolvedValue(
        makeListing([
          makeStudentResult(),
          makeStudentResult({
            student_id: 2,
            name: 'Rahul Shah',
            admission_no: 'ADM002',
            grade: 'B',
            percentage: 68,
          }),
        ]),
      );
    jest
      .spyOn(marksApi, 'examResultsStudentDetail')
      .mockResolvedValue(makeStudentDetail());
    jest
      .spyOn(marksApi, 'examResultsHistory')
      .mockResolvedValue(makeHistory());

    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('teacher-marks-tab-results'));

    expect(await screen.findByTestId('marks-result-row-1')).toBeTruthy();
    expect(
      screen.getByTestId('marks-results-exam').props.accessibilityValue.text,
    ).toBe('Final');
    expect(overviewSpy).toHaveBeenCalledWith(102, 1);
    expect(listingSpy).toHaveBeenCalledWith(
      102,
      expect.objectContaining({
        page: 1,
        page_size: 25,
        result_status: 'published',
      }),
    );

    expect(
      screen.getByTestId('marks-results-stat-total_students-value').props
        .children,
    ).toBe('40');
    expect(
      screen.getByTestId('marks-results-stat-results_published-value').props
        .children,
    ).toBe('30');
    expect(
      screen.getByTestId('marks-results-stat-incomplete_results-value').props
        .children,
    ).toBe('10');
    expect(
      screen.getByTestId('marks-results-stat-class_average-value').props
        .children,
    ).toBe('72.5%');
    expect(
      screen.getByTestId('marks-results-stat-highest_score-value').props
        .children,
    ).toBe('98.0%');

    expect(screen.getByTestId('marks-result-row-2')).toBeTruthy();
    expect(screen.getByTestId('marks-results-distribution')).toBeTruthy();
    expect(screen.getByTestId('marks-distribution-A')).toBeTruthy();
    expect(screen.getByTestId('marks-distribution-B')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-result-view-1'));
    const sheet = within(await screen.findByTestId('student-result-sheet'));
    expect(await sheet.findByTestId('student-result-subject-4')).toBeTruthy();
    expect(sheet.getByTestId('student-result-history-102')).toBeTruthy();
    expect(sheet.getByText('Grade 5 - A')).toBeTruthy();
    expect(sheet.getByText('Good work')).toBeTruthy();

    await fireEvent.press(sheet.getByTestId('student-result-download'));
    expect(
      within(await screen.findByTestId('student-result-sheet')).getByText(
        MARKS_REPORT_CARD_NOTE,
      ),
    ).toBeTruthy();

    await fireEvent.press(
      within(screen.getByTestId('student-result-sheet')).getByLabelText('Close'),
    );
    await waitFor(() => {
      expect(screen.queryByTestId('student-result-sheet')).toBeNull();
    });
  });

  it('shows result errors, retries and reports student detail failures', async () => {
    mockLookups();
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(
        makeExaminationsRead({
          examinations: [
            makeExamination({
              exam_id: 102,
              name: 'Final',
              status: 'published',
              sessions: [
                {
                  ...makeExamination().sessions[0],
                  session_id: 203,
                  workflow_status: 'published',
                  can_enter: false,
                },
              ],
            }),
          ],
        }),
      );
    jest.spyOn(marksApi, 'listMarkCorrectionRequests').mockResolvedValue([]);
    jest
      .spyOn(marksApi, 'examResultsOverview')
      .mockResolvedValue(makeOverview());
    const listingSpy = jest
      .spyOn(marksApi, 'examResultsListing')
      .mockRejectedValueOnce(new Error('Results down'))
      .mockResolvedValueOnce(makeListing([makeStudentResult()]));
    const detailSpy = jest
      .spyOn(marksApi, 'examResultsStudentDetail')
      .mockRejectedValueOnce(new Error('Detail down'))
      .mockResolvedValueOnce(makeStudentDetail());
    jest
      .spyOn(marksApi, 'examResultsHistory')
      .mockResolvedValue(makeHistory());

    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('teacher-marks-tab-results'));

    expect(await screen.findByTestId('marks-results-error')).toBeTruthy();
    expect(
      await screen.findByText(
        'Could not load examination results: Results down',
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestId('marks-results-stat-total_students-value').props
        .children,
    ).toBe('40');

    await fireEvent.press(screen.getByTestId('marks-results-error-retry'));
    expect(await screen.findByTestId('marks-result-row-1')).toBeTruthy();
    expect(listingSpy).toHaveBeenCalledTimes(2);

    await fireEvent.press(screen.getByTestId('marks-result-view-1'));
    const sheet = within(await screen.findByTestId('student-result-sheet'));
    expect(await sheet.findByTestId('student-result-error')).toBeTruthy();
    expect(
      await sheet.findByText('Could not load student result: Detail down'),
    ).toBeTruthy();

    await fireEvent.press(sheet.getByTestId('student-result-retry'));
    await waitFor(() => {
      expect(detailSpy).toHaveBeenCalledTimes(2);
    });
    expect(
      await within(screen.getByTestId('student-result-sheet')).findByTestId(
        'student-result-subject-4',
      ),
    ).toBeTruthy();
  });

  it('filters and paginates results, and shows the export notice', async () => {
    mockLookups();
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(
        makeExaminationsRead({
          examinations: [
            makeExamination({
              exam_id: 102,
              name: 'Final',
              status: 'published',
              sessions: [
                {
                  ...makeExamination().sessions[0],
                  session_id: 203,
                  workflow_status: 'published',
                  can_enter: false,
                },
              ],
            }),
          ],
        }),
      );
    jest.spyOn(marksApi, 'listMarkCorrectionRequests').mockResolvedValue([]);
    jest
      .spyOn(marksApi, 'examResultsOverview')
      .mockResolvedValue(makeOverview());
    const pageOneItems = Array.from({length: 25}, (_, index) =>
      makeStudentResult({
        student_id: index + 1,
        name: `Student ${index + 1}`,
        admission_no: `ADM${String(index + 1).padStart(3, '0')}`,
      }),
    );
    const listingSpy = jest
      .spyOn(marksApi, 'examResultsListing')
      .mockImplementation(async (_examId, params) => {
        if (params.page === 2) {
          return makeListing(
            Array.from({length: 5}, (_, index) =>
              makeStudentResult({
                student_id: index + 26,
                name: `Student ${index + 26}`,
              }),
            ),
            {total: 30, page: 2, total_pages: 2},
          );
        }
        return makeListing(pageOneItems, {
          total: 30,
          page: 1,
          total_pages: 2,
        });
      });
    jest
      .spyOn(marksApi, 'examResultsStudentDetail')
      .mockResolvedValue(makeStudentDetail());
    jest
      .spyOn(marksApi, 'examResultsHistory')
      .mockResolvedValue(makeHistory());

    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('teacher-marks-tab-results'));

    expect(await screen.findByTestId('marks-results-pager')).toBeTruthy();
    expect(screen.getByText('Showing 1–25 of 30 students')).toBeTruthy();
    expect(screen.getByText('Grade distribution (This page)')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Next page'));
    await waitFor(() => {
      expect(listingSpy).toHaveBeenCalledWith(
        102,
        expect.objectContaining({page: 2}),
      );
    });
    expect(await screen.findByText('Showing 26–30 of 30 students')).toBeTruthy();

    await chooseDropdown(screen, 'marks-results-class', 'Grade 5 - A');
    await waitFor(() => {
      expect(listingSpy).toHaveBeenCalledWith(
        102,
        expect.objectContaining({page: 1, class_id: 3}),
      );
    });

    await chooseDropdown(screen, 'marks-results-subject', 'Mathematics');
    await waitFor(() => {
      expect(listingSpy).toHaveBeenCalledWith(
        102,
        expect.objectContaining({subject_id: 4}),
      );
    });

    const callsBeforeSearch = listingSpy.mock.calls.length;
    await fireEvent.changeText(
      screen.getByTestId('marks-results-search'),
      'Asha',
    );
    expect(listingSpy.mock.calls.length).toBe(callsBeforeSearch);
    await fireEvent.press(screen.getByTestId('marks-results-apply'));
    await waitFor(() => {
      expect(listingSpy).toHaveBeenCalledWith(
        102,
        expect.objectContaining({search: 'Asha'}),
      );
    });

    await fireEvent.press(screen.getByTestId('marks-results-export'));
    expect(await screen.findByTestId('marks-export-notice')).toBeTruthy();
    expect(screen.getByText(MARKS_EXPORT_RESULTS_NOTE)).toBeTruthy();
  });

  it('shows the no accessible examination empty state on Results', async () => {
    mockLookups();
    mockResultsDefaults();
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(
        makeExaminationsRead({
          examinations: [
            makeExamination({
              exam_id: 103,
              name: 'Empty exam',
              sessions: [],
            }),
          ],
        }),
      );
    jest.spyOn(marksApi, 'listMarkCorrectionRequests').mockResolvedValue([]);

    const screen = await renderScreen();
    await fireEvent.press(screen.getByTestId('teacher-marks-tab-results'));

    expect(await screen.findByTestId('marks-results-no-exam')).toBeTruthy();
    expect(screen.getByText('No accessible examination')).toBeTruthy();
  });
});
