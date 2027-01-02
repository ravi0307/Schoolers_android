import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as academicsApi from '@/features/academics/api';
import * as parentMarksApi from '@/features/parent-marks/api';
import {ParentMarksScreen} from '@/features/parent-marks/screens/ParentMarksScreen';
import type {
  ParentChild,
  ParentExamination,
  ParentExaminationSession,
  ParentMarksRead,
  ParentReportCard,
  ParentStudentMarksDetail,
} from '@/features/parent-marks/types';

function makeChild(overrides: Partial<ParentChild> = {}): ParentChild {
  return {
    child_id: 7,
    child_name: 'Asha Rao',
    admission_no: 'ADM-7',
    class_name: 'Grade 5 - A',
    ...overrides,
  };
}

function makeSession(
  overrides: Partial<ParentExaminationSession> = {},
): ParentExaminationSession {
  return {
    session_id: 11,
    class_id: 3,
    class_name: 'Grade 5 - A',
    subject_id: 4,
    subject_name: 'Mathematics',
    date: '2026-06-15',
    exam_date: '2026-06-15',
    start_time: '09:00',
    end_time: '10:30',
    max_marks: 100,
    passing_marks: 35,
    status: 'published',
    workflow_status: 'published',
    child_id: 7,
    child_name: 'Asha Rao',
    child_admission_no: 'ADM-7',
    mark_id: 31,
    score: 80,
    max_marks_obtained: 100,
    percentage: 80,
    grade: 'A',
    assessment_status: 'present',
    result_status: 'passed',
    workflow_status_child: 'published',
    is_withheld: false,
    attendance: null,
    remarks: null,
    ...overrides,
  };
}

function makeExamination(
  sessions: ParentExaminationSession[],
): ParentExamination {
  return {
    exam_id: 101,
    name: 'Midterm',
    exam_type: 'Term',
    academic_year: '2026-27',
    academic_period: 'Term 1',
    exam_date: '2026-06-15',
    status: 'published',
    result_format: 'marks',
    grade_scale_id: null,
    sessions,
    child_count: 1,
    children: [],
  };
}

function makeMarksRead(sessions: ParentExaminationSession[]): ParentMarksRead {
  return {
    examinations: [makeExamination(sessions)],
    summary: {
      total_examinations: 1,
      upcoming: 0,
      completed: 1,
      results_published: sessions.length,
      total_children: 1,
    },
  };
}

function makeReportCard(): ParentReportCard {
  return {
    student_id: 7,
    student_name: 'Asha Rao',
    admission_no: 'ADM-7',
    class_name: 'Grade 5 - A',
    academic_year: '2026-27',
    academic_period: 'Term 1',
    examinations: [
      {
        exam_id: 101,
        exam_name: 'Midterm',
        exam_type: 'Term',
        exam_date: '2026-06-15',
        subjects: [
          {
            subject_id: 4,
            subject_name: 'Mathematics',
            max_marks: 100,
            passing_marks: 35,
            score: 82,
            percentage: 82,
            grade: 'A',
            assessment_status: 'present',
            result_status: 'passed',
            remarks: null,
          },
          {
            subject_id: 5,
            subject_name: 'Science',
            max_marks: 100,
            passing_marks: 35,
            score: null,
            percentage: null,
            grade: 'B',
            assessment_status: 'absent',
            result_status: null,
            remarks: null,
          },
          {
            subject_id: 6,
            subject_name: 'English',
            max_marks: 100,
            passing_marks: 35,
            score: null,
            percentage: null,
            grade: null,
            assessment_status: 'exempt',
            result_status: null,
            remarks: null,
          },
        ],
        overall_percentage: 82,
        overall_grade: 'A',
        overall_result: 'passed',
        rank: 1,
      },
    ],
    overall: {
      total_examinations: 1,
      average_percentage: 82,
      overall_grade: 'A',
      final_result: 'passed',
      rank: 1,
    },
    attendance: {
      total_days: 100,
      present_days: 92,
      absent_days: 8,
      percentage: 92,
    },
  };
}

