import React from 'react';
import {Alert} from 'react-native';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as timetableApi from '@/features/timetable/api';
import {AdminTimetableScreen} from '@/features/timetable/screens/AdminTimetableScreen';
import type {
  AcademicYear,
  Period,
  SchoolClass,
  Subject,
  Teacher,
  TimetableAcademicEvent,
  TimetableClearResult,
  TimetableCopyResult,
  TimetableCreatePeriodPayload,
  TimetableDay,
  TimetableDeleteResult,
  TimetableEntry,
  TimetableEntryUpdatePayload,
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

const PERIOD_LABELS: Record<number, string> = {
  1: '9:00 AM - 9:45 AM',
  2: '9:45 AM - 10:30 AM',
  3: '10:30 AM - 11:15 AM',
  4: '12:00 PM - 12:30 PM',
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
    period_time: PERIOD_LABELS[1],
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

function lesson(
  entryId: number,
  classId: number,
  day: string,
  periodId: number,
  subjectId: number | null,
  teacherId: number | null,
  overrides: Partial<TimetableEntry> = {},
): TimetableEntry {
  return makeEntry({
    entry_id: entryId,
    class_id: classId,
    day_of_week: day,
    period_id: periodId,
    subject_id: subjectId,
    teacher_id: teacherId,
    ...overrides,
  });
}

const PERIODS: Period[] = [1, 2, 3, 4].map(periodId =>
  makePeriod({
    period_id: periodId,
    period_no: periodId,
    period_time: PERIOD_LABELS[periodId],
  }),
);

const SUBJECTS: Subject[] = [
  makeSubject({subject_id: 1, name: 'Math', code: 'MATH'}),
  makeSubject({subject_id: 2, name: 'Science', code: 'SCI'}),
  makeSubject({subject_id: 3, name: 'English', code: 'ENG'}),
  makeSubject({
    subject_id: 4,
    name: 'History',
    code: 'HIST',
    is_active: false,
  }),
];

const TEACHERS: Teacher[] = [
  makeTeacher({teacher_id: 5, staff_id: 50, name: 'Neha Shah'}),
  makeTeacher({teacher_id: 6, staff_id: 60, name: 'Arjun Rao'}),
];

const CLASSES: SchoolClass[] = [
  makeClass({class_id: 1, name: 'Grade 4'}),
  makeClass({
    class_id: 2,
    name: 'Grade 5',
    class_teacher_staff_id: 60,
    class_teacher_id: 6,
  }),
  makeClass({
    class_id: 3,
    name: 'Grade 6',
    class_teacher_staff_id: null,
    class_teacher_id: null,
  }),
];

const YEARS: AcademicYear[] = [
  makeYear(),
  makeYear({
    year_id: 3,
    name: '2027 – 2028',
    start_date: '2027-04-01',
    end_date: '2028-03-31',
    is_active: false,
  }),
];

const EVENTS: TimetableAcademicEvent[] = [
  {
    event_id: 1,
    title: 'Annual Day',
    event_type: 'other',
    start_date: '2026-12-23',
    end_date: '2026-12-23',
  },
  {
    event_id: 2,
    title: 'Unit Test',
    event_type: 'exam_period',
    start_date: '2026-12-24',
    end_date: '2026-12-24',
  },
];

/**
 * Grade 4 has 8 template entries, including an unassigned lunch slot (405) on
 * Mon P4 — shared with no other class, so P4 renders as a school-wide break.
 * Friday 25 Dec is a holiday with one paused lesson (406) and one override
 * extra class (407).
 */
const CLASS1_ENTRIES: TimetableEntry[] = [
  lesson(401, 1, 'Mon', 1, 1, 5),
  lesson(405, 1, 'Mon', 4, null, null),
  lesson(402, 1, 'Tue', 2, 2, 6),
  lesson(403, 1, 'Wed', 1, 3, 5),
  lesson(408, 1, 'Wed', 2, 1, 5),
  lesson(404, 1, 'Thu', 3, 4, 5),
  lesson(406, 1, 'Fri', 1, 1, 6),
  lesson(407, 1, 'Fri', 2, 2, 5, {is_holiday_override: true}),
];

const CLASS2_ENTRIES: TimetableEntry[] = [
  lesson(501, 2, 'Mon', 1, 2, 6),
  lesson(502, 2, 'Tue', 1, 1, 5),
  lesson(503, 2, 'Wed', 2, 3, 5),
];

const CLASS3_ENTRIES: TimetableEntry[] = [lesson(601, 3, 'Wed', 3, 1, 6)];

function entriesForClass(classId: number): TimetableEntry[] {
  if (classId === 1) return CLASS1_ENTRIES;
  if (classId === 2) return CLASS2_ENTRIES;
  if (classId === 3) return CLASS3_ENTRIES;
  return [];
}

function makeWeekDay(
  day_of_week: string,
  date: string,
  entries: TimetableEntry[],
  overrides: Partial<TimetableDay> = {},
): TimetableDay {
  return {
    day_of_week,
    date,
    is_holiday: false,
    is_school_day: true,
    holiday_name: null,
    entries,
    ...overrides,
  };
}

function emptyWeek(classId: number, weekStart: string): TimetableWeek {
  return {
    class_id: classId,
    school_id: 1,
    week_start: weekStart,
    week_end: weekStart,
    days: [],
  };
}

function makeWeekForClass(
  classId: number,
  weekStart = WEEK_START,
): TimetableWeek {
  if (weekStart !== WEEK_START) return emptyWeek(classId, weekStart);
  const entries = entriesForClass(classId);
  const onDay = (day: string) =>
    entries.filter(entry => entry.day_of_week === day);
  return {
    class_id: classId,
    school_id: 1,
    week_start: weekStart,
    week_end: '2026-12-27',
    days: [
      makeWeekDay('Mon', '2026-12-21', onDay('Mon')),
      makeWeekDay('Tue', '2026-12-22', onDay('Tue')),
      makeWeekDay('Wed', '2026-12-23', onDay('Wed')),
      makeWeekDay('Thu', '2026-12-24', onDay('Thu')),
      makeWeekDay('Fri', '2026-12-25', onDay('Fri'), {
        is_holiday: true,
        is_school_day: false,
        holiday_name: 'Christmas',
      }),
      makeWeekDay('Sat', '2026-12-26', onDay('Sat'), {is_school_day: false}),
      makeWeekDay('Sun', '2026-12-27', onDay('Sun'), {is_school_day: false}),
    ],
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
      <AdminTimetableScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

type Screen = Awaited<ReturnType<typeof renderScreen>>;

interface MockOptions {
  classes?: SchoolClass[];
  classesImpl?: () => Promise<SchoolClass[]>;
  periods?: Period[];
  periodsImpl?: () => Promise<Period[]>;
  subjects?: Subject[];
  teachers?: Teacher[];
  years?: AcademicYear[];
  events?: TimetableAcademicEvent[];
  weekImpl?: (classId: number, weekStart?: string) => Promise<TimetableWeek>;
  classTimetableImpl?: (classId: number) => Promise<TimetableEntry[]>;
  createImpl?: (
    classId: number,
    payload: TimetableCreatePeriodPayload,
  ) => Promise<TimetableEntry[]>;
  updateImpl?: (
    entryId: number,
    payload: TimetableEntryUpdatePayload,
  ) => Promise<TimetableEntry>;
  deleteImpl?: (entryId: number) => Promise<TimetableDeleteResult>;
  clearImpl?: (classId: number) => Promise<TimetableClearResult>;
  copyImpl?: (
    classId: number,
    sourceClassId: number,
  ) => Promise<TimetableCopyResult>;
}

function mockAdminReads(options: MockOptions = {}) {
  const classesSpy = jest.spyOn(timetableApi, 'listClasses');
  if (options.classesImpl) {
    classesSpy.mockImplementation(options.classesImpl);
  } else {
    classesSpy.mockResolvedValue(options.classes ?? CLASSES);
  }
  const periodsSpy = jest.spyOn(timetableApi, 'listPeriods');
  if (options.periodsImpl) {
    periodsSpy.mockImplementation(options.periodsImpl);
  } else {
    periodsSpy.mockResolvedValue(options.periods ?? PERIODS);
  }
  jest
    .spyOn(timetableApi, 'listSubjects')
    .mockResolvedValue(options.subjects ?? SUBJECTS);
  jest
    .spyOn(timetableApi, 'listTeachers')
    .mockResolvedValue(options.teachers ?? TEACHERS);
  jest
    .spyOn(timetableApi, 'listAcademicYears')
    .mockResolvedValue(options.years ?? YEARS);
  const eventsSpy = jest
    .spyOn(timetableApi, 'listAcademicEvents')
    .mockResolvedValue(options.events ?? EVENTS);

  const weekSpy = jest.spyOn(timetableApi, 'getClassTimetableWeek');
  if (options.weekImpl) {
    weekSpy.mockImplementation(options.weekImpl);
  } else {
    weekSpy.mockImplementation(async (classId, weekStart) =>
      makeWeekForClass(classId, weekStart),
    );
  }

  const classTimetableSpy = jest.spyOn(timetableApi, 'getClassTimetable');
  if (options.classTimetableImpl) {
    classTimetableSpy.mockImplementation(options.classTimetableImpl);
  } else {
    classTimetableSpy.mockImplementation(async classId =>
      entriesForClass(classId),
    );
  }

  const createSpy = jest
    .spyOn(timetableApi, 'createWeekPeriod')
    .mockImplementation(options.createImpl ?? (async () => []));
  const updateSpy = jest
    .spyOn(timetableApi, 'updateEntry')
    .mockImplementation(
      options.updateImpl ??
        (async entryId => makeEntry({entry_id: entryId})),
    );
  const deleteSpy = jest
    .spyOn(timetableApi, 'deleteEntry')
    .mockImplementation(
      options.deleteImpl ??
        (async entryId => ({entry_id: entryId, deleted: true})),
    );
  const clearSpy = jest
    .spyOn(timetableApi, 'clearClassSchedule')
    .mockImplementation(
      options.clearImpl ?? (async classId => ({class_id: classId, deleted: 8})),
    );
  const copySpy = jest
    .spyOn(timetableApi, 'copyClassSchedule')
    .mockImplementation(
      options.copyImpl ??
        (async (classId, sourceClassId) => ({
          class_id: classId,
          source_class_id: sourceClassId,
          copied: 3,
          skipped_existing: 1,
          skipped_conflicts: 2,
          teacher_cleared: 1,
        })),
    );

  return {
    classesSpy,
    periodsSpy,
    eventsSpy,
    weekSpy,
    classTimetableSpy,
    createSpy,
    updateSpy,
    deleteSpy,
    clearSpy,
    copySpy,
  };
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

describe('AdminTimetableScreen', () => {
  beforeEach(() => {
    freezeClock();
  });

  afterEach(async () => {
    await cleanup();
    clients.splice(0).forEach(client => client.clear());
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('renders the header, KPIs, class cards, grid, holiday state and legend', async () => {
    const {weekSpy, classTimetableSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId, queryByTestId} = screen;

    await findByTestId('admin-timetable-grid');
    expect(await findByText('Manage Timetable')).toBeTruthy();
    expect(
      await findByText('Manage weekly class schedules, subjects and periods.'),
    ).toBeTruthy();
    expect(weekSpy).toHaveBeenCalledWith(1, WEEK_START);
    expect(classTimetableSpy).toHaveBeenCalledWith(1);
    expect(classTimetableSpy).toHaveBeenCalledWith(2);
    expect(classTimetableSpy).toHaveBeenCalledWith(3);

    // Academic year + week navigator
    expect(getByTestId('admin-timetable-year').props.accessibilityValue).toEqual(
      {text: '2026 – 2027'},
    );
    expect(getByTestId('admin-timetable-week-range').props.children).toBe(
      'Mon, 21 Dec 2026 – Sat, 26 Dec 2026',
    );
    expect(
      getByTestId('admin-timetable-week-today').props.accessibilityState
        .disabled,
    ).toBe(true);

    // KPI cards (3 classes x 4 periods x 6 days = 72 slots, 12 scheduled)
    expect(getByTestId('admin-timetable-kpi-classes-value').props.children).toBe(
      3,
    );
    expect(getByTestId('admin-timetable-kpi-periods-value').props.children).toBe(
      72,
    );
    expect(
      getByTestId('admin-timetable-kpi-scheduled-value').props.children,
    ).toBe(12);
    expect(
      getByTestId('admin-timetable-kpi-unassigned-value').props.children,
    ).toBe(60);
    expect(
      within(getByTestId('admin-timetable-kpi-periods')).getByText(
        'Total Periods (Per Week)',
      ),
    ).toBeTruthy();

    // Class cards
    const card1 = getByTestId('admin-timetable-class-card-1');
    const card2 = getByTestId('admin-timetable-class-card-2');
    const card3 = getByTestId('admin-timetable-class-card-3');
    expect(card1.props.accessibilityLabel).toBe(
      'Grade 4, 8 periods scheduled, 16 empty',
    );
    expect(card2.props.accessibilityLabel).toBe(
      'Grade 5, 3 periods scheduled, 21 empty',
    );
    expect(card3.props.accessibilityLabel).toBe(
      'Grade 6, 1 periods scheduled, 23 empty',
    );
    expect(card1.props.accessibilityState).toEqual({selected: true});
    expect(card2.props.accessibilityState).toEqual({selected: false});
    expect(within(card1).getByText('Grade 4')).toBeTruthy();
    expect(within(card2).getByText('Grade 5')).toBeTruthy();
    expect(within(card3).getByText('No class teacher assigned')).toBeTruthy();
    expect(within(card1).getByText('Teacher: Neha Shah')).toBeTruthy();
    expect(within(card2).getByText('Teacher: Arjun Rao')).toBeTruthy();

    // Timetable card header
    expect(getByTestId('admin-timetable-timetable-card')).toBeTruthy();
    expect(await findByText('Timetable – Grade 4')).toBeTruthy();
    expect(await findByText('Week: 21 Dec - 27 Dec 2026')).toBeTruthy();
    expect(
      getByTestId('admin-timetable-add-period').props.accessibilityState
        .disabled,
    ).toBe(false);
    expect(
      getByTestId('admin-timetable-clear-open').props.accessibilityState
        .disabled,
    ).toBe(false);
    expect(
      getByTestId('admin-timetable-copy-open').props.accessibilityState.disabled,
    ).toBe(false);

    // Day headers, events and holiday
    expect(getByTestId('admin-timetable-day-Mon')).toBeTruthy();
    expect(getByTestId('admin-timetable-day-Sat')).toBeTruthy();
    expect(queryByTestId('admin-timetable-day-Sun')).toBeNull();
    expect(
      within(getByTestId('admin-timetable-day-Mon')).getByText('Monday'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-day-Mon')).getByText('21 Dec 2026'),
    ).toBeTruthy();
    await waitFor(() => {
      expect(
        within(getByTestId('admin-timetable-day-Wed')).getByText('Event'),
      ).toBeTruthy();
      expect(
        within(getByTestId('admin-timetable-day-Thu')).getByText('Exam period'),
      ).toBeTruthy();
    });
    expect(
      within(getByTestId('admin-timetable-day-Fri')).getByText('Christmas'),
    ).toBeTruthy();

    // Holiday notice
    expect(
      within(getByTestId('admin-timetable-holiday-notice')).getByText(
        /School closed Fri 25 Dec 2026 \(Christmas\)/,
      ),
    ).toBeTruthy();

    // Period rows and the global break band
    expect(
      within(getByTestId('admin-timetable-period-1')).getByText('P1'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-period-1')).getByText(
        '9:00 AM – 9:45 AM',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-period-2')).getByText('P2'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-period-3')).getByText('P3'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-period-4')).getByText('Break'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-break-4')).getByText(
        'Short Break (12:00 PM – 12:30 PM)',
      ),
    ).toBeTruthy();
    // Break cells stay editable per day while the band keeps its label.
    expect(getByTestId('admin-timetable-cell-Mon-4')).toBeTruthy();
    expect(
      getByTestId('admin-timetable-cell-Mon-4').props.accessibilityLabel,
    ).toBe('Edit unassigned period on Mon at 12:00 PM - 12:30 PM');
    expect(
      within(getByTestId('admin-timetable-cell-Mon-4')).getByText('Unassigned'),
    ).toBeTruthy();
    expect(
      getByTestId('admin-timetable-cell-Fri-4').props.accessibilityLabel,
    ).toBe('Add a period on Fri at 12:00 PM - 12:30 PM');
    expect(getByTestId('admin-timetable-cell-Sat-4')).toBeTruthy();

    // Cells
    const mon1 = within(getByTestId('admin-timetable-cell-Mon-1'));
    expect(mon1.getByText('Math')).toBeTruthy();
    expect(mon1.getByText('Neha Shah')).toBeTruthy();
    expect(mon1.getByText('9:00 – 9:45')).toBeTruthy();
    expect(
      getByTestId('admin-timetable-cell-Mon-1').props.accessibilityLabel,
    ).toBe('Edit Math on Mon at 9:00 AM - 9:45 AM');
    expect(
      within(getByTestId('admin-timetable-cell-Mon-2')).getByText('Empty'),
    ).toBeTruthy();
    expect(
      getByTestId('admin-timetable-cell-Mon-2').props.accessibilityLabel,
    ).toBe('Add a period on Mon at 9:45 AM - 10:30 AM');
    expect(
      within(getByTestId('admin-timetable-cell-Tue-2')).getByText('Science'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-cell-Tue-2')).getByText('Arjun Rao'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-cell-Wed-1')).getByText('English'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-cell-Wed-2')).getByText('Math'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-cell-Thu-3')).getByText('History'),
    ).toBeTruthy();
    const fri1 = within(getByTestId('admin-timetable-cell-Fri-1'));
    expect(fri1.getByText('Math')).toBeTruthy();
    expect(fri1.getByText('Arjun Rao')).toBeTruthy();
    expect(fri1.getByText('Paused')).toBeTruthy();
    const fri2 = within(getByTestId('admin-timetable-cell-Fri-2'));
    expect(fri2.getByText('Science')).toBeTruthy();
    expect(fri2.getByText('Extra class')).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-cell-Fri-3')).getByText(
        'School closed',
      ),
    ).toBeTruthy();

    // Legend (only subjects present in loaded timetables)
    const legend = within(getByTestId('admin-timetable-legend'));
    expect(legend.getByText('Subject Colours:')).toBeTruthy();
    expect(legend.getByText('Math')).toBeTruthy();
    expect(legend.getByText('Science')).toBeTruthy();
    expect(legend.getByText('English')).toBeTruthy();
    expect(legend.getByText('History')).toBeTruthy();
    expect(legend.getByText('Empty')).toBeTruthy();

    // Sheet closed initially
    expect(queryByTestId('admin-timetable-sheet')).toBeNull();
  });

  it('shows the class overview and opens a class row', async () => {
    const {weekSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-class-tab-overview'));
    expect(
      getByTestId('admin-timetable-class-tab-overview').props.accessibilityState,
    ).toEqual({selected: true});
    expect(queryByTestId('admin-timetable-class-search')).toBeNull();
    expect(await findByTestId('admin-timetable-overview-row-1')).toBeTruthy();

    expect(
      getByTestId('admin-timetable-overview-kpi-classes-value').props.children,
    ).toBe(3);
    expect(
      getByTestId('admin-timetable-overview-kpi-periods-value').props.children,
    ).toBe(4);
    expect(
      getByTestId('admin-timetable-overview-kpi-scheduled-value').props.children,
    ).toBe(12);
    expect(
      getByTestId('admin-timetable-overview-kpi-unassigned-value').props
        .children,
    ).toBe(60);

    const row1 = within(getByTestId('admin-timetable-overview-row-1'));
    expect(row1.getByText('Grade 4')).toBeTruthy();
    expect(row1.getByText('Neha Shah')).toBeTruthy();
    expect(row1.getByText('8 / 24')).toBeTruthy();
    expect(
      getByTestId('admin-timetable-overview-row-1').props.accessibilityLabel,
    ).toBe('Grade 4, 8 of 24 periods assigned, open class');
    const row2 = within(getByTestId('admin-timetable-overview-row-2'));
    expect(row2.getByText('Grade 5')).toBeTruthy();
    expect(row2.getByText('Arjun Rao')).toBeTruthy();
    expect(row2.getByText('3 / 24')).toBeTruthy();
    const row3 = within(getByTestId('admin-timetable-overview-row-3'));
    expect(row3.getByText('Grade 6')).toBeTruthy();
    expect(row3.getByText('1 / 24')).toBeTruthy();
    expect(row3.getByText('No class teacher')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-timetable-overview-row-2'));
    expect(
      getByTestId('admin-timetable-class-tab-classes').props.accessibilityState,
    ).toEqual({selected: true});
    expect(await findByText('Timetable – Grade 5')).toBeTruthy();
    expect(weekSpy).toHaveBeenCalledWith(2, WEEK_START);
    await waitFor(() => {
      expect(
        within(getByTestId('admin-timetable-cell-Mon-1')).getByText('Science'),
      ).toBeTruthy();
      expect(
        within(getByTestId('admin-timetable-cell-Wed-2')).getByText('English'),
      ).toBeTruthy();
    });
    expect(
      getByTestId('admin-timetable-class-card-2').props.accessibilityState,
    ).toEqual({selected: true});
  });

  it('filters classes, shows the no-match state and switches the selected class', async () => {
    const {weekSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.changeText(
      getByTestId('admin-timetable-class-search'),
      'grade 6',
    );
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-class-card-1')).toBeNull();
      expect(queryByTestId('admin-timetable-class-card-2')).toBeNull();
    });
    expect(getByTestId('admin-timetable-class-card-3')).toBeTruthy();

    await fireEvent.changeText(
      getByTestId('admin-timetable-class-search'),
      'zzz',
    );
    expect(await findByTestId('admin-timetable-classes-empty')).toBeTruthy();
    expect(await findByText('No classes match')).toBeTruthy();
    expect(await findByText('No classes match “zzz”.')).toBeTruthy();
    expect(queryByTestId('admin-timetable-class-card-3')).toBeNull();

    await fireEvent.changeText(getByTestId('admin-timetable-class-search'), '');
    await waitFor(() => {
      expect(getByTestId('admin-timetable-class-card-1')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('admin-timetable-class-card-2'));
    expect(await findByText('Timetable – Grade 5')).toBeTruthy();
    expect(weekSpy).toHaveBeenCalledWith(2, WEEK_START);
    await waitFor(() => {
      expect(
        within(getByTestId('admin-timetable-cell-Mon-1')).getByText('Science'),
      ).toBeTruthy();
    });
    expect(
      getByTestId('admin-timetable-class-card-2').props.accessibilityState,
    ).toEqual({selected: true});
    expect(
      getByTestId('admin-timetable-class-card-1').props.accessibilityState,
    ).toEqual({selected: false});
  });

  it('navigates weeks and renders empty slots for weeks without entries', async () => {
    const {weekSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-week-prev'));
    await waitFor(() => {
      expect(weekSpy).toHaveBeenCalledWith(1, '2026-12-14');
    });
    expect(getByTestId('admin-timetable-week-range').props.children).toBe(
      'Mon, 14 Dec 2026 – Sat, 19 Dec 2026',
    );
    await waitFor(() => {
      expect(
        within(getByTestId('admin-timetable-cell-Mon-1')).getByText('Empty'),
      ).toBeTruthy();
    });
    expect(queryByTestId('admin-timetable-holiday-notice')).toBeNull();
    expect(
      getByTestId('admin-timetable-week-today').props.accessibilityLabel,
    ).toBe('Back to This Week');

    await fireEvent.press(getByTestId('admin-timetable-week-today'));
    await waitFor(() => {
      expect(getByTestId('admin-timetable-week-range').props.children).toBe(
        'Mon, 21 Dec 2026 – Sat, 26 Dec 2026',
      );
    });
    expect(weekSpy).toHaveBeenLastCalledWith(1, WEEK_START);
    await waitFor(() => {
      expect(
        within(getByTestId('admin-timetable-cell-Mon-1')).getByText('Math'),
      ).toBeTruthy();
    });
    expect(getByTestId('admin-timetable-holiday-notice')).toBeTruthy();
  });

  it('creates a lesson from an empty cell with teacher validation and busy warnings', async () => {
    const {createSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-cell-Tue-1'));
    await findByTestId('admin-timetable-sheet');
    const sheet = within(getByTestId('admin-timetable-sheet'));
    expect(sheet.getAllByText('Add Period').length).toBeGreaterThanOrEqual(1);
    expect(
      sheet.getByText('Grade 4 · Tuesday · P1 (1st Period)'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-slot-type')).getByText(
        'Non-teaching',
      ),
    ).toBeTruthy();
    expect(queryByTestId('admin-timetable-delete')).toBeNull();
    expect(
      getByTestId('admin-timetable-form-day').props.accessibilityState.disabled,
    ).toBe(true);
    expect(
      getByTestId('admin-timetable-form-day').props.accessibilityValue,
    ).toEqual({text: 'Tuesday'});
    expect(getByTestId('admin-timetable-form-start').props.value).toBe('09:00');
    expect(getByTestId('admin-timetable-form-end').props.value).toBe('09:45');
    expect(getByTestId('admin-timetable-form-start').props.editable).toBe(false);
    expect(getByTestId('admin-timetable-form-end').props.editable).toBe(false);
    expect(
      getByTestId('admin-timetable-form-subject').props.accessibilityValue,
    ).toEqual({text: 'No subject — non-teaching slot'});
    expect(
      getByTestId('admin-timetable-form-teacher').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(
      getByTestId('admin-timetable-form-teacher').props.accessibilityValue,
    ).toEqual({text: 'Not required'});

    await chooseDropdownOption(
      screen,
      'admin-timetable-form-subject',
      'Math',
    );
    await waitFor(() => {
      expect(
        getByTestId('admin-timetable-form-teacher').props.accessibilityState
          .disabled,
      ).toBe(false);
      expect(
        getByTestId('admin-timetable-form-subject').props.accessibilityValue,
      ).toEqual({text: 'Math'});
    });

    // Save without a teacher is blocked.
    await fireEvent.press(getByTestId('admin-timetable-save'));
    expect(
      await sheet.findByText('Choose a teacher for this lesson'),
    ).toBeTruthy();
    expect(createSpy).not.toHaveBeenCalled();

    // Busy teacher option + warning + blocked save.
    await fireEvent.press(getByTestId('admin-timetable-form-teacher'));
    const teacherMenu = dropdownModal(screen);
    expect(
      teacherMenu.getByText('Neha Shah (busy at this time)'),
    ).toBeTruthy();
    expect(teacherMenu.getByText('Arjun Rao')).toBeTruthy();
    await fireEvent.press(
      teacherMenu.getByText('Neha Shah (busy at this time)'),
    );
    expect(
      await findByTestId('admin-timetable-teacher-busy'),
    ).toBeTruthy();
    expect(
      sheet.getByText('This teacher already has a class at this time.'),
    ).toBeTruthy();
    await fireEvent.press(getByTestId('admin-timetable-save'));
    const formError = await findByTestId('admin-timetable-form-error');
    expect(
      within(formError).getByText(
        'Neha Shah is already teaching another class at this time on Tue. Choose a different teacher or time.',
      ),
    ).toBeTruthy();
    expect(createSpy).not.toHaveBeenCalled();

    // Switching to a free teacher saves the slot against the shared period row.
    await chooseDropdownOption(
      screen,
      'admin-timetable-form-teacher',
      'Arjun Rao',
    );
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-teacher-busy')).toBeNull();
      expect(
        getByTestId('admin-timetable-form-teacher').props.accessibilityValue,
      ).toEqual({text: 'Arjun Rao'});
    });
    await fireEvent.press(getByTestId('admin-timetable-save'));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(1, {
        period_time: '9:00 AM - 9:45 AM',
        subject_id: 1,
        teacher_id: 6,
        day_of_week: 'Tue',
        period_id: 1,
      });
    });
    expect(
      within(getByTestId('admin-timetable-notice')).getByText(
        'Period scheduled',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-sheet')).toBeNull();
    });
  });

  it('adds a brand new period with time validation and a chosen day', async () => {
    const {createSpy, periodsSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-add-period'));
    await findByTestId('admin-timetable-sheet');
    const sheet = within(getByTestId('admin-timetable-sheet'));
    expect(sheet.getAllByText('Add Period').length).toBeGreaterThanOrEqual(1);
    expect(sheet.getByText('Grade 4 · Wednesday · New period')).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-slot-type')).getByText(
        'Non-teaching',
      ),
    ).toBeTruthy();
    expect(queryByTestId('admin-timetable-delete')).toBeNull();
    expect(
      getByTestId('admin-timetable-form-day').props.accessibilityState.disabled,
    ).toBe(false);
    expect(
      getByTestId('admin-timetable-form-day').props.accessibilityValue,
    ).toEqual({text: 'Wednesday'});
    expect(getByTestId('admin-timetable-form-start').props.value).toBe('12:30');
    expect(getByTestId('admin-timetable-form-end').props.value).toBe('13:15');
    expect(getByTestId('admin-timetable-form-start').props.editable).toBe(true);
    expect(getByTestId('admin-timetable-form-end').props.editable).toBe(true);

    await fireEvent.changeText(
      getByTestId('admin-timetable-form-end'),
      '11:30',
    );
    expect(
      await findByTestId('admin-timetable-form-time-error'),
    ).toBeTruthy();
    expect(
      getByTestId('admin-timetable-form-time-error').props.children,
    ).toBe('The end time must be later than the start time');

    await fireEvent.changeText(
      getByTestId('admin-timetable-form-end'),
      '13:15',
    );
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-form-time-error')).toBeNull();
    });

    await chooseDropdownOption(
      screen,
      'admin-timetable-form-day',
      'Thursday',
    );
    await waitFor(() => {
      expect(
        getByTestId('admin-timetable-form-day').props.accessibilityValue,
      ).toEqual({text: 'Thursday'});
    });

    await fireEvent.press(getByTestId('admin-timetable-save'));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(1, {
        period_time: '12:30 PM - 1:15 PM',
        subject_id: null,
        teacher_id: null,
        day_of_week: 'Thu',
      });
    });
    expect(createSpy.mock.calls[0][1]).not.toHaveProperty('period_id');
    expect(
      within(getByTestId('admin-timetable-notice')).getByText(
        'New period added',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-sheet')).toBeNull();
      expect(periodsSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('edits a holiday lesson and saves the holiday override flag', async () => {
    const {updateSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-cell-Fri-1'));
    await findByTestId('admin-timetable-sheet');
    const sheet = within(getByTestId('admin-timetable-sheet'));
    expect(sheet.getByText('Edit Period')).toBeTruthy();
    expect(
      sheet.getByText('Grade 4 · Friday · P1 (1st Period) · weekly template'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-slot-type')).getByText('Lesson'),
    ).toBeTruthy();
    expect(
      getByTestId('admin-timetable-form-day').props.accessibilityState.disabled,
    ).toBe(true);
    expect(
      getByTestId('admin-timetable-form-day').props.accessibilityValue,
    ).toEqual({text: 'Friday'});
    expect(
      getByTestId('admin-timetable-form-subject').props.accessibilityValue,
    ).toEqual({text: 'Math'});
    expect(
      getByTestId('admin-timetable-form-teacher').props.accessibilityValue,
    ).toEqual({text: 'Arjun Rao'});
    expect(getByTestId('admin-timetable-form-start').props.value).toBe('09:00');
    expect(getByTestId('admin-timetable-form-end').props.value).toBe('09:45');
    expect(getByTestId('admin-timetable-form-holiday-note')).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-form-holiday-note')).getByText(
        /Friday 25 Dec 2026 is a school holiday \(Christmas\)/,
      ),
    ).toBeTruthy();
    expect(
      getByTestId('admin-timetable-form-override').props.accessibilityState,
    ).toEqual({checked: false});

    await fireEvent.press(getByTestId('admin-timetable-form-override'));
    await waitFor(() => {
      expect(
        getByTestId('admin-timetable-form-override').props.accessibilityState,
      ).toEqual({checked: true});
    });

    await fireEvent.press(getByTestId('admin-timetable-save'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(406, {
        subject_id: 1,
        teacher_id: 6,
        period_start_time: '09:00',
        period_end_time: '09:45',
        is_holiday_override: true,
      });
    });
    expect(
      within(getByTestId('admin-timetable-notice')).getByText(
        'Timetable period updated',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-sheet')).toBeNull();
    });
  });

  it('warns when clearing the subject turns a lesson into a non-teaching slot', async () => {
    const {updateSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-cell-Wed-1'));
    await findByTestId('admin-timetable-sheet');
    await chooseDropdownOption(
      screen,
      'admin-timetable-form-subject',
      'No subject — non-teaching slot',
    );
    await waitFor(() => {
      expect(getByTestId('admin-timetable-converting-warning')).toBeTruthy();
      expect(
        within(getByTestId('admin-timetable-slot-type')).getByText(
          'Non-teaching',
        ),
      ).toBeTruthy();
    });
    expect(
      within(getByTestId('admin-timetable-converting-warning')).getByText(
        'Saving removes this lesson and turns the slot into a non-teaching slot.',
      ),
    ).toBeTruthy();
    expect(
      getByTestId('admin-timetable-form-subject').props.accessibilityValue,
    ).toEqual({text: 'No subject — non-teaching slot'});
    expect(
      getByTestId('admin-timetable-form-teacher').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(
      getByTestId('admin-timetable-form-teacher').props.accessibilityValue,
    ).toEqual({text: 'Not required'});

    await fireEvent.press(getByTestId('admin-timetable-save'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(403, {
        subject_id: null,
        teacher_id: null,
        period_start_time: '09:00',
        period_end_time: '09:45',
        is_holiday_override: false,
      });
    });
    expect(
      within(getByTestId('admin-timetable-notice')).getByText(
        'Timetable period updated',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-sheet')).toBeNull();
    });
  });

  it('blocks saving when the selected teacher is already busy at that time', async () => {
    const {updateSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-cell-Mon-1'));
    await findByTestId('admin-timetable-sheet');
    await chooseDropdownOption(
      screen,
      'admin-timetable-form-teacher',
      'Arjun Rao (busy at this time)',
    );
    expect(await findByTestId('admin-timetable-teacher-busy')).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-sheet')).getByText(
        'This teacher already has a class at this time.',
      ),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-timetable-save'));
    const banner = await findByTestId('admin-timetable-form-error');
    expect(
      within(banner).getByText(
        'Arjun Rao is already teaching another class at this time on Mon. Choose a different teacher or time.',
      ),
    ).toBeTruthy();
    expect(await findByText(/Arjun Rao is already teaching/)).toBeTruthy();
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('validates time inputs and blocks a class conflict on save', async () => {
    const {updateSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-cell-Mon-1'));
    await findByTestId('admin-timetable-sheet');

    await fireEvent.changeText(getByTestId('admin-timetable-form-end'), '');
    expect(await findByTestId('admin-timetable-form-time-error')).toBeTruthy();
    expect(
      getByTestId('admin-timetable-form-time-error').props.children,
    ).toBe('Set a start and end time');

    await fireEvent.changeText(
      getByTestId('admin-timetable-form-start'),
      '09:30',
    );
    await fireEvent.changeText(
      getByTestId('admin-timetable-form-end'),
      '09:20',
    );
    await waitFor(() => {
      expect(
        getByTestId('admin-timetable-form-time-error').props.children,
      ).toBe('The end time must be later than the start time');
    });

    await fireEvent.changeText(
      getByTestId('admin-timetable-form-end'),
      '12:15',
    );
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-form-time-error')).toBeNull();
    });

    await fireEvent.press(getByTestId('admin-timetable-save'));
    const banner = await findByTestId('admin-timetable-form-error');
    expect(
      within(banner).getByText(
        'This class already has a period on Mon from 12:00 PM to 12:30 PM. Choose a different time.',
      ),
    ).toBeTruthy();
    expect(await findByText(/This class already has a period/)).toBeTruthy();
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('confirms and performs a period delete with a cancel path', async () => {
    const {deleteSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-cell-Mon-1'));
    await findByTestId('admin-timetable-sheet');
    expect(
      within(getByTestId('admin-timetable-sheet')).getByText('Edit Period'),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-timetable-delete'));
    await findByTestId('admin-timetable-delete-dialog');
    const dialog = within(getByTestId('admin-timetable-delete-dialog'));
    expect(dialog.getByText('Delete this period?')).toBeTruthy();
    expect(dialog.getByText('Grade 4')).toBeTruthy();
    expect(
      dialog.getByText(
        'This removes Math on Mon from Grade 4. Other periods are not affected.',
      ),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-timetable-delete-cancel'));
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-delete-dialog')).toBeNull();
    });
    expect(getByTestId('admin-timetable-sheet')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-timetable-delete'));
    await findByTestId('admin-timetable-delete-dialog');
    await fireEvent.press(getByTestId('admin-timetable-delete-confirm'));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith(401);
    });
    expect(
      within(getByTestId('admin-timetable-notice')).getByText('Period removed'),
    ).toBeTruthy();
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-delete-dialog')).toBeNull();
      expect(queryByTestId('admin-timetable-sheet')).toBeNull();
    });
  });

  it('clears the weekly schedule and forgets the notice on refresh', async () => {
    const {clearSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-clear-open'));
    await findByTestId('admin-timetable-clear-dialog');
    const dialog = within(getByTestId('admin-timetable-clear-dialog'));
    expect(dialog.getByText('Clear the weekly schedule?')).toBeTruthy();
    expect(dialog.getByText('Grade 4')).toBeTruthy();
    expect(
      dialog.getByText(
        'This removes all 8 scheduled periods from Grade 4. Shared period rows and other classes are not affected.',
      ),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-timetable-clear-cancel'));
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-clear-dialog')).toBeNull();
    });
    expect(clearSpy).not.toHaveBeenCalled();

    await fireEvent.press(getByTestId('admin-timetable-clear-open'));
    await findByTestId('admin-timetable-clear-dialog');
    await fireEvent.press(getByTestId('admin-timetable-clear-confirm'));
    await waitFor(() => {
      expect(clearSpy).toHaveBeenCalledWith(1);
    });
    expect(
      within(getByTestId('admin-timetable-notice')).getByText(
        '8 periods cleared from Grade 4',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-clear-dialog')).toBeNull();
    });

    await fireEvent.press(getByTestId('admin-timetable-refresh'));
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-notice')).toBeNull();
    });
  });

  it('copies a timetable from another class and builds the result notice', async () => {
    const {copySpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-copy-open'));
    await findByTestId('admin-timetable-copy-sheet');
    const sheet = within(getByTestId('admin-timetable-copy-sheet'));
    expect(sheet.getByText('Copy timetable from another class')).toBeTruthy();
    expect(sheet.getAllByText('Grade 4').length).toBeGreaterThan(0);
    expect(
      getByTestId('admin-timetable-copy-confirm').props.accessibilityState
        .disabled,
    ).toBe(true);

    await fireEvent.press(getByTestId('admin-timetable-copy-source'));
    const menu = dropdownModal(screen);
    expect(menu.queryByText('Grade 4')).toBeNull();
    expect(menu.getByText('Grade 5')).toBeTruthy();
    expect(menu.getByText('Grade 6')).toBeTruthy();
    await fireEvent.press(menu.getByText('Grade 5'));
    await waitFor(() => {
      expect(
        getByTestId('admin-timetable-copy-source').props.accessibilityValue,
      ).toEqual({text: 'Grade 5'});
      expect(
        getByTestId('admin-timetable-copy-confirm').props.accessibilityState
          .disabled,
      ).toBe(false);
    });

    await fireEvent.press(getByTestId('admin-timetable-copy-confirm'));
    await waitFor(() => {
      expect(copySpy).toHaveBeenCalledWith(1, 2);
    });
    expect(
      within(getByTestId('admin-timetable-notice')).getByText(
        '3 periods copied from Grade 5 · 1 already filled · 2 skipped for a time clash · 1 teacher slots left open',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-copy-sheet')).toBeNull();
    });
  });

  it('surfaces copy, clear and delete failures in the notice and closes their dialogs', async () => {
    mockAdminReads({
      copyImpl: () => Promise.reject(new Error('Copy failed')),
      clearImpl: () => Promise.reject(new Error('Clear failed')),
      deleteImpl: () => Promise.reject(new Error('Delete failed')),
    });
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    // Copy failure
    await fireEvent.press(getByTestId('admin-timetable-copy-open'));
    await findByTestId('admin-timetable-copy-sheet');
    await chooseDropdownOption(
      screen,
      'admin-timetable-copy-source',
      'Grade 5',
    );
    await fireEvent.press(getByTestId('admin-timetable-copy-confirm'));
    await waitFor(() => {
      expect(
        within(getByTestId('admin-timetable-notice')).getByText('Copy failed'),
      ).toBeTruthy();
    });
    expect(queryByTestId('admin-timetable-copy-sheet')).toBeNull();

    // Clear failure
    await fireEvent.press(getByTestId('admin-timetable-clear-open'));
    await findByTestId('admin-timetable-clear-dialog');
    await fireEvent.press(getByTestId('admin-timetable-clear-confirm'));
    await waitFor(() => {
      expect(
        within(getByTestId('admin-timetable-notice')).getByText('Clear failed'),
      ).toBeTruthy();
    });
    expect(queryByTestId('admin-timetable-clear-dialog')).toBeNull();

    // Delete failure leaves the edit sheet open
    await fireEvent.press(getByTestId('admin-timetable-cell-Mon-1'));
    await findByTestId('admin-timetable-sheet');
    await fireEvent.press(getByTestId('admin-timetable-delete'));
    await findByTestId('admin-timetable-delete-dialog');
    await fireEvent.press(getByTestId('admin-timetable-delete-confirm'));
    await waitFor(() => {
      expect(
        within(getByTestId('admin-timetable-notice')).getByText(
          'Delete failed',
        ),
      ).toBeTruthy();
    });
    expect(queryByTestId('admin-timetable-delete-dialog')).toBeNull();
    expect(getByTestId('admin-timetable-sheet')).toBeTruthy();
    const deleteErrorBanner = within(getByTestId('admin-timetable-sheet')).getByTestId(
      'admin-timetable-form-error',
    );
    expect(within(deleteErrorBanner).getByText('Delete failed')).toBeTruthy();
    await fireEvent.press(getByTestId('admin-timetable-cancel'));
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-sheet')).toBeNull();
    });
  });

  it('refreshes queries, switches academic year events and shows web-only export notices', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const {weekSpy, classesSpy, eventsSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    expect(eventsSpy).toHaveBeenCalledWith('2');
    await chooseDropdownOption(
      screen,
      'admin-timetable-year',
      '2027 – 2028',
    );
    await waitFor(() => {
      expect(eventsSpy).toHaveBeenCalledWith('3');
    });
    expect(getByTestId('admin-timetable-year').props.accessibilityValue).toEqual(
      {text: '2027 – 2028'},
    );

    await fireEvent.press(getByTestId('admin-timetable-refresh'));
    await waitFor(() => {
      expect(weekSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(classesSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
    });

    await fireEvent.press(getByTestId('admin-timetable-export'));
    expect(alertSpy).toHaveBeenCalledWith(
      'PDF export is available on the web',
      'Exporting the timetable as a PDF is only available in the web portal.',
    );
    await fireEvent.press(getByTestId('admin-timetable-print'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Print is available on the web',
      'Printing the timetable is only available in the web portal.',
    );
  });

  it('shows class loading state while classes are pending', async () => {
    const {weekSpy, classTimetableSpy} = mockAdminReads({
      classesImpl: () => new Promise<SchoolClass[]>(() => {}),
    });
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;

    expect(await findByTestId('admin-timetable-loading')).toBeTruthy();
    expect(screen.getByText('Loading classes…')).toBeTruthy();
    expect(getByTestId('admin-timetable-kpi-classes-value').props.children).toBe(
      0,
    );
    expect(getByTestId('admin-timetable-kpi-periods-value').props.children).toBe(
      0,
    );
    expect(
      getByTestId('admin-timetable-kpi-scheduled-value').props.children,
    ).toBe(0);
    expect(
      getByTestId('admin-timetable-kpi-unassigned-value').props.children,
    ).toBe(0);
    expect(getByTestId('admin-timetable-select-class')).toBeTruthy();
    expect(screen.getByText('Select a class')).toBeTruthy();
    expect(
      screen.getByText('Select a class to manage its timetable.'),
    ).toBeTruthy();
    expect(queryByTestId('admin-timetable-timetable-card')).toBeNull();
    expect(weekSpy).not.toHaveBeenCalled();
    expect(classTimetableSpy).not.toHaveBeenCalled();
  });

  it('shows the empty class state when no classes exist', async () => {
    const {weekSpy, classTimetableSpy} = mockAdminReads({classes: []});
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;

    expect(await findByTestId('admin-timetable-empty')).toBeTruthy();
    expect(screen.getByText('No classes available')).toBeTruthy();
    expect(screen.getByText('Create a class first.')).toBeTruthy();
    expect(queryByTestId('admin-timetable-loading')).toBeNull();
    expect(
      getByTestId('admin-timetable-copy-open').props.accessibilityState.disabled,
    ).toBe(true);
    expect(getByTestId('admin-timetable-select-class')).toBeTruthy();
    expect(getByTestId('admin-timetable-kpi-classes-value').props.children).toBe(
      0,
    );
    expect(weekSpy).not.toHaveBeenCalled();
    expect(classTimetableSpy).not.toHaveBeenCalled();
  });

  it('shows the error banner when classes fail to load', async () => {
    mockAdminReads({
      classesImpl: () => Promise.reject(new Error('Classes failed')),
    });
    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;

    const banner = await findByTestId('admin-timetable-error');
    expect(within(banner).getByText('Classes failed')).toBeTruthy();
    expect(await findByTestId('admin-timetable-empty')).toBeTruthy();
    expect(getByTestId('admin-timetable-select-class')).toBeTruthy();
  });

  it('shows the class loader while recurring timetables are pending', async () => {
    mockAdminReads({
      classTimetableImpl: classId =>
        classId === 1
          ? new Promise<TimetableEntry[]>(() => {})
          : Promise.resolve(entriesForClass(classId)),
    });
    const screen = await renderScreen();
    const {findByTestId, queryByTestId} = screen;

    expect(await findByTestId('admin-timetable-grid')).toBeTruthy();
    expect(await findByTestId('admin-timetable-loading')).toBeTruthy();
    expect(screen.getByText('Loading classes…')).toBeTruthy();
    expect(queryByTestId('admin-timetable-class-card-1')).toBeNull();
    expect(queryByTestId('admin-timetable-class-card-2')).toBeNull();
  });

  it('shows a timetable loader while the weekly request is pending', async () => {
    const {weekSpy} = mockAdminReads({
      weekImpl: () => new Promise<TimetableWeek>(() => {}),
    });
    const screen = await renderScreen();
    const {findByTestId, findByText, queryByTestId} = screen;

    expect(await findByText('Loading timetable…')).toBeTruthy();
    expect(await findByTestId('admin-timetable-timetable-card')).toBeTruthy();
    expect(await findByText('Timetable – Grade 4')).toBeTruthy();
    expect(queryByTestId('admin-timetable-grid')).toBeNull();
    expect(weekSpy).toHaveBeenCalledWith(1, WEEK_START);
    expect(
      screen.getByTestId('admin-timetable-kpi-scheduled-value').props.children,
    ).toBe(12);
  });

  it('shows the weekly error banner and recovers after refresh', async () => {
    const {weekSpy} = mockAdminReads();
    weekSpy.mockImplementationOnce(() => Promise.reject(new Error('Week failed')));
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;

    const banner = await findByTestId('admin-timetable-error');
    expect(within(banner).getByText('Week failed')).toBeTruthy();
    expect(await findByTestId('admin-timetable-grid')).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-cell-Mon-1')).getByText('Empty'),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-timetable-refresh'));
    await waitFor(() => {
      expect(weekSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
    await waitFor(() => {
      expect(
        within(getByTestId('admin-timetable-cell-Mon-1')).getByText('Math'),
      ).toBeTruthy();
    });
    expect(queryByTestId('admin-timetable-error')).toBeNull();
  });

  it('shows the no-periods state when no periods are defined', async () => {
    const {weekSpy} = mockAdminReads({
      periods: [],
      weekImpl: async (classId, weekStart) =>
        emptyWeek(classId, weekStart ?? WEEK_START),
      classTimetableImpl: async () => [],
    });
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;

    expect(await findByTestId('admin-timetable-empty')).toBeTruthy();
    expect(screen.getByText('No periods defined yet')).toBeTruthy();
    expect(screen.getByText('Use Add Period to create the first one.')).toBeTruthy();
    expect(queryByTestId('admin-timetable-grid')).toBeNull();
    expect(getByTestId('admin-timetable-add-period')).toBeTruthy();
    expect(
      getByTestId('admin-timetable-clear-open').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(
      getByTestId('admin-timetable-class-card-1').props.accessibilityLabel,
    ).toBe('Grade 4, 0 periods scheduled, 0 empty');
    expect(weekSpy).toHaveBeenCalledWith(1, WEEK_START);
  });

  it('edits, adds and deletes periods on break rows', async () => {
    const {createSpy, deleteSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    // Existing subject-less break entry opens as an editable break period.
    await fireEvent.press(getByTestId('admin-timetable-cell-Mon-4'));
    await findByTestId('admin-timetable-sheet');
    const sheet = within(getByTestId('admin-timetable-sheet'));
    expect(sheet.getByText('Edit Period')).toBeTruthy();
    expect(
      within(getByTestId('admin-timetable-slot-type')).getByText('Break'),
    ).toBeTruthy();
    expect(
      sheet.getByText('Grade 4 · Monday · P4 (4th Period) · weekly template'),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-timetable-delete'));
    await findByTestId('admin-timetable-delete-dialog');
    expect(
      within(getByTestId('admin-timetable-delete-dialog')).getByText(
        'This removes the unassigned period on Mon from Grade 4. Other periods are not affected.',
      ),
    ).toBeTruthy();
    await fireEvent.press(getByTestId('admin-timetable-delete-confirm'));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith(405);
    });
    expect(
      within(getByTestId('admin-timetable-notice')).getByText('Period removed'),
    ).toBeTruthy();
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-sheet')).toBeNull();
    });

    // An empty break cell opens Add Period for that day and period.
    await fireEvent.press(getByTestId('admin-timetable-cell-Sat-4'));
    await findByTestId('admin-timetable-sheet');
    expect(
      within(getByTestId('admin-timetable-sheet')).getAllByText('Add Period')
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      within(getByTestId('admin-timetable-slot-type')).getByText('Break'),
    ).toBeTruthy();
    expect(
      await findByText('Grade 4 · Saturday · P4 (4th Period)'),
    ).toBeTruthy();
    await fireEvent.press(getByTestId('admin-timetable-save'));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(1, {
        period_time: '12:00 PM - 12:30 PM',
        subject_id: null,
        teacher_id: null,
        day_of_week: 'Sat',
        period_id: 4,
      });
    });
    expect(
      within(getByTestId('admin-timetable-notice')).getByText(
        'Period scheduled',
      ),
    ).toBeTruthy();
  });

  it('normalizes single-digit times before conflict checks and saving', async () => {
    const {createSpy} = mockAdminReads();
    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-add-period'));
    await findByTestId('admin-timetable-sheet');
    await chooseDropdownOption(
      screen,
      'admin-timetable-form-day',
      'Thursday',
    );
    await fireEvent.changeText(
      getByTestId('admin-timetable-form-start'),
      '9:00',
    );
    await fireEvent.changeText(
      getByTestId('admin-timetable-form-end'),
      '9:45',
    );
    await fireEvent.press(getByTestId('admin-timetable-save'));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(1, {
        period_time: '9:00 AM - 9:45 AM',
        subject_id: null,
        teacher_id: null,
        day_of_week: 'Thu',
        period_id: undefined,
      });
    });
  });

  it('gates save, clear and copy on successful supporting reads and retries', async () => {
    const {weekSpy} = mockAdminReads();
    const subjectsSpy = jest.spyOn(timetableApi, 'listSubjects');
    subjectsSpy.mockImplementationOnce(() =>
      Promise.reject(new Error('Subjects failed')),
    );
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    const banner = await findByTestId('admin-timetable-error');
    expect(within(banner).getByText('Subjects failed')).toBeTruthy();
    expect(getByTestId('admin-timetable-retry')).toBeTruthy();
    expect(
      getByTestId('admin-timetable-clear-open').props.accessibilityState.disabled,
    ).toBe(true);
    expect(
      getByTestId('admin-timetable-copy-open').props.accessibilityState.disabled,
    ).toBe(true);

    await fireEvent.press(getByTestId('admin-timetable-cell-Mon-1'));
    await findByTestId('admin-timetable-sheet');
    expect(
      getByTestId('admin-timetable-save').props.accessibilityState.disabled,
    ).toBe(true);
    await fireEvent.press(getByTestId('admin-timetable-cancel'));
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-sheet')).toBeNull();
    });

    await fireEvent.press(getByTestId('admin-timetable-retry'));
    await waitFor(() => {
      expect(subjectsSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(queryByTestId('admin-timetable-error')).toBeNull();
    });
    expect(weekSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(
      getByTestId('admin-timetable-clear-open').props.accessibilityState.disabled,
    ).toBe(false);
    expect(
      getByTestId('admin-timetable-copy-open').props.accessibilityState.disabled,
    ).toBe(false);
  });

  it('disables Add Period while periods fail and recovers after retry', async () => {
    mockAdminReads();
    const periodsSpy = jest.spyOn(timetableApi, 'listPeriods');
    periodsSpy.mockImplementationOnce(() =>
      Promise.reject(new Error('Periods failed')),
    );
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    const banner = await findByTestId('admin-timetable-error');
    expect(within(banner).getByText('Periods failed')).toBeTruthy();
    expect(
      getByTestId('admin-timetable-add-period').props.accessibilityState.disabled,
    ).toBe(true);
    expect(
      getByTestId('admin-timetable-clear-open').props.accessibilityState.disabled,
    ).toBe(true);

    await fireEvent.press(getByTestId('admin-timetable-retry'));
    await waitFor(() => {
      expect(periodsSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(queryByTestId('admin-timetable-error')).toBeNull();
    });
    expect(
      getByTestId('admin-timetable-add-period').props.accessibilityState.disabled,
    ).toBe(false);
    expect(
      getByTestId('admin-timetable-clear-open').props.accessibilityState.disabled,
    ).toBe(false);
  });

  it.each<[
    string,
    (spies: ReturnType<typeof mockAdminReads>) => void,
    string,
  ]>([
    [
      'teachers',
      () => {
        jest
          .spyOn(timetableApi, 'listTeachers')
          .mockImplementationOnce(() =>
            Promise.reject(new Error('Teachers failed')),
          );
      },
      'Teachers failed',
    ],
    [
      'years',
      () => {
        jest
          .spyOn(timetableApi, 'listAcademicYears')
          .mockImplementationOnce(() =>
            Promise.reject(new Error('Years failed')),
          );
      },
      'Years failed',
    ],
    [
      'events',
      spies => {
        spies.eventsSpy.mockImplementationOnce(() =>
          Promise.reject(new Error('Events failed')),
        );
      },
      'Events failed',
    ],
    [
      'class templates',
      spies => {
        spies.classTimetableSpy.mockImplementationOnce(() =>
          Promise.reject(new Error('Templates failed')),
        );
      },
      'Templates failed',
    ],
  ])(
    'shows %s failures in the error banner and retries',
    async (_name, fail, message) => {
      const spies = mockAdminReads();
      fail(spies);
      const screen = await renderScreen();
      const banner = await screen.findByTestId('admin-timetable-error');
      expect(within(banner).getByText(message)).toBeTruthy();
      expect(screen.getByTestId('admin-timetable-retry')).toBeTruthy();
    },
  );

  it('suppresses availability until every class template loads and recovers on retry', async () => {
    let failTemplates = true;
    const {classTimetableSpy} = mockAdminReads({
      classTimetableImpl: async classId => {
        if (classId === 2 && failTemplates) {
          throw new Error('Templates failed');
        }
        return entriesForClass(classId);
      },
    });
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    expect(
      within(await findByTestId('admin-timetable-error')).getByText(
        'Templates failed',
      ),
    ).toBeTruthy();
    // Break styling and busy hints are withheld until templates are known.
    expect(queryByTestId('admin-timetable-break-4')).toBeNull();
    expect(
      getByTestId('admin-timetable-clear-open').props.accessibilityState.disabled,
    ).toBe(true);

    await fireEvent.press(getByTestId('admin-timetable-cell-Mon-1'));
    await findByTestId('admin-timetable-sheet');
    expect(
      getByTestId('admin-timetable-save').props.accessibilityState.disabled,
    ).toBe(true);
    await fireEvent.press(getByTestId('admin-timetable-form-teacher'));
    const teacherMenu = dropdownModal(screen);
    expect(teacherMenu.queryByText(/busy at this time/)).toBeNull();
    await fireEvent.press(teacherMenu.getByText('Neha Shah'));
    await fireEvent.press(getByTestId('admin-timetable-cancel'));
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-sheet')).toBeNull();
    });

    failTemplates = false;
    await fireEvent.press(getByTestId('admin-timetable-retry'));
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-error')).toBeNull();
      expect(getByTestId('admin-timetable-break-4')).toBeTruthy();
    });
    expect(classTimetableSpy.mock.calls.length).toBeGreaterThan(3);
    expect(
      getByTestId('admin-timetable-clear-open').props.accessibilityState.disabled,
    ).toBe(false);
  });

  it('blocks saving while class templates are refetching', async () => {
    let holdTemplates = false;
    let templatesHeld = false;
    let releaseTemplates!: () => void;
    const templatesGate = new Promise<void>(resolve => {
      releaseTemplates = resolve;
    });
    mockAdminReads({
      classTimetableImpl: async classId => {
        if (holdTemplates) {
          templatesHeld = true;
          await templatesGate;
        }
        return entriesForClass(classId);
      },
    });
    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    await fireEvent.press(getByTestId('admin-timetable-cell-Mon-1'));
    await findByTestId('admin-timetable-sheet');
    expect(
      getByTestId('admin-timetable-save').props.accessibilityState.disabled,
    ).toBe(false);

    holdTemplates = true;
    await fireEvent.press(getByTestId('admin-timetable-refresh'));
    await waitFor(() => {
      expect(templatesHeld).toBe(true);
    });
    expect(
      getByTestId('admin-timetable-save').props.accessibilityState.disabled,
    ).toBe(true);

    releaseTemplates();
    await waitFor(() => {
      expect(
        getByTestId('admin-timetable-save').props.accessibilityState.disabled,
      ).toBe(false);
    });
  });

  it('uses school-wide capacity across all class templates, including orphan periods', async () => {
    mockAdminReads({
      classTimetableImpl: async classId =>
        classId === 3
          ? [
              ...CLASS3_ENTRIES,
              lesson(602, 3, 'Wed', 9, 1, 6),
            ]
          : entriesForClass(classId),
    });
    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    // Config periods 1–4 plus orphan period 9 across 3 classes × 6 days.
    expect(getByTestId('admin-timetable-kpi-periods-value').props.children).toBe(
      90,
    );
    expect(
      getByTestId('admin-timetable-kpi-scheduled-value').props.children,
    ).toBe(13);
    expect(
      getByTestId('admin-timetable-kpi-unassigned-value').props.children,
    ).toBe(77);
    expect(
      getByTestId('admin-timetable-class-card-1').props.accessibilityLabel,
    ).toBe('Grade 4, 8 periods scheduled, 22 empty');
    // The selected class grid does not render another class's orphan row.
    expect(queryByTestId('admin-timetable-period-9')).toBeNull();

    await fireEvent.press(getByTestId('admin-timetable-class-tab-overview'));
    expect(
      getByTestId('admin-timetable-overview-kpi-periods-value').props.children,
    ).toBe(5);
    expect(
      getByTestId('admin-timetable-overview-kpi-unassigned-value').props
        .children,
    ).toBe(77);
  });

  it('discards pending clear, copy and delete actions when their class disappears', async () => {
    let currentClasses = CLASSES;
    const {copySpy, deleteSpy} = mockAdminReads({
      classesImpl: async () => currentClasses,
    });
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-timetable-grid');

    // Copy sheet closes when its chosen source class disappears on refresh.
    await fireEvent.press(getByTestId('admin-timetable-copy-open'));
    await findByTestId('admin-timetable-copy-sheet');
    await chooseDropdownOption(
      screen,
      'admin-timetable-copy-source',
      'Grade 5',
    );
    currentClasses = [CLASSES[0], CLASSES[2]];
    await fireEvent.press(getByTestId('admin-timetable-refresh'));
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-copy-sheet')).toBeNull();
    });
    expect(copySpy).not.toHaveBeenCalled();

    // Delete dialog and bound edit draft close when their class disappears.
    await fireEvent.press(getByTestId('admin-timetable-cell-Mon-1'));
    await findByTestId('admin-timetable-sheet');
    await fireEvent.press(getByTestId('admin-timetable-delete'));
    await findByTestId('admin-timetable-delete-dialog');
    currentClasses = [CLASSES[2]];
    await fireEvent.press(getByTestId('admin-timetable-refresh'));
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-delete-dialog')).toBeNull();
      expect(queryByTestId('admin-timetable-sheet')).toBeNull();
    });
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(await findByText('Timetable – Grade 6')).toBeTruthy();

    // Clear dialog closes when its bound class disappears.
    await fireEvent.press(getByTestId('admin-timetable-clear-open'));
    await findByTestId('admin-timetable-clear-dialog');
    currentClasses = [];
    await fireEvent.press(getByTestId('admin-timetable-refresh'));
    await waitFor(() => {
      expect(queryByTestId('admin-timetable-clear-dialog')).toBeNull();
    });
    expect(await findByTestId('admin-timetable-empty')).toBeTruthy();
  });
});
