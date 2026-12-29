import {
  buildMonthGrid,
  countdownLabel,
  filterClasses,
  filterSubjects,
  formatHolidayLength,
  formatHolidaySpan,
  groupHolidayRows,
  holidayCategoryEmoji,
  holidayCategoryLabel,
  holidayCategoryTone,
  holidayDateMap,
  holidayStatus,
  parseHolidayDate,
  rangeLength,
  shiftMonth,
  summarizeHolidays,
} from '@/features/academics/utils';
import type {Holiday, Subject} from '@/features/academics/types';

function makeHoliday(overrides: Partial<Holiday> = {}): Holiday {
  return {
    holiday_id: 1,
    school_id: 1,
    occasion: 'Winter Break',
    holiday_date: '2026-12-24',
    category: 'vacation',
    description: null,
    ...overrides,
  };
}

describe('academics holiday utils', () => {
  it('parses valid local dates and rejects rolled-over or malformed dates', () => {
    expect(parseHolidayDate('2026-12-24')?.getDate()).toBe(24);
    expect(parseHolidayDate('2026-02-30')).toBeNull();
    expect(parseHolidayDate('2026-13-01')).toBeNull();
    expect(parseHolidayDate('')).toBeNull();
    expect(parseHolidayDate(null)).toBeNull();
  });

  it('computes inclusive range length with reversed spans returning zero', () => {
    expect(rangeLength('2026-12-24', '2026-12-26')).toBe(3);
    expect(rangeLength('2026-12-24', '2026-12-24')).toBe(1);
    expect(rangeLength('2026-12-26', '2026-12-24')).toBe(0);
  });

  it('resolves category labels, tones and emoji with an other fallback', () => {
    expect(holidayCategoryLabel('national')).toBe('National Holiday');
    expect(holidayCategoryTone('school_event')).toBe('schoolEvent');
    expect(holidayCategoryEmoji('vacation')).toBe('🌴');
    expect(holidayCategoryLabel(null)).toBe('Other');
    expect(holidayCategoryTone('unknown')).toBe('other');
    expect(holidayCategoryEmoji('unknown')).toBe('🗓️');
  });

  it('groups consecutive rows with the same occasion and splits gaps or new occasions', () => {
    const rows = [
      makeHoliday({holiday_id: 3, holiday_date: '2026-12-26'}),
      makeHoliday({holiday_id: 1, holiday_date: '2026-12-24'}),
      makeHoliday({holiday_id: 2, holiday_date: '2026-12-25'}),
      makeHoliday({
        holiday_id: 4,
        occasion: 'New Year',
        holiday_date: '2026-12-31',
        category: null,
      }),
      makeHoliday({
        holiday_id: 5,
        occasion: 'New Year',
        holiday_date: '2027-01-01',
        category: null,
      }),
    ];

    const groups = groupHolidayRows(rows);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      occasion: 'Winter Break',
      start: '2026-12-24',
      end: '2026-12-26',
      days: 3,
      anchor_id: 1,
      ids: [1, 2, 3],
    });
    expect(groups[1]).toMatchObject({
      occasion: 'New Year',
      start: '2026-12-31',
      end: '2027-01-01',
      days: 2,
      anchor_id: 4,
      category: 'other',
    });
  });

  it('splits a span when consecutive dates use different occasions', () => {
    const groups = groupHolidayRows([
      makeHoliday({holiday_id: 1, holiday_date: '2026-12-24'}),
      makeHoliday({
        holiday_id: 2,
        occasion: 'School Event',
        holiday_date: '2026-12-25',
      }),
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[1].days).toBe(1);
  });

  it('formats day counts', () => {
    expect(formatHolidayLength(1)).toBe('1 day');
    expect(formatHolidayLength(4)).toBe('4 days');
  });

  it('formats holiday spans with both years when crossing a year boundary', () => {
    expect(formatHolidaySpan('2026-12-31', '2027-01-02')).toBe(
      '31 Dec 2026 - 2 Jan 2027',
    );
    expect(formatHolidaySpan('2026-11-08', '2026-11-08')).toBe('8 Nov 2026');
    expect(formatHolidaySpan('2026-11-08', '2026-11-11')).toBe(
      '8 Nov - 11 Nov 2026',
    );
  });

  it('classifies holiday status and countdown labels', () => {
    expect(holidayStatus('2026-12-20', '2026-12-22', '2026-12-24')).toBe('past');
    expect(holidayStatus('2026-12-23', '2026-12-26', '2026-12-24')).toBe(
      'ongoing',
    );
    expect(holidayStatus('2026-12-30', '2027-01-02', '2026-12-24')).toBe(
      'upcoming',
    );
    expect(countdownLabel('2026-12-24', '2026-12-24')).toBe('Today');
    expect(countdownLabel('2026-12-25', '2026-12-24')).toBe('Tomorrow');
    expect(countdownLabel('2026-12-30', '2026-12-24')).toBe('in 6 days');
    expect(countdownLabel('2026-12-20', '2026-12-24')).toBe('4 days ago');
  });

  it('summarizes holidays scoped to an academic year', () => {
    const groups = groupHolidayRows([
      makeHoliday({
        holiday_id: 1,
        holiday_date: '2026-11-10',
        occasion: 'Diwali',
        category: 'religious',
      }),
      makeHoliday({holiday_id: 2, holiday_date: '2026-12-24'}),
      makeHoliday({holiday_id: 3, holiday_date: '2026-12-25'}),
      makeHoliday({holiday_id: 4, holiday_date: '2027-05-01', occasion: 'Labour Day'}),
    ]);

    const summary = summarizeHolidays(groups, '2026-12-24', {
      start_date: '2026-04-01',
      end_date: '2027-03-31',
    });

    expect(summary.totalHolidays).toBe(2);
    expect(summary.upcomingHolidays).toBe(1);
    expect(summary.totalDaysOff).toBe(3);
    expect(summary.nextHoliday?.occasion).toBe('Winter Break');
    expect(summary.daysUntilNext).toBe('Today');
  });

  it('clips totalDaysOff to the academic-year boundaries', () => {
    const groups = groupHolidayRows([
      makeHoliday({holiday_id: 1, occasion: 'Spring Break', holiday_date: '2026-03-30'}),
      makeHoliday({holiday_id: 2, occasion: 'Spring Break', holiday_date: '2026-03-31'}),
      makeHoliday({holiday_id: 3, occasion: 'Spring Break', holiday_date: '2026-04-01'}),
      makeHoliday({holiday_id: 4, occasion: 'Spring Break', holiday_date: '2026-04-02'}),
    ]);

    const scoped = summarizeHolidays(groups, '2026-03-01', {
      start_date: '2026-04-01',
      end_date: '2027-03-31',
    });
    expect(scoped.totalDaysOff).toBe(2);

    const unscoped = summarizeHolidays(groups, '2026-03-01', null);
    expect(unscoped.totalDaysOff).toBe(4);
  });

  it('maps every date in a group to that group', () => {
    const groups = groupHolidayRows([
      makeHoliday({holiday_id: 1, holiday_date: '2026-12-24'}),
      makeHoliday({holiday_id: 2, holiday_date: '2026-12-25'}),
    ]);

    const map = holidayDateMap(groups);

    expect(map.get('2026-12-24')?.occasion).toBe('Winter Break');
    expect(map.get('2026-12-25')?.occasion).toBe('Winter Break');
    expect(map.get('2026-12-26')).toBeUndefined();
  });

  it('builds a fixed 42-cell Sunday-first month grid', () => {
    const grid = buildMonthGrid(2026, 11, '2026-12-24');

    expect(grid).toHaveLength(42);
    expect(grid[0].iso).toBe('2026-11-29');
    expect(grid[0].isWeekend).toBe(true);
    expect(grid[0].inMonth).toBe(false);
    expect(grid.find(cell => cell.iso === '2026-12-24')).toMatchObject({
      inMonth: true,
      isToday: true,
    });
    expect(grid.find(cell => cell.iso === '2026-12-26')?.isWeekend).toBe(true);
  });

  it('shifts months across year boundaries', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({year: 2027, monthIndex: 0});
    expect(shiftMonth(2027, 0, -1)).toEqual({year: 2026, monthIndex: 11});
    expect(shiftMonth(2026, 5, 0)).toEqual({year: 2026, monthIndex: 5});
  });
});

