import {
  attendanceBand,
  attendancePercentageLabel,
  buildHolidayMap,
  buildLeaveMap,
  buildMonthGrid,
  buildParentHistoryRows,
  calculateAttendancePercentage,
  countStatuses,
  countWorkingDays,
  generateAcademicYearMonthOptions,
  getCalendarDayStatus,
  isEditableWorkflow,
  monthBounds,
  monthKeyOf,
  normalizeAttendanceStatus,
  parseMonthKey,
  previousMonths,
  teacherAttendancePercentage,
} from '@/features/attendance/utils';
import type {
  Holiday,
  LeaveRequest,
  ParentAttendanceRecord,
} from '@/features/attendance/types';
import {localDateKey, parseIsoDate, todayIso} from '@/shared/format';

function record(
  attendance_id: number,
  date: string,
  status: string,
): ParentAttendanceRecord {
  return {
    attendance_id,
    student_id: 7,
    class_id: 3,
    date,
    status,
  };
}

function leave(overrides: Partial<LeaveRequest> = {}): LeaveRequest {
  return {
    leave_id: 21,
    school_id: 1,
    requester_type: 'parent',
    requester_name: 'Asha Rao',
    student_id: 7,
    from_date: '2026-03-12',
    to_date: '2026-03-12',
    reason: 'Fever',
    leave_type: 'sick',
    status: 'Approved',
    ...overrides,
  };
}

function holiday(overrides: Partial<Holiday> = {}): Holiday {
  return {
    holiday_id: 4,
    school_id: 1,
    occasion: 'Holi',
    holiday_date: '2026-03-11',
    category: 'festival',
    description: null,
    ...overrides,
  };
}

describe('attendance helpers', () => {
  it('normalizes backend and web attendance status spellings', () => {
    expect(normalizeAttendanceStatus('Present')).toBe('Present');
    expect(normalizeAttendanceStatus(' absent ')).toBe('Absent');
    expect(normalizeAttendanceStatus('Half day')).toBe('Half Day');
    expect(normalizeAttendanceStatus('half_day')).toBe('Half Day');
    expect(normalizeAttendanceStatus('On leave')).toBe('Leave');
    expect(normalizeAttendanceStatus('on_leave')).toBe('Leave');
    expect(normalizeAttendanceStatus('Holiday')).toBeNull();
    expect(normalizeAttendanceStatus(null)).toBeNull();
  });

  it('only treats draft and unmarked workflows as editable', () => {
    expect(isEditableWorkflow('draft')).toBe(true);
    expect(isEditableWorkflow('unmarked')).toBe(true);
    expect(isEditableWorkflow('submitted')).toBe(false);
    expect(isEditableWorkflow('locked')).toBe(false);
    expect(isEditableWorkflow(null)).toBe(false);
  });

  it('clamps month bounds to today so future dates are never requested', () => {
    const today = todayIso();
    const currentMonth = today.slice(0, 7);
    const currentBounds = monthBounds(currentMonth);
    expect(currentBounds.dateFrom).toBe(`${currentMonth}-01`);
    expect(currentBounds.dateTo).toBe(today);

    expect(monthBounds('2020-02')).toEqual({
      dateFrom: '2020-02-01',
      dateTo: '2020-02-29',
    });
    expect(monthBounds('2025-12')).toEqual({
      dateFrom: '2025-12-01',
      dateTo: '2025-12-31',
    });
    // Non-matching input falls back to the current month (web parity).
    expect(monthBounds('not-a-month')).toEqual(currentBounds);

    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextKey = `${nextMonth.getFullYear()}-${String(
      nextMonth.getMonth() + 1,
    ).padStart(2, '0')}`;
    const nextBounds = monthBounds(nextKey);
    expect(nextBounds.dateTo).toBe(today);
    expect(nextBounds.dateFrom > nextBounds.dateTo).toBe(true);
  });

  it('builds oldest-to-newest month options', () => {
    expect(previousMonths('2026-03', 3)).toEqual([
      {key: '2026-01', label: 'Jan 2026'},
      {key: '2026-02', label: 'Feb 2026'},
      {key: '2026-03', label: 'Mar 2026'},
    ]);
    expect(previousMonths('2026-01', 2)).toEqual([
      {key: '2025-12', label: 'Dec 2025'},
      {key: '2026-01', label: 'Jan 2026'},
    ]);
  });

  it('builds academic-year month options across a year boundary', () => {
    expect(
      generateAcademicYearMonthOptions('2025-11-15', '2026-02-10').map(
        row => row.key,
      ),
    ).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
    expect(generateAcademicYearMonthOptions(null, '2026-02-10')).toEqual([]);
  });

  it('parses and formats month keys', () => {
    expect(parseMonthKey('2026-03')).toEqual({year: 2026, monthIndex: 2});
    expect(parseMonthKey('2026-13')).toBeNull();
    expect(parseMonthKey('bad')).toBeNull();
    expect(monthKeyOf(2026, 2)).toBe('2026-03');
    expect(monthKeyOf(2026, 11)).toBe('2026-12');
  });

  it('builds a full-week calendar grid for a month', () => {
    const grid = buildMonthGrid(2026, 2); // March 2026 starts on Sunday
    expect(grid.length % 7).toBe(0);
    expect(grid.length).toBe(35);
    expect(localDateKey(grid[0])).toBe('2026-03-01');
    expect(localDateKey(grid[grid.length - 1])).toBe('2026-04-04');
  });
});

