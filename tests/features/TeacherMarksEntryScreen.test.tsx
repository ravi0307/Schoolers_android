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
import type {GradeLevel} from '@/features/academics/types';
import * as marksApi from '@/features/marks/api';
import {TeacherMarksEntryScreen} from '@/features/marks/screens/TeacherMarksEntryScreen';
import type {
  MarkCorrectionRequest,
  MarkWriteResponse,
  RosterStudent,
  SessionRoster,
  TeacherExamination,
  TeacherExaminationSession,
  TeacherExaminationsRead,
} from '@/features/marks/types';
import {
  MARKS_BULK_IMPORT_NOTE,
  MARKS_CORRECTION_REQUEST_NOTE,
  MARKS_EXPORT_SESSION_NOTE,
  MARKS_IMPORT_TEMPLATE_NOTE,
  MARKS_READ_ONLY_NOTE,
} from '@/features/marks/utils';

function makeSessionRow(
  overrides: Partial<TeacherExaminationSession> = {},
): TeacherExaminationSession {
  return {
    session_id: 11,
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
    total_students: 1,
    entered: 0,
    missing: 1,
    draft: 0,
    submitted: 0,
    published: 0,
    pending_corrections: 0,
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
    sessions: [makeSessionRow()],
    pending_corrections: 0,
    ...overrides,
  };
}

function makeExamsRead(
  examinations: TeacherExamination[] = [makeExamination()],
): TeacherExaminationsRead {
  return {
    examinations,
    summary: {
      total_examinations: examinations.length,
      upcoming: examinations.length,
      active: 0,
      pending_marks: 0,
      drafts: 0,
      submitted: 0,
      published: 0,
      pending_corrections: 0,
    },
  };
}

function makeStudent(
  overrides: Partial<RosterStudent> = {},
): RosterStudent {
  return {
    student_id: 1,
    admission_no: 'ADM001',
    name: 'Asha Rao',
    mark_id: null,
    score: null,
    max_marks: 100,
    percentage: null,
    grade: null,
    assessment_status: 'present',
    result_status: null,
    workflow_status: 'draft',
    is_withheld: false,
    subject_id: 4,
    remarks: null,
    ...overrides,
  };
}

function buildRoster(
  students: RosterStudent[] = [makeStudent()],
  overrides: Partial<SessionRoster> = {},
): SessionRoster {
  const total = students.length;
  const entered = students.filter(
    row => row.mark_id != null || row.score != null || row.grade != null,
  ).length;
  const missing = students.filter(
    row => row.assessment_status === 'missing',
  ).length;
  return {
    session_id: 11,
    class_id: 3,
    subject_id: 4,
    max_marks: 100,
    passing_marks: 35,
    result_format: 'marks',
    grade_scale_id: null,
    students,
    summary: {
      total,
      entered,
      missing,
      absent: students.filter(row => row.assessment_status === 'absent')
        .length,
      exempt: 0,
      entered_pct: total ? Math.round((100 * entered) / total) : 0,
      missing_pct: total ? Math.round((100 * missing) / total) : 0,
    },
    last_saved: null,
    ...overrides,
  };
}

function makeMarkResponse(
  overrides: Partial<MarkWriteResponse> = {},
): MarkWriteResponse {
  return {
    mark_id: 41,
    student_id: 1,
    subject_id: 4,
    term: 'Term 1',
    score: 72,
    max_marks: 100,
    grade_level_id: null,
    result_format: 'marks',
    workflow_status: 'draft',
    assessment_status: 'present',
    result_status: null,
    is_withheld: false,
    examination_session_id: 11,
    ...overrides,
  };
}

function makeCorrectionResponse(
  overrides: Partial<MarkCorrectionRequest> = {},
): MarkCorrectionRequest {
  return {
    request_id: 21,
    mark_id: 31,
    requested_score: 82,
    requested_grade_level_id: null,
    requested_assessment_status: 'present',
    reason: 'Recheck',
    status: 'pending',
    requested_by: 7,
    requested_by_staff: 1,
    decided_by: null,
    decision_note: null,
    created_at: '2026-03-20T10:30:00',
    ...overrides,
  };
}

function makeGradeLevel(label: string, levelId: number): GradeLevel {
  return {
    level_id: levelId,
    scale_id: 5,
    label,
    rank: levelId,
    min_score: null,
    max_score: null,
    description: null,
    grade_point: null,
    remark: null,
  };
}

function makePublishedRoster(): SessionRoster {
  return buildRoster([
    makeStudent({
      student_id: 1,
      admission_no: 'ADM001',
      name: 'Asha Rao',
      mark_id: 31,
      score: 60,
      percentage: 60,
      assessment_status: 'present',
      result_status: 'passed',
      workflow_status: 'published',
      remarks: 'Good',
      roll_no: 101,
    }),
    makeStudent({
      student_id: 2,
      admission_no: 'ADM002',
      name: 'Rahul Shah',
      mark_id: 32,
      score: null,
      percentage: null,
      assessment_status: 'absent',
      result_status: 'failed',
      workflow_status: 'published',
      roll_no: 102,
    }),
  ]);
}