function makeDetail(): ParentStudentMarksDetail {
  return {
    exam_id: 101,
    exam_name: 'Midterm',
    exam_type: 'Term',
    academic_year: '2026-27',
    academic_period: 'Term 1',
    exam_date: '2026-06-15',
    result_format: 'marks',
    grade_scale_id: null,
    student_id: 7,
    student_name: 'Asha Rao',
    admission_no: 'ADM-7',
    class_name: 'Grade 5 - A',
    subjects: [
      {
        subject_id: 4,
        subject_name: 'Mathematics',
        max_marks: 100,
        passing_marks: 35,
        score: 80,
        percentage: 80,
        grade: 'A',
        assessment_status: 'present',
        result_status: 'passed',
        is_withheld: false,
        remarks: null,
        rank: 1,
      },
      {
        subject_id: 5,
        subject_name: 'Science',
        max_marks: 100,
        passing_marks: 35,
        score: null,
        percentage: null,
        grade: null,
        assessment_status: 'absent',
        result_status: null,
        is_withheld: false,
        remarks: 'Absent on exam day',
        rank: null,
      },
    ],
    overall: {
      total_max_marks: 200,
      total_score: 80,
      overall_percentage: 40,
      overall_grade: 'C',
      overall_result: 'passed',
      total_subjects: 2,
      passed_subjects: 1,
      failed_subjects: 0,
    },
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

async function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {retry: false, gcTime: 0},
      mutations: {retry: false},
    },
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <ParentMarksScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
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
  jest.spyOn(academicsApi, 'listAcademicYears').mockResolvedValue([]);
  jest.spyOn(academicsApi, 'listAcademicPeriods').mockResolvedValue([]);
  jest.spyOn(academicsApi, 'listExaminationTypes').mockResolvedValue([]);
}