describe('academics list filters', () => {
  const classes = [
    {
      class_id: 1,
      school_id: 1,
      name: 'Grade 6 - A',
      class_teacher_staff_id: 10,
      class_teacher_id: 100,
      student_count: 24,
    },
    {
      class_id: 2,
      school_id: 1,
      name: 'Grade 7 - B',
      class_teacher_staff_id: 20,
      class_teacher_id: 200,
      student_count: 0,
    },
    {
      class_id: 3,
      school_id: 1,
      name: 'Grade 8 - C',
      class_teacher_staff_id: 10,
      class_teacher_id: 100,
      student_count: 55,
    },
  ];
  const teachers = [
    {staff_id: 10, name: 'Neha Shah'},
    {staff_id: 20, name: 'Amit Patel'},
  ];
  const baseFilters = {
    search: '',
    teacherId: null,
    studentCount: 'all',
    sortBy: 'name',
  } as const;

  it('filters classes by search, teacher and student count', () => {
    expect(
      filterClasses(classes, teachers, {...baseFilters, search: 'grade 7'}).map(
        c => c.class_id,
      ),
    ).toEqual([2]);
    expect(
      filterClasses(classes, teachers, {...baseFilters, teacherId: '10'}).map(
        c => c.class_id,
      ),
    ).toEqual([1, 3]);
    expect(
      filterClasses(classes, teachers, {
        ...baseFilters,
        studentCount: '51+',
      }).map(c => c.class_id),
    ).toEqual([3]);
    expect(
      filterClasses(classes, teachers, {
        ...baseFilters,
        studentCount: '0',
      }).map(c => c.class_id),
    ).toEqual([2]);
  });

  it('sorts classes by name, students and teacher', () => {
    expect(
      filterClasses(classes, teachers, baseFilters).map(c => c.class_id),
    ).toEqual([1, 2, 3]);
    expect(
      filterClasses(classes, teachers, {...baseFilters, sortBy: 'students'}).map(
        c => c.class_id,
      ),
    ).toEqual([3, 1, 2]);
    expect(
      filterClasses(classes, teachers, {...baseFilters, sortBy: 'teacher'}).map(
        c => c.class_id,
      ),
    ).toEqual([2, 1, 3]);
  });

  const subjects: Subject[] = [
    {
      subject_id: 1,
      school_id: 1,
      name: 'Mathematics',
      code: 'MATH',
      description: null,
      is_active: true,
      classes_assigned: 2,
    },
    {
      subject_id: 2,
      school_id: 1,
      name: 'Science',
      code: 'SCI',
      description: null,
      is_active: false,
      classes_assigned: 1,
    },
    {
      subject_id: 3,
      school_id: 1,
      name: 'English',
      code: null,
      description: null,
      is_active: true,
      classes_assigned: 0,
    },
  ];

  it('filters subjects by query and status', () => {
    const searchByNameOrCode = filterSubjects(subjects, {
      search: 'sci',
      status: 'all',
      sortBy: 'A-Z',
    });
    expect(searchByNameOrCode.map(s => s.subject_id)).toEqual([2]);

    const activeOnly = filterSubjects(subjects, {
      search: '',
      status: 'active',
      sortBy: 'A-Z',
    });
    expect(activeOnly.map(s => s.subject_id)).toEqual([3, 1]);

    const inactiveOnly = filterSubjects(subjects, {
      search: '',
      status: 'inactive',
      sortBy: 'A-Z',
    });
    expect(inactiveOnly.map(s => s.subject_id)).toEqual([2]);
  });

  it('sorts subjects A-Z and Z-A', () => {
    expect(
      filterSubjects(subjects, {search: '', status: 'all', sortBy: 'A-Z'}).map(
        s => s.subject_id,
      ),
    ).toEqual([3, 1, 2]);
    expect(
      filterSubjects(subjects, {search: '', status: 'all', sortBy: 'Z-A'}).map(
        s => s.subject_id,
      ),
    ).toEqual([2, 1, 3]);
  });
});
