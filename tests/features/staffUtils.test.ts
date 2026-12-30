import type {StaffAttendanceRecord} from '@/features/attendance/types';
import type {NormalizedStaff, StaffRead} from '@/features/staff/types';
import {
  EMPTY_STAFF_DRAFT,
  buildStaffPayload,
  canManageStaffRow,
  filterStaff,
  formatStaffDateReadable,
  formatStaffDateShort,
  isNewStaffDraftDirty,
  isStaffDraftDirty,
  isoDaysAgo,
  normalizeStaffPerson,
  sortStaffHistoryDesc,
  staffAttendanceTone,
  staffEmploymentStatus,
  staffFilterRoleOptions,
  staffIdLabel,
  staffIdOf,
  staffRoleFormOptions,
  staffRoleLabel,
  staffRoleTone,
  staffToDraft,
  staffTodayIso,
  summarizeStaffAttendance,
  summarizeStaffHistory,
  validateStaffDraft,
} from '@/features/staff/utils';

function makeStaff(overrides: Partial<StaffRead> = {}): StaffRead {
  return {
    staff_id: 1,
    school_id: 1,
    name: 'Asha Rao',
    role: 'Teacher',
    role_title: null,
    person_type: 'teacher',
    phone: '9876543210',
    email: 'asha@example.com',
    date_of_birth: '1990-08-15',
    date_of_joining: '2021-06-01',
    marital_status: 'Single',
    gender: 'Female',
    present_address: '12 Main Road',
    permanent_address: '34 Park Street',
    aadhaar_card: '123456789012',
    emergency_number: '9123456789',
    driving_license: null,
    is_active: true,
    ...overrides,
  };
}

function makeAttendance(
  overrides: Partial<StaffAttendanceRecord> = {},
): StaffAttendanceRecord {
  return {
    attendance_id: 1,
    school_id: 1,
    staff_id: 1,
    staff_name: 'Asha Rao',
    person_type: 'teacher',
    date: '2026-12-29',
    status: 'Present',
    check_in: null,
    check_out: null,
    remarks: null,
    ...overrides,
  };
}

