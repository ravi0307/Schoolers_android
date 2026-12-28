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
import {ParentTimetableScreen} from '@/features/timetable/screens/ParentTimetableScreen';
import type {
  AcademicYear,
  ParentChild,
  Period,
  Subject,
  Teacher,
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

function makeChild(overrides: Partial<ParentChild> = {}): ParentChild {
  return {
    student_id: 7,
    school_id: 1,
    class_id: 3,
    class_name: 'Grade 4',
    admission_no: 'ADM-7',
    name: 'Asha Rao',
    photo_url: null,
    ...overrides,
  };
}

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

function makeEntry(overrides: Partial<TimetableEntry> = {}): TimetableEntry {
  return {
    entry_id: 100,
    school_id: 1,
    class_id: 3,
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
  makePeriod({period_id: 5, period_no: 5, period_time: '12:00 PM - 12:30 PM'}),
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

/** Week fixture with past, live, upcoming, break, moved and unassigned slots. */
function makeParentWeek(overrides: Partial<TimetableWeek> = {}): TimetableWeek {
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
  return {
    class_id: 3,
    school_id: 1,
    week_start: WEEK_START,
    week_end: '2026-12-27',
    days: [
      day('Mon', '2026-12-21', [
        makeEntry({entry_id: 101, day_of_week: 'Mon', period_id: 1}),
        makeEntry({entry_id: 106, day_of_week: 'Mon', period_id: 4}),
        makeEntry({
          entry_id: 112,
          day_of_week: 'Mon',
          period_id: 5,
          subject_id: null,
          teacher_id: null,
        }),
      ]),
      day('Tue', '2026-12-22', [
        makeEntry({
          entry_id: 102,
          day_of_week: 'Tue',
          period_id: 2,
          subject_id: 3,
        }),
        makeEntry({
          entry_id: 107,
          day_of_week: 'Tue',
          period_id: 4,
          subject_id: null,
          teacher_id: null,
        }),
        makeEntry({
          entry_id: 113,
          day_of_week: 'Tue',
          period_id: 5,
          subject_id: null,
          teacher_id: null,
        }),
      ]),
      day('Wed', '2026-12-23', [
        makeEntry({entry_id: 103, day_of_week: 'Wed', period_id: 1}),
        makeEntry({
          entry_id: 104,
          day_of_week: 'Wed',
          period_id: 2,
          subject_id: 2,
          teacher_id: 6,
        }),
        makeEntry({
          entry_id: 105,
          day_of_week: 'Wed',
          period_id: 3,
          subject_id: 3,
        }),
        makeEntry({
          entry_id: 114,
          day_of_week: 'Wed',
          period_id: 5,
          subject_id: null,
          teacher_id: null,
        }),
      ]),
      day('Thu', '2026-12-24', [
        makeEntry({
          entry_id: 108,
          day_of_week: 'Thu',
          period_id: 1,
          subject_id: 2,
          teacher_id: 6,
        }),
        makeEntry({entry_id: 109, day_of_week: 'Thu', period_id: 2}),
      ]),
      day('Fri', '2026-12-25', [
        makeEntry({
          entry_id: 110,
          day_of_week: 'Fri',
          period_id: 1,
          subject_id: 3,
        }),
        makeEntry({
          entry_id: 111,
          day_of_week: 'Fri',
          period_id: 4,
          subject_id: 2,
          teacher_id: 6,
          period_start_time: '10:55:00',
          period_end_time: '11:40:00',
        }),
      ]),
      day('Sat', '2026-12-26', []),
      day('Sun', '2026-12-27', []),
    ],
    ...overrides,
  };
}

function emptyWeek(classId = 3, weekStart = WEEK_START): TimetableWeek {
  return {
    class_id: classId,
    school_id: 1,
    week_start: weekStart,
    week_end: weekStart,
    days: [],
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
      <ParentTimetableScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

function spySupportingReads(options: {
  children?: ParentChild[];
  years?: AcademicYear[];
} = {}) {
  const children = options.children ?? [makeChild()];
  const years = options.years ?? [
    makeYear(),
    makeYear({
      year_id: 1,
      name: '2025 – 2026',
      start_date: '2025-04-01',
      end_date: '2026-03-31',
      is_active: false,
    }),
  ];
  const childrenSpy = jest
    .spyOn(timetableApi, 'getMyChildren')
    .mockResolvedValue(children);
  const yearsSpy = jest
    .spyOn(timetableApi, 'listAcademicYears')
    .mockResolvedValue(years);
  jest.spyOn(timetableApi, 'listSubjects').mockResolvedValue(SUBJECTS);
  jest.spyOn(timetableApi, 'listPeriods').mockResolvedValue(PERIODS);
  jest.spyOn(timetableApi, 'listTeachers').mockResolvedValue(TEACHERS);
  const weekSpy = jest.spyOn(timetableApi, 'getClassTimetableWeek');
  return {childrenSpy, yearsSpy, weekSpy};
}

function mockSupportingReads(options: {
  children?: ParentChild[];
  years?: AcademicYear[];
  week?: TimetableWeek | Promise<TimetableWeek>;
  weekImpl?: (classId: number, weekStart?: string) => Promise<TimetableWeek>;
} = {}) {
  const spies = spySupportingReads(options);
  if (options.weekImpl) {
    spies.weekSpy.mockImplementation(options.weekImpl);
  } else {
    spies.weekSpy.mockResolvedValue(options.week ?? makeParentWeek());
  }
  return spies;
}

type Screen = Awaited<ReturnType<typeof renderScreen>>;

async function pressDropdownOption(
  screen: Screen,
  dropdownTestID: string,
  optionLabel: string,
) {
  await fireEvent.press(screen.getByTestId(dropdownTestID));
  const matches = await screen.findAllByText(optionLabel);
  await fireEvent.press(matches[matches.length - 1]);
}

describe('ParentTimetableScreen', () => {
  beforeEach(() => {
    freezeClock();
  });

  afterEach(async () => {
    await cleanup();
    clients.splice(0).forEach(client => client.clear());
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('renders child timetable KPIs, today timeline, weekly grid, upcoming and updates', async () => {
    mockSupportingReads();

    const {findByText, findByTestId, getByTestId, queryByTestId} =
      await renderScreen();

    expect(await findByText('Timetable')).toBeTruthy();
    expect(
      await findByText(
        "View Asha Rao's weekly class schedule and upcoming lessons.",
      ),
    ).toBeTruthy();
    expect(
      getByTestId('parent-timetable-child').props.accessibilityValue,
    ).toEqual({text: 'Asha Rao · Grade 4'});
    expect(
      getByTestId('parent-timetable-year').props.accessibilityValue,
    ).toEqual({text: '2026 – 2027'});

    // Week navigator
    expect(getByTestId('parent-timetable-week-range').props.children).toBe(
      'Mon, 21 Dec 2026 – Sat, 26 Dec 2026',
    );
    expect(await findByText('21 Dec - 27 Dec 2026')).toBeTruthy();

    // KPI cards (Wed 10:15: Math done, Science live, English upcoming)
    expect(await findByTestId('parent-timetable-kpi-total')).toBeTruthy();
    const total = within(getByTestId('parent-timetable-kpi-total'));
    expect(
      total.getByTestId('parent-timetable-kpi-total-value').props.children,
    ).toBe(3);
    expect(total.getByText('Today')).toBeTruthy();
    const completed = within(getByTestId('parent-timetable-kpi-completed'));
    expect(
      completed.getByTestId('parent-timetable-kpi-completed-value').props
        .children,
    ).toBe(1);
    expect(completed.getByText('(33%)')).toBeTruthy();
    const next = within(getByTestId('parent-timetable-kpi-next'));
    expect(
      next.getByTestId('parent-timetable-kpi-next-value').props.children,
    ).toBe('English');
    expect(next.getByText('10:30 – 11:15 AM')).toBeTruthy();
    const hours = within(getByTestId('parent-timetable-kpi-hours'));
    expect(
      hours.getByTestId('parent-timetable-kpi-hours-value').props.children,
    ).toBe('9:00 AM – 12:30 PM');
    expect(hours.getByText('Breaks: 12:00 – 12:30 PM')).toBeTruthy();

    // Today's timeline
    const doneItem = within(await findByTestId('parent-timetable-timeline-Wed-103'));
    expect(doneItem.getByText('Math')).toBeTruthy();
    expect(doneItem.getByText('Neha Shah')).toBeTruthy();
    expect(doneItem.getByText('Done')).toBeTruthy();
    const liveItem = within(getByTestId('parent-timetable-timeline-Wed-104'));
    expect(liveItem.getByText('Science')).toBeTruthy();
    expect(liveItem.getByText('Arjun Rao')).toBeTruthy();
    expect(liveItem.getByText('Now')).toBeTruthy();
    const upcomingItem = within(
      getByTestId('parent-timetable-timeline-Wed-105'),
    );
    expect(upcomingItem.getByText('English')).toBeTruthy();
    expect(upcomingItem.getByText('Upcoming')).toBeTruthy();
    const breakItem = within(getByTestId('parent-timetable-timeline-Wed-114'));
    expect(breakItem.getByText('Lunch Break')).toBeTruthy();
    expect(breakItem.getByText('Break')).toBeTruthy();

    // Weekly grid
    expect(getByTestId('parent-timetable-grid')).toBeTruthy();
    expect(getByTestId('parent-timetable-day-Mon')).toBeTruthy();
    expect(getByTestId('parent-timetable-day-Sat')).toBeTruthy();
    expect(queryByTestId('parent-timetable-day-Sun')).toBeNull();
    expect(
      within(getByTestId('parent-timetable-cell-Mon-1')).getByText('Math'),
    ).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-cell-Wed-2')).getByText('Science'),
    ).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-cell-Wed-3')).getByText('English'),
    ).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-cell-Wed-5')).getByText(
        'Lunch Break',
      ),
    ).toBeTruthy();
    // A subject-less slot is only a routine break when every entry is unassigned.
    expect(
      within(getByTestId('parent-timetable-cell-Tue-4')).getByText(
        'Unassigned Slot',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-cell-Tue-5')).getByText(
        'Lunch Break',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-cell-Thu-3')).getByText('–'),
    ).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-cell-Fri-4')).getByText('Science'),
    ).toBeTruthy();
    expect(
      getByTestId('parent-timetable-cell-Fri-4-time').props.children,
    ).toBe('10:55 – 11:40 AM');

    // Upcoming classes: first 3 visible, View All reveals the rest
    expect(
      await findByTestId('parent-timetable-upcoming-Wed-105'),
    ).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-upcoming-Wed-105')).getByText(
        'Today, 10:30 AM – 11:15 AM · Neha Shah',
      ),
    ).toBeTruthy();
    expect(getByTestId('parent-timetable-upcoming-Thu-108')).toBeTruthy();
    expect(getByTestId('parent-timetable-upcoming-Thu-109')).toBeTruthy();
    expect(queryByTestId('parent-timetable-upcoming-Fri-110')).toBeNull();
    await fireEvent.press(await findByText('View All'));
    expect(
      await findByTestId('parent-timetable-upcoming-Fri-110'),
    ).toBeTruthy();
    expect(getByTestId('parent-timetable-upcoming-Fri-111')).toBeTruthy();
    await fireEvent.press(await findByText('Show less'));
    await waitFor(() => {
      expect(queryByTestId('parent-timetable-upcoming-Fri-110')).toBeNull();
    });

    // Schedule updates: moved Friday lesson and unassigned Tuesday slot
    const moved = within(await findByTestId('parent-timetable-update-Fri-111'));
    expect(moved.getByText('Class Rescheduled')).toBeTruthy();
    expect(
      moved.getByText('Science (Fri, 25 Dec) moved to 10:55 AM – 11:40 AM.'),
    ).toBeTruthy();
    const unassigned = within(getByTestId('parent-timetable-update-Tue-107'));
    expect(unassigned.getByText('Unassigned Slot')).toBeTruthy();
    expect(
      unassigned.getByText(
        'Tue, 22 Dec · 11:15 AM – 12:00 PM has no lesson assigned.',
      ),
    ).toBeTruthy();
  });

  it('switches to daily view, changes the active day and returns to weekly view', async () => {
    mockSupportingReads();
    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();
    await findByTestId('parent-timetable-grid');

    await fireEvent.press(getByTestId('parent-timetable-view-day'));
    expect(await findByTestId('parent-timetable-daily-Wed-103')).toBeTruthy();
    expect(getByTestId('parent-timetable-daily-Wed-104')).toBeTruthy();
    expect(getByTestId('parent-timetable-daily-Wed-105')).toBeTruthy();
    expect(getByTestId('parent-timetable-daily-Wed-114')).toBeTruthy();
    expect(queryByTestId('parent-timetable-grid')).toBeNull();

    const dailyLive = within(getByTestId('parent-timetable-daily-Wed-104'));
    expect(dailyLive.getByText('Science')).toBeTruthy();
    expect(dailyLive.getByText('Arjun Rao')).toBeTruthy();
    expect(dailyLive.getByText('Now')).toBeTruthy();
    const dailyBreak = within(getByTestId('parent-timetable-daily-Wed-114'));
    expect(dailyBreak.getByText('Lunch Break')).toBeTruthy();
    expect(dailyBreak.getByText('Break')).toBeTruthy();

    await fireEvent.press(getByTestId('parent-timetable-day-Mon'));
    expect(await findByTestId('parent-timetable-daily-Mon-101')).toBeTruthy();
    expect(getByTestId('parent-timetable-daily-Mon-106')).toBeTruthy();
    const mondayBreak = within(
      getByTestId('parent-timetable-daily-Mon-112'),
    );
    expect(mondayBreak.getByText('Lunch Break')).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-daily-Mon-101')).getByText('Done'),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('parent-timetable-day-Tue'));
    expect(await findByTestId('parent-timetable-daily-Tue-107')).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-daily-Tue-107')).getByText(
        'Unassigned Slot',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-daily-Tue-113')).getByText(
        'Lunch Break',
      ),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('parent-timetable-view-week'));
    expect(await findByTestId('parent-timetable-grid')).toBeTruthy();
    expect(queryByTestId('parent-timetable-daily-Wed-103')).toBeNull();
  });

  it('navigates weeks and returns to the current week', async () => {
    const {weekSpy} = mockSupportingReads({
      weekImpl: async (_classId, weekStart) =>
        weekStart === WEEK_START
          ? makeParentWeek()
          : emptyWeek(3, weekStart),
    });
    const {findByTestId, getByTestId, findByText, getByText} =
      await renderScreen();
    await findByTestId('parent-timetable-grid');

    await fireEvent.press(getByTestId('parent-timetable-week-prev'));
    await waitFor(() => {
      expect(weekSpy).toHaveBeenCalledWith(3, '2026-12-14');
    });
    expect(
      await findByText("Today's schedule is only shown for the current week."),
    ).toBeTruthy();
    expect(getByTestId('parent-timetable-week-range').props.children).toBe(
      'Mon, 14 Dec 2026 – Sat, 19 Dec 2026',
    );
    const scope = within(getByTestId('parent-timetable-kpi-total'));
    expect(scope.getByText('This week')).toBeTruthy();
    expect(await findByTestId('parent-timetable-empty')).toBeTruthy();

    await fireEvent.press(getByText('Back to this week'));
    await waitFor(() => {
      expect(weekSpy).toHaveBeenLastCalledWith(3, WEEK_START);
    });
    expect(await findByTestId('parent-timetable-grid')).toBeTruthy();

    await fireEvent.press(getByTestId('parent-timetable-week-next'));
    await waitFor(() => {
      expect(weekSpy).toHaveBeenCalledWith(3, '2026-12-28');
    });
    expect(getByTestId('parent-timetable-week-range').props.children).toBe(
      'Mon, 28 Dec 2026 – Sat, 2 Jan 2027',
    );
  });

  it('switches child and academic year using the dropdowns', async () => {
    const {weekSpy} = mockSupportingReads({
      children: [
        makeChild(),
        makeChild({
          student_id: 8,
          class_id: 4,
          class_name: 'Grade 5',
          name: 'Rohan Kumar',
        }),
      ],
      weekImpl: async classId =>
        classId === 3
          ? makeParentWeek()
          : {
              class_id: 4,
              school_id: 1,
              week_start: WEEK_START,
              week_end: '2026-12-27',
              days: [
                {
                  day_of_week: 'Wed',
                  date: '2026-12-23',
                  is_holiday: false,
                  is_school_day: true,
                  holiday_name: null,
                  entries: [
                    makeEntry({
                      entry_id: 201,
                      class_id: 4,
                      day_of_week: 'Wed',
                      period_id: 1,
                      subject_id: 3,
                      teacher_id: 5,
                    }),
                  ],
                },
              ],
            },
    });

    const screen = await renderScreen();
    const {findByTestId, findByText} = screen;
    await findByTestId('parent-timetable-grid');

    await pressDropdownOption(
      screen,
      'parent-timetable-child',
      'Rohan Kumar · Grade 5',
    );
    await waitFor(() => {
      expect(weekSpy).toHaveBeenCalledWith(4, WEEK_START);
    });
    expect(
      await findByText(
        "View Rohan Kumar's weekly class schedule and upcoming lessons.",
      ),
    ).toBeTruthy();
    expect(
      within(await findByTestId('parent-timetable-cell-Wed-1')).getByText(
        'English',
      ),
    ).toBeTruthy();

    await pressDropdownOption(
      screen,
      'parent-timetable-year',
      '2025 – 2026',
    );
    await waitFor(() => {
      expect(weekSpy).toHaveBeenCalledWith(4, '2025-03-31');
    });
    expect(
      screen.getByTestId('parent-timetable-week-range').props.children,
    ).toBe('Mon, 31 Mar 2025 – Sat, 5 Apr 2025');
    expect(
      await findByText("Today's schedule is only shown for the current week."),
    ).toBeTruthy();
  });

  it('refetches data on refresh and shows web-only notices for PDF and print', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const {weekSpy} = mockSupportingReads();
    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('parent-timetable-grid');

    await fireEvent.press(getByTestId('parent-timetable-refresh'));
    await waitFor(() => {
      expect(weekSpy).toHaveBeenCalledTimes(2);
    });

    await fireEvent.press(getByTestId('parent-timetable-export'));
    expect(alertSpy).toHaveBeenCalledWith(
      'PDF is available on the web',
      expect.stringContaining('Downloading the timetable as a PDF'),
    );
    await fireEvent.press(getByTestId('parent-timetable-print'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Print is available on the web',
      expect.stringContaining('Printing the timetable is only available'),
    );
  });

  it('shows a loader while children are loading', async () => {
    jest
      .spyOn(timetableApi, 'getMyChildren')
      .mockImplementation(() => new Promise(() => {}));
    jest
      .spyOn(timetableApi, 'listAcademicYears')
      .mockResolvedValue([makeYear()]);
    jest.spyOn(timetableApi, 'listSubjects').mockResolvedValue(SUBJECTS);
    jest.spyOn(timetableApi, 'listPeriods').mockResolvedValue(PERIODS);
    jest.spyOn(timetableApi, 'listTeachers').mockResolvedValue(TEACHERS);

    const {findByTestId, getByText} = await renderScreen();
    expect(await findByTestId('parent-timetable-loading')).toBeTruthy();
    expect(getByText('Loading your children...')).toBeTruthy();
  });

  it('shows an error state when children fail to load', async () => {
    jest
      .spyOn(timetableApi, 'getMyChildren')
      .mockRejectedValue(new Error('Children failed'));
    jest
      .spyOn(timetableApi, 'listAcademicYears')
      .mockResolvedValue([makeYear()]);
    jest.spyOn(timetableApi, 'listSubjects').mockResolvedValue(SUBJECTS);
    jest.spyOn(timetableApi, 'listPeriods').mockResolvedValue(PERIODS);
    jest.spyOn(timetableApi, 'listTeachers').mockResolvedValue(TEACHERS);

    const {findByTestId, getByText} = await renderScreen();
    expect(await findByTestId('parent-timetable-error')).toBeTruthy();
    expect(getByText('Could not load your children')).toBeTruthy();
    expect(getByText('Children failed')).toBeTruthy();
  });

  it('shows an empty state when no children are linked', async () => {
    mockSupportingReads({children: []});

    const {findByTestId, getByText} = await renderScreen();
    expect(await findByTestId('parent-timetable-empty')).toBeTruthy();
    expect(getByText('No linked children')).toBeTruthy();
  });

  it('shows week loading and error states', async () => {
    mockSupportingReads({
      week: new Promise<TimetableWeek>(() => {}),
    });

    const {findByText, getByText} = await renderScreen();
    expect(await findByText("Loading today's schedule")).toBeTruthy();
    expect(getByText('Loading weekly timetable')).toBeTruthy();
  });

  it('shows the week error state with retry', async () => {
    mockSupportingReads({
      weekImpl: () => Promise.reject(new Error('Week failed')),
    });

    const {findAllByTestId, getAllByText} = await renderScreen();
    const errors = await findAllByTestId('parent-timetable-error');
    expect(errors.length).toBeGreaterThan(0);
    expect(getAllByText('Week failed').length).toBeGreaterThan(0);
  });

  it('shows empty timetable panels when the week has no entries', async () => {
    mockSupportingReads({week: emptyWeek()});

    const {findByTestId, getByTestId, getByText, getAllByText} = await renderScreen();
    expect(await findByTestId('parent-timetable-empty')).toBeTruthy();
    expect(getByText('No classes today')).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-kpi-total')).getByText('0'),
    ).toBeTruthy();
    expect(getAllByText('No upcoming classes').length).toBeGreaterThan(0);
    expect(getByText('No schedule changes')).toBeTruthy();
  });

  it('keeps holiday-override lessons visible and marks extra classes', async () => {
    const days = makeParentWeek().days.map(day =>
      day.day_of_week === 'Wed'
        ? {
            ...day,
            is_holiday: true,
            is_school_day: false,
            holiday_name: 'Founders Day',
            entries: [
              makeEntry({
                entry_id: 120,
                day_of_week: 'Wed',
                period_id: 2,
                subject_id: 2,
                teacher_id: 6,
                is_holiday_override: true,
              }),
            ],
          }
        : day,
    );
    mockSupportingReads({week: makeParentWeek({days})});

    const {findByTestId, getByTestId, findAllByText} = await renderScreen();
    expect(
      within(await findByTestId('parent-timetable-cell-Wed-2')).getByText(
        'Science',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-cell-Wed-2')).getByText('Extra'),
    ).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-cell-Wed-1')).getByText(
        'Founders Day',
      ),
    ).toBeTruthy();
    const timeline = within(
      await findByTestId('parent-timetable-timeline-Wed-120'),
    );
    expect(timeline.getByText('Science')).toBeTruthy();
    expect((await findAllByText('Founders Day')).length).toBeGreaterThan(0);
  });

  it('shows the closed-day message when today is a holiday with no classes', async () => {
    const days = makeParentWeek().days.map(day =>
      day.day_of_week === 'Wed'
        ? {
            ...day,
            is_holiday: true,
            is_school_day: false,
            holiday_name: 'Founders Day',
            entries: [],
          }
        : day,
    );
    mockSupportingReads({week: makeParentWeek({days})});

    const {findByTestId, getByText, queryByTestId} = await renderScreen();
    const todayCard = within(await findByTestId('parent-timetable-today'));
    expect(await todayCard.findByText('School closed')).toBeTruthy();
    expect(todayCard.getByText('Founders Day')).toBeTruthy();
    expect(getByText('School closed')).toBeTruthy();
    expect(queryByTestId('parent-timetable-timeline')).toBeNull();
  });

  it('keeps School Hours scoped to today on the current week even when today has no lessons', async () => {
    const days = makeParentWeek().days.map(day =>
      day.day_of_week === 'Wed' ? {...day, entries: []} : day,
    );
    mockSupportingReads({week: makeParentWeek({days})});

    const {findByTestId, getByTestId} = await renderScreen();
    expect(await findByTestId('parent-timetable-grid')).toBeTruthy();

    const total = within(getByTestId('parent-timetable-kpi-total'));
    expect(
      total.getByTestId('parent-timetable-kpi-total-value').props.children,
    ).toBe(0);
    expect(total.getByText('Today')).toBeTruthy();
    const hours = within(getByTestId('parent-timetable-kpi-hours'));
    expect(
      hours.getByTestId('parent-timetable-kpi-hours-value').props.children,
    ).toBe('—');
    expect(hours.getByText('No breaks scheduled')).toBeTruthy();
  });

  it('shows the supporting loader after children load while period times are pending', async () => {
    mockSupportingReads();
    jest
      .spyOn(timetableApi, 'listPeriods')
      .mockImplementation(() => new Promise<Period[]>(() => {}));

    const {findByTestId, findByText} = await renderScreen();
    expect(await findByTestId('parent-timetable-loading')).toBeTruthy();
    expect(await findByText('Loading timetable details...')).toBeTruthy();
  });

  it('shows a retryable supporting error when periods fail and refetches on retry', async () => {
    const {weekSpy} = mockSupportingReads();
    const periodsSpy = jest.spyOn(timetableApi, 'listPeriods');
    periodsSpy.mockImplementationOnce(() =>
      Promise.reject(new Error('Periods failed')),
    );
    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId, queryByTestId} = screen;

    const error = await findByTestId('parent-timetable-supporting-error');
    expect(within(error).getByText('Could not load period times')).toBeTruthy();
    expect(within(error).getByText('Periods failed')).toBeTruthy();
    expect(weekSpy).toHaveBeenCalledTimes(1);

    await fireEvent.press(await findByText('Try Again'));
    await waitFor(() => {
      expect(periodsSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(weekSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(queryByTestId('parent-timetable-supporting-error')).toBeNull();
    });
    expect(await findByTestId('parent-timetable-grid')).toBeTruthy();
    expect(
      within(getByTestId('parent-timetable-cell-Mon-1')).getByText('Math'),
    ).toBeTruthy();
  });

  it.each([
    ['subjects', 'Could not load subjects', 'Subjects failed'],
    ['teachers', 'Could not load teachers', 'Teachers failed'],
  ] as const)(
    'shows a supporting error when %s fail to load',
    async (resource, title, message) => {
      mockSupportingReads();
      const spy =
        resource === 'subjects'
          ? jest.spyOn(timetableApi, 'listSubjects')
          : jest.spyOn(timetableApi, 'listTeachers');
      spy.mockRejectedValueOnce(new Error(message));

      const {findByTestId} = await renderScreen();
      const error = await findByTestId('parent-timetable-supporting-error');
      expect(within(error).getByText(title)).toBeTruthy();
      expect(within(error).getByText(message)).toBeTruthy();
    },
  );
});
