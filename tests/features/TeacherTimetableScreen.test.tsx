import React from 'react';
import {Alert, StyleSheet} from 'react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as timetableApi from '@/features/timetable/api';
import {TeacherTimetableScreen} from '@/features/timetable/screens/TeacherTimetableScreen';
import type {
  AcademicYear,
  Period,
  SchoolClass,
  Subject,
  Teacher,
  TeacherResponsibilities,
  TeacherTimetableDay,
  TeacherTimetableEntry,
  TeacherTimetableWeek,
  TimetableEntry,
  TimetableWeek,
} from '@/features/timetable/types';

const NOW = new Date(2026, 11, 23, 10, 15, 0); // Wednesday 23 Dec 2026, 10:15
const WEEK_START = '2026-12-21';

function freezeClock() {
  jest.useFakeTimers({
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'hrtime',
      'performance',
    ],
  });
  jest.setSystemTime(NOW);
}

const PERIOD_TIMES: Record<number, [string, string]> = {
  1: ['09:00', '09:45'],
  2: ['09:45', '10:30'],
  3: ['10:30', '11:15'],
  4: ['11:15', '12:00'],
};

const CLASS_NAMES: Record<number, string> = {
  1: 'Grade 4',
  2: 'Grade 5',
  3: 'Grade 6',
};

const SUBJECT_NAMES: Record<number, string> = {
  1: 'Math',
  2: 'Science',
  3: 'English',
};

function makeYear(overrides: Partial<AcademicYear> = {}): AcademicYear {
  return {
    year_id: 2,
    school_id: 1,
    name: '2026 – 2027',
    start_date: '2026-04-01',
    end_date: '2027-03-31',
    is_active: true,
    is_founding: false,
    ...overrides,
  };
}

function makePeriod(overrides: Partial<Period> = {}): Period {
  return {
    period_id: 1,
    period_no: 1,
    period_time: '9:00 AM - 9:45 AM',
    period_start_time: null,
    period_end_time: null,
    ...overrides,
  };
}

function makeSubject(overrides: Partial<Subject> = {}): Subject {
  return {
    subject_id: 1,
    school_id: 1,
    name: 'Math',
    code: 'MATH',
    description: null,
    is_active: true,
    classes_assigned: 1,
    ...overrides,
  };
}

function makeTeacher(overrides: Partial<Teacher> = {}): Teacher {
  return {
    teacher_id: 5,
    staff_id: 50,
    school_id: 1,
    name: 'Neha Shah',
    role: 'teacher',
    role_title: null,
    person_type: 'staff',
    is_active: true,
    ...overrides,
  };
}

function makeClass(overrides: Partial<SchoolClass> = {}): SchoolClass {
  return {
    class_id: 1,
    school_id: 1,
    name: 'Grade 4',
    class_teacher_staff_id: 50,
    class_teacher_id: 5,
    student_count: 24,
    ...overrides,
  };
}

function makeTeacherEntry(
  overrides: Partial<TeacherTimetableEntry> = {},
): TeacherTimetableEntry {
  return {
    entry_id: 300,
    school_id: 1,
    class_id: 1,
    class_name: 'Grade 4',
    subject_id: 1,
    subject_name: 'Math',
    teacher_id: 5,
    teacher_name: 'Neha Shah',
    period_id: 1,
    period_no: 1,
    period_start_time: '09:00:00',
    period_end_time: '09:45:00',
    day_of_week: 'Mon',
    date: '2026-12-21',
    is_holiday_override: false,
    is_active_on_date: true,
    ...overrides,
  };
}

function lesson(
  entryId: number,
  day: string,
  date: string,
  periodId: number,
  subjectId: number | null,
  classId: number,
  overrides: Partial<TeacherTimetableEntry> = {},
): TeacherTimetableEntry {
  const [start, end] = PERIOD_TIMES[periodId];
  return makeTeacherEntry({
    entry_id: entryId,
    day_of_week: day,
    date,
    period_id: periodId,
    period_no: periodId,
    period_start_time: `${start}:00`,
    period_end_time: `${end}:00`,
    subject_id: subjectId,
    subject_name: subjectId ? SUBJECT_NAMES[subjectId] : null,
    class_id: classId,
    class_name: CLASS_NAMES[classId],
    teacher_id: 5,
    teacher_name: 'Neha Shah',
    ...overrides,
  });
}

function makeEntry(overrides: Partial<TimetableEntry> = {}): TimetableEntry {
  return {
    entry_id: 400,
    school_id: 1,
    class_id: 1,
    day_of_week: 'Mon',
    period_id: 1,
    period_start_time: null,
    period_end_time: null,
    subject_id: 1,
    teacher_id: 5,
    created_on: null,
    created_by: null,
    is_holiday_override: false,
    ...overrides,
  };
}

const PERIODS: Period[] = [
  makePeriod({period_id: 1, period_no: 1, period_time: '9:00 AM - 9:45 AM'}),
  makePeriod({period_id: 2, period_no: 2, period_time: '9:45 AM - 10:30 AM'}),
  makePeriod({period_id: 3, period_no: 3, period_time: '10:30 AM - 11:15 AM'}),
  makePeriod({period_id: 4, period_no: 4, period_time: '11:15 AM - 12:00 PM'}),
];

const SUBJECTS: Subject[] = [
  makeSubject({subject_id: 1, name: 'Math', code: 'MATH'}),
  makeSubject({subject_id: 2, name: 'Science', code: 'SCI'}),
  makeSubject({subject_id: 3, name: 'English', code: 'ENG'}),
];

const TEACHERS: Teacher[] = [
  makeTeacher({teacher_id: 5, staff_id: 50, name: 'Neha Shah'}),
  makeTeacher({teacher_id: 6, staff_id: 60, name: 'Arjun Rao'}),
];

const CLASSES: SchoolClass[] = [
  makeClass({class_id: 1, name: 'Grade 4'}),
  makeClass({class_id: 2, name: 'Grade 5'}),
  makeClass({class_id: 3, name: 'Grade 6', class_teacher_staff_id: null, class_teacher_id: null}),
];

const RESPONSIBILITIES: TeacherResponsibilities = {
  staff_id: 50,
  class_teacher_classes: [{class_id: 1}],
  subject_assignments: [{class_id: 2}],
  permissions: [],
};

function makeWeekDay(
  day_of_week: string,
  date: string,
  entries: TeacherTimetableEntry[],
  overrides: Partial<TeacherTimetableDay> = {},
): TeacherTimetableDay {
  return {
    school_id: 1,
    staff_id: 50,
    day_of_week,
    date,
    is_holiday: false,
    is_school_day: true,
    holiday_name: null,
    academic_events: [],
    entries,
    ...overrides,
  };
}