describe('staff normalization and display helpers', () => {
  it('maps roles to the web role categories and custom titles', () => {
    expect(normalizeStaffPerson(makeStaff({role: 'Teacher'})).role_category).toBe(
      'Teacher',
    );
    expect(
      normalizeStaffPerson(makeStaff({role: 'Senior Teacher'})).role_category,
    ).toBe('Teacher');
    expect(normalizeStaffPerson(makeStaff({role: 'Pilot'})).role_category).toBe(
      'Pilot',
    );
    expect(
      normalizeStaffPerson(makeStaff({role: 'Bus Pilot'})).role_category,
    ).toBe('Pilot');

    const seniorTeacher = normalizeStaffPerson(
      makeStaff({role: 'Senior Teacher'}),
    );
    expect(seniorTeacher.role_category).toBe('Teacher');
    expect(seniorTeacher.role_title).toBe('Senior Teacher');
    expect(seniorTeacher.custom_role_title).toBe('Senior Teacher');

    const busPilot = normalizeStaffPerson(makeStaff({role: 'Bus Pilot'}));
    expect(busPilot.role_category).toBe('Pilot');
    expect(busPilot.custom_role_title).toBe('Bus Pilot');

    const subAdmin = normalizeStaffPerson(
      makeStaff({role: 'sub admin', role_title: 'Sub-Admin'}),
    );
    expect(subAdmin.role_category).toBe('Sub-Admin');
    expect(subAdmin.role_title).toBe('Sub-Admin');
    expect(subAdmin.custom_role_title).toBe('');

    const officeAssistant = normalizeStaffPerson(
      makeStaff({role: 'Office Assistant'}),
    );
    expect(officeAssistant.role_category).toBe('Other staff');
    expect(officeAssistant.role_title).toBe('Office Assistant');
    expect(officeAssistant.custom_role_title).toBe('Office Assistant');

    const other = normalizeStaffPerson(
      makeStaff({role: 'Other staff', role_title: 'Other staff'}),
    );
    expect(other.role_category).toBe('Other staff');
    expect(other.custom_role_title).toBe('');

    const empty = normalizeStaffPerson(makeStaff({role: ''}));
    expect(empty.role_category).toBe('Other staff');
    expect(empty.role_title).toBe('Other staff');
    expect(empty.custom_role_title).toBe('');
  });

  it('prefers role_title over role and applies legacy field fallbacks', () => {
    const legacy = normalizeStaffPerson(
      makeStaff({
        role: 'Teacher',
        role_title: 'Pilot',
        email: null,
        email_id: 'legacy@example.com',
        date_of_birth: null,
        dob: '1988-01-02',
        date_of_joining: null,
        joining_date: '2019-04-01',
        driving_license: null,
        dl_number: 'DL-123',
        emergency_number: null,
        emergency_contact: '9000000000',
        aadhaar_card: null,
        aadhaar_number: null,
        aadhaar_card_number: '111122223333',
      }),
    );

    expect(legacy.role_category).toBe('Pilot');
    expect(legacy.role_title).toBe('Pilot');
    expect(legacy.email).toBe('legacy@example.com');
    expect(legacy.date_of_birth).toBe('1988-01-02');
    expect(legacy.date_of_joining).toBe('2019-04-01');
    expect(legacy.driving_license).toBe('DL-123');
    expect(legacy.emergency_contact).toBe('9000000000');
    expect(legacy.aadhaar_number).toBe('111122223333');
  });

  it('resolves ids, labels, tones and employment status', () => {
    expect(staffIdOf(makeStaff({staff_id: 7}))).toBe(7);
    expect(
      staffIdOf({staff_id: 0 as unknown as number, id: 9}),
    ).toBe(9);
    expect(staffIdLabel(3)).toBe('STAFF003');
    expect(staffIdLabel(1234)).toBe('STAFF1234');
    expect(staffRoleLabel(makeStaff({role_title: null}))).toBe('Teacher');
    expect(staffRoleLabel(makeStaff({role: '', role_title: null}))).toBe(
      'Other staff',
    );

    expect(staffRoleTone('Teacher')).toBe('primary');
    expect(staffRoleTone('Pilot')).toBe('info');
    expect(staffRoleTone('Office Assistant')).toBe('warning');
    expect(staffRoleTone('Sub-Admin')).toBe('danger');
    expect(staffRoleTone('Gardener')).toBe('neutral');

    expect(staffAttendanceTone('Present')).toBe('success');
    expect(staffAttendanceTone('Absent')).toBe('danger');
    expect(staffAttendanceTone('On leave')).toBe('warning');
    expect(staffAttendanceTone('Half day')).toBe('info');
    expect(staffAttendanceTone('Not Marked')).toBe('neutral');

    expect(staffEmploymentStatus(true)).toEqual({
      label: 'Active',
      tone: 'success',
    });
    expect(staffEmploymentStatus(undefined)).toEqual({
      label: 'Active',
      tone: 'success',
    });
    expect(staffEmploymentStatus(false)).toEqual({
      label: 'Inactive',
      tone: 'neutral',
    });
  });

  it('enforces Sub-Admin row management and role-option RBAC', () => {
    expect(
      canManageStaffRow(true, {role_category: 'Sub-Admin'} as NormalizedStaff),
    ).toBe(true);
    expect(
      canManageStaffRow(false, {role_category: 'Teacher'} as NormalizedStaff),
    ).toBe(true);
    expect(
      canManageStaffRow(false, {role_category: 'Sub-Admin'} as NormalizedStaff),
    ).toBe(false);

    expect(staffRoleFormOptions(false).map(o => o.value)).toEqual([
      '',
      'Teacher',
      'Pilot',
      'Office Assistant',
      'Other staff',
    ]);
    expect(staffRoleFormOptions(true).map(o => o.value)).toContain('Sub-Admin');
    expect(
      staffRoleFormOptions(false, 'Sub-Admin').map(o => o.value),
    ).toContain('Sub-Admin');
  });
});