describe('attendance maps', () => {
  it('indexes holiday_date and ranged holidays across every day', () => {
    const map = buildHolidayMap([
      holiday(),
      holiday({
        holiday_id: 5,
        occasion: 'Founding week',
        holiday_date: '2026-03-16',
        ...({start_date: '2026-03-16', end_date: '2026-03-18'} as object),
      }),
    ]);
    expect([...map.keys()].sort()).toEqual([
      '2026-03-11',
      '2026-03-16',
      '2026-03-17',
      '2026-03-18',
    ]);
    expect((map.get('2026-03-11') as Holiday).occasion).toBe('Holi');
  });

  it('indexes every day of a multi-day leave range', () => {
    const map = buildLeaveMap([
      leave({from_date: '2026-03-12', to_date: '2026-03-14'}),
    ]);
    expect([...map.keys()]).toEqual([
      '2026-03-12',
      '2026-03-13',
      '2026-03-14',
    ]);
  });
});

describe('getCalendarDayStatus', () => {
  const todayKey = '2026-03-15'; // Sunday
  const noLeave = new Map<string, unknown>();
  const noHoliday = new Map<string, unknown>();

  it('gives holidays precedence over every other state', () => {
    const holidayMap = new Map<string, unknown>([
      ['2026-03-09', holiday()],
    ]);
    const leaveMap = new Map<string, unknown>([
      ['2026-03-09', leave()],
    ]);
    const attendance = new Map([['2026-03-09', {status: 'Absent'}]]);
    expect(
      getCalendarDayStatus(
        '2026-03-09',
        attendance,
        leaveMap,
        holidayMap,
        todayKey,
      ),
    ).toBe('Holiday');
  });

  it('shows approved leave on a working day ahead of the register mark', () => {
    const leaveMap = new Map<string, unknown>([
      ['2026-03-12', leave()],
    ]);
    const attendance = new Map([
      ['2026-03-12', {status: 'Absent'}],
      ['2026-03-13', {status: 'Present'}],
    ]);
    expect(
      getCalendarDayStatus(
        '2026-03-12',
        attendance,
        leaveMap,
        noHoliday,
        todayKey,
      ),
    ).toBe('Leave');
    expect(
      getCalendarDayStatus(
        '2026-03-13',
        attendance,
        leaveMap,
        noHoliday,
        todayKey,
      ),
    ).toBe('Present');
  });

  it('never presents an absence on a weekend or future date', () => {
    const attendance = new Map([
      ['2026-03-14', {status: 'Absent'}],
      ['2026-03-20', {status: 'Absent'}],
      ['2026-03-09', {status: 'Absent'}],
    ]);
    expect(
      getCalendarDayStatus(
        '2026-03-14',
        attendance,
        noLeave,
        noHoliday,
        todayKey,
      ),
    ).toBe('Weekend');
    expect(
      getCalendarDayStatus(
        '2026-03-20',
        attendance,
        noLeave,
        noHoliday,
        todayKey,
      ),
    ).toBe('Future');
    expect(
      getCalendarDayStatus(
        '2026-03-09',
        attendance,
        noLeave,
        noHoliday,
        todayKey,
      ),
    ).toBe('Absent');
  });

  it('reports future, weekend and unmarked school days without a mark', () => {
    const empty = new Map<string, {status: string}>();
    expect(
      getCalendarDayStatus(
        '2026-03-20',
        empty,
        noLeave,
        noHoliday,
        todayKey,
      ),
    ).toBe('Future');
    expect(
      getCalendarDayStatus(
        '2026-03-14',
        empty,
        noLeave,
        noHoliday,
        todayKey,
      ),
    ).toBe('Weekend');
    expect(
      getCalendarDayStatus(
        '2026-03-09',
        empty,
        noLeave,
        noHoliday,
        todayKey,
      ),
    ).toBe('Not Marked');
  });
});