/**
 * 13 weekly lessons: Mon 4, Tue 2, Wed 4, Thu 2, Fri 1 (an override on the
 * Christmas holiday).
 */
function makeTeacherWeek(
  overrides: Partial<TeacherTimetableWeek> = {},
): TeacherTimetableWeek {
  return {
    school_id: 1,
    staff_id: 50,
    week_start: WEEK_START,
    week_end: '2026-12-27',
    days: [
      makeWeekDay('Mon', '2026-12-21', [
        lesson(301, 'Mon', '2026-12-21', 1, 1, 1),
        lesson(302, 'Mon', '2026-12-21', 2, 2, 2),
        lesson(303, 'Mon', '2026-12-21', 3, 3, 1),
        lesson(304, 'Mon', '2026-12-21', 4, 1, 2),
      ]),
      makeWeekDay('Tue', '2026-12-22', [
        lesson(305, 'Tue', '2026-12-22', 1, 1, 1),
        lesson(306, 'Tue', '2026-12-22', 2, 3, 2),
      ]),
      makeWeekDay('Wed', '2026-12-23', [
        lesson(307, 'Wed', '2026-12-23', 1, 2, 2),
        lesson(308, 'Wed', '2026-12-23', 2, 1, 1),
        lesson(309, 'Wed', '2026-12-23', 3, 3, 2),
        lesson(311, 'Wed', '2026-12-23', 4, 2, 1),
      ]),
      makeWeekDay('Thu', '2026-12-24', [
        lesson(312, 'Thu', '2026-12-24', 1, 3, 1),
        lesson(313, 'Thu', '2026-12-24', 2, 1, 2),
      ]),
      makeWeekDay(
        'Fri',
        '2026-12-25',
        [
          lesson(314, 'Fri', '2026-12-25', 1, 1, 1, {
            is_holiday_override: true,
          }),
        ],
        {
          is_holiday: true,
          is_school_day: false,
          holiday_name: 'Christmas',
        },
      ),
      makeWeekDay('Sat', '2026-12-26', [], {is_school_day: false}),
      makeWeekDay('Sun', '2026-12-27', [], {is_school_day: false}),
    ],
    ...overrides,
  };
}

function emptyTeacherWeek(weekStart = WEEK_START): TeacherTimetableWeek {
  return {
    school_id: 1,
    staff_id: 50,
    week_start: weekStart,
    week_end: weekStart,
    days: [],
  };
}

const ANNUAL_DAY = {
  event_id: 1,
  title: 'Annual Day',
  event_type: 'other',
  start_date: '2026-12-23',
  end_date: '2026-12-23',
};

function makeTeacherDay(
  day: string,
  overrides: Partial<TeacherTimetableDay> = {},
): TeacherTimetableDay {
  if (day === '2026-12-23') {
    return makeWeekDay(
      'Wed',
      day,
      [
        lesson(307, 'Wed', day, 1, 2, 2),
        lesson(308, 'Wed', day, 2, 1, 1),
        lesson(309, 'Wed', day, 3, 3, 2),
      ],
      {academic_events: [ANNUAL_DAY], ...overrides},
    );
  }
  if (day === '2026-12-24') {
    return makeWeekDay('Thu', day, [], {
      is_holiday: true,
      is_school_day: false,
      holiday_name: 'Christmas',
      ...overrides,
    });
  }
  return makeWeekDay('Mon', day, [], overrides);
}

function makeClassWeek(
  classId: number,
  weekStart = WEEK_START,
  overrides: Partial<TimetableWeek> = {},
): TimetableWeek {
  const day = (
    day_of_week: string,
    date: string,
    entries: TimetableEntry[],
  ) => ({
    day_of_week,
    date,
    is_holiday: false,
    is_school_day: true,
    holiday_name: null,
    entries,
  });
  if (classId === 2) {
    return {
      class_id: 2,
      school_id: 1,
      week_start: weekStart,
      week_end: '2026-12-27',
      days: [
        day('Mon', '2026-12-21', [
          makeEntry({
            entry_id: 501,
            class_id: 2,
            day_of_week: 'Mon',
            period_id: 1,
            subject_id: 3,
            teacher_id: 6,
          }),
        ]),
        day('Tue', '2026-12-22', []),
        day('Wed', '2026-12-23', []),
        day('Thu', '2026-12-24', []),
        day('Fri', '2026-12-25', []),
      ],
      ...overrides,
    };
  }
  return {
    class_id: 1,
    school_id: 1,
    week_start: weekStart,
    week_end: '2026-12-27',
    days: [
      day('Mon', '2026-12-21', [
        makeEntry({entry_id: 401, day_of_week: 'Mon', period_id: 1}),
        makeEntry({
          entry_id: 402,
          day_of_week: 'Mon',
          period_id: 3,
          subject_id: 3,
        }),
      ]),
      day('Tue', '2026-12-22', [
        makeEntry({
          entry_id: 403,
          day_of_week: 'Tue',
          period_id: 2,
          subject_id: 2,
          teacher_id: 6,
        }),
      ]),
      day('Wed', '2026-12-23', [
        makeEntry({entry_id: 404, day_of_week: 'Wed', period_id: 2}),
        makeEntry({
          entry_id: 405,
          day_of_week: 'Wed',
          period_id: 4,
          subject_id: 2,
          teacher_id: 6,
        }),
        makeEntry({
          entry_id: 406,
          day_of_week: 'Wed',
          period_id: 3,
          subject_id: null,
          teacher_id: null,
        }),
      ]),
      day('Thu', '2026-12-24', []),
      day('Fri', '2026-12-25', []),
    ],
    ...overrides,
  };
}

const clients: QueryClient[] = [];

async function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <TeacherTimetableScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

type Screen = Awaited<ReturnType<typeof renderScreen>>;

interface MockOptions {
  weekImpl?: (weekStart?: string) => Promise<TeacherTimetableWeek>;
  dayImpl?: (day: string) => Promise<TeacherTimetableDay>;
  classWeekImpl?: (
    classId: number,
    weekStart?: string,
  ) => Promise<TimetableWeek>;
  responsibilities?: TeacherResponsibilities;
  classes?: SchoolClass[];
}

