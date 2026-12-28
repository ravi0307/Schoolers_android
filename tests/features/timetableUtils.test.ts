import {
  DAY_FULL_NAMES,
  SUBJECT_TONE_COUNT,
  TIMETABLE_DAYS,
  WEEKEND_DAYS,
  addDaysIso,
  addMinutesToTime,
  adminDraftForNewPeriod,
  adminDraftForSlot,
  adminDraftFromEntry,
  adminSubjectOptions,
  breakLabel,
  breakLengthMinutes,
  buildAdminPeriodRows,
  buildAdminWeekOverview,
  buildCreatePeriodPayload,
  buildEventDateMap,
  buildParentLessons,
  buildParentPeriodRows,
  buildParentScheduleUpdates,
  buildParentUpcoming,
  buildTeacherBusy,
  buildTeacherClassBreakdown,
  buildTeacherClassOptions,
  buildTeacherPeriodRows,
  buildTeacherSubjectBreakdown,
  buildTeacherTimeline,
  buildUpdateEntryPayload,
  buildWeekColumns,
  cellRange,
  classConflictMessage,
  classScheduleSummary,
  compactClockRange,
  compareClassNames,
  computeParentLessonBounds,
  computeTeacherWorkload,
  displayPeriodNumbers,
  displayTime,
  entryDurationMinutes,
  filterClassesByName,
  findClassConflict,
  formatDuration,
  formatHolidayDate,
  formatPeriodRange,
  formatWeekRange,
  formatWeekRangeLabel,
  getEntryTime,
  globalBreakPeriodIds,
  inTeachingWeek,
  intervalForEntry,
  isSameWeekIso,
  isTeacherBusy,
  isTeacherEntryLive,
  isValidTimeRange,
  legendSubjectsFor,
  matchesTeacherFilters,
  mergeWeekColumns,
  minutesFromTime,
  minutesSinceMidnight,
  ordinalPeriodLabel,
  paddedClock,
  parentBreakPeriodIds,
  parentBreakTitle,
  parentSlotTitle,
  parentTimelineState,
  parentTodayBreakLessons,
  parseLocalDate,
  percentShares,
  periodClock,
  periodClockRange,
  periodDurationLabel,
  periodRange,
  periodRowDuration,
  resolveEntryTimes,
  resolveTeacherEntryTimes,
  shortClock,
  shortDate,
  shiftWeekIso,
  startOfWeekIso,
  subjectToneIndex,
  teacherBusyMessage,
  teacherDailyCounts,
  teacherEntryClock,
  teacherEntryEffectiveDuration,
  teacherEntryStatus,
  teacherOwnedClassIds,
  timeRangeError,
  toIsoDate,
  toTimeInput,
  validateAdminPeriodDraft,
  visibleAdminColumns,
  visibleParentColumns,
  visibleTeacherColumns,
  weekdayIndex,
  workingDaysLabel,
} from '@/features/timetable/utils';
import type {
  AdminPeriodDraft,
  Period,
  SchoolClass,
  Subject,
  TeacherResponsibilities,
  TeacherTimetableDay,
  TeacherTimetableEntry,
  TeacherTimetableWeek,
  TimetableEntry,
  TimetableWeek,
} from '@/features/timetable/types';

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

function makeEntry(overrides: Partial<TimetableEntry> = {}): TimetableEntry {
  return {
    entry_id: 1,
    school_id: 1,
    class_id: 3,
    day_of_week: 'Mon',
    period_id: 1,
    period_start_time: '09:00:00',
    period_end_time: '09:45:00',
    subject_id: 1,
    teacher_id: 5,
    created_on: null,
    created_by: null,
    is_holiday_override: false,
    ...overrides,
  };
}