describe('buildParentHistoryRows', () => {
  const todayKey = '2026-03-15';
  const holidayMap = new Map<string, unknown>([
    ['2026-03-11', holiday()],
  ]);
  const leaveMap = new Map<string, unknown>([
    ['2026-03-12', leave()],
  ]);
  const records: ParentAttendanceRecord[] = [
    record(1, '2026-02-27', 'Present'), // before year start
    record(2, '2026-03-09', 'Present'), // Monday
    record(3, '2026-03-10', 'Absent'), // Tuesday
    record(4, '2026-03-11', 'Absent'), // holiday
    record(5, '2026-03-12', 'Absent'), // approved leave wins
    record(6, '2026-03-14', 'Absent'), // Saturday
    record(7, '2026-03-20', 'Absent'), // future
    record(8, '2026-03-13', 'Half day'), // Friday
  ];

  it('applies leave precedence, excludes non-school/future absences and sorts newest first', () => {
    const rows = buildParentHistoryRows({
      records,
      leaveMap,
      holidayMap,
      yearStart: '2026-03-01',
      yearEnd: '2026-03-31',
      todayKey,
    });

    expect(rows.map(row => [row.date, row.status])).toEqual([
      ['2026-03-13', 'Half Day'],
      ['2026-03-12', 'Leave'],
      ['2026-03-10', 'Absent'],
      ['2026-03-09', 'Present'],
    ]);
    expect(rows.find(row => row.date === '2026-03-12')?.remarks).toBe('Fever');
    expect(rows.find(row => row.date === '2026-03-12')?.id).toBe(
      'leave-21-2026-03-12',
    );
    expect(rows.find(row => row.date === '2026-03-09')?.day).toBe('Mon');
  });

  it('drops leave entries that fall outside the selected academic year', () => {
    const rows = buildParentHistoryRows({
      records: [],
      leaveMap,
      holidayMap,
      yearStart: '2026-04-01',
      yearEnd: '2026-12-31',
      todayKey,
    });
    expect(rows).toEqual([]);
  });
});

describe('attendance summary math', () => {
  it('counts statuses and only counts leave backed by an approved leave map', () => {
    const leaveMap = new Map<string, unknown>([
      ['2026-03-12', leave()],
    ]);
    const counts = countStatuses(
      [
        {date: '2026-03-09', status: 'Present'},
        {date: '2026-03-10', status: 'absent'},
        {date: '2026-03-11', status: 'Half day'},
        {date: '2026-03-12', status: 'Leave'},
        {date: '2026-03-13', status: 'Leave'},
      ],
      leaveMap,
    );
    expect(counts).toEqual({present: 1, absent: 1, halfDays: 1, leaveDays: 1});
  });

  it('counts weekday, non-holiday working days inclusively', () => {
    const holidayMap = new Map<string, unknown>([
      ['2026-03-11', holiday()],
    ]);
    expect(
      countWorkingDays(
        parseIsoDate('2026-03-09'),
        parseIsoDate('2026-03-15'),
        holidayMap,
      ),
    ).toBe(4); // Mon, Tue, (Wed holiday), Thu, Fri
    expect(
      countWorkingDays(
        parseIsoDate('2026-03-15'),
        parseIsoDate('2026-03-09'),
        holidayMap,
      ),
    ).toBe(0);
  });

  it('computes parent attendance percentage with half days and leave', () => {
    expect(calculateAttendancePercentage(8, 1, 10, 0)).toBe(85);
    // Capped at 100 even when half days push the raw score above it.
    expect(calculateAttendancePercentage(8, 1, 10, 2)).toBe(100);
    expect(calculateAttendancePercentage(10, 0, 5, 0)).toBe(100);
    expect(calculateAttendancePercentage(0, 0, 0, 0)).toBeNull();
    expect(calculateAttendancePercentage(0, 0, 2, 2)).toBeNull();
  });

  it('computes teacher roll-up percentages from marked days', () => {
    expect(teacherAttendancePercentage({present: 3, marked_days: 4})).toBe(75);
    expect(teacherAttendancePercentage({present: 2, marked_days: 3})).toBe(67);
    expect(teacherAttendancePercentage({present: 0, marked_days: 0})).toBe(0);
    expect(teacherAttendancePercentage(null)).toBe(0);
  });

  it('formats attendance bands and percentages', () => {
    expect(attendanceBand(96)).toBe('A+');
    expect(attendanceBand(90)).toBe('A');
    expect(attendanceBand(85)).toBe('A-');
    expect(attendanceBand(80)).toBe('B+');
    expect(attendanceBand(75)).toBe('B');
    expect(attendanceBand(70)).toBe('C');
    expect(attendanceBand(69)).toBe('D');
    expect(attendanceBand(null)).toBe('—');
    expect(attendancePercentageLabel(92.444)).toBe('92.4%');
    expect(attendancePercentageLabel(null)).toBe('—');
  });
});