describe('staff draft, validation and payload helpers', () => {
  it('converts a staff record to an editable draft with legacy fallbacks', () => {
    const draft = staffToDraft(
      makeStaff({
        role: 'Office Assistant',
        role_title: null,
        email: null,
        email_id: 'office@example.com',
        date_of_birth: null,
        dob: '1991-02-03',
        date_of_joining: null,
        joining_date: '2022-07-01',
        present_address: null,
        current_address: '5 Lake View',
        driving_license: null,
        dl_number: 'DL-9',
        emergency_number: null,
        emergency_contact_number: '9333333333',
        aadhaar_card: null,
        aadhaar_number: '444455556666',
      }),
    );

    expect(draft).toEqual({
      name: 'Asha Rao',
      roleCategory: 'Other staff',
      customRoleTitle: 'Office Assistant',
      drivingLicense: 'DL-9',
      phone: '9876543210',
      email: 'office@example.com',
      dateOfBirth: '1991-02-03',
      dateOfJoining: '2022-07-01',
      maritalStatus: 'Single',
      gender: 'Female',
      presentAddress: '5 Lake View',
      permanentAddress: '34 Park Street',
      aadhaarNumber: '444455556666',
      emergencyContact: '9333333333',
    });
  });

  it('rejects Sub-Admin variants as custom other-staff titles', () => {
    const validOtherStaff = {
      ...EMPTY_STAFF_DRAFT,
      name: 'Aanya',
      roleCategory: 'Other staff',
      phone: '9876543210',
      email: 'aanya@example.com',
      dateOfBirth: '1990-01-01',
      maritalStatus: 'Single',
      gender: 'Female',
      aadhaarNumber: '1234 5678 9012',
      presentAddress: 'A',
      permanentAddress: 'B',
      emergencyContact: '9123456789',
    };
    for (const title of ['Sub-Admin', 'Sub Admin', ' sub-admin ']) {
      expect(
        validateStaffDraft({...validOtherStaff, customRoleTitle: title}),
      ).toEqual({
        customRoleTitle:
          'Use the Sub-Admin role option instead of a custom title',
      });
    }
    expect(
      validateStaffDraft({...validOtherStaff, customRoleTitle: 'Admin Assistant'}),
    ).toEqual({});
  });

  it('preserves custom titles containing Teacher or Pilot in edit drafts and payloads', () => {
    for (const [role, customTitle] of [
      ['Senior Teacher', 'Senior Teacher'],
      ['Bus Pilot', 'Bus Pilot'],
    ] as const) {
      const staff = makeStaff({role, role_title: null, driving_license: null});
      const draft = staffToDraft(staff);
      expect(draft.roleCategory).toBe('Other staff');
      expect(draft.customRoleTitle).toBe(customTitle);
      expect(buildStaffPayload(draft).role).toBe(customTitle);
      expect(buildStaffPayload(draft).driving_license).toBeNull();
      expect(isStaffDraftDirty(staff, draft)).toBe(false);
      expect(validateStaffDraft(draft)).toEqual({});
      const phoneDraft = {...draft, phone: '9876543211'};
      expect(isStaffDraftDirty(staff, phoneDraft)).toBe(true);
      expect(buildStaffPayload(phoneDraft)).toMatchObject({
        role: customTitle,
        phone: '9876543211',
        driving_license: null,
      });
    }
  });

  it('applies the web validation messages to empty and conditional fields', () => {
    expect(validateStaffDraft(EMPTY_STAFF_DRAFT)).toEqual({
      name: 'Full name is required',
      roleCategory: 'Select a role',
      phone: 'Phone number is required',
      email: 'Email ID is required',
      dateOfBirth: 'Date of birth is required',
      maritalStatus: 'Select a marital status',
      gender: 'Select a gender',
      aadhaarNumber: 'Aadhaar number is required',
      presentAddress: 'Present address is required',
      permanentAddress: 'Permanent address is required',
      emergencyContact: 'Emergency contact number is required',
    });

    expect(
      validateStaffDraft({
        ...EMPTY_STAFF_DRAFT,
        name: ' ',
        roleCategory: 'Other staff',
        phone: '123',
        email: 'bad',
        dateOfBirth: '2999-01-01',
        dateOfJoining: '2020-01-01',
        aadhaarNumber: '123',
        emergencyContact: '123',
      }),
    ).toEqual({
      name: 'Full name is required',
      customRoleTitle: 'Staff title is required',
      phone: 'Phone must have 10 to 15 digits',
      email: 'Enter a valid email address',
      dateOfBirth: 'Date of birth cannot be in the future',
      dateOfJoining: 'Joining date cannot be before the date of birth',
      maritalStatus: 'Select a marital status',
      gender: 'Select a gender',
      aadhaarNumber: 'Aadhaar must be exactly 12 digits',
      presentAddress: 'Present address is required',
      permanentAddress: 'Permanent address is required',
      emergencyContact: 'Emergency number must have 10 to 15 digits',
    });

    expect(
      validateStaffDraft({
        ...EMPTY_STAFF_DRAFT,
        name: 'Aanya',
        roleCategory: 'Pilot',
        phone: '9876543210',
        email: 'aanya@example.com',
        dateOfBirth: '1990-01-01',
        dateOfJoining: '1989-12-31',
        maritalStatus: 'Single',
        gender: 'Female',
        aadhaarNumber: '1234 5678 9012',
        presentAddress: 'A',
        permanentAddress: 'B',
        emergencyContact: '9123456789',
      }),
    ).toEqual({
      drivingLicense: 'Driving license number is required',
      dateOfJoining: 'Joining date cannot be before the date of birth',
    });

    expect(
      validateStaffDraft({
        ...EMPTY_STAFF_DRAFT,
        name: 'Aanya',
        roleCategory: 'Teacher',
        phone: '9876543210',
        email: 'aanya@example.com',
        dateOfBirth: '1990-01-01',
        dateOfJoining: '2999-01-01',
        maritalStatus: 'Single',
        gender: 'Female',
        aadhaarNumber: '1234 5678 9012',
        presentAddress: 'A',
        permanentAddress: 'B',
        emergencyContact: '9123456789',
      }),
    ).toEqual({dateOfJoining: 'Joining date cannot be in the future'});

    expect(
      validateStaffDraft({
        ...EMPTY_STAFF_DRAFT,
        name: 'Aanya',
        roleCategory: 'Teacher',
        phone: '9876543210',
        email: 'aanya@example.com',
        dateOfBirth: '1990-01-01',
        dateOfJoining: '',
        maritalStatus: 'Single',
        gender: 'Female',
        aadhaarNumber: '1234 5678 9012',
        presentAddress: 'A',
        permanentAddress: 'B',
        emergencyContact: '9123456789',
      }),
    ).toEqual({});
  });

  it('builds the full create/update payload with trimmed optional fields', () => {
    const base = {
      ...EMPTY_STAFF_DRAFT,
      name: '  Aanya Sen  ',
      phone: ' 9876543210 ',
      email: ' aanya@example.com ',
      dateOfBirth: '1992-03-04',
      dateOfJoining: '2020-06-01',
      maritalStatus: 'Married',
      gender: 'Female',
      presentAddress: ' 12 Main Road ',
      permanentAddress: ' 34 Park Street ',
      aadhaarNumber: '1234-5678 9012',
      emergencyContact: ' 9123456789 ',
    };

    expect(
      buildStaffPayload({
        ...base,
        roleCategory: 'Other staff',
        customRoleTitle: '  Admin Assistant  ',
        drivingLicense: 'DL-IGNORED',
      }),
    ).toEqual({
      name: 'Aanya Sen',
      role: 'Admin Assistant',
      phone: '9876543210',
      email: 'aanya@example.com',
      date_of_birth: '1992-03-04',
      date_of_joining: '2020-06-01',
      marital_status: 'Married',
      gender: 'Female',
      present_address: '12 Main Road',
      permanent_address: '34 Park Street',
      aadhaar_card: '123456789012',
      emergency_number: '9123456789',
      driving_license: null,
    });

    expect(
      buildStaffPayload({
        ...base,
        roleCategory: 'Pilot',
        customRoleTitle: 'ignored',
        drivingLicense: ' DL-77 ',
      }),
    ).toMatchObject({
      role: 'Pilot',
      driving_license: 'DL-77',
    });

    expect(
      buildStaffPayload({
        ...base,
        roleCategory: 'Teacher',
        customRoleTitle: 'ignored',
        dateOfJoining: '',
        drivingLicense: 'DL-IGNORED',
      }),
    ).toMatchObject({
      role: 'Teacher',
      date_of_joining: null,
      driving_license: null,
    });
  });

  it('detects dirty new drafts and dirty edits against normalized payloads', () => {
    expect(isNewStaffDraftDirty(EMPTY_STAFF_DRAFT)).toBe(false);
    expect(
      isNewStaffDraftDirty({...EMPTY_STAFF_DRAFT, name: 'Aanya'}),
    ).toBe(true);

    const staff = makeStaff();
    const draft = staffToDraft(staff);
    expect(isStaffDraftDirty(staff, draft)).toBe(false);
    expect(isStaffDraftDirty(staff, {...draft, name: 'Asha K Rao'})).toBe(true);
    expect(
      isStaffDraftDirty(staff, {...draft, phone: `${draft.phone} `}),
    ).toBe(false);
    expect(
      isStaffDraftDirty(staff, {...draft, aadhaarNumber: '1234 5678 9012'}),
    ).toBe(false);
  });
});