function mockTeacherReads(options: MockOptions = {}) {
  const weekSpy = jest.spyOn(timetableApi, 'getTeacherWeek');
  weekSpy.mockImplementation(
    options.weekImpl ??
      (async weekStart =>
        weekStart && weekStart !== WEEK_START
          ? emptyTeacherWeek(weekStart)
          : makeTeacherWeek()),
  );
  const daySpy = jest.spyOn(timetableApi, 'getTeacherDay');
  daySpy.mockImplementation(
    options.dayImpl ?? (async day => makeTeacherDay(day)),
  );
  const classWeekSpy = jest.spyOn(timetableApi, 'getClassTimetableWeek');
  classWeekSpy.mockImplementation(
    options.classWeekImpl ??
      (async (classId, weekStart) => makeClassWeek(classId, weekStart)),
  );
  const responsibilitiesSpy = jest
    .spyOn(timetableApi, 'getMyTeacherResponsibilities')
    .mockResolvedValue(options.responsibilities ?? RESPONSIBILITIES);
  jest.spyOn(timetableApi, 'listSubjects').mockResolvedValue(SUBJECTS);
  jest.spyOn(timetableApi, 'listPeriods').mockResolvedValue(PERIODS);
  jest.spyOn(timetableApi, 'listTeachers').mockResolvedValue(TEACHERS);
  jest
    .spyOn(timetableApi, 'listClasses')
    .mockResolvedValue(options.classes ?? CLASSES);
  jest.spyOn(timetableApi, 'listAcademicYears').mockResolvedValue([makeYear()]);
  return {weekSpy, daySpy, classWeekSpy, responsibilitiesSpy};
}

function statValue(screen: Screen, key: string): React.ReactNode {
  return screen.getByTestId(`teacher-timetable-stat-${key}-value`).props
    .children;
}

function infoValue(container: ReturnType<typeof within>, label: string): string {
  const labelNode = container.getByText(label);
  const row = labelNode.parent;
  if (!row) throw new Error(`No row for ${label}`);
  const nodes = within(row).getAllByText(/.+/);
  const valueNode = nodes.find(node => node !== labelNode);
  const children = valueNode?.props.children;
  return Array.isArray(children) ? children.join('') : String(children ?? '');
}

function dropdownModal(screen: Screen) {
  const modals = screen.root!.queryAll(node => node.type === 'Modal');
  const modal = modals[modals.length - 1];
  if (!modal) throw new Error('No open dropdown modal found');
  return within(modal as never);
}

async function chooseDropdownOption(
  screen: Screen,
  dropdownTestID: string,
  optionLabel: string,
) {
  await fireEvent.press(screen.getByTestId(dropdownTestID));
  const menu = dropdownModal(screen);
  const option = await menu.findByText(optionLabel);
  await fireEvent.press(option);
}

