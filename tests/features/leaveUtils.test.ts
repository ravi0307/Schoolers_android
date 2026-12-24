import {
  DEFAULT_ADMIN_LEAVE_FILTERS,
  MAX_REASON,
  adminActiveFilterCount,
  adminLeaveCounts,
  buildLeaveActivity,
  buildLeaveCalendarMap,
  buildMonthCells,
  calendarDays,
  childForLeave,
  dateOverlaps,
  dateRange,
  dayLabel,
  displayRequestId,
  eachDateIso,
  filterAdminLeaves,
  formatDays,
  holidaySet,
  leaveBelongsToChild,
  leaveDays,
  leaveDaysInYear,
  leaveInYear,
  leaveRangeSummary,
  leaveRequesterTone,
  leaveStatusTone,
  leaveTypeLabel,
  leaveTypeTone,
  splitAdminLeaves,
  validateDecisionRemark,
  validateLeaveDraft,
  yearOptionsFrom,
} from '@/features/leave/utils';
import type {
  AcademicYear,
  Holiday,
  LeaveFormDraft,
  LeaveRequest,
  LeaveYearOption,
  ParentChild,
} from '@/features/leave/types';

function child(overrides: Partial<ParentChild> = {}): ParentChild {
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

function leave(overrides: Partial<LeaveRequest> = {}): LeaveRequest {
  return {
    leave_id: 21,
    school_id: 1,
    requester_type: 'Student',
    requester_name: 'Asha Rao',
    student_id: 7,
    from_date: '2026-03-12',
    to_date: '2026-03-12',
    reason: 'Fever',
    leave_type: 'Sick Leave',
    attachment_url: null,
    status: 'Pending',
    created_at: '2026-03-10T09:00:00',
    reviewed_at: null,
    reviewed_by: null,
    review_remark: null,
    ...overrides,
  };
}

function academicYear(overrides: Partial<AcademicYear> = {}): AcademicYear {
  return {
    year_id: 2,
    school_id: 1,
    name: '2025 – 2026',
    start_date: '2025-04-01',
    end_date: '2026-03-31',
    is_active: true,
    is_founding: false,
    ...overrides,
  };
}

function holiday(overrides: Partial<Holiday> = {}): Holiday {
  return {
    holiday_id: 1,
    school_id: 1,
    occasion: 'Holi',
    holiday_date: '2026-03-16',
    category: 'festival',
    description: null,
    ...overrides,
  };
}

function draft(overrides: Partial<LeaveFormDraft> = {}): LeaveFormDraft {
  return {
    studentId: 7,
    leaveType: 'Sick Leave',
    fromDate: '2026-03-12',
    toDate: '2026-03-13',
    reason: 'Doctor advised rest',
    ...overrides,
  };
}

describe('leave formatting helpers', () => {
  it('formats request IDs and inclusive day counts', () => {
    expect(displayRequestId(21)).toBe('LV-0021');
    expect(displayRequestId(null)).toBe('—');
    expect(calendarDays('2026-03-12', '2026-03-13')).toBe(2);
    expect(calendarDays('2026-03-13', '2026-03-12')).toBe(0);
    expect(calendarDays('bad', '2026-03-12')).toBe(0);
    expect(leaveDays('2026-03-12', '2026-03-13', 'Half Day')).toBe(1);
  });

  it('formats day labels and date ranges', () => {
    expect(formatDays(2)).toBe('2');
    expect(formatDays(1.5)).toBe('1.5');
    expect(dayLabel(1)).toBe('1 day');
    expect(dayLabel(2)).toBe('2 days');
    expect(dayLabel(0.5)).toBe('0.5 days');
    expect(dateRange('2026-03-12', '2026-03-12')).toBe('12 Mar 2026');
    expect(dateRange('2026-03-12', '2026-03-14')).toBe(
      '12 Mar 2026 – 14 Mar 2026',
    );
    expect(dateRange(null, null)).toBe('—');
  });

  it('maps leave statuses and types to labels and badge tones', () => {
    expect(leaveTypeLabel(leave())).toBe('Sick Leave');
    expect(leaveTypeLabel(leave({leave_type: null}))).toBe('Leave');
    expect(leaveStatusTone('Approved')).toBe('success');
    expect(leaveStatusTone('Pending')).toBe('warning');
    expect(leaveStatusTone('Rejected')).toBe('danger');
    expect(leaveStatusTone('Cancelled')).toBe('neutral');
    expect(leaveTypeTone('Sick Leave')).toBe('danger');
    expect(leaveTypeTone('Medical Leave')).toBe('info');
    expect(leaveTypeTone('Personal Leave')).toBe('primary');
    expect(leaveTypeTone('Casual Leave')).toBe('warning');
    expect(leaveTypeTone('Family Function')).toBe('success');
    expect(leaveTypeTone('Other')).toBe('neutral');
  });
});

describe('leave child matching', () => {
  const asha = child();
  const other = child({student_id: 8, name: 'Ravi Rao'});

  it('matches by verified student_id regardless of legacy names', () => {
    expect(
      leaveBelongsToChild(
        leave({requester_name: 'Changed Name'}),
        asha,
        [asha, other],
      ),
    ).toBe(true);
    expect(
      leaveBelongsToChild(leave({student_id: 8}), asha, [asha, other]),
    ).toBe(false);
  });

  it('falls back to requester_name only for unique legacy names', () => {
    expect(
      leaveBelongsToChild(
        leave({student_id: null, requester_name: 'Asha Rao'}),
        asha,
        [asha, other],
      ),
    ).toBe(true);
    const sibling = child({student_id: 9, name: 'Asha Rao'});
    expect(
      leaveBelongsToChild(
        leave({student_id: null, requester_name: 'Asha Rao'}),
        asha,
        [asha, sibling],
      ),
    ).toBe(false);
    expect(
      leaveBelongsToChild(
        leave({requester_type: 'Teacher', student_id: null}),
        asha,
        [asha],
      ),
    ).toBe(false);
  });

  it('resolves the child for a leave row with duplicate-name protection', () => {
    expect(childForLeave(leave({student_id: 8}), [asha, other], asha)).toBe(
      other,
    );
    expect(
      childForLeave(
        leave({student_id: null, requester_name: 'Ravi Rao'}),
        [asha, other],
        asha,
      ),
    ).toBe(other);
    const sibling = child({student_id: 9, name: 'Ravi Rao'});
    expect(
      childForLeave(
        leave({student_id: null, requester_name: 'Ravi Rao'}),
        [other, sibling],
        asha,
      ),
    ).toBe(asha);
  });
});

describe('leave date helpers', () => {
  it('enumerates inclusive dates with a guard for invalid ranges', () => {
    expect(eachDateIso('2026-03-12', '2026-03-14')).toEqual([
      '2026-03-12',
      '2026-03-13',
      '2026-03-14',
    ]);
    expect(eachDateIso('2026-03-14', '2026-03-12')).toEqual([]);
    expect(eachDateIso('bad', '2026-03-12')).toEqual([]);
  });

  it('checks overlap against a date range', () => {
    expect(dateOverlaps(leave(), '2026-03-12', '2026-03-12')).toBe(true);
    expect(dateOverlaps(leave(), '2026-03-13', '2026-03-15')).toBe(false);
    expect(dateOverlaps(leave(), '', '2026-03-15')).toBe(false);
  });

  it('builds academic year options from backend years and cross-year leaves', () => {
    const years = yearOptionsFrom(
      [academicYear()],
      [
        leave({from_date: '2025-08-01', to_date: '2026-05-01'}),
        leave({leave_id: 22, from_date: 'bad'}),
      ],
    );
    // Same start_date ties keep insertion order (backend year before derived).
    expect(years.map(year => year.id)).toEqual(['2026', '2', '2025']);
    expect(years.find(year => year.id === '2026')).toEqual({
      id: '2026',
      label: '2026 – 2027',
      start_date: '2026-04-01',
      end_date: '2027-03-31',
    });
  });

  it('filters leaves by year and prorates cross-year day counts', () => {
    const first: LeaveYearOption = {
      id: '2',
      label: '2025 – 2026',
      start_date: '2025-04-01',
      end_date: '2026-03-31',
    };
    const second: LeaveYearOption = {
      id: '3',
      label: '2026 – 2027',
      start_date: '2026-04-01',
      end_date: '2027-03-31',
    };
    const crossing = leave({
      from_date: '2026-03-29',
      to_date: '2026-04-03',
    });
    expect(leaveInYear(crossing, first)).toBe(true);
    expect(leaveInYear(crossing, second)).toBe(true);
    expect(leaveInYear(leave({from_date: '2025-01-01', to_date: '2025-01-02'}), first)).toBe(false);
    expect(leaveDaysInYear(crossing, first)).toBe(3);
    expect(leaveDaysInYear(crossing, second)).toBe(3);
    expect(leaveDaysInYear(crossing, null)).toBe(6);
  });
});

describe('leave calendar and activity', () => {
  it('builds activity events newest first with review remarks', () => {
    const events = buildLeaveActivity([
      leave({
        status: 'Approved',
        reviewed_at: '2026-03-11T11:00:00',
        reviewed_by: 'School Admin',
        review_remark: 'Approved',
      }),
      leave({
        leave_id: 22,
        status: 'Rejected',
        created_at: null,
        reviewed_at: '2026-03-12T09:00:00',
      }),
      leave({
        leave_id: 23,
        status: 'Approved',
        created_at: null,
        reviewed_at: null,
      }),
    ]);
    expect(events.map(event => event.kind)).toEqual([
      'rejected',
      'approved',
      'submitted',
    ]);
    expect(events[1].remark).toBe('Approved');
    expect(events[1].description).toContain('LV-0021');
    expect(events[2].at).toBe('2026-03-10T09:00:00');
  });

  it('prioritizes approved over pending over rejected on overlapping days', () => {
    const map = buildLeaveCalendarMap([
      leave({
        leave_id: 1,
        status: 'Rejected',
        from_date: '2026-03-12',
        to_date: '2026-03-13',
      }),
      leave({
        leave_id: 2,
        status: 'Pending',
        from_date: '2026-03-13',
        to_date: '2026-03-14',
      }),
      leave({
        leave_id: 3,
        status: 'Approved',
        from_date: '2026-03-14',
        to_date: '2026-03-15',
      }),
      leave({
        leave_id: 4,
        status: 'Cancelled',
        from_date: '2026-03-16',
        to_date: '2026-03-16',
      }),
    ]);
    expect(map.get('2026-03-12')).toBe('Rejected');
    expect(map.get('2026-03-13')).toBe('Pending');
    expect(map.get('2026-03-14')).toBe('Approved');
    expect(map.get('2026-03-15')).toBe('Approved');
    expect(map.has('2026-03-16')).toBe(false);
  });

  it('builds month cells padded to complete weeks', () => {
    const cells = buildMonthCells(2026, 2); // March 2026 starts on Sunday
    expect(cells.length).toBe(35);
    expect(cells[0]).toBe(1);
    expect(cells[30]).toBe(31);
    expect(cells[31]).toBeNull();
  });

  it('indexes holiday dates and summarizes weekends/holidays in a range', () => {
    const holidays = [holiday(), holiday({holiday_id: 2, holiday_date: null as unknown as string})];
    expect([...holidaySet(holidays)]).toEqual(['2026-03-16']);
    expect(
      leaveRangeSummary('2026-03-13', '2026-03-16', holidays),
    ).toEqual({days: 4, weekendCount: 2, holidayCount: 1});
    expect(leaveRangeSummary('', '', holidays)).toEqual({
      days: 0,
      weekendCount: 0,
      holidayCount: 0,
    });
  });
});

describe('validateLeaveDraft', () => {
  const asha = child();

  it('requires a child, dates, reason and valid date order', () => {
    const result = validateLeaveDraft({
      draft: draft({
        studentId: null,
        leaveType: '',
        fromDate: '',
        toDate: '',
        reason: '',
      }),
      children: [asha],
      leaves: [],
    });
    expect(result.errors).toEqual({
      studentId: 'Choose your child.',
      leaveType: 'Choose a leave type.',
      fromDate: 'Choose a start date.',
      toDate: 'Choose an end date.',
      reason: 'Add a short reason for this leave request.',
    });
    expect(result.duplicate).toBeNull();

    const reversed = validateLeaveDraft({
      draft: draft({fromDate: '2026-03-14', toDate: '2026-03-12'}),
      children: [asha],
      leaves: [],
    });
    expect(reversed.errors.toDate).toBe(
      'The end date must be on or after the start date.',
    );

    const tooLong = validateLeaveDraft({
      draft: draft({reason: 'x'.repeat(MAX_REASON + 1)}),
      children: [asha],
      leaves: [],
    });
    expect(tooLong.errors.reason).toBe(
      `Keep the reason within ${MAX_REASON} characters.`,
    );
  });

  it('rejects overlapping pending or approved requests for the same child', () => {
    const existing = leave({
      status: 'Approved',
      from_date: '2026-03-13',
      to_date: '2026-03-14',
    });
    const result = validateLeaveDraft({
      draft: draft({fromDate: '2026-03-12', toDate: '2026-03-13'}),
      children: [asha],
      leaves: [existing],
    });
    expect(result.duplicate).toBe(existing);
    expect(result.errors.toDate).toBe(
      'This child already has approved leave covering these dates.',
    );

    const ignored = validateLeaveDraft({
      draft: draft({fromDate: '2026-03-12', toDate: '2026-03-13'}),
      children: [asha],
      leaves: [existing],
      editingId: 21,
    });
    expect(ignored.duplicate).toBeNull();
    expect(ignored.errors).toEqual({});

    const rejected = validateLeaveDraft({
      draft: draft({fromDate: '2026-03-12', toDate: '2026-03-13'}),
      children: [asha],
      leaves: [leave({leave_id: 30, status: 'Rejected', from_date: '2026-03-12', to_date: '2026-03-12'})],
    });
    expect(rejected.duplicate).toBeNull();

    const otherChild = validateLeaveDraft({
      draft: draft({fromDate: '2026-03-12', toDate: '2026-03-13'}),
      children: [asha, child({student_id: 8, name: 'Ravi Rao'})],
      leaves: [leave({student_id: 8, requester_name: 'Ravi Rao'})],
    });
    expect(otherChild.duplicate).toBeNull();
  });
});

describe('admin leave queue helpers', () => {
  const pendingTeacher = leave({
    leave_id: 1,
    requester_type: 'Teacher',
    requester_name: 'Neha Shah',
    student_id: null,
    status: 'Pending',
    from_date: '2026-03-10',
    to_date: '2026-03-12',
    created_at: '2026-03-12T10:00:00',
  });
  const rejectedStudent = leave({
    leave_id: 2,
    requester_type: 'Student',
    requester_name: 'Asha Rao',
    status: 'Rejected',
    from_date: '2026-03-05',
    to_date: '2026-03-08',
    created_at: null,
  });
  const approvedStaff = leave({
    leave_id: 3,
    requester_type: 'Staff',
    requester_name: 'Ravi Kumar',
    student_id: null,
    status: 'Approved',
    from_date: '2026-03-08',
    to_date: '2026-03-10',
    created_at: '2026-03-10T10:00:00',
  });
  const leaves = [pendingTeacher, rejectedStudent, approvedStaff];

  it('filters by applicant, role, status and start/end date bounds', () => {
    expect(
      filterAdminLeaves(leaves, {
        ...DEFAULT_ADMIN_LEAVE_FILTERS,
        search: ' NEHA ',
      }).map(item => item.leave_id),
    ).toEqual([1]);
    expect(
      filterAdminLeaves(leaves, {
        ...DEFAULT_ADMIN_LEAVE_FILTERS,
        role: 'Student',
      }).map(item => item.leave_id),
    ).toEqual([2]);
    expect(
      filterAdminLeaves(leaves, {
        ...DEFAULT_ADMIN_LEAVE_FILTERS,
        status: 'Approved',
      }).map(item => item.leave_id),
    ).toEqual([3]);
    expect(
      filterAdminLeaves(leaves, {
        ...DEFAULT_ADMIN_LEAVE_FILTERS,
        fromDate: '2026-03-08',
      }).map(item => item.leave_id),
    ).toEqual([1, 3]);
    expect(
      filterAdminLeaves(leaves, {
        ...DEFAULT_ADMIN_LEAVE_FILTERS,
        toDate: '2026-03-10',
      }).map(item => item.leave_id),
    ).toEqual([3, 2]);
    expect(
      filterAdminLeaves(leaves, {
        ...DEFAULT_ADMIN_LEAVE_FILTERS,
        fromDate: '2026-03-08',
        toDate: '2026-03-10',
      }).map(item => item.leave_id),
    ).toEqual([3]);
  });

  it('sorts newest or oldest with missing/invalid timestamps last', () => {
    const invalidDate = leave({
      leave_id: 4,
      created_at: 'not-a-date',
    });
    expect(
      filterAdminLeaves([...leaves, invalidDate], {
        ...DEFAULT_ADMIN_LEAVE_FILTERS,
        sort: 'newest',
      }).map(item => item.leave_id),
    ).toEqual([1, 3, 2, 4]);
    expect(
      filterAdminLeaves([...leaves, invalidDate], {
        ...DEFAULT_ADMIN_LEAVE_FILTERS,
        sort: 'oldest',
      }).map(item => item.leave_id),
    ).toEqual([2, 4, 3, 1]);
  });

  it('computes counts and splits pending from reviewed history', () => {
    const cancelled = leave({
      leave_id: 5,
      status: 'Cancelled',
      requester_type: 'Pilot',
      requester_name: 'Pilot One',
    });
    const all = [...leaves, cancelled];
    expect(adminLeaveCounts(all)).toEqual({
      pending: 1,
      approved: 1,
      rejected: 1,
      total: 4,
    });
    const split = splitAdminLeaves(all);
    expect(split.pending.map(item => item.leave_id)).toEqual([1]);
    expect(split.history.map(item => item.leave_id)).toEqual([2, 3, 5]);
  });

  it('counts active filters, maps requester tones and validates remarks', () => {
    expect(adminActiveFilterCount(DEFAULT_ADMIN_LEAVE_FILTERS)).toBe(0);
    expect(
      adminActiveFilterCount({
        search: 'neha',
        role: 'Teacher',
        status: 'Pending',
        fromDate: '2026-03-01',
        toDate: '2026-03-31',
        sort: 'oldest',
      }),
    ).toBe(5);
    expect(leaveRequesterTone('Teacher')).toBe('primary');
    expect(leaveRequesterTone('Student')).toBe('success');
    expect(leaveRequesterTone('Staff')).toBe('info');
    expect(leaveRequesterTone('Pilot')).toBe('warning');
    expect(leaveRequesterTone('Other')).toBe('neutral');
    expect(validateDecisionRemark('   ')).toBe(
      'Remarks are required before submitting.',
    );
    expect(validateDecisionRemark('Approved.')).toBeNull();
  });
});