function makePublishedExams(): TeacherExaminationsRead {
  return makeExamsRead([
    makeExamination({
      status: 'published',
      sessions: [
        makeSessionRow({
          status: 'published',
          workflow_status: 'published',
          can_enter: false,
        }),
      ],
    }),
  ]);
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

async function renderScreen(options: {
  sessionId?: number;
  navigation?: {navigate: jest.Mock};
} = {}) {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const navigation = options.navigation ?? {navigate: jest.fn()};
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <TeacherMarksEntryScreen
        route={{params: {sessionId: options.sessionId ?? 11}}}
        navigation={navigation}
      />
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

function counterValue(screen: Screen, key: string): string {
  return String(
    screen.getByTestId(`marks-entry-counter-${key}-value`).props.children,
  );
}

describe('TeacherMarksEntryScreen', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('renders the unavailable state for sessions outside the teacher scope', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([]));
    jest.spyOn(marksApi, 'sessionRoster').mockResolvedValue(buildRoster());

    const screen = await renderScreen();

    expect(await screen.findByTestId('marks-entry-unavailable')).toBeTruthy();
    expect(screen.getByText('Session unavailable')).toBeTruthy();

    await fireEvent.press(
      screen.getByText('Back to Marks & Examinations'),
    );
    expect(screen.navigation.navigate).toHaveBeenCalledWith('TeacherMarks');
  });

  it('shows examination errors and retries roster and examination queries', async () => {
    const examsSpy = jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockRejectedValueOnce(new Error('Exams down'))
      .mockResolvedValueOnce(makeExamsRead([makeExamination()]));
    const rosterSpy = jest
      .spyOn(marksApi, 'sessionRoster')
      .mockResolvedValue(buildRoster([makeStudent()]));

    const screen = await renderScreen();

    expect(await screen.findByTestId('marks-entry-error')).toBeTruthy();
    expect(await screen.findByText('Exams down')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-error-retry'));

    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();
    expect(examsSpy).toHaveBeenCalledTimes(2);
    expect(rosterSpy).toHaveBeenCalledTimes(2);
  });

  it('renders a read-only published session and retries roster failures', async () => {
    const roster = makePublishedRoster();
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makePublishedExams());
    const rosterSpy = jest
      .spyOn(marksApi, 'sessionRoster')
      .mockRejectedValueOnce(new Error('Roster down'))
      .mockResolvedValueOnce(roster);

    const screen = await renderScreen();

    expect(await screen.findByTestId('marks-entry-error')).toBeTruthy();
    expect(await screen.findByText('Roster down')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-error-retry'));
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();
    expect(rosterSpy).toHaveBeenCalledTimes(2);

    expect(screen.getByTestId('marks-entry-readonly')).toBeTruthy();
    expect(screen.getByText(MARKS_READ_ONLY_NOTE)).toBeTruthy();
    expect(screen.getByTestId('marks-entry-exam-name').props.children).toBe(
      'Midterm',
    );
    expect(screen.getByText('2026-27')).toBeTruthy();
    expect(screen.getByText('Term 1')).toBeTruthy();
    expect(screen.getByText('Grade 5 - A')).toBeTruthy();
    expect(screen.getByText('Mathematics')).toBeTruthy();
    expect(
      within(screen.getByTestId('marks-entry-workflow')).getByText('Published'),
    ).toBeTruthy();

    expect(counterValue(screen, 'total')).toBe('2');
    expect(counterValue(screen, 'entered')).toBe('2');
    expect(counterValue(screen, 'missing')).toBe('0');
    expect(counterValue(screen, 'passed')).toBe('1');
    expect(counterValue(screen, 'failed')).toBe('1');
    expect(counterValue(screen, 'average')).toBe('60');
    expect(counterValue(screen, 'highest')).toBe('60');
    expect(counterValue(screen, 'lowest')).toBe('60');

    expect(screen.queryByTestId('marks-entry-score-1')).toBeNull();
    expect(screen.getByTestId('marks-entry-value-1').props.children).toBe('60');
    expect(
      within(screen.getByTestId('marks-entry-result-1')).getByText('Passed'),
    ).toBeTruthy();
    expect(screen.getByTestId('marks-entry-value-2').props.children).toBe('—');
    expect(
      within(screen.getByTestId('marks-entry-result-2')).getByText('Failed'),
    ).toBeTruthy();
    expect(screen.getByTestId('marks-entry-correction-1')).toBeTruthy();
    expect(screen.getByTestId('marks-entry-correction-2')).toBeTruthy();
    expect(screen.getByText(/Roll: 101/)).toBeTruthy();
    expect(screen.getByText(/Remarks: Good/)).toBeTruthy();
    expect(
      screen.getByTestId('marks-entry-save-all').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(
      screen.getByTestId('marks-entry-review').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(
      screen.getByTestId('marks-entry-submit').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(
      screen.getByTestId('marks-entry-import-toggle').props.accessibilityState
        .disabled,
    ).toBe(true);

    await fireEvent.press(screen.getByTestId('marks-entry-back'));
    expect(screen.navigation.navigate).toHaveBeenCalledWith('TeacherMarks');
  });

  it('saves draft rows with validation, create/update payloads and API errors', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));

    let roster = buildRoster([
      makeStudent({student_id: 1, name: 'Asha Rao', roll_no: 101}),
      makeStudent({
        student_id: 2,
        admission_no: 'ADM002',
        name: 'Rahul Shah',
        mark_id: 31,
        score: 40,
        percentage: 40,
        result_status: 'failed',
        roll_no: 102,
        remarks: 'Needs improvement',
      }),
      makeStudent({
        student_id: 3,
        admission_no: 'ADM003',
        name: 'Meera Iyer',
        assessment_status: 'missing',
      }),
      makeStudent({
        student_id: 4,
        admission_no: 'ADM004',
        name: 'Vikram Das',
        mark_id: 33,
        score: 90,
        percentage: 90,
        result_status: 'passed',
        is_withheld: true,
      }),
    ]);
    const rosterSpy = jest
      .spyOn(marksApi, 'sessionRoster')
      .mockImplementation(async () => roster);
    const createSpy = jest
      .spyOn(marksApi, 'createSessionMark')
      .mockImplementation(async payload => {
        roster = buildRoster(
          roster.students.map(row =>
            row.student_id === payload.student_id
              ? {
                  ...row,
                  mark_id: 41,
                  score: payload.score ?? null,
                  percentage: payload.score ?? null,
                  assessment_status: payload.assessment_status ?? 'present',
                  result_status:
                    (payload.score ?? 0) >= 35 ? 'passed' : 'failed',
                }
              : row,
          ),
        );
        return makeMarkResponse({
          mark_id: 41,
          student_id: payload.student_id,
          score: payload.score ?? null,
        });
      });
    const updateSpy = jest
      .spyOn(marksApi, 'updateSessionMark')
      .mockImplementation(async (markId, payload) => {
        roster = buildRoster(
          roster.students.map(row =>
            row.mark_id === markId
              ? {
                  ...row,
                  score:
                    payload.assessment_status &&
                    payload.assessment_status !== 'present'
                      ? null
                      : payload.score ?? null,
                  percentage:
                    payload.assessment_status &&
                    payload.assessment_status !== 'present'
                      ? null
                      : payload.score ?? null,
                  assessment_status:
                    payload.assessment_status ?? row.assessment_status,
                  result_status:
                    payload.assessment_status &&
                    payload.assessment_status !== 'present'
                      ? null
                      : (payload.score ?? 0) >= 35
                      ? 'passed'
                      : 'failed',
                }
              : row,
          ),
        );
        return makeMarkResponse({
          mark_id: markId,
          student_id: 2,
          score: payload.score ?? null,
        });
      });

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    expect(counterValue(screen, 'total')).toBe('4');
    expect(counterValue(screen, 'entered')).toBe('2');
    expect(counterValue(screen, 'missing')).toBe('1');
    expect(counterValue(screen, 'passed')).toBe('1');
    expect(counterValue(screen, 'failed')).toBe('1');
    expect(counterValue(screen, 'average')).toBe('65');
    expect(counterValue(screen, 'highest')).toBe('90');
    expect(counterValue(screen, 'lowest')).toBe('40');

    expect(screen.getByText(/Withheld/)).toBeTruthy();
    expect(screen.queryByTestId('marks-entry-score-4')).toBeNull();
    expect(screen.getByTestId('marks-entry-value-4').props.children).toBe('90');
    expect(screen.getByTestId('marks-entry-value-3').props.children).toBe('—');

    expect(
      screen.getByTestId('marks-entry-save-all').props.accessibilityState
        .disabled,
    ).toBe(true);
    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), 'abc');
    expect(
      screen.getByTestId('marks-entry-save-all').props.accessibilityState
        .disabled,
    ).toBe(false);
    await fireEvent.press(screen.getByTestId('marks-entry-save-1'));

    expect(
      within(screen.getByTestId('marks-entry-notice')).getByText(
        'Enter a whole score of 0 or more',
      ),
    ).toBeTruthy();
    expect(createSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), '150');
    await fireEvent.press(screen.getByTestId('marks-entry-save-1'));
    expect(
      within(screen.getByTestId('marks-entry-notice')).getByText(
        'Score cannot exceed 100',
      ),
    ).toBeTruthy();
    expect(createSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), '72');
    await fireEvent.press(screen.getByTestId('marks-entry-save-1'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        session_id: 11,
        student_id: 1,
        subject_id: 4,
        assessment_status: 'present',
        score: 72,
      });
    });
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Draft saved',
      ),
    ).toBeTruthy();
    expect(rosterSpy).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(screen.getByTestId('marks-entry-score-1').props.value).toBe('72');
    });
    expect(screen.queryByTestId('marks-entry-save-1')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-2'), '88');
    await fireEvent.press(screen.getByTestId('marks-entry-save-2'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(31, {
        assessment_status: 'present',
        score: 88,
      });
    });
    await waitFor(() => {
      expect(screen.getByTestId('marks-entry-score-2').props.value).toBe('88');
    });

    await chooseDropdown(screen, 'marks-entry-status-2', 'Absent');
    expect(screen.queryByTestId('marks-entry-score-2')).toBeNull();
    await fireEvent.press(screen.getByTestId('marks-entry-save-2'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenLastCalledWith(31, {
        assessment_status: 'absent',
      });
    });
    await waitFor(() => {
      expect(screen.getByTestId('marks-entry-value-2').props.children).toBe(
        '—',
      );
    });
    expect(screen.queryByTestId('marks-entry-result-2')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), '66');
    updateSpy.mockRejectedValueOnce(new Error('Update failed'));
    await fireEvent.press(screen.getByTestId('marks-entry-save-1'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Update failed',
      ),
    ).toBeTruthy();
    expect(screen.getByTestId('marks-entry-save-1')).toBeTruthy();
    expect(screen.getByTestId('marks-entry-score-1').props.value).toBe('66');
  });

  it('retains a created mark ID when the roster refresh fails and updates on the next save', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));
    const roster = buildRoster([
      makeStudent({student_id: 1, name: 'Asha Rao'}),
    ]);
    const rosterSpy = jest
      .spyOn(marksApi, 'sessionRoster')
      .mockResolvedValueOnce(roster)
      .mockRejectedValueOnce(new Error('Roster refresh failed'))
      .mockResolvedValue(roster);
    const createSpy = jest
      .spyOn(marksApi, 'createSessionMark')
      .mockResolvedValue(
        makeMarkResponse({mark_id: 41, student_id: 1, score: 72}),
      );
    const updateSpy = jest
      .spyOn(marksApi, 'updateSessionMark')
      .mockResolvedValue(
        makeMarkResponse({mark_id: 41, student_id: 1, score: 80}),
      );

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), '72');
    await fireEvent.press(screen.getByTestId('marks-entry-save-1'));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        session_id: 11,
        student_id: 1,
        subject_id: 4,
        assessment_status: 'present',
        score: 72,
      });
    });
    await waitFor(() => {
      expect(rosterSpy).toHaveBeenCalledTimes(2);
    });
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Draft saved',
      ),
    ).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), '80');
    await fireEvent.press(screen.getByTestId('marks-entry-save-1'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(41, {
        assessment_status: 'present',
        score: 80,
      });
    });
    expect(createSpy).toHaveBeenCalledTimes(1);
  });

  it('saves all drafts, blocks invalid rows and reports save-all failures', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));
    let roster = buildRoster([
      makeStudent({student_id: 1, name: 'Asha Rao'}),
      makeStudent({
        student_id: 2,
        admission_no: 'ADM002',
        name: 'Rahul Shah',
        mark_id: 31,
        score: 40,
        percentage: 40,
      }),
    ]);
    const rosterSpy = jest
      .spyOn(marksApi, 'sessionRoster')
      .mockImplementation(async () => roster);
    const createSpy = jest
      .spyOn(marksApi, 'createSessionMark')
      .mockImplementation(async payload => {
        roster = buildRoster(
          roster.students.map(row =>
            row.student_id === payload.student_id
              ? {
                  ...row,
                  mark_id: 41,
                  score: payload.score ?? null,
                  percentage: payload.score ?? null,
                }
              : row,
          ),
        );
        return makeMarkResponse({mark_id: 41, score: payload.score ?? null});
      });
    const updateSpy = jest
      .spyOn(marksApi, 'updateSessionMark')
      .mockImplementation(async (markId, payload) => {
        roster = buildRoster(
          roster.students.map(row =>
            row.mark_id === markId
              ? {
                  ...row,
                  score: payload.score ?? null,
                  percentage: payload.score ?? null,
                }
              : row,
          ),
        );
        return makeMarkResponse({mark_id: markId, score: payload.score ?? null});
      });

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), '81');
    await fireEvent.changeText(screen.getByTestId('marks-entry-score-2'), '');
    await fireEvent.press(screen.getByTestId('marks-entry-save-all'));

    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Fix the highlighted draft before saving all rows',
      ),
    ).toBeTruthy();
    expect(createSpy).toHaveBeenCalledWith({
      session_id: 11,
      student_id: 1,
      subject_id: 4,
      assessment_status: 'present',
      score: 81,
    });
    expect(updateSpy).not.toHaveBeenCalled();
    expect(rosterSpy).toHaveBeenCalledTimes(2);

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-2'), '88');
    updateSpy.mockRejectedValueOnce(new Error('Bulk failed'));
    await fireEvent.press(screen.getByTestId('marks-entry-save-all'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Bulk failed',
      ),
    ).toBeTruthy();
    expect(updateSpy).toHaveBeenCalledWith(31, {
      assessment_status: 'present',
      score: 88,
    });
    expect(screen.getByTestId('marks-entry-save-2')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-save-all'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'All drafts saved',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByTestId('marks-entry-save-2')).toBeNull();
    });
  });

  it('reports rows that were still saving when save-all finishes', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));
    let roster = buildRoster([
      makeStudent({student_id: 1, name: 'Asha Rao'}),
      makeStudent({
        student_id: 2,
        admission_no: 'ADM002',
        name: 'Rahul Shah',
        mark_id: 31,
        score: 40,
        percentage: 40,
      }),
    ]);
    jest.spyOn(marksApi, 'sessionRoster').mockImplementation(async () => roster);

    const createDeferred = deferred<MarkWriteResponse>();
    const updateDeferred = deferred<MarkWriteResponse>();
    jest.spyOn(marksApi, 'createSessionMark').mockImplementationOnce(() =>
      createDeferred.promise.then(response => {
        roster = buildRoster(
          roster.students.map(row =>
            row.student_id === 1
              ? {...row, mark_id: 41, score: 81, percentage: 81}
              : row,
          ),
        );
        return response;
      }),
    );
    jest.spyOn(marksApi, 'updateSessionMark').mockImplementationOnce(() =>
      updateDeferred.promise.then(response => {
        roster = buildRoster(
          roster.students.map(row =>
            row.mark_id === 31 ? {...row, score: 88, percentage: 88} : row,
          ),
        );
        return response;
      }),
    );

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), '81');
    await fireEvent.changeText(screen.getByTestId('marks-entry-score-2'), '88');

    await fireEvent.press(screen.getByTestId('marks-entry-save-all'));
    await waitFor(() => {
      expect(marksApi.createSessionMark).toHaveBeenCalledTimes(1);
    });

    await fireEvent.press(screen.getByTestId('marks-entry-save-2'));
    await waitFor(() => {
      expect(marksApi.updateSessionMark).toHaveBeenCalledTimes(1);
    });

    createDeferred.resolve(makeMarkResponse({mark_id: 41, score: 81}));
    const busyNotice = within(await screen.findByTestId('marks-entry-notice'));
    expect(
      await busyNotice.findByText(
        'Some rows were still saving — try again in a moment',
      ),
    ).toBeTruthy();

    updateDeferred.resolve(makeMarkResponse({mark_id: 31, score: 88}));
    const savedNotice = within(await screen.findByTestId('marks-entry-notice'));
    expect(await savedNotice.findByText('Draft saved')).toBeTruthy();
    expect(marksApi.createSessionMark).toHaveBeenCalledTimes(1);
    expect(marksApi.updateSessionMark).toHaveBeenCalledTimes(1);
  });

  it('saves edited rows before reviewing and opens the review sheet', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));
    let roster = buildRoster([
      makeStudent({
        student_id: 1,
        name: 'Asha Rao',
        mark_id: 31,
        score: 40,
        percentage: 40,
      }),
      makeStudent({
        student_id: 2,
        admission_no: 'ADM002',
        name: 'Meera Iyer',
        assessment_status: 'missing',
      }),
    ]);
    jest.spyOn(marksApi, 'sessionRoster').mockImplementation(async () => roster);
    const updateSpy = jest
      .spyOn(marksApi, 'updateSessionMark')
      .mockImplementation(async (markId, payload) => {
        roster = buildRoster(
          roster.students.map(row =>
            row.mark_id === markId
              ? {
                  ...row,
                  score: payload.score ?? null,
                  percentage: payload.score ?? null,
                }
              : row,
          ),
        );
        return makeMarkResponse({mark_id: markId, score: payload.score ?? null});
      });

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), 'abc');
    await fireEvent.press(screen.getByTestId('marks-entry-review'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Save or correct every edited row before reviewing',
      ),
    ).toBeTruthy();
    expect(screen.queryByTestId('review-marks-sheet')).toBeNull();
    expect(updateSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), '88');
    await fireEvent.press(screen.getByTestId('marks-entry-review'));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(31, {
        assessment_status: 'present',
        score: 88,
      });
    });
    const sheet = within(await screen.findByTestId('review-marks-sheet'));
    expect(sheet.getByTestId('review-marks-total').props.children).toBe('2');
    expect(sheet.getByTestId('review-marks-entered').props.children).toBe('1');
    expect(sheet.getByTestId('review-marks-pending').props.children).toBe('1');
    expect(sheet.getByTestId('review-marks-passed').props.children).toBe('—');
    expect(sheet.getByTestId('review-marks-failed').props.children).toBe('—');
    expect(sheet.getByTestId('review-marks-student-1')).toBeTruthy();
    expect(sheet.getByTestId('review-marks-student-2')).toBeTruthy();
    expect(
      within(sheet.getByTestId('review-marks-missing')).getByText(
        '1 student still has no recorded entry. Missing marks are not treated as zero.',
      ),
    ).toBeTruthy();

    await fireEvent.press(sheet.getByTestId('review-marks-close'));
    await waitFor(() => {
      expect(screen.queryByTestId('review-marks-sheet')).toBeNull();
    });

    await fireEvent.press(screen.getByTestId('marks-entry-review'));
    const reopened = within(await screen.findByTestId('review-marks-sheet'));
    await fireEvent.press(reopened.getByTestId('review-marks-submit'));

    expect(await screen.findByTestId('marks-entry-submit-dialog')).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByTestId('review-marks-sheet')).toBeNull();
    });
    await fireEvent.press(
      within(screen.getByTestId('marks-entry-submit-dialog')).getByText(
        'Cancel',
      ),
    );
    await waitFor(() => {
      expect(screen.queryByTestId('marks-entry-submit-dialog')).toBeNull();
    });
  });

  it('warns before submitting missing marks, submits anyway and reports results', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));
    let roster = buildRoster([
      makeStudent({
        student_id: 1,
        name: 'Asha Rao',
        mark_id: 31,
        score: 40,
        percentage: 40,
      }),
      makeStudent({
        student_id: 2,
        admission_no: 'ADM002',
        name: 'Meera Iyer',
        assessment_status: 'missing',
      }),
    ]);
    jest.spyOn(marksApi, 'sessionRoster').mockImplementation(async () => roster);
    const updateSpy = jest
      .spyOn(marksApi, 'updateSessionMark')
      .mockImplementation(async (markId, payload) => {
        roster = buildRoster(
          roster.students.map(row =>
            row.mark_id === markId
              ? {
                  ...row,
                  score: payload.score ?? null,
                  percentage: payload.score ?? null,
                }
              : row,
          ),
        );
        return makeMarkResponse({mark_id: markId, score: payload.score ?? null});
      });
    const submitSpy = jest
      .spyOn(marksApi, 'submitSessionMarks')
      .mockImplementationOnce(async () => {
        roster = buildRoster(
          roster.students.map(row =>
            row.student_id === 2
              ? {...row, assessment_status: 'absent', score: null}
              : row,
          ),
        );
        return {submitted: 1, missing_student_ids: [2]};
      })
      .mockResolvedValueOnce({submitted: 2, missing_student_ids: []});

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), 'abc');
    await fireEvent.press(screen.getByTestId('marks-entry-submit'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Save or correct every edited row before submitting',
      ),
    ).toBeTruthy();
    expect(submitSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('marks-entry-score-1'), '88');
    await fireEvent.press(screen.getByTestId('marks-entry-submit'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(31, {
        assessment_status: 'present',
        score: 88,
      });
    });

    const dialog = within(await screen.findByTestId('marks-entry-submit-dialog'));
    expect(dialog.getByText('Students are still missing marks')).toBeTruthy();
    expect(
      dialog.getByText(
        'Meera Iyer has no recorded entry. Missing marks are not treated as zero — set Absent or Exempt if they did not sit the exam, or submit anyway to leave them missing.',
      ),
    ).toBeTruthy();
    await fireEvent.press(dialog.getByText('Cancel'));
    await waitFor(() => {
      expect(screen.queryByTestId('marks-entry-submit-dialog')).toBeNull();
    });
    expect(submitSpy).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('marks-entry-submit'));
    const reopened = within(
      await screen.findByTestId('marks-entry-submit-dialog'),
    );
    await fireEvent.press(reopened.getByText('Submit anyway'));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(11);
    });
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Submitted · missing: 2',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByTestId('marks-entry-submit-dialog')).toBeNull();
    });

    await fireEvent.press(screen.getByTestId('marks-entry-submit'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Marks submitted for review',
      ),
    ).toBeTruthy();
    expect(submitSpy).toHaveBeenCalledTimes(2);

    submitSpy.mockRejectedValueOnce(new Error('Submit failed'));
    await fireEvent.press(screen.getByTestId('marks-entry-submit'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Submit failed',
      ),
    ).toBeTruthy();
  });

  it('submits complete sessions directly without a missing-marks dialog', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));
    const roster = buildRoster([
      makeStudent({
        student_id: 1,
        mark_id: 31,
        score: 80,
        percentage: 80,
        result_status: 'passed',
      }),
    ]);
    jest.spyOn(marksApi, 'sessionRoster').mockResolvedValue(roster);
    const submitSpy = jest
      .spyOn(marksApi, 'submitSessionMarks')
      .mockResolvedValue({submitted: 1, missing_student_ids: []});

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-submit'));
    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(11);
    });
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Marks submitted for review',
      ),
    ).toBeTruthy();
    expect(screen.queryByTestId('marks-entry-submit-dialog')).toBeNull();
  });

  it('requires a successful roster refresh before reviewing or submitting', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));
    const roster = buildRoster([
      makeStudent({
        student_id: 1,
        mark_id: 31,
        score: 80,
        percentage: 80,
        result_status: 'passed',
      }),
    ]);
    let rosterCalls = 0;
    jest.spyOn(marksApi, 'sessionRoster').mockImplementation(async () => {
      rosterCalls += 1;
      if (rosterCalls === 2 || rosterCalls === 4) {
        throw new Error('Roster refresh failed');
      }
      return roster;
    });
    const submitSpy = jest
      .spyOn(marksApi, 'submitSessionMarks')
      .mockResolvedValue({submitted: 1, missing_student_ids: []});

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-review'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Could not refresh the roster before reviewing: Roster refresh failed',
      ),
    ).toBeTruthy();
    expect(screen.queryByTestId('review-marks-sheet')).toBeNull();

    await fireEvent.press(screen.getByTestId('marks-entry-review'));
    expect(await screen.findByTestId('review-marks-sheet')).toBeTruthy();
    await fireEvent.press(
      within(screen.getByTestId('review-marks-sheet')).getByTestId(
        'review-marks-close',
      ),
    );
    await waitFor(() => {
      expect(screen.queryByTestId('review-marks-sheet')).toBeNull();
    });

    await fireEvent.press(screen.getByTestId('marks-entry-submit'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Could not refresh the roster before submitting: Roster refresh failed',
      ),
    ).toBeTruthy();
    expect(submitSpy).not.toHaveBeenCalled();
    expect(screen.queryByTestId('marks-entry-submit-dialog')).toBeNull();

    await fireEvent.press(screen.getByTestId('marks-entry-submit'));
    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(11);
    });
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Marks submitted for review',
      ),
    ).toBeTruthy();
  });

  it('locks mark entry while a confirmed submission is pending', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));
    const roster = buildRoster([
      makeStudent({
        student_id: 1,
        name: 'Asha Rao',
        mark_id: 31,
        score: 40,
        percentage: 40,
      }),
      makeStudent({
        student_id: 2,
        admission_no: 'ADM002',
        name: 'Meera Iyer',
        assessment_status: 'missing',
      }),
    ]);
    jest.spyOn(marksApi, 'sessionRoster').mockResolvedValue(roster);
    const submitDeferred = deferred<{
      submitted: number;
      missing_student_ids: number[];
    }>();
    const submitSpy = jest
      .spyOn(marksApi, 'submitSessionMarks')
      .mockReturnValue(submitDeferred.promise);

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-submit'));
    const dialog = within(
      await screen.findByTestId('marks-entry-submit-dialog'),
    );
    await fireEvent.press(dialog.getByText('Submit anyway'));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith(11);
    });
    expect(screen.getByTestId('marks-entry-score-1').props.editable).toBe(
      false,
    );
    expect(
      screen.getByTestId('marks-entry-status-1').props.accessibilityState
        .disabled,
    ).toBe(true);

    submitDeferred.resolve({submitted: 1, missing_student_ids: [2]});
    await waitFor(() => {
      expect(screen.getByTestId('marks-entry-score-1').props.editable).toBe(
        true,
      );
    });
  });

  it('validates correction requests, sends them and surfaces API errors', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makePublishedExams());
    jest
      .spyOn(marksApi, 'sessionRoster')
      .mockResolvedValue(makePublishedRoster());
    const correctionSpy = jest
      .spyOn(marksApi, 'createMarkCorrectionRequest')
      .mockResolvedValue(makeCorrectionResponse());

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-correction-1'));
    const sheet = within(await screen.findByTestId('correction-form-sheet'));
    expect(
      within(sheet.getByTestId('correction-form-notice')).getByText(
        MARKS_CORRECTION_REQUEST_NOTE,
      ),
    ).toBeTruthy();
    expect(sheet.getByText('Current')).toBeTruthy();
    expect(sheet.getByText('Maximum')).toBeTruthy();
    expect(sheet.getByTestId('correction-value').props.value).toBe('60');

    await fireEvent.press(sheet.getByTestId('correction-submit'));
    expect(
      within(sheet.getByTestId('correction-form-error')).getByText(
        'Give a reason of at least 3 characters',
      ),
    ).toBeTruthy();
    expect(correctionSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(sheet.getByTestId('correction-reason'), 'Recheck');
    await fireEvent.changeText(sheet.getByTestId('correction-value'), '150');
    await fireEvent.press(sheet.getByTestId('correction-submit'));
    expect(
      within(sheet.getByTestId('correction-form-error')).getByText(
        'Score cannot exceed 100',
      ),
    ).toBeTruthy();
    expect(correctionSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(sheet.getByTestId('correction-value'), '82');
    await fireEvent.press(sheet.getByTestId('correction-submit'));
    await waitFor(() => {
      expect(correctionSpy).toHaveBeenCalledWith({
        mark_id: 31,
        assessment_status: 'present',
        score: 82,
        reason: 'Recheck',
      });
    });
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Correction request sent for review',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByTestId('correction-form-sheet')).toBeNull();
    });

    await fireEvent.press(screen.getByTestId('marks-entry-correction-2'));
    const absentSheet = within(
      await screen.findByTestId('correction-form-sheet'),
    );
    expect(absentSheet.queryByTestId('correction-value')).toBeNull();
    await fireEvent.changeText(
      absentSheet.getByTestId('correction-reason'),
      'Was absent',
    );
    correctionSpy.mockRejectedValueOnce(new Error('Request failed'));
    await fireEvent.press(absentSheet.getByTestId('correction-submit'));

    await waitFor(() => {
      expect(correctionSpy).toHaveBeenLastCalledWith({
        mark_id: 32,
        assessment_status: 'absent',
        reason: 'Was absent',
      });
    });
    expect(
      await within(screen.getByTestId('correction-form-sheet')).findByText(
        'Request failed',
      ),
    ).toBeTruthy();
    expect(screen.getByTestId('correction-form-sheet')).toBeTruthy();

    const rejectedSheet = within(screen.getByTestId('correction-form-sheet'));
    await fireEvent.changeText(
      rejectedSheet.getByTestId('correction-reason'),
      'Was absent on exam day',
    );
    await waitFor(() => {
      expect(
        within(screen.getByTestId('correction-form-sheet')).queryByTestId(
          'correction-form-error',
        ),
      ).toBeNull();
    });
    expect(
      rejectedSheet.getByTestId('correction-reason').props.value,
    ).toBe('Was absent on exam day');

    await fireEvent.press(
      within(screen.getByTestId('correction-form-sheet')).getByTestId(
        'correction-cancel',
      ),
    );
    await waitFor(() => {
      expect(screen.queryByTestId('correction-form-sheet')).toBeNull();
    });
  });

  it('shows informational notices for deferred export, template and import flows', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));
    jest.spyOn(marksApi, 'sessionRoster').mockResolvedValue(buildRoster());

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-export'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        MARKS_EXPORT_SESSION_NOTE,
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-import-toggle'));
    expect(await screen.findByTestId('marks-entry-import-panel')).toBeTruthy();
    expect(screen.getByText(MARKS_BULK_IMPORT_NOTE)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-download-template'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        MARKS_IMPORT_TEMPLATE_NOTE,
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-import-export'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        MARKS_EXPORT_SESSION_NOTE,
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-import-toggle'));
    await waitFor(() => {
      expect(screen.queryByTestId('marks-entry-import-panel')).toBeNull();
    });
  });

  it('paginates, changes page size and filters the roster', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));
    const students = Array.from({length: 12}, (_, index) => {
      const id = index + 1;
      return makeStudent({
        student_id: id,
        name: `Student ${id}`,
        admission_no: `ADM${String(id).padStart(3, '0')}`,
        assessment_status:
          id <= 6 ? 'present' : id <= 10 ? 'missing' : 'absent',
        result_status: id === 1 ? 'passed' : id === 2 ? 'failed' : null,
        score: id <= 6 ? 50 + id : null,
        percentage: id <= 6 ? 50 + id : null,
        mark_id: id <= 6 ? 100 + id : null,
      });
    });
    jest.spyOn(marksApi, 'sessionRoster').mockResolvedValue(buildRoster(students));

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();

    expect(
      screen.getByTestId('marks-entry-pager-range').props.children,
    ).toBe('Showing 1–10 of 12 students');
    expect(screen.getByTestId('marks-entry-row-10')).toBeTruthy();
    expect(screen.queryByTestId('marks-entry-row-11')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Next page'));
    expect(screen.getByTestId('marks-entry-row-11')).toBeTruthy();
    expect(screen.getByTestId('marks-entry-row-12')).toBeTruthy();
    expect(screen.queryByTestId('marks-entry-row-1')).toBeNull();
    expect(
      screen.getByTestId('marks-entry-pager-range').props.children,
    ).toBe('Showing 11–12 of 12 students');

    await chooseDropdown(screen, 'marks-entry-page-size', '25');
    expect(
      screen.getByTestId('marks-entry-pager-range').props.children,
    ).toBe('Showing 1–12 of 12 students');
    expect(screen.getByTestId('marks-entry-row-1')).toBeTruthy();
    expect(screen.getByTestId('marks-entry-row-12')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('marks-entry-search'), 'Student 12');
    expect(
      screen.getByTestId('marks-entry-pager-range').props.children,
    ).toBe('Showing 1–1 of 1 students');
    expect(screen.getByTestId('marks-entry-row-12')).toBeTruthy();
    expect(screen.queryByTestId('marks-entry-row-1')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('marks-entry-search'), 'ADM011');
    expect(screen.getByTestId('marks-entry-row-11')).toBeTruthy();
    expect(screen.queryByTestId('marks-entry-row-12')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('marks-entry-search'), '');
    await chooseDropdown(screen, 'marks-entry-status-filter', 'Absent');
    expect(screen.getByTestId('marks-entry-row-11')).toBeTruthy();
    expect(screen.getByTestId('marks-entry-row-12')).toBeTruthy();
    expect(screen.queryByTestId('marks-entry-row-1')).toBeNull();

    await chooseDropdown(screen, 'marks-entry-status-filter', 'All Students');
    await chooseDropdown(screen, 'marks-entry-result-filter', 'Result: Failed');
    expect(screen.getByTestId('marks-entry-row-2')).toBeTruthy();
    expect(screen.queryByTestId('marks-entry-row-1')).toBeNull();

    await chooseDropdown(screen, 'marks-entry-result-filter', 'Result: Passed');
    expect(screen.getByTestId('marks-entry-row-1')).toBeTruthy();
    expect(screen.queryByTestId('marks-entry-row-2')).toBeNull();

    await chooseDropdown(screen, 'marks-entry-result-filter', 'Result: All');
    expect(screen.getByTestId('marks-entry-row-12')).toBeTruthy();
  });

  it('supports grade-mode entry and grade correction requests', async () => {
    const levelSpy = jest
      .spyOn(academicsApi, 'listGradeLevels')
      .mockResolvedValue([
        makeGradeLevel('A', 1),
        makeGradeLevel('B', 2),
        makeGradeLevel('C', 3),
      ]);
    jest.spyOn(marksApi, 'teacherExaminations').mockResolvedValue(
      makeExamsRead([
        makeExamination({
          result_format: 'grade',
          grade_scale_id: 5,
          sessions: [
            makeSessionRow({
              result_format: 'grade',
              grade_scale_id: 5,
              max_marks: 10,
            }),
          ],
        }),
      ]),
    );
    let roster = buildRoster(
      [
        makeStudent({
          student_id: 1,
          name: 'Asha Rao',
          max_marks: 10,
        }),
        makeStudent({
          student_id: 2,
          admission_no: 'ADM002',
          name: 'Rahul Shah',
          mark_id: 32,
          score: null,
          grade: 'B',
          max_marks: 10,
          assessment_status: 'present',
          result_status: 'passed',
          workflow_status: 'published',
        }),
      ],
      {result_format: 'grade', grade_scale_id: 5, max_marks: 10},
    );
    jest.spyOn(marksApi, 'sessionRoster').mockImplementation(async () => roster);
    const createSpy = jest
      .spyOn(marksApi, 'createSessionMark')
      .mockImplementation(async payload => {
        roster = buildRoster(
          roster.students.map(row =>
            row.student_id === payload.student_id
              ? {
                  ...row,
                  mark_id: 51,
                  grade: payload.grade_label ?? null,
                  result_status: 'passed',
                }
              : row,
          ),
          {result_format: 'grade', grade_scale_id: 5, max_marks: 10},
        );
        return makeMarkResponse({
          mark_id: 51,
          grade_level_id: 1,
          result_format: 'grade',
          score: null,
        });
      });
    const correctionSpy = jest
      .spyOn(marksApi, 'createMarkCorrectionRequest')
      .mockResolvedValue(
        makeCorrectionResponse({
          mark_id: 32,
          requested_grade_level_id: 1,
          requested_score: null,
        }),
      );

    const screen = await renderScreen();
    expect(await screen.findByTestId('marks-entry-row-1')).toBeTruthy();
    expect(
      await screen.findByTestId('marks-entry-grade-hint'),
    ).toBeTruthy();
    expect(levelSpy).toHaveBeenCalledWith(5);
    expect(screen.getByText('Grades: A, B, C')).toBeTruthy();
    expect(screen.queryByTestId('marks-entry-score-1')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('marks-entry-grade-1'), ' ');
    await fireEvent.press(screen.getByTestId('marks-entry-save-1'));
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        "Enter a grade from this examination's scale",
      ),
    ).toBeTruthy();
    expect(createSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('marks-entry-grade-1'), 'A');
    await fireEvent.press(screen.getByTestId('marks-entry-save-1'));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        session_id: 11,
        student_id: 1,
        subject_id: 4,
        assessment_status: 'present',
        grade_label: 'A',
      });
    });
    await waitFor(() => {
      expect(screen.getByTestId('marks-entry-grade-1').props.value).toBe('A');
    });

    expect(screen.getByTestId('marks-entry-value-2').props.children).toBe('B');
    expect(
      within(screen.getByTestId('marks-entry-result-2')).getByText('Passed'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('marks-entry-correction-2'));
    const sheet = within(await screen.findByTestId('correction-form-sheet'));
    expect(sheet.getByText('Corrected grade')).toBeTruthy();
    expect(sheet.getByTestId('correction-value').props.value).toBe('B');
    await fireEvent.changeText(sheet.getByTestId('correction-value'), 'A');
    await fireEvent.changeText(
      sheet.getByTestId('correction-reason'),
      'Re-evaluate',
    );
    await fireEvent.press(sheet.getByTestId('correction-submit'));

    await waitFor(() => {
      expect(correctionSpy).toHaveBeenCalledWith({
        mark_id: 32,
        assessment_status: 'present',
        grade_label: 'A',
        reason: 'Re-evaluate',
      });
    });
    expect(
      await within(screen.getByTestId('marks-entry-notice')).findByText(
        'Correction request sent for review',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByTestId('correction-form-sheet')).toBeNull();
    });
  });

  it('shows the empty roster state with zeroed counters', async () => {
    jest
      .spyOn(marksApi, 'teacherExaminations')
      .mockResolvedValue(makeExamsRead([makeExamination()]));
    jest
      .spyOn(marksApi, 'sessionRoster')
      .mockResolvedValue(buildRoster([]));

    const screen = await renderScreen();

    expect(await screen.findByTestId('marks-entry-empty')).toBeTruthy();
    expect(screen.getByText('No students in this session')).toBeTruthy();
    expect(screen.queryByTestId('marks-entry-pager')).toBeNull();
    expect(counterValue(screen, 'total')).toBe('0');
    expect(counterValue(screen, 'entered')).toBe('0');
    expect(counterValue(screen, 'missing')).toBe('0');
    expect(counterValue(screen, 'passed')).toBe('—');
    expect(counterValue(screen, 'failed')).toBe('—');
    expect(counterValue(screen, 'average')).toBe('—');
    expect(counterValue(screen, 'highest')).toBe('—');
    expect(counterValue(screen, 'lowest')).toBe('—');
  });
});