describe('TeacherTimetableScreen', () => {
  beforeEach(() => {
    freezeClock();
  });

  afterEach(async () => {
    await cleanup();
    clients.splice(0).forEach(client => client.clear());
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('renders the weekly timetable stats, grid, legend and entry detail sheet', async () => {
    const {weekSpy, daySpy, classWeekSpy} = mockTeacherReads();
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId, queryByTestId} = screen;

    await findByTestId('teacher-timetable-grid');
    expect(
      await findByText('My weekly teaching schedule, classes and periods.'),
    ).toBeTruthy();
    expect(weekSpy).toHaveBeenCalledWith(WEEK_START);
    expect(daySpy).not.toHaveBeenCalled();
    expect(classWeekSpy).not.toHaveBeenCalled();

    // Academic year badge
    expect(await findByText('2026 – 2027')).toBeTruthy();

    // Stat strip
    expect(statValue(screen, 'periods')).toBe(13);
    expect(statValue(screen, 'hours')).toBe('9 h 45 min');
    expect(statValue(screen, 'classes')).toBe(2);
    expect(statValue(screen, 'subjects')).toBe(3);
    expect(statValue(screen, 'days')).toBe('Mon – Thu');
    expect(
      within(getByTestId('teacher-timetable-stat-periods')).getByText(
        'Total periods',
      ),
    ).toBeTruthy();

    // Week navigator
    expect(getByTestId('teacher-timetable-week-range').props.children).toBe(
      'Mon, 21 Dec 2026 – Fri, 25 Dec 2026',
    );
    expect(getByTestId('teacher-timetable-week-range').props.children).toBe(
      'Mon, 21 Dec 2026 – Fri, 25 Dec 2026',
    );
    expect(
      await findByText('21 Dec – 25 Dec · Current week'),
    ).toBeTruthy();
    expect(
      getByTestId('teacher-timetable-week-today').props.accessibilityState,
    ).toEqual({disabled: true, busy: false});
    expect(getByTestId('teacher-timetable-panel-mine')).toBeTruthy();

    // Grid headers: Mon–Fri visible, weekends hidden
    expect(getByTestId('teacher-timetable-day-Mon')).toBeTruthy();
    expect(getByTestId('teacher-timetable-day-Fri')).toBeTruthy();
    expect(queryByTestId('teacher-timetable-day-Sat')).toBeNull();
    expect(queryByTestId('teacher-timetable-day-Sun')).toBeNull();

    // Period rows
    expect(
      within(getByTestId('teacher-timetable-grid')).getAllByText(/^P\d$/).length,
    ).toBe(4);

    // Cells
    expect(
      within(getByTestId('teacher-timetable-cell-Mon-1')).getByText('Math'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Mon-1')).getByText('Grade 4'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Mon-2')).getByText('Science'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Mon-2')).getByText('Grade 5'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Mon-3')).getByText('English'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Mon-4')).getByText('Math'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Wed-2')).getByText('Current'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Wed-4')).getByText('Science'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Fri-1')).getByText('Math'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Fri-1')).getByText('Christmas'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Fri-2')).getByText('Free'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Fri-2')).getByText('Christmas'),
    ).toBeTruthy();
    expect(queryByTestId('teacher-timetable-cell-Mon-5')).toBeNull();

    // Legend
    const legend = within(getByTestId('teacher-timetable-legend'));
    expect(legend.getByText('Subject legend')).toBeTruthy();
    expect(legend.getByText('Math')).toBeTruthy();
    expect(legend.getByText('Science')).toBeTruthy();
    expect(legend.getByText('English')).toBeTruthy();

    // Status labels
    expect(
      screen.getAllByLabelText('Science, Grade 5, Earlier').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByLabelText('Math, Grade 4, Current').length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByLabelText('English, Grade 5, Upcoming').length,
    ).toBeGreaterThan(0);

    // Open the live Wednesday lesson detail sheet
    await fireEvent.press(screen.getAllByLabelText('Math, Grade 4, Current')[0]);
    const sheet = within(await findByTestId('teacher-timetable-entry-sheet'));
    expect(sheet.getAllByText('Timetable detail').length).toBeGreaterThan(0);
    expect(sheet.getByText('Wednesday · Math')).toBeTruthy();
    expect(sheet.getByText('Wednesday, 23 Dec 2026')).toBeTruthy();
    expect(sheet.getByText('P2')).toBeTruthy();
    expect(sheet.getByText('9:45 AM – 10:30 AM')).toBeTruthy();
    expect(sheet.getByText('45 min')).toBeTruthy();
    expect(sheet.getByText('Neha Shah')).toBeTruthy();
    expect(sheet.getByText('2026 – 2027')).toBeTruthy();
    expect(sheet.getByText('School #1')).toBeTruthy();
    expect(sheet.getByText('Current')).toBeTruthy();
    expect(sheet.queryByText('Holiday override: scheduled on a school holiday.')).toBeNull();

    await fireEvent.press(sheet.getByText('Close'));
    await waitFor(() => {
      expect(queryByTestId('teacher-timetable-entry-sheet')).toBeNull();
    });
  });

  it('filters the weekly grid by search text and subject', async () => {
    mockTeacherReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.changeText(
      getByTestId('teacher-timetable-search'),
      'science',
    );
    await waitFor(() => {
      expect(
        within(getByTestId('teacher-timetable-cell-Mon-1')).getByText(
          'Filtered out',
        ),
      ).toBeTruthy();
    });
    expect(
      within(getByTestId('teacher-timetable-cell-Mon-2')).getByText('Science'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Wed-4')).getByText('Science'),
    ).toBeTruthy();
    expect(queryByTestId('teacher-timetable-legend')).toBeTruthy();

    await fireEvent.changeText(getByTestId('teacher-timetable-search'), 'grade 5');
    await waitFor(() => {
      expect(
        within(getByTestId('teacher-timetable-cell-Mon-2')).getByText('Science'),
      ).toBeTruthy();
    });
    expect(
      within(getByTestId('teacher-timetable-cell-Mon-1')).getByText(
        'Filtered out',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Wed-2')).getByText(
        'Filtered out',
      ),
    ).toBeTruthy();

    await fireEvent.changeText(getByTestId('teacher-timetable-search'), '');
    await waitFor(() => {
      expect(
        within(getByTestId('teacher-timetable-cell-Mon-1')).getByText('Math'),
      ).toBeTruthy();
    });

    await chooseDropdownOption(
      screen,
      'teacher-timetable-subject-filter',
      'Math',
    );
    await waitFor(() => {
      expect(
        within(getByTestId('teacher-timetable-cell-Mon-2')).getByText(
          'Filtered out',
        ),
      ).toBeTruthy();
    });
    expect(
      within(getByTestId('teacher-timetable-cell-Mon-1')).getByText('Math'),
    ).toBeTruthy();
    expect(
      getByTestId('teacher-timetable-subject-filter').props.accessibilityValue,
    ).toEqual({text: 'Math'});

    await chooseDropdownOption(
      screen,
      'teacher-timetable-subject-filter',
      'All subjects',
    );
    await waitFor(() => {
      expect(
        within(getByTestId('teacher-timetable-cell-Mon-2')).getByText('Science'),
      ).toBeTruthy();
    });
  });

  it('navigates weeks and shows the empty state for weeks without lessons', async () => {
    const {weekSpy} = mockTeacherReads();
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.press(getByTestId('teacher-timetable-week-prev'));
    await waitFor(() => {
      expect(weekSpy).toHaveBeenCalledWith('2026-12-14');
    });
    expect(await findByTestId('teacher-timetable-empty')).toBeTruthy();
    expect(await screen.findByText('No timetable entries yet')).toBeTruthy();
    expect(
      getByTestId('teacher-timetable-week-range').props.children,
    ).toBe('Mon, 14 Dec 2026 – Fri, 18 Dec 2026');
    expect(statValue(screen, 'periods')).toBe(0);
    expect(statValue(screen, 'hours')).toBe('0 min');
    expect(statValue(screen, 'days')).toBe('—');
    expect(getByTestId('teacher-timetable-week-today').props.accessibilityLabel).toBe(
      'Back to This Week',
    );

    await fireEvent.press(await findByText('Back to This Week'));
    await waitFor(() => {
      expect(weekSpy).toHaveBeenLastCalledWith(WEEK_START);
    });
    expect(await findByTestId('teacher-timetable-grid')).toBeTruthy();

    await fireEvent.press(getByTestId('teacher-timetable-week-next'));
    await waitFor(() => {
      expect(weekSpy).toHaveBeenCalledWith('2026-12-28');
    });
    expect(
      getByTestId('teacher-timetable-week-range').props.children,
    ).toBe('Mon, 28 Dec 2026 – Fri, 1 Jan 2027');
    expect(await findByTestId('teacher-timetable-empty')).toBeTruthy();
  });

  it('renders the daily schedule timeline, summary and day navigation', async () => {
    const {daySpy} = mockTeacherReads();
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.press(getByTestId('teacher-timetable-tab-daily'));
    await findByTestId('teacher-timetable-day-row-1');
    expect(daySpy).toHaveBeenCalledWith('2026-12-23');
    expect(getByTestId('teacher-timetable-panel-daily')).toBeTruthy();
    expect(
      getByTestId('teacher-timetable-day').props.accessibilityValue,
    ).toEqual({text: '23 Dec 2026'});
    expect(screen.queryByTestId('teacher-timetable-week')).toBeNull();
    expect(getByTestId('teacher-timetable-day-today').props.accessibilityLabel).toBe(
      'Today',
    );
    expect(
      getByTestId('teacher-timetable-day-today').props.accessibilityState.disabled,
    ).toBe(true);

    // Stats
    expect(statValue(screen, 'total')).toBe(3);
    expect(statValue(screen, 'current')).toBe(1);
    expect(statValue(screen, 'upcoming')).toBe(1);
    expect(statValue(screen, 'earlier')).toBe(1);
    expect(statValue(screen, 'free')).toBe(1);

    // Heading and academic events
    expect(getByTestId('teacher-timetable-day').parent).toBeTruthy();
    expect(await findByText('Wednesday')).toBeTruthy();
    expect((await screen.findAllByText('23 Dec 2026')).length).toBeGreaterThan(0);
    expect(await findByText('Annual Day')).toBeTruthy();

    // Timeline rows
    const row1 = within(getByTestId('teacher-timetable-day-row-1'));
    expect(row1.getByText('09:00 – 09:45')).toBeTruthy();
    expect(row1.getByText('45 min')).toBeTruthy();
    expect(row1.getByText('Science')).toBeTruthy();
    expect(row1.getByText('Grade 5')).toBeTruthy();
    expect(row1.getByText('Earlier')).toBeTruthy();

    const row2 = within(getByTestId('teacher-timetable-day-row-2'));
    expect(row2.getByText('09:45 – 10:30')).toBeTruthy();
    expect(row2.getByText('Math')).toBeTruthy();
    expect(row2.getByText('Grade 4')).toBeTruthy();
    expect(row2.getByText('Current')).toBeTruthy();

    const row3 = within(getByTestId('teacher-timetable-day-row-3'));
    expect(row3.getByText('10:30 – 11:15')).toBeTruthy();
    expect(row3.getByText('English')).toBeTruthy();
    expect(row3.getByText('Upcoming')).toBeTruthy();

    const row4 = within(getByTestId('teacher-timetable-day-row-4'));
    expect(row4.getByText('11:15 – 12:00')).toBeTruthy();
    expect(row4.getByText('Free Period')).toBeTruthy();
    expect(row4.getByText('Free')).toBeTruthy();

    // Summary card
    expect(await findByText("Today's summary")).toBeTruthy();
    expect(await findByText('Current period')).toBeTruthy();
    expect(await findByText('Grade 4 · 09:45 – 10:30')).toBeTruthy();
    expect(await findByText("Today's classes")).toBeTruthy();
    const panel = within(getByTestId('teacher-timetable-panel-daily'));
    expect(infoValue(panel, 'Teaching periods')).toBe('3');
    expect(infoValue(panel, 'Free periods')).toBe('1');
    expect(infoValue(panel, 'Total teaching time')).toBe('2 h 15 min');

    // Open daily entry detail sheet with academic context
    const sheet = await openDailySheet(screen, getByTestId('teacher-timetable-day-row-1'));
    expect(sheet.getAllByText('Timetable detail').length).toBeGreaterThan(0);
    expect(sheet.getByText('Wednesday · Science')).toBeTruthy();
    expect(sheet.getByText('Academic context')).toBeTruthy();
    expect(
      sheet.getByText('Annual Day · 23 Dec 2026 – 23 Dec 2026'),
    ).toBeTruthy();
    expect(sheet.getByText('P1')).toBeTruthy();
    expect(sheet.getAllByText('Grade 5').length).toBeGreaterThan(0);
    expect(sheet.getAllByText('45 min').length).toBeGreaterThan(0);
    await fireEvent.press(sheet.getByText('Close'));
    await waitFor(() => {
      expect(screen.queryByTestId('teacher-timetable-entry-sheet')).toBeNull();
    });

    // Next day: holiday
    await fireEvent.press(getByTestId('teacher-timetable-day-next'));
    await waitFor(() => {
      expect(daySpy).toHaveBeenCalledWith('2026-12-24');
    });
    expect(await findByText('Thursday')).toBeTruthy();
    expect((await screen.findAllByText('24 Dec 2026')).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('Christmas')).length).toBeGreaterThan(0);
    expect(
      getByTestId('teacher-timetable-day').props.accessibilityValue,
    ).toEqual({text: '24 Dec 2026'});
    expect(getByTestId('teacher-timetable-day-today').props.accessibilityLabel).toBe(
      'Back to Today',
    );
    expect(
      getByTestId('teacher-timetable-day-today').props.accessibilityState.disabled,
    ).toBe(false);
    expect(statValue(screen, 'total')).toBe(0);
    expect(statValue(screen, 'current')).toBe(0);
    expect(statValue(screen, 'upcoming')).toBe(0);
    expect(statValue(screen, 'earlier')).toBe(0);
    expect(statValue(screen, 'free')).toBe(0);
    const holidayRow = within(getByTestId('teacher-timetable-day-row-1'));
    expect(holidayRow.getAllByText('Holiday').length).toBe(2);
    expect(await findByText('No upcoming period today.')).toBeTruthy();
    expect(await findByText('No classes scheduled.')).toBeTruthy();
    expect(infoValue(within(getByTestId('teacher-timetable-panel-daily')), 'Teaching periods')).toBe(
      '0',
    );
    expect(
      infoValue(within(getByTestId('teacher-timetable-panel-daily')), 'Total teaching time'),
    ).toBe('0 min');

    // Back to Today
    await fireEvent.press(getByTestId('teacher-timetable-day-today'));
    await waitFor(() => {
      expect(daySpy).toHaveBeenLastCalledWith('2026-12-23');
    });
    expect(await findByText('Wednesday')).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-day-row-2')).getByText('Current'),
    ).toBeTruthy();
  });

  it('derives authorized classes on the class tab and supports class and subject filters', async () => {
    const {classWeekSpy} = mockTeacherReads();
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId, queryByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.press(getByTestId('teacher-timetable-tab-class'));
    await findByTestId('teacher-timetable-class-grid');
    expect(await findByText('Class timetable')).toBeTruthy();
    expect(classWeekSpy).toHaveBeenCalledWith(1, WEEK_START);
    expect(
      getByTestId('teacher-timetable-class-select').props.accessibilityValue,
    ).toEqual({text: 'Grade 4'});

    // Stats
    expect(statValue(screen, 'periods')).toBe(5);
    expect(statValue(screen, 'subjects')).toBe(3);
    expect(statValue(screen, 'teachers')).toBe(2);
    expect(statValue(screen, 'duration')).toBe('45 min');
    expect(statValue(screen, 'days')).toBe('Mon – Wed');

    // Class grid columns
    expect(getByTestId('teacher-timetable-class-day-Mon')).toBeTruthy();
    expect(getByTestId('teacher-timetable-class-day-Fri')).toBeTruthy();
    expect(queryByTestId('teacher-timetable-class-day-Sat')).toBeNull();
    expect(
      within(getByTestId('teacher-timetable-class-day-Thu')).getByText('Free'),
    ).toBeTruthy();
    const monCell = within(getByTestId('teacher-timetable-cell-Mon-1'));
    expect(monCell.getByText('Math')).toBeTruthy();
    expect(monCell.getByText('Neha Shah')).toBeTruthy();
    // Missing entry times resolve from the shared period row.
    expect(monCell.getByText('P1 · 09:00 – 09:45')).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Mon-3')).getByText('English'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-cell-Tue-2')).getByText('Science'),
    ).toBeTruthy();
    expect(getByTestId('teacher-timetable-cell-Wed-3').props.children).toBe(
      'Free',
    );
    const wed4 = within(getByTestId('teacher-timetable-cell-Wed-4'));
    expect(wed4.getByText('Science')).toBeTruthy();
    expect(wed4.getByText('Arjun Rao')).toBeTruthy();
    expect(await findByText('Subject colours')).toBeTruthy();

    // Subject filter dims non-matching entries
    await chooseDropdownOption(
      screen,
      'teacher-timetable-class-subject-filter',
      'Science',
    );
    await waitFor(() => {
      expect(
        StyleSheet.flatten(
          getByTestId('teacher-timetable-cell-Mon-1').props.style,
        ).opacity,
      ).toBe(0.35);
    });
    expect(
      StyleSheet.flatten(
        getByTestId('teacher-timetable-cell-Tue-2').props.style,
      ).opacity,
    ).toBe(1);
    expect(
      getByTestId('teacher-timetable-class-subject-filter').props
        .accessibilityValue,
    ).toEqual({text: 'Science'});

    // Dropdown only offers owned classes
    await fireEvent.press(getByTestId('teacher-timetable-class-select'));
    const menu = dropdownModal(screen);
    expect(menu.queryByText('Grade 6')).toBeNull();
    expect(menu.getByText('Grade 4')).toBeTruthy();
    await fireEvent.press(menu.getByText('Grade 5'));

    await waitFor(() => {
      expect(classWeekSpy).toHaveBeenCalledWith(2, WEEK_START);
    });
    await waitFor(() => {
      expect(
        within(getByTestId('teacher-timetable-cell-Mon-1')).getByText('English'),
      ).toBeTruthy();
    });
    expect(
      getByTestId('teacher-timetable-class-select').props.accessibilityValue,
    ).toEqual({text: 'Grade 5'});
    expect(statValue(screen, 'periods')).toBe(1);
    expect(statValue(screen, 'subjects')).toBe(1);
    expect(statValue(screen, 'teachers')).toBe(1);
    expect(statValue(screen, 'days')).toBe('Monday');
    // Subject filter resets when the class changes
    expect(
      getByTestId('teacher-timetable-class-subject-filter').props
        .accessibilityValue,
    ).toEqual({text: 'All subjects'});

    // Class entry detail sheet
    await chooseDropdownOption(
      screen,
      'teacher-timetable-class-select',
      'Grade 4',
    );
    await waitFor(() => {
      expect(classWeekSpy).toHaveBeenLastCalledWith(1, WEEK_START);
    });
    await waitFor(() => {
      expect(
        within(getByTestId('teacher-timetable-cell-Wed-4')).getByText('Science'),
      ).toBeTruthy();
    });
    await fireEvent.press(await findByTestId('teacher-timetable-cell-Wed-4'));
    const sheet = within(await findByTestId('teacher-timetable-entry-sheet'));
    expect(sheet.getByText('Wednesday · Science')).toBeTruthy();
    expect(sheet.getAllByText('Grade 4').length).toBeGreaterThan(0);
    expect(sheet.getByText('Arjun Rao')).toBeTruthy();
    expect(sheet.getByText('P4')).toBeTruthy();
    expect(sheet.getByText('11:15 AM – 12:00 PM')).toBeTruthy();
    expect(sheet.getAllByText('45 min').length).toBeGreaterThan(0);
  });

  it('shows an empty state on the class tab when the teacher owns no classes', async () => {
    const {classWeekSpy} = mockTeacherReads({
      responsibilities: {
        staff_id: 50,
        class_teacher_classes: [],
        subject_assignments: [],
        permissions: [],
      },
    });
    const screen = await renderScreen();
    const {findByTestId, getByTestId, findByText} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.press(getByTestId('teacher-timetable-tab-class'));
    expect(await findByTestId('teacher-timetable-empty')).toBeTruthy();
    expect(await findByText('No class selected')).toBeTruthy();
    expect(
      getByTestId('teacher-timetable-class-select').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(classWeekSpy).not.toHaveBeenCalled();
  });

  it('shows class timetable loading and error states', async () => {
    mockTeacherReads({
      classWeekImpl: () => Promise.reject(new Error('Class week failed')),
    });
    const screen = await renderScreen();
    const {findByTestId, getByTestId, findByText, queryByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.press(getByTestId('teacher-timetable-tab-class'));
    expect(await findByTestId('teacher-timetable-error')).toBeTruthy();
    expect(await findByText('Could not load the class timetable')).toBeTruthy();
    expect(await findByText('Class week failed')).toBeTruthy();
    expect(queryByTestId('teacher-timetable-loading')).toBeNull();
  });

  it('shows the workload stats, bars, breakdowns and weekly summary', async () => {
    mockTeacherReads();
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.press(getByTestId('teacher-timetable-tab-workload'));
    expect(await findByTestId('teacher-timetable-workload')).toBeTruthy();
    expect(await findByText('Teaching workload')).toBeTruthy();

    // Stats
    expect(statValue(screen, 'periods')).toBe(13);
    expect(statValue(screen, 'hours')).toBe('9 h 45 min');
    expect(statValue(screen, 'classes')).toBe(2);
    expect(statValue(screen, 'subjects')).toBe(3);
    expect(statValue(screen, 'free')).toBe(4);

    const panel = within(getByTestId('teacher-timetable-workload'));
    expect(panel.getByText('Teaching periods by weekday')).toBeTruthy();
    expect(
      panel.getByText(
        'Periods scheduled from the same week response.',
      ),
    ).toBeTruthy();
    expect(panel.getByText('Subject-wise workload')).toBeTruthy();
    expect(panel.getByText('Class-wise workload')).toBeTruthy();
    expect(panel.getByText('Weekly summary')).toBeTruthy();
    expect(panel.getByText('Breaks not configured')).toBeTruthy();

    // Subject breakdown
    expect(
      within(getByTestId('teacher-timetable-subject-breakdown-1')).getByText(
        'Math',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-subject-breakdown-1')).getByText(
        '6 (46%)',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-subject-breakdown-2')).getByText(
        '3 (23%)',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-subject-breakdown-3')).getByText(
        '4 (31%)',
      ),
    ).toBeTruthy();

    // Class breakdown
    const class4 = within(
      getByTestId('teacher-timetable-class-breakdown-1'),
    );
    expect(class4.getByText('Grade 4')).toBeTruthy();
    expect(class4.getByText('7 periods · 5 h 15 min · 54%')).toBeTruthy();
    const class5 = within(
      getByTestId('teacher-timetable-class-breakdown-2'),
    );
    expect(class5.getByText('Grade 5')).toBeTruthy();
    expect(class5.getByText('6 periods · 4 h 30 min · 46%')).toBeTruthy();

    // Weekly summary rows
    expect(infoValue(panel, 'Teaching days')).toBe('5');
    expect(infoValue(panel, 'Teaching periods')).toBe('13');
    expect(infoValue(panel, 'Free periods')).toBe('4');
    expect(infoValue(panel, 'Total working hours')).toBe('9 h 45 min');
  });

  it('refetches data on refresh and shows web-only notices for PDF and print', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const {weekSpy, responsibilitiesSpy} = mockTeacherReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.press(getByTestId('teacher-timetable-refresh'));
    await waitFor(() => {
      expect(weekSpy).toHaveBeenCalledTimes(2);
      expect(responsibilitiesSpy).toHaveBeenCalledTimes(2);
    });

    await fireEvent.press(getByTestId('teacher-timetable-export'));
    expect(alertSpy).toHaveBeenCalledWith(
      'PDF export is available on the web',
      'Exporting the timetable as a PDF is only available in the web portal.',
    );
    await fireEvent.press(getByTestId('teacher-timetable-print'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Print is available on the web',
      'Printing the timetable is only available in the web portal.',
    );
  });

  it('shows a loader while the weekly timetable is loading', async () => {
    mockTeacherReads({
      weekImpl: () => new Promise<TeacherTimetableWeek>(() => {}),
    });
    const screen = await renderScreen();
    expect(await screen.findByTestId('teacher-timetable-loading')).toBeTruthy();
    expect(screen.getByText('Loading your timetable...')).toBeTruthy();
    expect(screen.queryByTestId('teacher-timetable-stat-periods')).toBeNull();
    expect(
      screen.getByTestId('teacher-timetable-export').props.accessibilityState
        .disabled,
    ).toBe(true);
  });

  it('shows a weekly error state and recovers after retry', async () => {
    const {weekSpy} = mockTeacherReads();
    weekSpy
      .mockImplementationOnce(() => Promise.reject(new Error('Week failed')))
      .mockResolvedValueOnce(makeTeacherWeek());

    const screen = await renderScreen();
    expect(await screen.findByTestId('teacher-timetable-error')).toBeTruthy();
    expect(await screen.findByText('Could not load your timetable')).toBeTruthy();
    expect(await screen.findByText('Week failed')).toBeTruthy();

    // Workload tab reuses the same failing query.
    await fireEvent.press(screen.getByTestId('teacher-timetable-tab-workload'));
    expect(await screen.findByText('Could not load workload')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('teacher-timetable-tab-mine'));
    await fireEvent.press(await screen.findByText('Try Again'));

    expect(await screen.findByTestId('teacher-timetable-grid')).toBeTruthy();
    expect(weekSpy).toHaveBeenCalledTimes(2);
  });

  it('shows empty panels on the workload tab when the week has no lessons', async () => {
    mockTeacherReads({
      weekImpl: async weekStart => emptyTeacherWeek(weekStart),
    });
    const screen = await renderScreen();
    await screen.findByTestId('teacher-timetable-empty');

    await fireEvent.press(screen.getByTestId('teacher-timetable-tab-workload'));
    expect(await screen.findByTestId('teacher-timetable-workload')).toBeTruthy();
    expect(await screen.findByText('No teaching periods')).toBeTruthy();
    expect(await screen.findByText('No subjects')).toBeTruthy();
    expect(await screen.findByText('No classes')).toBeTruthy();
    expect(statValue(screen, 'periods')).toBe(0);
    expect(statValue(screen, 'hours')).toBe('0 min');
    expect(statValue(screen, 'free')).toBe(0);
    const panel = within(screen.getByTestId('teacher-timetable-workload'));
    expect(infoValue(panel, 'Teaching days')).toBe('0');
  });

  it('shows daily loading and error states', async () => {
    mockTeacherReads({
      dayImpl: () => Promise.reject(new Error('Day failed')),
    });
    const screen = await renderScreen();
    await screen.findByTestId('teacher-timetable-grid');

    await fireEvent.press(screen.getByTestId('teacher-timetable-tab-daily'));
    expect(await screen.findByTestId('teacher-timetable-error')).toBeTruthy();
    expect(await screen.findByText('Could not load your day')).toBeTruthy();
    expect(await screen.findByText('Day failed')).toBeTruthy();
    // No stat strip for the daily tab while the day request fails.
    expect(screen.queryByTestId('teacher-timetable-stat-total')).toBeNull();
  });

  it('shows a daily loader while the day request is pending', async () => {
    mockTeacherReads({
      dayImpl: () => new Promise<TeacherTimetableDay>(() => {}),
    });
    const screen = await renderScreen();
    await screen.findByTestId('teacher-timetable-grid');

    await fireEvent.press(screen.getByTestId('teacher-timetable-tab-daily'));
    expect(await screen.findByTestId('teacher-timetable-loading')).toBeTruthy();
    expect(await screen.findByText('Loading your day...')).toBeTruthy();
  });

  it('shows changed entry times in the weekly grid and passes weekly events to detail', async () => {
    const baseWeek = makeTeacherWeek();
    const week: TeacherTimetableWeek = {
      ...baseWeek,
      days: baseWeek.days.map(weekDay => {
        if (weekDay.date === '2026-12-23') {
          return {...weekDay, academic_events: [ANNUAL_DAY]};
        }
        if (weekDay.date === '2026-12-21') {
          return {
            ...weekDay,
            entries: weekDay.entries.map(entry =>
              entry.entry_id === 301
                ? {
                    ...entry,
                    period_start_time: '10:00:00',
                    period_end_time: '10:30:00',
                  }
                : entry,
            ),
          };
        }
        return weekDay;
      }),
    };
    mockTeacherReads({
      weekImpl: async weekStart =>
        weekStart === WEEK_START ? week : emptyTeacherWeek(weekStart),
    });
    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    // Effective entry time differs from the P1 row, so the cell shows it.
    expect(
      getByTestId('teacher-timetable-cell-Mon-1-time').props.children,
    ).toBe('10:00 – 10:30');

    await fireEvent.press(
      within(getByTestId('teacher-timetable-cell-Wed-2')).getByLabelText(
        'Math, Grade 4, Current',
      ),
    );
    const sheet = within(await findByTestId('teacher-timetable-entry-sheet'));
    expect(sheet.getByText('Academic context')).toBeTruthy();
    expect(
      sheet.getByText('Annual Day · 23 Dec 2026 – 23 Dec 2026'),
    ).toBeTruthy();
  });

  it('uses effective entry times in daily rows, totals and next-period ordering', async () => {
    mockTeacherReads({
      dayImpl: async () =>
        makeWeekDay('Wed', '2026-12-23', [
          lesson(331, 'Wed', '2026-12-23', 2, 1, 1, {
            period_start_time: '10:30:00',
            period_end_time: '11:15:00',
          }),
          lesson(332, 'Wed', '2026-12-23', 3, 3, 2, {
            period_start_time: '10:20:00',
            period_end_time: '11:00:00',
          }),
        ]),
    });
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.press(getByTestId('teacher-timetable-tab-daily'));
    await findByTestId('teacher-timetable-day-row-2');

    const row2 = within(getByTestId('teacher-timetable-day-row-2'));
    expect(row2.getByText('10:30 – 11:15')).toBeTruthy();
    expect(row2.getByText('45 min')).toBeTruthy();
    expect(row2.getByText('Math')).toBeTruthy();
    expect(row2.getByText('Upcoming')).toBeTruthy();

    const row3 = within(getByTestId('teacher-timetable-day-row-3'));
    expect(row3.getByText('10:20 – 11:00')).toBeTruthy();
    expect(row3.getByText('40 min')).toBeTruthy();
    expect(row3.getByText('English')).toBeTruthy();
    expect(row3.getByText('Upcoming')).toBeTruthy();

    // Both periods are upcoming; the earliest effective start wins.
    expect(await findByText('Next period')).toBeTruthy();
    expect(await findByText('Grade 5 · 10:20 – 11:00')).toBeTruthy();
    const panel = within(getByTestId('teacher-timetable-panel-daily'));
    expect(infoValue(panel, 'Teaching periods')).toBe('2');
    expect(infoValue(panel, 'Total teaching time')).toBe('1 h 25 min');

    await fireEvent.press(within(getByTestId('teacher-timetable-day-row-3')).getByText('English'));
    const sheet = within(await findByTestId('teacher-timetable-entry-sheet'));
    expect(sheet.getByText('10:20 AM – 11:00 AM')).toBeTruthy();
    expect(sheet.getAllByText('40 min').length).toBeGreaterThan(0);
  });

  it('counts only active lessons on a closed day while keeping timeline entries', async () => {
    mockTeacherReads({
      dayImpl: async () =>
        makeWeekDay(
          'Wed',
          '2026-12-23',
          [
            lesson(341, 'Wed', '2026-12-23', 1, 1, 1, {
              is_holiday_override: true,
              is_active_on_date: true,
            }),
            lesson(342, 'Wed', '2026-12-23', 2, 2, 2, {
              is_active_on_date: false,
            }),
          ],
          {is_holiday: true, is_school_day: false, holiday_name: 'Founders Day'},
        ),
    });
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.press(getByTestId('teacher-timetable-tab-daily'));
    await findByTestId('teacher-timetable-day-row-1');

    const row1 = within(getByTestId('teacher-timetable-day-row-1'));
    expect(row1.getByText('Math')).toBeTruthy();
    expect(row1.getByText('Earlier')).toBeTruthy();
    const row2 = within(getByTestId('teacher-timetable-day-row-2'));
    expect(row2.getByText('Science')).toBeTruthy();
    expect(row2.getByText('Holiday')).toBeTruthy();
    expect(
      within(getByTestId('teacher-timetable-day-row-3')).getAllByText('Holiday')
        .length,
    ).toBeGreaterThan(0);

    expect(statValue(screen, 'total')).toBe(1);
    expect(statValue(screen, 'earlier')).toBe(1);
    expect(statValue(screen, 'upcoming')).toBe(0);
    expect(await findByText('No upcoming period today.')).toBeTruthy();
    const panel = within(getByTestId('teacher-timetable-panel-daily'));
    expect(infoValue(panel, 'Teaching periods')).toBe('1');
    expect(infoValue(panel, 'Total teaching time')).toBe('45 min');
    const classesHeading = panel.getByText("Today's classes");
    const classGroups = within(classesHeading.parent as never);
    expect(classGroups.getByText('Grade 4')).toBeTruthy();
    expect(classGroups.getByText('1')).toBeTruthy();
    expect(classGroups.queryByText('Grade 5')).toBeNull();
  });

  it('uses the active tab range for the class week navigator and weekly subtitle', async () => {
    mockTeacherReads({
      classWeekImpl: async (classId, weekStart) => {
        const base = makeClassWeek(classId, weekStart);
        if (classId !== 1 || weekStart !== WEEK_START) return base;
        return {
          ...base,
          days: [
            ...base.days,
            {
              day_of_week: 'Sun',
              date: '2026-12-27',
              is_holiday: false,
              is_school_day: true,
              holiday_name: null,
              entries: [
                makeEntry({
                  entry_id: 499,
                  day_of_week: 'Sun',
                  period_id: 1,
                  subject_id: 1,
                  teacher_id: 5,
                }),
              ],
            },
          ],
        };
      },
    });
    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('teacher-timetable-grid');
    expect(getByTestId('teacher-timetable-week-range').props.children).toBe(
      'Mon, 21 Dec 2026 – Fri, 25 Dec 2026',
    );

    await fireEvent.press(getByTestId('teacher-timetable-tab-class'));
    await findByTestId('teacher-timetable-class-grid');
    expect(getByTestId('teacher-timetable-week-range').props.children).toBe(
      'Mon, 21 Dec 2026 – Sun, 27 Dec 2026',
    );
    expect(getByTestId('teacher-timetable-class-day-Sun')).toBeTruthy();

    await fireEvent.press(getByTestId('teacher-timetable-tab-mine'));
    await findByTestId('teacher-timetable-grid');
    expect(getByTestId('teacher-timetable-week-range').props.children).toBe(
      'Mon, 21 Dec 2026 – Fri, 25 Dec 2026',
    );
  });

  it('shows class scope errors for responsibilities/classes failures and retries', async () => {
    const {responsibilitiesSpy} = mockTeacherReads();
    responsibilitiesSpy.mockImplementationOnce(() =>
      Promise.reject(new Error('Responsibilities failed')),
    );
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId, queryByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.press(getByTestId('teacher-timetable-tab-class'));
    expect(await findByTestId('teacher-timetable-error')).toBeTruthy();
    expect(await findByText('Could not load your classes')).toBeTruthy();
    expect(await findByText('Responsibilities failed')).toBeTruthy();

    await fireEvent.press(await findByText('Try Again'));
    await waitFor(() => {
      expect(responsibilitiesSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(queryByTestId('teacher-timetable-error')).toBeNull();
    });
    expect(await findByTestId('teacher-timetable-class-grid')).toBeTruthy();
  });

  it('shows the class scope error when classes fail and retries', async () => {
    const {classWeekSpy} = mockTeacherReads();
    const classesSpy = jest.spyOn(timetableApi, 'listClasses');
    classesSpy.mockImplementationOnce(() =>
      Promise.reject(new Error('Classes failed')),
    );
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId} = screen;
    await findByTestId('teacher-timetable-grid');

    await fireEvent.press(getByTestId('teacher-timetable-tab-class'));
    expect(await findByText('Could not load your classes')).toBeTruthy();
    expect(await findByText('Classes failed')).toBeTruthy();
    expect(classWeekSpy).not.toHaveBeenCalled();

    await fireEvent.press(await findByText('Try Again'));
    await waitFor(() => {
      expect(classesSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(classWeekSpy).toHaveBeenCalledWith(1, WEEK_START);
    });
    expect(await findByTestId('teacher-timetable-class-grid')).toBeTruthy();
  });
});

async function openDailySheet(
  screen: Screen,
  row: ReturnType<Screen['getByTestId']>,
) {
  await fireEvent.press(within(row).getByText('Science'));
  return within(await screen.findByTestId('teacher-timetable-entry-sheet'));
}