describe('ParentMarksScreen', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('disables child actions when no child is selected while children load or are empty', async () => {
    mockLookups();
    const children = deferred<ParentChild[]>();
    jest
      .spyOn(parentMarksApi, 'parentChildren')
      .mockReturnValue(children.promise);
    jest
      .spyOn(parentMarksApi, 'parentMarks')
      .mockResolvedValue(makeMarksRead([]));
    jest.spyOn(parentMarksApi, 'parentReportCard').mockResolvedValue(makeReportCard());
    jest
      .spyOn(parentMarksApi, 'parentExamSchedule')
      .mockResolvedValue({
        student_id: 7,
        student_name: 'Asha Rao',
        admission_no: 'ADM-7',
        class_name: 'Grade 5 - A',
        academic_year: '2026-27',
        schedules: [],
      });

    const screen = await renderScreen();
    expect(
      screen.getByTestId('parent-marks-view-report').props.accessibilityState
        .disabled,
    ).toBe(true);

    await fireEvent.press(screen.getByTestId('parent-marks-tab-exams'));
    expect(
      screen.getByTestId('parent-exams-open-schedule').props
        .accessibilityState.disabled,
    ).toBe(true);

    children.resolve([]);
    await waitFor(() => {
      expect(parentMarksApi.parentChildren).toHaveBeenCalled();
    });
    expect(
      screen.getByTestId('parent-marks-view-report').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(
      screen.getByTestId('parent-exams-open-schedule').props
        .accessibilityState.disabled,
    ).toBe(true);
  });

  it('hides unpublished and withheld scores and detail actions', async () => {
    mockLookups();
    jest
      .spyOn(parentMarksApi, 'parentChildren')
      .mockResolvedValue([makeChild()]);
    jest.spyOn(parentMarksApi, 'parentMarks').mockResolvedValue(
      makeMarksRead([
        makeSession({session_id: 11, score: 80, percentage: 80}),
        makeSession({
          session_id: 12,
          mark_id: 32,
          score: 91,
          percentage: 91,
          workflow_status_child: 'draft',
        }),
        makeSession({
          session_id: 13,
          mark_id: 33,
          score: 77,
          percentage: 77,
          is_withheld: true,
        }),
      ]),
    );
    jest.spyOn(parentMarksApi, 'parentReportCard').mockResolvedValue(makeReportCard());
    jest
      .spyOn(parentMarksApi, 'parentExamSchedule')
      .mockResolvedValue({
        student_id: 7,
        student_name: 'Asha Rao',
        admission_no: 'ADM-7',
        class_name: 'Grade 5 - A',
        academic_year: '2026-27',
        schedules: [],
      });

    const screen = await renderScreen();
    expect(await screen.findByTestId('parent-marks-row-11-7')).toBeTruthy();
    expect(screen.getByText('80/100')).toBeTruthy();
    expect(screen.getByTestId('parent-marks-view-11-7')).toBeTruthy();

    expect(screen.getByTestId('parent-marks-row-12-7')).toBeTruthy();
    expect(screen.getByTestId('parent-marks-row-13-7')).toBeTruthy();
    expect(screen.queryByText('91/100')).toBeNull();
    expect(screen.queryByText('77/100')).toBeNull();
    expect(screen.queryByText('91.0%')).toBeNull();
    expect(screen.queryByText('77.0%')).toBeNull();
    expect(screen.queryByTestId('parent-marks-view-12-7')).toBeNull();
    expect(screen.queryByTestId('parent-marks-view-13-7')).toBeNull();
    expect(screen.getAllByText('Results not published yet')).toHaveLength(2);
  });

  it('shows assessment badges in the detail sheet and the download notice inside the sheet', async () => {
    mockLookups();
    jest
      .spyOn(parentMarksApi, 'parentChildren')
      .mockResolvedValue([makeChild()]);
    jest
      .spyOn(parentMarksApi, 'parentMarks')
      .mockResolvedValue(makeMarksRead([makeSession()]));
    jest
      .spyOn(parentMarksApi, 'parentStudentMarksDetail')
      .mockResolvedValue(makeDetail());
    jest.spyOn(parentMarksApi, 'parentReportCard').mockResolvedValue(makeReportCard());
    jest
      .spyOn(parentMarksApi, 'parentExamSchedule')
      .mockResolvedValue({
        student_id: 7,
        student_name: 'Asha Rao',
        admission_no: 'ADM-7',
        class_name: 'Grade 5 - A',
        academic_year: '2026-27',
        schedules: [],
      });

    const screen = await renderScreen();
    expect(await screen.findByTestId('parent-marks-row-11-7')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('parent-marks-view-11-7'));

    const sheet = within(await screen.findByTestId('parent-marks-detail-sheet'));
    expect(await sheet.findByTestId('parent-marks-subject-5')).toBeTruthy();
    const absentSubject = within(sheet.getByTestId('parent-marks-subject-5'));
    expect(absentSubject.getByText('Absent')).toBeTruthy();

    await fireEvent.press(sheet.getByTestId('parent-marks-download-report'));
    expect(
      await sheet.findByTestId('parent-marks-detail-notice'),
    ).toBeTruthy();
    expect(
      sheet.getByText(
        'Report card downloads are not available in the Android app yet. Use the web portal to download report cards.',
      ),
    ).toBeTruthy();
  });

  it('shows grade fallbacks and assessment badges in the report card tab and sheet', async () => {
    mockLookups();
    jest
      .spyOn(parentMarksApi, 'parentChildren')
      .mockResolvedValue([makeChild()]);
    jest
      .spyOn(parentMarksApi, 'parentMarks')
      .mockResolvedValue(makeMarksRead([makeSession()]));
    jest
      .spyOn(parentMarksApi, 'parentReportCard')
      .mockResolvedValue(makeReportCard());
    jest
      .spyOn(parentMarksApi, 'parentExamSchedule')
      .mockResolvedValue({
        student_id: 7,
        student_name: 'Asha Rao',
        admission_no: 'ADM-7',
        class_name: 'Grade 5 - A',
        academic_year: '2026-27',
        schedules: [],
      });

    const screen = await renderScreen();
    expect(await screen.findByTestId('parent-marks-row-11-7')).toBeTruthy();
    await chooseDropdown(screen, 'parent-marks-child-filter', 'Asha Rao');
    await fireEvent.press(screen.getByTestId('parent-marks-tab-report'));

    const reportTab = within(await screen.findByTestId('parent-report-panel'));
    expect(await reportTab.findByTestId('parent-report-exam-101')).toBeTruthy();
    expect(reportTab.getByText('82/100 · Grade: A')).toBeTruthy();
    expect(reportTab.getByText('Grade: B')).toBeTruthy();
    expect(reportTab.getByText('Absent')).toBeTruthy();
    expect(reportTab.getByText('Exempt')).toBeTruthy();
    expect(reportTab.getByText('Passed')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('parent-marks-view-report'));
    const sheet = within(
      await screen.findByTestId('parent-report-card-sheet'),
    );
    expect(sheet.getByText('82/100 · Grade: A')).toBeTruthy();
    expect(sheet.getByText('Grade: B')).toBeTruthy();
    expect(sheet.getByText('Absent')).toBeTruthy();
    expect(sheet.getByText('Exempt')).toBeTruthy();
  });
});