function makeTeacherEntry(
  overrides: Partial<TeacherTimetableEntry> = {},
): TeacherTimetableEntry {
  return {
    entry_id: 1,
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

function makeClass(overrides: Partial<SchoolClass> = {}): SchoolClass {
  return {
    class_id: 1,
    school_id: 1,
    name: 'Grade 2',
    class_teacher_staff_id: null,
    class_teacher_id: null,
    student_count: 20,
    ...overrides,
  };
}

function makeSubject(overrides: Partial<Subject> = {}): Subject {
  return {
    subject_id: 1,
    school_id: 1,
    name: 'English',
    code: 'ENG',
    description: null,
    is_active: true,
    classes_assigned: 1,
    ...overrides,
  };
}

function parentLesson(
  overrides: Partial<
    ReturnType<typeof buildParentLessons>[number]
  > = {},
) {
  const entry = makeEntry(overrides.entry);
  return {
    key: `${overrides.day || 'Mon'}-${entry.entry_id}`,
    entry,
    day: 'Mon' as const,
    dayIndex: 0,
    date: '2026-12-21',
    periodId: String(entry.period_id),
    start: '09:00',
    end: '09:45',
    startMinutes: 540,
    endMinutes: 585,
    baseStart: '09:00',
    baseEnd: '09:45',
    isHolidayOverride: false,
    subject: entry.subject_id ? 'Math' : 'Unassigned',
    subjectId: entry.subject_id,
    teacher: entry.teacher_id ? 'Neha Shah' : '',
    ...overrides,
  };
}

describe('timetable date and week helpers', () => {
  it('parses calendar days locally and rejects impossible dates', () => {
    expect(parseLocalDate('2026-12-26')).toEqual(new Date(2026, 11, 26));
    expect(parseLocalDate('2026-02-30')).toBeNull();
    expect(parseLocalDate('')).toBeNull();
    expect(parseLocalDate(null)).toBeNull();
    expect(parseLocalDate(new Date(2026, 11, 26, 15, 30))).toEqual(
      new Date(2026, 11, 26),
    );
    expect(parseLocalDate(new Date('invalid'))).toBeNull();
    expect(toIsoDate('2026-12-26')).toBe('2026-12-26');
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toIsoDate('not a date')).toBe('');
  });

  it('finds Monday week starts and shifts weeks/days', () => {
    expect(startOfWeekIso('2026-12-26')).toBe('2026-12-21');
    expect(startOfWeekIso('2026-12-21')).toBe('2026-12-21');
    expect(startOfWeekIso('2026-12-27')).toBe('2026-12-21');
    expect(startOfWeekIso('garbage')).toBe('');
    expect(shiftWeekIso('2026-12-21', 1)).toBe('2026-12-28');
    expect(shiftWeekIso('2026-12-21', -1)).toBe('2026-12-14');
    expect(shiftWeekIso('', 1)).toBe('');
    expect(isSameWeekIso('2026-12-21', '2026-12-26')).toBe(true);
    expect(isSameWeekIso('2026-12-21', '2026-12-28')).toBe(false);
    expect(isSameWeekIso('', '2026-12-26')).toBe(false);
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2026-12-21', -1)).toBe('2026-12-20');
    expect(addDaysIso('', 1)).toBe('');
  });

  it('formats week ranges, holiday dates and short dates', () => {
    expect(formatWeekRange('2026-12-21')).toBe('21 Dec - 27 Dec 2026');
    expect(formatWeekRange('')).toBe('');
    expect(formatWeekRangeLabel('2026-12-21', 6)).toBe(
      'Mon, 21 Dec 2026 – Sat, 26 Dec 2026',
    );
    expect(formatWeekRangeLabel('2026-12-21')).toBe(
      'Mon, 21 Dec 2026 – Sat, 26 Dec 2026',
    );
    expect(formatWeekRangeLabel('2026-12-21', 7)).toBe(
      'Mon, 21 Dec 2026 – Sun, 27 Dec 2026',
    );
    expect(formatWeekRangeLabel('')).toBe('');
    expect(formatHolidayDate('2026-12-25')).toBe('25 Dec 2026');
    expect(formatHolidayDate('2026-13-01')).toBe('2026-13-01');
    expect(formatHolidayDate('')).toBe('');
    expect(formatHolidayDate(null)).toBe('');
    expect(shortDate('2026-12-21')).toBe('21 Dec');
    expect(shortDate('')).toBe('');
    expect(shortDate(null)).toBe('');
  });

  it('exposes the Monday-first day constants', () => {
    expect(TIMETABLE_DAYS).toEqual([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ]);
    expect(Array.from(WEEKEND_DAYS)).toEqual(['Sat', 'Sun']);
    expect(DAY_FULL_NAMES).toMatchObject({
      Mon: 'Monday',
      Sat: 'Saturday',
      Sun: 'Sunday',
    });
    expect(SUBJECT_TONE_COUNT).toBe(10);
  });

  it('builds seven Monday-first columns and merges week responses onto them', () => {
    const columns = buildWeekColumns('2026-12-23');
    expect(columns.map(column => column.day)).toEqual(TIMETABLE_DAYS);
    expect(columns.map(column => column.date)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(columns.every(column => column.entries.length === 0)).toBe(true);
    expect(buildWeekColumns('')).toEqual([]);

    const entry = makeEntry();
    const week: TimetableWeek = {
      class_id: 3,
      school_id: 1,
      week_start: '2026-12-21',
      week_end: '2026-12-27',
      days: [
        {
          day_of_week: 'Mon',
          date: '2026-12-21',
          is_holiday: true,
          is_school_day: false,
          holiday_name: 'Founders Day',
          entries: [entry],
        },
        {
          day_of_week: 'Tue',
          date: '2026-12-22',
          is_holiday: false,
          is_school_day: true,
          holiday_name: null,
          entries: [],
        },
      ],
    };
    const merged = mergeWeekColumns(columns, week);
    expect(merged[0]).toMatchObject({
      day: 'Mon',
      isHoliday: true,
      holidayName: 'Founders Day',
      entries: [entry],
    });
    expect(merged[1]).toMatchObject({
      day: 'Tue',
      isHoliday: false,
      holidayName: null,
      entries: [],
    });
    expect(merged[2]).toEqual(columns[2]);
    expect(mergeWeekColumns(columns, null)).toBe(columns);
    expect(mergeWeekColumns(columns, {days: []})).toBe(columns);
  });

  it('computes weekday index and minutes since midnight', () => {
    expect(weekdayIndex('2026-12-21')).toBe(0);
    expect(weekdayIndex('2026-12-26')).toBe(5);
    expect(weekdayIndex('2026-12-27')).toBe(6);
    expect(weekdayIndex('garbage')).toBe(0);
    expect(minutesSinceMidnight(new Date(2026, 11, 26, 9, 30))).toBe(570);
  });

  it('filters columns per role visibility rules', () => {
    const columns = buildWeekColumns('2026-12-21');
    expect(visibleParentColumns(columns)).toHaveLength(6);
    expect(visibleParentColumns(columns).map(column => column.day)).not.toContain(
      'Sun',
    );

    const columnsWithHoliday = columns.map(column =>
      column.day === 'Sun'
        ? {...column, isHoliday: true, holidayName: 'Holiday'}
        : column,
    );
    expect(visibleParentColumns(columnsWithHoliday)).toHaveLength(7);

    const columnsWithSundayEntry = columns.map(column =>
      column.day === 'Sun'
        ? {...column, entries: [makeEntry()]}
        : column,
    );
    expect(visibleParentColumns(columnsWithSundayEntry)).toHaveLength(7);

    expect(
      inTeachingWeek({day_of_week: 'Mon', entries: []}),
    ).toBe(true);
    expect(inTeachingWeek({day_of_week: 'Sat', entries: []})).toBe(false);
    expect(inTeachingWeek({day_of_week: 'Sat', entries: [makeEntry()]})).toBe(
      true,
    );
    expect(inTeachingWeek({day: 'Sun', entries: [{}]})).toBe(true);
    expect(inTeachingWeek(null)).toBe(false);

    expect(
      visibleTeacherColumns(columnsWithSundayEntry).map(column => column.day),
    ).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sun']);
    expect(
      visibleAdminColumns(columnsWithHoliday).map(column => column.day),
    ).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(
      visibleAdminColumns(columnsWithSundayEntry).map(column => column.day),
    ).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  });
});

describe('timetable time and payload helpers', () => {
  it('parses and formats times', () => {
    expect(minutesFromTime('09:40')).toBe(580);
    expect(minutesFromTime('09:40:30')).toBe(580);
    expect(minutesFromTime('9:05')).toBe(545);
    expect(minutesFromTime('24:00')).toBeNull();
    expect(minutesFromTime('abc')).toBeNull();
    expect(minutesFromTime('')).toBeNull();
    expect(minutesFromTime(null)).toBeNull();

    expect(toTimeInput('9:05 AM')).toBe('09:05');
    expect(toTimeInput('12:00 AM')).toBe('00:00');
    expect(toTimeInput('12:30 PM')).toBe('12:30');
    expect(toTimeInput('1:15 PM')).toBe('13:15');
    expect(toTimeInput('13:15')).toBe('13:15');
    expect(toTimeInput('13:15:30')).toBe('13:15');
    expect(toTimeInput('25:00')).toBe('');
    expect(toTimeInput('')).toBe('');

    expect(displayTime('09:05')).toBe('9:05 AM');
    expect(displayTime('00:00')).toBe('12:00 AM');
    expect(displayTime('12:00')).toBe('12:00 PM');
    expect(displayTime('13:15')).toBe('1:15 PM');
    expect(displayTime('8:00 AM')).toBe('8:00 AM');
    expect(displayTime('')).toBe('');
    expect(displayTime('bad')).toBe('bad');

    expect(paddedClock('08:00')).toBe('08:00');
    expect(paddedClock('13:30')).toBe('01:30');
    expect(paddedClock('00:15')).toBe('12:15');
    expect(paddedClock('12:00')).toBe('12:00');
    expect(paddedClock('')).toBe('');
    expect(paddedClock('x')).toBe('');

    expect(compactClockRange('08:00', '08:45')).toBe('8:00 – 8:45 AM');
    expect(compactClockRange('11:30', '12:15')).toBe(
      '11:30 AM – 12:15 PM',
    );
    expect(compactClockRange('', '08:45')).toBe('');
    expect(periodClockRange('08:00', '08:45')).toBe('08:00 – 08:45');
    expect(periodClockRange('08:00', '')).toBe('08:00');
    expect(periodClockRange('', '')).toBe('');
  });

  it('validates intervals and formats durations', () => {
    expect(isValidTimeRange('09:00', '10:00')).toBe(true);
    expect(isValidTimeRange('9:00', '10:00')).toBe(true);
    expect(isValidTimeRange('10:00', '09:00')).toBe(false);
    expect(isValidTimeRange('09:00', '09:00')).toBe(false);
    expect(isValidTimeRange('09:70', '10:00')).toBe(false);
    expect(isValidTimeRange('25:00', '10:00')).toBe(false);
    expect(isValidTimeRange('', '10:00')).toBe(false);
    expect(timeRangeError('9:00', '10:00')).toBe('');
    expect(timeRangeError('', '10:00')).toBe('Set a start and end time');
    expect(timeRangeError('09:70', '10:00')).toBe(
      'Enter valid times in HH:MM format',
    );
    expect(timeRangeError('10:00', '09:00')).toBe(
      'The end time must be later than the start time',
    );

    expect(
      intervalForEntry({
        period_start_time: '09:00:00',
        period_end_time: '09:45:00',
      }),
    ).toEqual({start: 540, end: 585});
    expect(
      intervalForEntry({
        period_start_time: '09:45:00',
        period_end_time: '09:00:00',
      }),
    ).toBeNull();
    expect(intervalForEntry(null)).toBeNull();

    expect(
      entryDurationMinutes({
        period_start_time: '09:00:00',
        period_end_time: '09:45:00',
      }),
    ).toBe(45);
    expect(entryDurationMinutes({})).toBe(0);

    expect(formatDuration(0)).toBe('0 min');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(60)).toBe('1 h');
    expect(formatDuration(90)).toBe('1 h 30 min');
    expect(formatDuration(-5)).toBe('0 min');
  });

  it('resolves entry times with period fallbacks', () => {
    const periods = new Map<string, Period>([
      ['1', makePeriod()],
      ['2', makePeriod({period_id: 2, period_time: '13:00 - 14:00'})],
    ]);
    expect(
      resolveEntryTimes(
        {
          period_id: 1,
          period_start_time: '10:00:00',
          period_end_time: '10:45:00',
        },
        periods,
      ),
    ).toEqual(['10:00', '10:45']);
    expect(
      resolveEntryTimes({period_id: 1, period_start_time: null}, periods),
    ).toEqual(['09:00', '09:45']);
    expect(resolveEntryTimes({period_id: 2}, periods)).toEqual([
      '13:00',
      '14:00',
    ]);
    expect(resolveEntryTimes({period_id: 9}, periods)).toEqual(['', '']);
    expect(resolveEntryTimes({period_id: 1}, undefined)).toEqual(['', '']);

    expect(
      getEntryTime(
        {
          period_id: 1,
          period_start_time: '10:00:00',
          period_end_time: '10:45:00',
        },
        periods,
      ),
    ).toBe('10:00 AM - 10:45 AM');
    expect(getEntryTime({period_id: 1}, periods)).toBe('9:00 AM - 9:45 AM');
    expect(getEntryTime({period_id: 9}, periods)).toBe('');
  });

  it('builds create and update payloads', () => {
    expect(
      buildCreatePeriodPayload({
        start: '09:00',
        end: '09:45',
        subjectId: '3',
        teacherId: 7,
        day: 'Mon',
      }),
    ).toEqual({
      period_time: '9:00 AM - 9:45 AM',
      subject_id: 3,
      teacher_id: 7,
      day_of_week: 'Mon',
    });
    expect(
      buildCreatePeriodPayload({
        start: '09:00',
        end: '09:45',
        subjectId: '',
        teacherId: '',
        day: null,
        periodId: '5',
      }),
    ).toEqual({
      period_time: '9:00 AM - 9:45 AM',
      subject_id: null,
      teacher_id: null,
      day_of_week: null,
      period_id: 5,
    });

    expect(
      buildUpdateEntryPayload({
        start: '09:00',
        end: '09:45',
        subjectId: '3',
        teacherId: 7,
        isHolidayOverride: true,
      }),
    ).toEqual({
      subject_id: 3,
      teacher_id: 7,
      period_start_time: '09:00',
      period_end_time: '09:45',
      is_holiday_override: true,
    });
    const withoutOverride = buildUpdateEntryPayload({
      start: '09:00',
      end: '09:45',
      subjectId: '',
      teacherId: '',
    });
    expect(withoutOverride).toEqual({
      subject_id: null,
      teacher_id: null,
      period_start_time: '09:00',
      period_end_time: '09:45',
    });
    expect('is_holiday_override' in withoutOverride).toBe(false);
  });

  it('adds minutes to a time with clamping', () => {
    expect(addMinutesToTime('09:00', 45)).toBe('09:45');
    expect(addMinutesToTime('09:45', 45)).toBe('10:30');
    expect(addMinutesToTime('23:30', 120)).toBe('23:59');
    expect(addMinutesToTime('', 30)).toBe('');
    expect(addMinutesToTime('bad', 30)).toBe('');
  });
});

describe('parent timetable helpers', () => {
  const periods = new Map<string, Period>([
    ['1', makePeriod()],
    [
      '2',
      makePeriod({
        period_id: 2,
        period_no: 2,
        period_time: '9:45 AM - 10:30 AM',
      }),
    ],
  ]);

  it('titles lunch and regular breaks', () => {
    expect(parentBreakTitle('11:00')).toBe('Lunch Break');
    expect(parentBreakTitle('12:00')).toBe('Lunch Break');
    expect(parentBreakTitle('14:59')).toBe('Lunch Break');
    expect(parentBreakTitle('15:00')).toBe('Break');
    expect(parentBreakTitle('09:00')).toBe('Break');
    expect(parentBreakTitle(null)).toBe('Break');
  });

  it('resolves lessons, holiday overrides, fallbacks and sorting', () => {
    const columns = buildWeekColumns('2026-12-21');
    const mondayEntry = makeEntry({entry_id: 10, subject_id: 1});
    const tuesdayEntry = makeEntry({
      entry_id: 11,
      day_of_week: 'Tue',
      period_id: 2,
      period_start_time: '10:00:00',
      period_end_time: '10:45:00',
      subject_id: 9,
      teacher_id: 8,
    });
    columns[0].entries = [mondayEntry];
    columns[1].entries = [tuesdayEntry];
    const wednesday = columns[2];
    wednesday.isHoliday = true;
    wednesday.holidayName = 'Holiday';
    wednesday.entries = [
      makeEntry({entry_id: 12, day_of_week: 'Wed', subject_id: 1}),
      makeEntry({
        entry_id: 13,
        day_of_week: 'Wed',
        subject_id: 2,
        is_holiday_override: true,
      }),
      makeEntry({
        entry_id: 14,
        day_of_week: 'Wed',
        subject_id: null,
        teacher_id: null,
        is_holiday_override: true,
      }),
      makeEntry({
        entry_id: 15,
        day_of_week: 'Wed',
        period_id: 9,
        period_start_time: null,
        period_end_time: null,
        subject_id: 1,
      }),
    ];

    const lessons = buildParentLessons({
      columns,
      periodById: periods,
      subjectNames: new Map([['1', 'Math']]),
      teacherNames: new Map([['5', 'Neha Shah']]),
    });

    expect(lessons.map(lesson => lesson.key)).toEqual([
      'Mon-10',
      'Tue-11',
      'Wed-13',
      'Wed-14',
    ]);
    expect(lessons[0]).toMatchObject({
      day: 'Mon',
      dayIndex: 0,
      date: '2026-12-21',
      periodId: '1',
      start: '09:00',
      end: '09:45',
      startMinutes: 540,
      endMinutes: 585,
      baseStart: '09:00',
      baseEnd: '09:45',
      subject: 'Math',
      subjectId: 1,
      teacher: 'Neha Shah',
      isHolidayOverride: false,
    });
    expect(lessons[1]).toMatchObject({
      start: '10:00',
      end: '10:45',
      baseStart: '09:45',
      baseEnd: '10:30',
      subject: 'Subject #9',
      teacher: 'Teacher #8',
    });
    expect(lessons[2]).toMatchObject({
      isHolidayOverride: true,
      subject: 'Subject #2',
    });
    expect(lessons[3]).toMatchObject({
      subject: 'Unassigned',
      subjectId: null,
      teacher: '',
    });
    expect(
      buildParentLessons({
        columns,
        periodById: periods,
        subjectNames: new Map(),
        teacherNames: new Map(),
      })[0].subject,
    ).toBe('Subject #1');
  });

  it('marks a period as a routine break only when every entry is unassigned', () => {
    const lessons = [
      parentLesson({entry: makeEntry({subject_id: 1, period_id: 1}), key: 'a'}),
      parentLesson({entry: makeEntry({subject_id: null, period_id: 2}), key: 'b'}),
      parentLesson({
        entry: makeEntry({subject_id: null, period_id: 2}),
        day: 'Tue',
        key: 'c',
      }),
      parentLesson({
        entry: makeEntry({subject_id: 2, period_id: 3}),
        day: 'Wed',
        key: 'd',
      }),
      parentLesson({
        entry: makeEntry({subject_id: null, period_id: 3}),
        day: 'Thu',
        key: 'e',
      }),
    ];
    expect(Array.from(parentBreakPeriodIds(lessons))).toEqual(['2']);
  });

  it('computes today and whole-week lesson bounds', () => {
    const todayIso = '2026-12-23';
    const baseLessons = [
      parentLesson({
        key: 'today-math',
        day: 'Wed',
        dayIndex: 2,
        date: todayIso,
        start: '08:00',
        end: '08:45',
        startMinutes: 480,
        endMinutes: 525,
        entry: makeEntry({entry_id: 1, subject_id: 1}),
        subjectId: 1,
        subject: 'Math',
      }),
      parentLesson({
        key: 'today-break',
        day: 'Wed',
        dayIndex: 2,
        date: todayIso,
        start: '09:00',
        end: '09:30',
        startMinutes: 540,
        endMinutes: 570,
        entry: makeEntry({entry_id: 2, period_id: 2, subject_id: null}),
        periodId: '2',
        subjectId: null,
        subject: 'Unassigned',
        teacher: '',
      }),

      parentLesson({
        key: 'today-english',
        day: 'Wed',
        dayIndex: 2,
        date: todayIso,
        start: '10:00',
        end: '10:45',
        startMinutes: 600,
        endMinutes: 645,
        subject: 'English',
      }),
      parentLesson({
        key: 'tomorrow-science',
        day: 'Thu',
        dayIndex: 3,
        date: '2026-12-24',
        start: '09:00',
        end: '09:45',
        startMinutes: 540,
        endMinutes: 585,
        subject: 'Science',
      }),
    ];

    const at915 = computeParentLessonBounds({
      lessons: baseLessons,
      isCurrentWeek: true,
      todayIndex: 2,
      todayIso,
      nowMinutes: 555,
    });
    expect(at915).toMatchObject({
      total: 2,
      completed: 1,
      completionPercent: 50,
      schoolStart: '08:00',
      schoolEnd: '10:45',
      scope: 'Today',
    });
    expect(at915.next?.subject).toBe('English');
    expect(at915.breaks).toEqual([
      {key: '09:00-09:30', start: '09:00', end: '09:30'},
    ]);

    const at1020 = computeParentLessonBounds({
      lessons: baseLessons,
      isCurrentWeek: true,
      todayIndex: 2,
      todayIso,
      nowMinutes: 620,
    });
    expect(at1020.completed).toBe(1);
    expect(at1020.next?.subject).toBe('Science');

    const at1100 = computeParentLessonBounds({
      lessons: baseLessons,
      isCurrentWeek: true,
      todayIndex: 2,
      todayIso,
      nowMinutes: 660,
    });
    expect(at1100.completed).toBe(2);
    expect(at1100.completionPercent).toBe(100);
    expect(at1100.next?.subject).toBe('Science');

    const otherWeek = computeParentLessonBounds({
      lessons: baseLessons,
      isCurrentWeek: false,
      todayIndex: 2,
      todayIso,
      nowMinutes: 660,
    });
    expect(otherWeek).toMatchObject({
      total: 3,
      completed: 2,
      completionPercent: 67,
      scope: 'This week',
      schoolStart: '08:00',
      schoolEnd: '10:45',
    });
    expect(otherWeek.next?.subject).toBe('Science');
    expect(otherWeek.breaks).toEqual([
      {key: '09:00-09:30', start: '09:00', end: '09:30'},
    ]);

    // Current week stays scoped to today even when today has no lessons.
    const emptyToday = computeParentLessonBounds({
      lessons: baseLessons,
      isCurrentWeek: true,
      todayIndex: 5,
      todayIso,
      nowMinutes: 600,
    });
    expect(emptyToday).toMatchObject({
      total: 0,
      completed: 0,
      schoolStart: null,
      schoolEnd: null,
      scope: 'Today',
    });
    expect(emptyToday.breaks).toEqual([]);

    expect(
      computeParentLessonBounds({
        lessons: [],
        isCurrentWeek: true,
        todayIndex: 2,
        todayIso,
        nowMinutes: 600,
      }),
    ).toEqual({
      total: 0,
      completed: 0,
      completionPercent: 0,
      next: null,
      schoolStart: null,
      schoolEnd: null,
      breaks: [],
      scope: 'Today',
    });
  });

  it('excludes unassigned slots in assigned periods from School Hours breaks', () => {
    const todayIso = '2026-12-23';
    const lessons = [
      parentLesson({
        key: 'math',
        day: 'Wed',
        dayIndex: 2,
        date: todayIso,
        start: '08:00',
        end: '08:45',
        startMinutes: 480,
        endMinutes: 525,
        entry: makeEntry({entry_id: 1, period_id: 1, subject_id: 1}),
        periodId: '1',
        subjectId: 1,
        subject: 'Math',
      }),
      parentLesson({
        key: 'unassigned',
        day: 'Wed',
        dayIndex: 2,
        date: todayIso,
        start: '09:00',
        end: '09:30',
        startMinutes: 540,
        endMinutes: 570,
        entry: makeEntry({entry_id: 2, period_id: 1, subject_id: null}),
        periodId: '1',
        subjectId: null,
        subject: 'Unassigned',
        teacher: '',
      }),
      parentLesson({
        key: 'break',
        day: 'Wed',
        dayIndex: 2,
        date: todayIso,
        start: '12:00',
        end: '12:30',
        startMinutes: 720,
        endMinutes: 750,
        entry: makeEntry({entry_id: 3, period_id: 2, subject_id: null}),
        periodId: '2',
        subjectId: null,
        subject: 'Unassigned',
        teacher: '',
      }),
    ];

    const bounds = computeParentLessonBounds({
      lessons,
      isCurrentWeek: true,
      todayIndex: 2,
      todayIso,
      nowMinutes: 600,
      breakPeriodIds: new Set(['2']),
    });

    expect(bounds.breaks).toEqual([
      {key: '12:00-12:30', start: '12:00', end: '12:30'},
    ]);
  });

  it('builds moved and unassigned schedule updates sorted newest first', () => {
    const lessons = [
      parentLesson({
        key: 'Mon-1',
        day: 'Mon',
        date: '2026-12-21',
        entry: makeEntry({entry_id: 1, subject_id: 1}),
        subject: 'Math',
        start: '10:00',
        end: '10:45',
        startMinutes: 600,
        endMinutes: 645,
        baseStart: '09:45',
        baseEnd: '10:30',
      }),
      parentLesson({
        key: 'Tue-2',
        day: 'Tue',
        dayIndex: 1,
        date: '2026-12-22',
        periodId: '3',
        entry: makeEntry({entry_id: 2, subject_id: null, period_id: 3}),
        subjectId: null,
        subject: 'Unassigned',
        teacher: '',
      }),
      parentLesson({
        key: 'Tue-3',
        day: 'Tue',
        dayIndex: 1,
        date: '2026-12-22',
        periodId: '2',
        entry: makeEntry({entry_id: 3, subject_id: null, period_id: 2}),
        subjectId: null,
        subject: 'Unassigned',
        teacher: '',
      }),
      parentLesson({
        key: 'Wed-4',
        day: 'Wed',
        dayIndex: 2,
        date: '2026-12-23',
        entry: makeEntry({entry_id: 4, subject_id: 2}),
        subject: 'Science',
      }),
    ];
    const updates = buildParentScheduleUpdates(lessons, new Set(['2']));
    expect(updates.map(update => update.key)).toEqual(['Tue-2', 'Mon-1']);
    expect(updates[0]).toEqual({
      key: 'Tue-2',
      type: 'unassigned',
      title: 'Unassigned Slot',
      detail:
        'Tue, 22 Dec · 9:00 AM – 9:45 AM has no lesson assigned.',
      date: '2026-12-22',
    });
    expect(updates[1]).toEqual({
      key: 'Mon-1',
      type: 'moved',
      title: 'Class Rescheduled',
      detail: 'Math (Mon, 21 Dec) moved to 10:00 AM – 10:45 AM.',
      date: '2026-12-21',
    });
  });

  it('lists future subject lessons for upcoming classes', () => {
    const todayIso = '2026-12-23';
    const lessons = [
      parentLesson({
        key: 'past',
        day: 'Mon',
        dayIndex: 0,
        date: '2026-12-21',
        entry: makeEntry({entry_id: 1, subject_id: 1}),
      }),
      parentLesson({
        key: 'today-past',
        day: 'Wed',
        dayIndex: 2,
        date: todayIso,
        start: '08:00',
        end: '08:45',
        startMinutes: 480,
        endMinutes: 525,
        entry: makeEntry({entry_id: 2, subject_id: 1}),
      }),
      parentLesson({
        key: 'today-future',
        day: 'Wed',
        dayIndex: 2,
        date: todayIso,
        start: '10:00',
        end: '10:45',
        startMinutes: 600,
        endMinutes: 645,
        entry: makeEntry({entry_id: 3, subject_id: 1}),
        subject: 'Math',
        teacher: 'Neha Shah',
      }),
      parentLesson({
        key: 'today-now',
        day: 'Wed',
        dayIndex: 2,
        date: todayIso,
        start: '09:00',
        end: '09:45',
        startMinutes: 540,
        endMinutes: 585,
        entry: makeEntry({entry_id: 4, subject_id: 1}),
      }),
      parentLesson({
        key: 'tomorrow',
        day: 'Thu',
        dayIndex: 3,
        date: '2026-12-24',
        start: '09:00',
        end: '09:45',
        startMinutes: 540,
        endMinutes: 585,
        entry: makeEntry({entry_id: 5, subject_id: 2}),
        subject: 'Science',
        teacher: 'Arjun Rao',
      }),
      parentLesson({
        key: 'tomorrow-break',
        day: 'Thu',
        dayIndex: 3,
        date: '2026-12-24',
        start: '10:00',
        end: '10:30',
        startMinutes: 600,
        endMinutes: 630,
        entry: makeEntry({entry_id: 6, subject_id: null}),
        subjectId: null,
        subject: 'Unassigned',
        teacher: '',
      }),
    ];
    const upcoming = buildParentUpcoming(lessons, todayIso, 540);
    expect(upcoming).toEqual([
      {
        key: 'today-future',
        subject: 'Math',
        subjectId: 1,
        day: 'Today',
        time: '10:00 AM – 10:45 AM',
        teacher: 'Neha Shah',
      },
      {
        key: 'tomorrow',
        subject: 'Science',
        subjectId: 2,
        day: 'Thu, 24 Dec',
        time: '9:00 AM – 9:45 AM',
        teacher: 'Arjun Rao',
      },
    ]);
  });

  it('builds period rows from shared periods and lessons', () => {
    const lessons = [
      parentLesson({
        key: 'Mon-3',
        periodId: '3',
        start: '10:45',
        end: '11:30',
        startMinutes: 645,
        endMinutes: 690,
        entry: makeEntry({period_id: 3, subject_id: 1}),
      }),
      parentLesson({
        key: 'Mon-1',
        periodId: '1',
        entry: makeEntry({period_id: 1, subject_id: 1}),
      }),
    ];
    const rows = buildParentPeriodRows({
      periods: [
        makePeriod({period_id: 2, period_no: 2, period_time: '9:45 AM - 10:30 AM'}),
        makePeriod({period_id: 1, period_no: 1, period_time: '9:00 AM - 9:45 AM'}),
        makePeriod({period_id: 4, period_no: 4, period_time: ''}),
      ],
      lessons,
      breakPeriodIds: new Set(['2']),
    });
    expect(rows).toEqual([
      {
        id: '1',
        start: '09:00',
        end: '09:45',
        startMinutes: 540,
        timeLabel: '9:00 AM - 9:45 AM',
        no: 1,
        isBreak: false,
      },
      {
        id: '2',
        start: '09:45',
        end: '10:30',
        startMinutes: 585,
        timeLabel: '9:45 AM - 10:30 AM',
        no: 2,
        isBreak: true,
      },
      {
        id: '3',
        start: '10:45',
        end: '11:30',
        startMinutes: 645,
        timeLabel: '10:45 AM - 11:30 AM',
        no: 3,
        isBreak: false,
      },
    ]);
  });

  it('derives today timeline states and break lessons', () => {
    const lesson = parentLesson({
      start: '09:00',
      end: '09:45',
      startMinutes: 540,
      endMinutes: 585,
    });
    const lunch = parentLesson({
      entry: makeEntry({subject_id: null}),
      subjectId: null,
      subject: 'Unassigned',
      start: '12:00',
      end: '12:30',
      startMinutes: 720,
      endMinutes: 750,
    });
    const breakPeriodIds = new Set([String(lunch.periodId)]);
    expect(parentTimelineState(lesson, 539, breakPeriodIds)).toEqual({
      state: 'upcoming',
      label: 'Math',
    });
    expect(parentTimelineState(lesson, 540, breakPeriodIds)).toEqual({
      state: 'live',
      label: 'Math',
    });
    expect(parentTimelineState(lesson, 584, breakPeriodIds)).toEqual({
      state: 'live',
      label: 'Math',
    });
    expect(parentTimelineState(lesson, 585, breakPeriodIds)).toEqual({
      state: 'done',
      label: 'Math',
    });
    expect(parentTimelineState(lunch, 600, breakPeriodIds)).toEqual({
      state: 'break',
      label: 'Lunch Break',
    });
    expect(parentTimelineState(lunch, 600, new Set<string>())).toEqual({
      state: 'unassigned',
      label: 'Unassigned Slot',
    });
    expect(parentSlotTitle(lunch, breakPeriodIds)).toBe('Lunch Break');
    expect(parentSlotTitle(lunch, new Set<string>())).toBe('Unassigned Slot');
    const earlyBreak = parentLesson({
      entry: makeEntry({subject_id: null}),
      subjectId: null,
      subject: 'Unassigned',
      start: '09:00',
      end: '09:30',
      startMinutes: 540,
      endMinutes: 570,
    });
    expect(parentSlotTitle(earlyBreak, new Set([String(earlyBreak.periodId)]))).toBe(
      'Break',
    );
    expect(parentTodayBreakLessons([lesson, lunch])).toEqual([lunch]);
  });
});

describe('teacher timetable helpers', () => {
  it('maps subject ids onto tone buckets', () => {
    expect(subjectToneIndex(1)).toBe(1);
    expect(subjectToneIndex(13)).toBe(3);
    expect(subjectToneIndex(10)).toBe(0);
    expect(subjectToneIndex(0)).toBe(0);
    expect(subjectToneIndex(-2)).toBe(0);
    expect(subjectToneIndex(null)).toBe(0);
    expect(subjectToneIndex('abc')).toBe(0);
  });

  it('builds period rows, clocks and durations', () => {
    const periods = [
      makePeriod({
        period_id: 2,
        period_no: 2,
        period_time: '9:45 AM - 10:30 AM',
      }),
      makePeriod({
        period_id: 1,
        period_no: 1,
        period_time: '9:00 AM - 9:45 AM',
      }),
      makePeriod({period_id: 5, period_no: 5, period_time: 'invalid'}),
    ];
    const rows = buildTeacherPeriodRows(periods, [
      {
        period_id: 9,
        period_no: null,
        period_start_time: '11:00:00',
        period_end_time: '11:45:00',
      },
      {
        period_id: 1,
        period_no: 9,
        period_start_time: '13:00:00',
        period_end_time: '13:45:00',
      },
    ]);
    expect(rows).toEqual([
      {period_id: 1, period_no: 1, period_time: '09:00 - 09:45'},
      {period_id: 2, period_no: 2, period_time: '09:45 - 10:30'},
      {period_id: 5, period_no: 5, period_time: ''},
      {period_id: 9, period_no: null, period_time: '11:00 - 11:45'},
    ]);
    expect(buildTeacherPeriodRows(null, null)).toEqual([]);

    expect(periodClock({period_id: 1, period_no: 1, period_time: '09:00 - 09:45'}))
      .toBe('09:00 – 09:45');
    expect(
      periodClock({period_id: 1, period_no: 1, period_time: 'invalid'}),
    ).toBe('invalid');
    expect(periodClock(null)).toBe('—');
    expect(
      periodRowDuration({period_id: 1, period_no: 1, period_time: '09:00 - 09:45'}),
    ).toBe(45);
    expect(
      periodRowDuration({period_id: 1, period_no: 1, period_time: ''}),
    ).toBe(0);
    expect(teacherEntryClock(makeTeacherEntry())).toBe('09:00 – 09:45');
    expect(teacherEntryClock(makeTeacherEntry({period_start_time: null}))).toBe(
      '',
    );
    expect(teacherEntryClock(null)).toBe('');

    const row = {period_id: 1, period_no: 1, period_time: '09:00 - 09:45'};
    const moved = makeTeacherEntry({
      period_start_time: '10:00:00',
      period_end_time: '10:45:00',
    });
    expect(resolveTeacherEntryTimes(moved, row)).toEqual(['10:00', '10:45']);
    expect(
      resolveTeacherEntryTimes(
        makeTeacherEntry({period_start_time: null, period_end_time: null}),
        row,
      ),
    ).toEqual(['09:00', '09:45']);
    expect(resolveTeacherEntryTimes(null, row)).toEqual(['09:00', '09:45']);
    expect(teacherEntryClock(moved, row)).toBe('10:00 – 10:45');
    expect(
      teacherEntryClock(
        makeTeacherEntry({period_start_time: null, period_end_time: null}),
        row,
      ),
    ).toBe('09:00 – 09:45');
    expect(teacherEntryEffectiveDuration(moved, row)).toBe(45);
    expect(
      teacherEntryEffectiveDuration(
        makeTeacherEntry({
          period_start_time: '10:00:00',
          period_end_time: '10:30:00',
        }),
        row,
      ),
    ).toBe(30);
  });

  it('filters loaded entries by subject and free text', () => {
    const entry = makeTeacherEntry();
    expect(matchesTeacherFilters(entry, {})).toBe(true);
    expect(matchesTeacherFilters(null, {})).toBe(false);
    expect(matchesTeacherFilters(entry, {subjectId: '1'})).toBe(true);
    expect(matchesTeacherFilters(entry, {subjectId: 1})).toBe(true);
    expect(matchesTeacherFilters(entry, {subjectId: '2'})).toBe(false);
    expect(matchesTeacherFilters(entry, {query: '  MATH '})).toBe(true);
    expect(matchesTeacherFilters(entry, {query: 'grade 4'})).toBe(true);
    expect(matchesTeacherFilters(entry, {query: 'neha'})).toBe(true);
    expect(matchesTeacherFilters(entry, {query: 'p1'})).toBe(true);
    expect(matchesTeacherFilters(entry, {query: '09:00'})).toBe(true);
    expect(matchesTeacherFilters(entry, {query: 'science'})).toBe(false);
    expect(matchesTeacherFilters(entry, {query: 'discovery'} )).toBe(false);
    expect(
      matchesTeacherFilters(
        makeTeacherEntry({subject_name: null, teacher_name: null}),
        {query: 'science', subjectName: 'Science', teacherName: 'Arjun Rao'},
      ),
    ).toBe(true);
    expect(
      matchesTeacherFilters(
        makeTeacherEntry({subject_name: null, teacher_name: null}),
        {query: 'arjun', teacherName: 'Arjun Rao'},
      ),
    ).toBe(true);
  });

  it('detects live lessons and statuses relative to the clock', () => {
    const now = new Date(2026, 11, 23, 10, 15, 30);
    const entry = makeTeacherEntry({
      date: '2026-12-23',
      period_start_time: '10:00:00',
      period_end_time: '10:45:00',
    });
    expect(isTeacherEntryLive(entry, now)).toBe(true);
    expect(
      isTeacherEntryLive(
        {...entry, period_start_time: '10:15:00'},
        now,
      ),
    ).toBe(true);
    expect(
      isTeacherEntryLive({...entry, period_end_time: '10:15:00'}, now),
    ).toBe(false);
    expect(isTeacherEntryLive({...entry, date: '2026-12-22'}, now)).toBe(false);
    expect(isTeacherEntryLive({...entry, subject_id: null}, now)).toBe(false);
    expect(
      isTeacherEntryLive({...entry, is_active_on_date: false}, now),
    ).toBe(false);
    expect(isTeacherEntryLive({...entry, period_start_time: null}, now)).toBe(
      false,
    );
    expect(isTeacherEntryLive(null, now)).toBe(false);

    expect(teacherEntryStatus(null, now)).toBe('Free');
    expect(teacherEntryStatus({...entry, subject_id: null}, now)).toBe('Free');
    expect(teacherEntryStatus({...entry, is_active_on_date: false}, now)).toBe(
      'Holiday',
    );
    expect(teacherEntryStatus(entry, now)).toBe('Current');
    expect(teacherEntryStatus({...entry, date: '2026-12-22'}, now)).toBe(
      'Earlier',
    );
    expect(teacherEntryStatus({...entry, date: '2026-12-24'}, now)).toBe(
      'Upcoming',
    );
    expect(
      teacherEntryStatus(
        {...entry, period_start_time: '09:00:00', period_end_time: '09:45:00'},
        now,
      ),
    ).toBe('Earlier');
    expect(
      teacherEntryStatus(
        {...entry, period_start_time: '11:00:00', period_end_time: '11:45:00'},
        now,
      ),
    ).toBe('Upcoming');
    expect(
      teacherEntryStatus(
        {...entry, period_start_time: null, period_end_time: null},
        now,
      ),
    ).toBe('Scheduled');
  });

  it('computes workload, free periods and closed-day overrides', () => {
    const periods = [
      makePeriod(),
      makePeriod({period_id: 2, period_no: 2, period_time: '9:45 AM - 10:30 AM'}),
      makePeriod({period_id: 3, period_no: 3, period_time: '10:30 AM - 11:15 AM'}),
    ];
    const lesson = (
      overrides: Partial<TeacherTimetableEntry> = {},
    ): TeacherTimetableEntry =>
      makeTeacherEntry({
        period_start_time: '09:00:00',
        period_end_time: '09:45:00',
        ...overrides,
      });
    const week: TeacherTimetableWeek = {
      school_id: 1,
      staff_id: 5,
      week_start: '2026-12-21',
      week_end: '2026-12-27',
      days: [
        {
          school_id: 1,
          staff_id: 5,
          day_of_week: 'Mon',
          date: '2026-12-21',
          is_holiday: false,
          is_school_day: true,
          holiday_name: null,
          academic_events: [],
          entries: [
            lesson({entry_id: 1, class_id: 1, subject_id: 1, period_id: 1}),
            lesson({
              entry_id: 2,
              class_id: 2,
              subject_id: 2,
              period_id: 2,
              period_start_time: '09:45:00',
              period_end_time: '10:30:00',
            }),
          ],
        },
        {
          school_id: 1,
          staff_id: 5,
          day_of_week: 'Tue',
          date: '2026-12-22',
          is_holiday: false,
          is_school_day: true,
          holiday_name: null,
          academic_events: [],
          entries: [
            lesson({entry_id: 3, class_id: 1, subject_id: 1, period_id: 1}),
            lesson({
              entry_id: 4,
              class_id: 1,
              subject_id: null,
              period_id: 2,
              period_start_time: '09:45:00',
              period_end_time: '10:30:00',
            }),
          ],
        },
        {
          school_id: 1,
          staff_id: 5,
          day_of_week: 'Wed',
          date: '2026-12-23',
          is_holiday: true,
          is_school_day: false,
          holiday_name: 'Holiday',
          academic_events: [],
          entries: [
            lesson({
              entry_id: 5,
              class_id: 3,
              subject_id: 3,
              period_id: 1,
              is_holiday_override: true,
            }),
            lesson({
              entry_id: 6,
              class_id: 3,
              subject_id: 3,
              period_id: 2,
              is_active_on_date: false,
            }),
          ],
        },
        {
          school_id: 1,
          staff_id: 5,
          day_of_week: 'Thu',
          date: '2026-12-24',
          is_holiday: false,
          is_school_day: false,
          holiday_name: null,
          academic_events: [],
          entries: [],
        },
        {
          school_id: 1,
          staff_id: 5,
          day_of_week: 'Fri',
          date: '2026-12-25',
          is_holiday: false,
          is_school_day: true,
          holiday_name: null,
          academic_events: [],
          entries: [],
        },
      ],
    };

    const workload = computeTeacherWorkload(week, periods);
    expect(workload).toMatchObject({
      teachingPeriods: 4,
      minutes: 180,
      hoursLabel: '3 h',
      classes: 3,
      subjects: 3,
      periodRows: 3,
      teachingDays: 4,
      freePeriods: 6,
    });
    expect(workload.daily).toEqual([
      {day: 'Mon', date: '2026-12-21', isHoliday: false, periods: 2},
      {day: 'Tue', date: '2026-12-22', isHoliday: false, periods: 1},
      {day: 'Wed', date: '2026-12-23', isHoliday: true, periods: 1},
      {day: 'Thu', date: '2026-12-24', isHoliday: false, periods: 0},
      {day: 'Fri', date: '2026-12-25', isHoliday: false, periods: 0},
    ]);

    const withoutPeriodRows = computeTeacherWorkload(
      {
        ...week,
        days: [
          {
            ...week.days[0],
            entries: [
              lesson({entry_id: 1, period_id: 1}),
              lesson({
                entry_id: 2,
                period_id: 2,
                period_start_time: '09:45:00',
                period_end_time: '10:30:00',
              }),
            ],
          },
        ],
      },
      [],
    );
    expect(withoutPeriodRows.periodRows).toBe(2);
    expect(withoutPeriodRows.freePeriods).toBe(0);
    expect(withoutPeriodRows.teachingPeriods).toBe(2);

    expect(computeTeacherWorkload(null, periods)).toEqual({
      teachingPeriods: 0,
      minutes: 0,
      hoursLabel: '0 min',
      classes: 0,
      subjects: 0,
      periodRows: 3,
      teachingDays: 0,
      freePeriods: 0,
      daily: [],
    });
  });

  it('builds subject and class workload breakdowns', () => {
    const entries = [
      makeTeacherEntry({entry_id: 1, class_id: 1, subject_id: 1}),
      makeTeacherEntry({entry_id: 2, class_id: 1, subject_id: 1}),
      makeTeacherEntry({entry_id: 3, class_id: 2, subject_id: 2}),
      makeTeacherEntry({
        entry_id: 4,
        class_id: 2,
        subject_id: 1,
        is_active_on_date: false,
      }),
      makeTeacherEntry({entry_id: 5, class_id: 2, subject_id: null}),
      makeTeacherEntry({
        entry_id: 6,
        class_id: 3,
        subject_id: 1,
        period_start_time: '10:00:00',
        period_end_time: '10:30:00',
      }),
    ];
    const subjectName = jest.fn((id: number | null | undefined) =>
      id === 1 ? 'Math' : 'Science',
    );
    expect(buildTeacherSubjectBreakdown(entries, subjectName)).toEqual([
      {id: '1', name: 'Math', periods: 3, minutes: 120},
      {id: '2', name: 'Science', periods: 1, minutes: 45},
    ]);
    const className = jest.fn((entry: TeacherTimetableEntry) =>
      entry.class_id === 1 ? 'Grade 4' : `Grade ${entry.class_id}`,
    );
    expect(buildTeacherClassBreakdown(entries, className)).toEqual([
      {id: '1', name: 'Grade 4', periods: 2, minutes: 90},
      {id: '2', name: 'Grade 2', periods: 1, minutes: 45},
      {id: '3', name: 'Grade 3', periods: 1, minutes: 30},
    ]);
  });

  it('computes rounded percent shares and labels working days', () => {
    expect(
      percentShares([{periods: 1}, {periods: 1}, {periods: 1}], 3),
    ).toEqual([34, 33, 33]);
    expect(percentShares([{periods: 2}, {periods: 1}], 3)).toEqual([67, 33]);
    expect(percentShares([{periods: 1}], 0)).toEqual([0]);
    expect(percentShares([], 0)).toEqual([]);

    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(day => ({
      day_of_week: day,
      is_school_day: true,
      entries: [{}],
    }));
    expect(workingDaysLabel(days)).toBe('Mon – Fri');
    expect(
      workingDaysLabel([...days, {day_of_week: 'Sat', entries: [{}]}]),
    ).toBe('Mon – Sat');
    expect(
      workingDaysLabel([{day_of_week: 'Tue', is_school_day: true, entries: [{}]}]),
    ).toBe('Tuesday');
    expect(
      workingDaysLabel([
        {day_of_week: 'Mon', is_school_day: true, entries: [{}]},
        {day_of_week: 'Wed', is_school_day: true, entries: [{}]},
        {day_of_week: 'Fri', is_school_day: true, entries: [{}]},
      ]),
    ).toBe('Mon – Fri');
    expect(
      workingDaysLabel([
        {day_of_week: 'Mon', is_school_day: true, entries: []},
        {day_of_week: 'Tue', is_school_day: true, entries: []},
        {day_of_week: 'Wed', is_school_day: false, entries: [{}]},
      ]),
    ).toBe('Mon – Tue');
    expect(workingDaysLabel([])).toBe('—');
    expect(workingDaysLabel(null)).toBe('—');

    expect(
      periodDurationLabel([
        makePeriod(),
        makePeriod({period_id: 2, period_time: '9:45 AM - 10:25 AM'}),
        makePeriod({period_id: 3, period_time: '10:30 AM - 11:30 AM'}),
      ]),
    ).toBe('45 min');
    expect(periodDurationLabel([])).toBe('—');
  });

  it('builds teacher daily timelines and counts', () => {
    const rows = [
      {period_id: 1, period_no: 1, period_time: '09:00 - 09:45'},
      {period_id: 2, period_no: 2, period_time: '09:45 - 10:30'},
    ];
    const now = new Date(2026, 11, 23, 10, 0);
    const day: TeacherTimetableDay = {
      school_id: 1,
      staff_id: 5,
      day_of_week: 'Wed',
      date: '2026-12-23',
      is_holiday: false,
      is_school_day: true,
      holiday_name: null,
      academic_events: [],
      entries: [
        makeTeacherEntry({
          entry_id: 1,
          date: '2026-12-23',
          period_id: 1,
          period_start_time: '09:00:00',
          period_end_time: '09:45:00',
        }),
        makeTeacherEntry({
          entry_id: 2,
          date: '2026-12-23',
          period_id: 2,
          period_start_time: '10:00:00',
          period_end_time: '10:45:00',
        }),
      ],
    };
    const timeline = buildTeacherTimeline(day, rows, now);
    expect(timeline.map(item => item.status)).toEqual(['Earlier', 'Current']);
    expect(buildTeacherTimeline(null, rows, now)).toEqual([]);

    expect(
      buildTeacherTimeline(
        {
          ...day,
          is_holiday: true,
          date: '2026-12-22',
          entries: [],
        },
        rows,
        now,
      ).map(item => item.status),
    ).toEqual(['Holiday', 'Holiday']);

    // A non-school day closes the day even when is_holiday is false.
    expect(
      buildTeacherTimeline(
        {
          ...day,
          is_holiday: false,
          is_school_day: false,
          date: '2026-12-24',
          entries: [],
        },
        rows,
        now,
      ).map(item => item.status),
    ).toEqual(['Holiday', 'Holiday']);

    // Active holiday-override lessons still run on a closed day.
    const overrideTimeline = buildTeacherTimeline(
      {
        ...day,
        is_holiday: true,
        is_school_day: false,
        date: '2026-12-23',
        entries: [
          makeTeacherEntry({
            entry_id: 7,
            date: '2026-12-23',
            period_id: 1,
            is_holiday_override: true,
            period_start_time: '09:00:00',
            period_end_time: '09:45:00',
          }),
        ],
      },
      rows,
      now,
    );
    expect(overrideTimeline.map(item => item.status)).toEqual([
      'Earlier',
      'Holiday',
    ]);

    // Missing entry times fall back to the period row.
    const fallbackTimeline = buildTeacherTimeline(
      {
        ...day,
        date: '2026-12-23',
        entries: [
          makeTeacherEntry({
            entry_id: 8,
            date: '2026-12-23',
            period_id: 2,
            period_start_time: null,
            period_end_time: null,
          }),
        ],
      },
      rows,
      now,
    );
    expect(fallbackTimeline[1].entry?.period_start_time).toBe('09:45');
    expect(fallbackTimeline[1].entry?.period_end_time).toBe('10:30');
    expect(fallbackTimeline[1].status).toBe('Current');

    // Explicit entry times win over the period row.
    const resolvedTimeline = buildTeacherTimeline(
      {
        ...day,
        date: '2026-12-23',
        entries: [
          makeTeacherEntry({
            entry_id: 9,
            date: '2026-12-23',
            period_id: 1,
            period_start_time: '10:00:00',
            period_end_time: '10:45:00',
          }),
        ],
      },
      rows,
      now,
    );
    expect(resolvedTimeline[0].entry?.period_start_time).toBe('10:00');
    expect(resolvedTimeline[0].entry?.period_end_time).toBe('10:45');
    expect(resolvedTimeline[0].status).toBe('Current');

    expect(
      teacherDailyCounts([
        {row: rows[0], entry: day.entries[0], status: 'Earlier'},
        {row: rows[1], entry: day.entries[1], status: 'Current'},
        {row: rows[0], entry: day.entries[0], status: 'Upcoming'},
        {row: rows[1], entry: day.entries[1], status: 'Scheduled'},
        {row: rows[0], entry: null, status: 'Free'},
        {row: rows[1], entry: null, status: 'Free'},
      ]),
    ).toEqual({
      scheduled: 4,
      current: 1,
      upcoming: 1,
      earlier: 1,
      free: 2,
    });
  });

  it('derives owned classes and class options from responsibilities', () => {
    const responsibilities: TeacherResponsibilities = {
      staff_id: 5,
      class_teacher_classes: [{class_id: 1}, {class_id: 2}],
      subject_assignments: [{class_id: 2}, {class_id: 3}],
      permissions: [],
    };
    expect(Array.from(teacherOwnedClassIds(responsibilities))).toEqual([
      1, 2, 3,
    ]);
    expect(Array.from(teacherOwnedClassIds(null))).toEqual([]);
    expect(
      buildTeacherClassOptions(
        [makeClass({class_id: 1}), makeClass({class_id: 2})],
        new Set([2]),
      ),
    ).toEqual([
      {class_id: 1, owns: false},
      {class_id: 2, owns: true},
    ]);
  });
});

describe('admin timetable helpers', () => {
  it('formats ordinals, clocks, ranges and breaks', () => {
    expect(ordinalPeriodLabel(1)).toBe('P1 (1st Period)');
    expect(ordinalPeriodLabel(2)).toBe('P2 (2nd Period)');
    expect(ordinalPeriodLabel(3)).toBe('P3 (3rd Period)');
    expect(ordinalPeriodLabel(4)).toBe('P4 (4th Period)');
    expect(ordinalPeriodLabel(11)).toBe('P11 (11th Period)');
    expect(ordinalPeriodLabel(12)).toBe('P12 (12th Period)');
    expect(ordinalPeriodLabel(13)).toBe('P13 (13th Period)');
    expect(ordinalPeriodLabel(21)).toBe('P21 (21st Period)');
    expect(ordinalPeriodLabel(101)).toBe('P101 (101st Period)');
    expect(ordinalPeriodLabel(111)).toBe('P111 (111th Period)');
    expect(ordinalPeriodLabel(0)).toBe('');
    expect(ordinalPeriodLabel(1.5)).toBe('');
    expect(ordinalPeriodLabel(null)).toBe('');

    expect(shortClock('09:05')).toBe('9:05');
    expect(shortClock('09:05:30')).toBe('9:05');
    expect(shortClock('13:00')).toBe('13:00');
    expect(shortClock('')).toBe('');
    expect(shortClock('abc')).toBe('abc');
    expect(cellRange('09:00', '09:45')).toBe('9:00 – 9:45');
    expect(cellRange('08:00:00', '08:45:00')).toBe('8:00 – 8:45');
    expect(cellRange(null, null)).toBe('');
    expect(periodRange('9:00 AM - 9:45 AM')).toEqual(['09:00', '09:45']);
    expect(periodRange('9:00')).toEqual(['09:00', '']);
    expect(periodRange('')).toEqual(['', '']);
    expect(formatPeriodRange('9:00 AM - 9:45 AM')).toBe('9:00 AM – 9:45 AM');
    expect(formatPeriodRange('09:00 - 09:45')).toBe('9:00 AM – 9:45 AM');
    expect(formatPeriodRange('foo - bar')).toBe('foo – bar');
    expect(formatPeriodRange('')).toBe('');
    expect(breakLengthMinutes('11:00 AM - 11:30 AM')).toBe(30);
    expect(breakLengthMinutes('11:00 AM - 12:00 PM')).toBe(60);
    expect(breakLengthMinutes('')).toBe(0);
    expect(breakLabel('11:00 AM - 11:30 AM')).toBe(
      'Short Break (11:00 AM – 11:30 AM)',
    );
    expect(breakLabel('10:30 AM - 11:15 AM')).toBe(
      'Break (10:30 AM – 11:15 AM)',
    );
  });

  it('sorts and filters classes by name', () => {
    const classes = [
      makeClass({class_id: 10, name: 'Grade 10'}),
      makeClass({class_id: 2, name: 'grade 2'}),
      makeClass({class_id: 1, name: 'Grade 1'}),
    ];
    expect([...classes].sort(compareClassNames).map(item => item.name)).toEqual(
      ['Grade 1', 'grade 2', 'Grade 10'],
    );
    expect(filterClassesByName(classes, '').map(item => item.class_id)).toEqual(
      [1, 2, 10],
    );
    expect(
      filterClassesByName(classes, '  GRADE 1 ').map(item => item.class_id),
    ).toEqual([1, 10]);
    expect(filterClassesByName(classes, 'nope')).toEqual([]);
  });

  it('builds admin period rows including orphan entries', () => {
    const rows = buildAdminPeriodRows(
      [
        makePeriod({period_id: 2, period_no: 2, period_time: '9:45 AM - 10:30 AM'}),
        makePeriod({period_id: 1, period_no: 1, period_time: '9:00 AM - 9:45 AM'}),
      ],
      [
        makeEntry({entry_id: 1, period_id: 2}),
        makeEntry({
          entry_id: 2,
          period_id: 9,
          period_start_time: '11:00:00',
          period_end_time: '11:45:00',
        }),
        makeEntry({
          entry_id: 3,
          period_id: 9,
          period_start_time: '11:00:00',
          period_end_time: '11:45:00',
        }),
        makeEntry({
          entry_id: 4,
          period_id: 8,
          period_start_time: null,
          period_end_time: null,
        }),
      ],
    );
    expect(rows).toEqual([
      {period_id: 1, period_no: 1, period_time: '9:00 AM - 9:45 AM'},
      {period_id: 2, period_no: 2, period_time: '9:45 AM - 10:30 AM'},
      {
        period_id: 8,
        period_no: null,
        period_time: '',
      },
      {
        period_id: 9,
        period_no: null,
        period_time: '11:00 AM - 11:45 AM',
      },
    ]);
    expect(buildAdminPeriodRows(null, null)).toEqual([]);
  });

  it('maps academic events across their date range', () => {
    const map = buildEventDateMap([
      {
        event_id: 1,
        title: 'Midterms',
        event_type: 'exam_period',
        start_date: '2026-12-24',
        end_date: '2026-12-26',
      },
      {
        event_id: 2,
        title: 'Bad',
        event_type: 'other',
        start_date: 'not-a-date',
        end_date: '2026-12-26',
      },
      {
        event_id: 3,
        title: 'Missing',
        event_type: 'other',
        start_date: '',
        end_date: '2026-12-26',
      },
    ]);
    expect(Array.from(map.keys())).toEqual([
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
    ]);
    expect(map.get('2026-12-25')?.title).toBe('Midterms');
    expect(buildEventDateMap(null).size).toBe(0);
  });

  it('finds school-wide breaks and numbers teaching periods', () => {
    const records = [
      {
        classId: 1,
        entries: [
          makeEntry({entry_id: 1, period_id: 1, subject_id: 1}),
          makeEntry({entry_id: 2, period_id: 2, subject_id: null}),
          makeEntry({entry_id: 3, period_id: 3, subject_id: null}),
          makeEntry({entry_id: 4, period_id: 4, subject_id: 1}),
        ],
      },
      {
        classId: 2,
        entries: [
          makeEntry({entry_id: 5, period_id: 1, subject_id: 2}),
          makeEntry({entry_id: 6, period_id: 2, subject_id: null}),
          makeEntry({entry_id: 7, period_id: 4, subject_id: null}),
        ],
      },
    ];
    const breaks = globalBreakPeriodIds(records);
    expect(Array.from(breaks).sort()).toEqual(['2', '3']);
    expect(globalBreakPeriodIds(null).size).toBe(0);

    const rows = [
      {period_id: 1, period_no: 1, period_time: '9:00 AM - 9:45 AM'},
      {period_id: 2, period_no: 2, period_time: '9:45 AM - 10:15 AM'},
      {period_id: 3, period_no: 3, period_time: '10:15 AM - 11:00 AM'},
    ];
    const numbers = displayPeriodNumbers(rows, breaks);
    expect(Array.from(numbers.entries())).toEqual([['1', 1]]);
  });

  it('detects teacher availability and class conflicts', () => {
    const periodById = new Map<string, Period>([
      ['1', makePeriod({period_time: '9:00 AM - 9:45 AM'})],
      ['2', makePeriod({period_time: '9:45 AM - 10:30 AM'})],
    ]);
    const records = [
      {
        classId: 1,
        entries: [
          makeEntry({
            entry_id: 1,
            teacher_id: 5,
            day_of_week: 'Mon',
            period_id: 1,
          }),
          makeEntry({
            entry_id: 2,
            teacher_id: 5,
            day_of_week: 'Mon',
            period_id: 2,
            period_start_time: null,
            period_end_time: null,
          }),
          makeEntry({
            entry_id: 3,
            teacher_id: 6,
            day_of_week: 'Tue',
            period_id: 1,
          }),
          makeEntry({entry_id: 4, teacher_id: null}),
          makeEntry({
            entry_id: 5,
            teacher_id: 5,
            day_of_week: 'Wed',
            period_id: 9,
            period_start_time: null,
            period_end_time: null,
          }),
        ],
      },
    ];
    const busy = buildTeacherBusy(records, periodById);
    expect(busy.get('5|Mon')).toEqual([
      {entryId: 1, start: '09:00', end: '09:45'},
      {entryId: 2, start: '09:45', end: '10:30'},
    ]);
    expect(busy.get('6|Tue')).toEqual([
      {entryId: 3, start: '09:00', end: '09:45'},
    ]);
    expect(busy.has('5|Wed')).toBe(false);
    expect(busy.size).toBe(2);

    expect(isTeacherBusy(busy, 5, 'Mon', '09:30', '10:15')).toBe(true);
    expect(isTeacherBusy(busy, 5, 'Mon', '8:30', '9:15')).toBe(true);
    expect(isTeacherBusy(busy, '5', 'Mon', '09:00', '09:45')).toBe(true);
    expect(isTeacherBusy(busy, 5, 'Mon', '09:45', '10:15')).toBe(true);
    expect(isTeacherBusy(busy, 5, 'Tue', '09:00', '09:45')).toBe(false);
    expect(isTeacherBusy(busy, 5, 'Mon', '09:30', '10:15', 1)).toBe(true);
    expect(isTeacherBusy(busy, 5, 'Mon', '09:30', '10:15', 2)).toBe(true);
    expect(isTeacherBusy(busy, 5, 'Mon', '09:00', '09:45', 1)).toBe(false);
    expect(isTeacherBusy(busy, 5, 'Mon', '09:45', '10:30', 2)).toBe(false);
    expect(isTeacherBusy(busy, 5, '', '09:00', '09:45')).toBe(false);
    expect(isTeacherBusy(busy, null, 'Mon', '09:00', '09:45')).toBe(false);

    const entries = [
      makeEntry({
        entry_id: 1,
        day_of_week: 'Mon',
        period_id: 1,
        subject_id: 1,
      }),
      makeEntry({
        entry_id: 2,
        day_of_week: 'Mon',
        period_id: 2,
        subject_id: 2,
        period_start_time: null,
        period_end_time: null,
      }),
      makeEntry({
        entry_id: 3,
        day_of_week: 'Tue',
        period_id: 1,
        subject_id: 3,
      }),
      makeEntry({
        entry_id: 4,
        day_of_week: 'Wed',
        period_id: 99,
        subject_id: 4,
        period_start_time: null,
        period_end_time: null,
      }),
      makeEntry({
        entry_id: 5,
        day_of_week: 'Thu',
        period_id: 1,
        subject_id: 5,
        period_start_time: '10:00:00',
        period_end_time: '10:45:00',
      }),
    ];
    expect(
      findClassConflict(entries, 'Mon', '09:30', '10:00', null, periodById)
        ?.entry_id,
    ).toBe(1);
    expect(
      findClassConflict(entries, 'Mon', '9:30', '10:00', null, periodById)
        ?.entry_id,
    ).toBe(1);
    expect(
      findClassConflict(entries, 'Mon', '09:70', '10:00', null, periodById),
    ).toBeNull();
    expect(
      findClassConflict(entries, 'Mon', '09:30', '10:00', 1, periodById)
        ?.entry_id,
    ).toBe(2);
    expect(
      findClassConflict(entries, 'Mon', '10:40', '11:20', null, periodById),
    ).toBeNull();
    expect(
      findClassConflict(entries, 'Tue', '09:00', '09:45', null, periodById)
        ?.entry_id,
    ).toBe(3);
    expect(
      findClassConflict(entries, 'Wed', '09:00', '09:45', null, periodById),
    ).toBeNull();
    expect(
      findClassConflict(entries, 'Thu', '10:15', '10:30', null, periodById)
        ?.entry_id,
    ).toBe(5);
    expect(
      findClassConflict(entries, 'Thu', '09:00', '09:45', null, periodById),
    ).toBeNull();
    expect(
      findClassConflict(entries, '', '09:00', '09:45', null, periodById),
    ).toBeNull();
    expect(
      findClassConflict(entries, 'Mon', '09:00', '', null, periodById),
    ).toBeNull();

    expect(
      classConflictMessage(entries[1], 'Mon', periodById, id => `Subject ${id}`),
    ).toBe(
      'This class already has Subject 2 on Mon from 9:45 AM to 10:30 AM. Choose a different time.',
    );
    expect(
      classConflictMessage(
        makeEntry({entry_id: 9, subject_id: null, period_id: 1}),
        'Mon',
        periodById,
        id => `Subject ${id}`,
      ),
    ).toBe(
      'This class already has a period on Mon from 9:00 AM to 9:45 AM. Choose a different time.',
    );
    expect(teacherBusyMessage('Neha Shah', 'Mon')).toBe(
      'Neha Shah is already teaching another class at this time on Mon. Choose a different teacher or time.',
    );
  });

  it('creates admin drafts from entries, empty slots and new periods', () => {
    const periodById = new Map<string, Period>([
      ['2', makePeriod({period_id: 2, period_no: 2, period_time: '9:45 AM - 10:30 AM'})],
    ]);
    expect(
      adminDraftFromEntry(
        makeEntry({
          entry_id: 4,
          day_of_week: 'Tue',
          period_id: 2,
          period_start_time: '10:00:00',
          period_end_time: '10:45:00',
          subject_id: 3,
          teacher_id: 7,
          is_holiday_override: true,
        }),
        periodById,
      ),
    ).toEqual({
      mode: 'edit',
      entryId: 4,
      day: 'Tue',
      periodId: '2',
      start: '10:00',
      end: '10:45',
      subjectId: '3',
      teacherId: '7',
      isHolidayOverride: true,
    });
    expect(
      adminDraftFromEntry(
        makeEntry({
          entry_id: 5,
          day_of_week: 'Mon',
          period_id: 2,
          period_start_time: null,
          period_end_time: null,
          subject_id: null,
          teacher_id: null,
        }),
        periodById,
      ),
    ).toMatchObject({
      start: '09:45',
      end: '10:30',
      subjectId: '',
      teacherId: '',
      isHolidayOverride: false,
    });

    expect(
      adminDraftForSlot('Wed', {
        period_id: 2,
        period_no: 2,
        period_time: '9:45 AM - 10:30 AM',
      }),
    ).toEqual({
      mode: 'create',
      entryId: null,
      day: 'Wed',
      periodId: '2',
      start: '09:45',
      end: '10:30',
      subjectId: '',
      teacherId: '',
      isHolidayOverride: false,
    });

    expect(
      adminDraftForNewPeriod(
        [
          {
            period_id: 2,
            period_no: 2,
            period_time: '9:45 AM - 10:30 AM',
          },
        ],
        'Thu',
      ),
    ).toEqual({
      mode: 'new',
      entryId: null,
      day: 'Thu',
      periodId: '',
      start: '10:30',
      end: '11:15',
      subjectId: '',
      teacherId: '',
      isHolidayOverride: false,
    });
    expect(adminDraftForNewPeriod([])).toMatchObject({
      mode: 'new',
      day: 'Mon',
      start: '09:45',
      end: '10:30',
    });
  });

  it('validates admin drafts against day, time, teacher and class conflicts', () => {
    const periodById = new Map<string, Period>([
      ['1', makePeriod({period_time: '9:00 AM - 9:45 AM'})],
      ['2', makePeriod({period_id: 2, period_time: '9:45 AM - 10:30 AM'})],
    ]);
    const classEntries = [
      makeEntry({
        entry_id: 1,
        day_of_week: 'Mon',
        period_id: 1,
        subject_id: 2,
      }),
    ];
    const base: AdminPeriodDraft = {
      mode: 'create',
      entryId: null,
      day: 'Mon',
      periodId: '2',
      start: '09:45',
      end: '10:30',
      subjectId: '1',
      teacherId: '7',
      isHolidayOverride: false,
    };
    const validate = (
      patch: Partial<AdminPeriodDraft>,
      ignoreEntryId?: number,
    ) =>
      validateAdminPeriodDraft(
        {...base, ...patch},
        {classEntries, periodById, ignoreEntryId},
      );

    expect(validate({})).toEqual({});
    expect(validate({day: ''})).toEqual({day: 'Choose a day'});
    expect(validate({start: ''})).toEqual({
      time: 'Set a start and end time',
    });
    expect(validate({end: ''})).toEqual({
      time: 'Set a start and end time',
    });
    expect(validate({start: '10:30', end: '10:00'})).toEqual({
      time: 'The end time must be later than the start time',
    });
    expect(validate({start: '09:70', end: '10:00'})).toEqual({
      time: 'Enter valid times in HH:MM format',
    });
    expect(validate({start: '9:30', end: '10:00'})).toEqual({
      conflict: classEntries[0],
    });
    expect(validate({teacherId: ''})).toEqual({
      teacher: 'Choose a teacher for this lesson',
    });
    expect(validate({subjectId: '', teacherId: ''})).toEqual({});
    expect(validate({start: '09:30', end: '10:00'})).toEqual({
      conflict: classEntries[0],
    });
    expect(validate({start: '09:30', end: '10:00'}, 1)).toEqual({});
    expect(
      validate({mode: 'edit', entryId: 1, start: '09:00', end: '09:45'}),
    ).toEqual({});
  });

  it('summarises class schedules and the school-wide overview', () => {
    const entries = [
      makeEntry({entry_id: 1, class_id: 1}),
      makeEntry({entry_id: 2, class_id: 1}),
    ];
    expect(classScheduleSummary(3, entries)).toEqual({
      scheduled: 2,
      empty: 16,
    });
    expect(
      classScheduleSummary(3, [
        ...entries,
        makeEntry({entry_id: 3, class_id: 1, day_of_week: 'Sun'}),
      ]),
    ).toEqual({scheduled: 3, empty: 18});
    expect(classScheduleSummary(2, null)).toEqual({scheduled: 0, empty: 12});

    const classes = [
      makeClass({class_id: 2, name: 'Grade 10', class_teacher_staff_id: 20}),
      makeClass({class_id: 1, name: 'Grade 2', class_teacher_staff_id: null}),
    ];
    const overview = buildAdminWeekOverview({
      classes,
      entriesByClassId: new Map([
        ['1', entries],
        [
          '2',
          [
            makeEntry({entry_id: 3, class_id: 2}),
            makeEntry({entry_id: 4, class_id: 2, day_of_week: 'Sun'}),
          ],
        ],
      ]),
      periodCount: 2,
      teacherNames: new Map([['20', 'Neha Shah']]),
    });
    expect(overview).toEqual({
      classes: 2,
      periodsPerDay: 2,
      totalPeriods: 12 + 14,
      scheduled: 4,
      unassigned: 22,
      rows: [
        {
          classId: 1,
          name: 'Grade 2',
          teacher: '',
          scheduled: 2,
          empty: 10,
        },
        {
          classId: 2,
          name: 'Grade 10',
          teacher: 'Neha Shah',
          scheduled: 2,
          empty: 12,
        },
      ],
    });
  });

  it('selects legend subjects and admin subject options', () => {
    const subjects = [
      makeSubject({subject_id: 3, name: 'Science', is_active: false}),
      makeSubject({subject_id: 1, name: 'English'}),
      makeSubject({subject_id: 2, name: 'Math'}),
      makeSubject({subject_id: 4, name: 'History', is_active: false}),
    ];
    const records = [
      {
        classId: 1,
        entries: [
          makeEntry({subject_id: 3}),
          makeEntry({subject_id: 1}),
          makeEntry({subject_id: null}),
        ],
      },
    ];
    expect(legendSubjectsFor(subjects, records).map(item => item.subject_id))
      .toEqual([1, 3]);
    expect(legendSubjectsFor(null, records)).toEqual([]);

    expect(
      adminSubjectOptions(subjects, [
        makeEntry({subject_id: 3}),
        makeEntry({subject_id: null}),
      ]).map(item => item.name),
    ).toEqual(['English', 'Math', 'Science']);
  });
});