describe('staff list, attendance and date helpers', () => {
  const teacher = normalizeStaffPerson(
    makeStaff({staff_id: 1, name: 'Asha Rao', role: 'Teacher'}),
  );
  const pilot = normalizeStaffPerson(
    makeStaff({
      staff_id: 2,
      name: 'Zara Khan',
      role: 'Pilot',
      email: 'zara@example.com',
    }),
  );
  const assistant = normalizeStaffPerson(
    makeStaff({
      staff_id: 3,
      name: 'Chandan Roy',
      role: 'Office Assistant',
      email: null,
    }),
  );

  it('builds role filter options from categories and custom titles', () => {
    expect(staffFilterRoleOptions([teacher, pilot, assistant])).toEqual([
      {value: 'Office Assistant', label: 'Office Assistant'},
      {value: 'Other staff', label: 'Other staff'},
      {value: 'Pilot', label: 'Pilot'},
      {value: 'Teacher', label: 'Teacher'},
    ]);
    expect(staffFilterRoleOptions([])).toEqual([]);
  });

  it('filters by search, role category/title and attendance status', () => {
    const staff = [teacher, pilot, assistant];
    const statuses = {1: 'Present', 2: 'Absent'};

    expect(
      filterStaff(staff, {search: 'zara', role: '', attendance: ''}, statuses).map(
        s => s.staff_id,
      ),
    ).toEqual([2]);
    expect(
      filterStaff(staff, {search: '3', role: '', attendance: ''}, statuses).map(
        s => s.staff_id,
      ),
    ).toEqual([3]);
    expect(
      filterStaff(staff, {search: '', role: 'Pilot', attendance: ''}, statuses).map(
        s => s.staff_id,
      ),
    ).toEqual([2]);
    expect(
      filterStaff(
        staff,
        {search: '', role: 'Office Assistant', attendance: ''},
        statuses,
      ).map(s => s.staff_id),
    ).toEqual([3]);
    expect(
      filterStaff(staff, {search: '', role: 'Other staff', attendance: ''}, statuses).map(
        s => s.staff_id,
      ),
    ).toEqual([3]);
    expect(
      filterStaff(staff, {search: '', role: '', attendance: 'Absent'}, statuses).map(
        s => s.staff_id,
      ),
    ).toEqual([2]);
    // Unrecorded staff default to Present for display/filtering.
    expect(
      filterStaff(staff, {search: '', role: '', attendance: 'Present'}, statuses).map(
        s => s.staff_id,
      ),
    ).toEqual([1, 3]);
    expect(
      filterStaff(
        staff,
        {search: '', role: '', attendance: 'Not Marked'},
        statuses,
        {1: 'Present', 2: 'Absent'},
      ).map(s => s.staff_id),
    ).toEqual([3]);
    expect(
      filterStaff(staff, {search: 'STAFF003', role: '', attendance: ''}, statuses).map(
        s => s.staff_id,
      ),
    ).toEqual([3]);
    expect(
      filterStaff(staff, {search: 'staff001', role: '', attendance: ''}, statuses).map(
        s => s.staff_id,
      ),
    ).toEqual([1]);
  });

  it('summarizes only recorded attendance and keeps total roster count', () => {
    expect(summarizeStaffAttendance(3, {})).toEqual({
      total: 3,
      recorded: 0,
      present: 0,
      absent: 0,
      notMarked: 3,
    });
    expect(
      summarizeStaffAttendance(3, {1: 'Present', 2: 'Absent', 4: 'Present'}),
    ).toEqual({
      total: 3,
      recorded: 3,
      present: 2,
      absent: 1,
      notMarked: 0,
    });
  });

  it('summarizes and sorts the 30-day attendance history', () => {
    const rows = [
      makeAttendance({attendance_id: 1, date: '2026-12-28', status: 'Absent'}),
      makeAttendance({attendance_id: 2, date: '2026-12-29', status: 'Present'}),
      makeAttendance({attendance_id: 3, date: '2026-12-29', status: 'Present'}),
    ];
    expect(summarizeStaffHistory(rows)).toEqual({
      presentDays: 2,
      absentDays: 1,
      recordedDays: 2,
    });
    expect(sortStaffHistoryDesc(rows).map(r => r.attendance_id)).toEqual([
      2, 3, 1,
    ]);
    expect(rows.map(r => r.attendance_id)).toEqual([1, 2, 3]);
  });

  it('formats staff dates and computes UTC day offsets', () => {
    expect(formatStaffDateShort('2014-05-01')).toBe('01 May 2014');
    expect(formatStaffDateShort(null)).toBe('');
    expect(formatStaffDateShort('not-a-date')).toBe('not-a-date');
    expect(formatStaffDateReadable('2026-12-30')).toBe('Wed, Dec 30, 2026');
    expect(formatStaffDateReadable('')).toBe('');
    expect(isoDaysAgo('2026-12-30', 29)).toBe('2026-12-01');
    expect(isoDaysAgo('2026-03-01', 1)).toBe('2026-02-28');
    expect(isoDaysAgo('', 5)).toBe('');
    expect(isoDaysAgo('bad', 5)).toBe('');
  });

  it('returns today as a YYYY-MM-DD key', () => {
    expect(staffTodayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
