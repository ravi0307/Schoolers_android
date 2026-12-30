import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as attendanceApi from '@/features/attendance/api';
import type {
  StaffAttendanceMarkBulk,
  StaffAttendanceRecord,
} from '@/features/attendance/types';
import * as staffApi from '@/features/staff/api';
import {AdminStaffScreen} from '@/features/staff/screens/AdminStaffScreen';
import type {StaffRead} from '@/features/staff/types';
import {useAuthStore} from '@/core/auth/authStore';
import type {AuthUser} from '@/core/auth/authTypes';
import type {UserRole} from '@/core/auth/roles';

const NOW = new Date(2026, 11, 30, 10, 0, 0); // Wednesday 30 Dec 2026
const TODAY = '2026-12-30';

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

function makeUser(role: UserRole): AuthUser {
  return {
    userId: 1,
    role,
    schoolId: 1,
    linkedPersonId: null,
    username: 'tester',
    email: 'tester@example.com',
    displayName: 'Tester',
    schoolName: 'Schoolers',
    schoolLogoUrl: null,
    features: null,
    markingSystem: null,
  };
}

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
    date: TODAY,
    status: 'Present',
    check_in: null,
    check_out: null,
    remarks: null,
    ...overrides,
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
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <AdminStaffScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

type Screen = Awaited<ReturnType<typeof renderScreen>>;

function mockStaff(staff: StaffRead[]) {
  return jest.spyOn(staffApi, 'listStaff').mockResolvedValue(staff);
}

function mockAttendance(initialRows: StaffAttendanceRecord[] = []) {
  const rows = [...initialRows];
  let nextId = 1000;
  const getSpy = jest
    .spyOn(attendanceApi, 'getStaffAttendance')
    .mockImplementation(async params =>
      rows.filter(row => {
        if (params.staff_id != null && row.staff_id !== params.staff_id) {
          return false;
        }
        if (params.date_from && row.date < params.date_from) {
          return false;
        }
        if (params.date_to && row.date > params.date_to) {
          return false;
        }
        return true;
      }),
    );
  const markSpy = jest
    .spyOn(attendanceApi, 'markStaffAttendance')
    .mockImplementation(async (payload: StaffAttendanceMarkBulk) => {
      const saved: StaffAttendanceRecord[] = [];
      payload.entries.forEach(entry => {
        const index = rows.findIndex(
          row => row.staff_id === entry.staff_id && row.date === payload.date,
        );
        const record: StaffAttendanceRecord = {
          attendance_id:
            index >= 0 ? rows[index].attendance_id : nextId++,
          school_id: 1,
          staff_id: entry.staff_id,
          staff_name: null,
          person_type: null,
          date: payload.date,
          status: entry.status,
          check_in: entry.check_in,
          check_out: entry.check_out,
          remarks: entry.remarks,
        };
        if (index >= 0) {
          rows[index] = record;
        } else {
          rows.push(record);
        }
        saved.push(record);
      });
      return saved;
    });
  return {getSpy, markSpy, rows};
}

function openModal(screen: Screen) {
  const modals = screen.root!.queryAll(
    node =>
      node.type === 'Modal' &&
      (node.props as {visible?: boolean}).visible !== false,
  );
  if (modals.length) {
    return within(modals[modals.length - 1] as never);
  }
  // React Native's Modal host can be flattened in the test tree; dropdowns
  // still expose their backdrop label.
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

async function chooseDate(screen: Screen, testID: string, dayLabel: string) {
  await fireEvent.press(screen.getByTestId(testID));
  let modal: ReturnType<typeof within> | null = null;
  try {
    modal = openModal(screen);
  } catch {
    modal = null;
  }
  if (modal) {
    await fireEvent.press(await modal.findByLabelText(dayLabel));
  } else {
    await fireEvent.press(await screen.findByLabelText(dayLabel));
  }
}

async function fillValidStaffForm(
  screen: Screen,
  options: {
    name?: string;
    role?: string;
    customRoleTitle?: string;
    drivingLicense?: string;
    email?: string;
    joiningLabel?: string;
  } = {},
) {
  const role = options.role ?? 'Teacher';
  await fireEvent.changeText(
    screen.getByTestId('admin-staff-name-input'),
    options.name ?? 'Aanya Sen',
  );
  await chooseDropdown(screen, 'admin-staff-role-input', role);
  if (role === 'Other staff') {
    await fireEvent.changeText(
      screen.getByTestId('admin-staff-custom-role-input'),
      options.customRoleTitle ?? 'Admin Assistant',
    );
  }
  if (role === 'Pilot') {
    await fireEvent.changeText(
      screen.getByTestId('admin-staff-driving-license-input'),
      options.drivingLicense ?? 'DL-1234',
    );
  }
  await fireEvent.changeText(
    screen.getByTestId('admin-staff-phone-input'),
    '9876543210',
  );
  await fireEvent.changeText(
    screen.getByTestId('admin-staff-email-input'),
    options.email ?? 'aanya@example.com',
  );
  await chooseDate(screen, 'admin-staff-dob-input', '1 December 2026');
  if (options.joiningLabel) {
    await chooseDate(
      screen,
      'admin-staff-joining-input',
      options.joiningLabel,
    );
  }
  await chooseDropdown(screen, 'admin-staff-marital-status-input', 'Single');
  await chooseDropdown(screen, 'admin-staff-gender-input', 'Female');
  await fireEvent.changeText(
    screen.getByTestId('admin-staff-aadhaar-input'),
    '1234 5678 9012',
  );
  await fireEvent.changeText(
    screen.getByTestId('admin-staff-present-address-input'),
    '12 Main Road',
  );
  await fireEvent.changeText(
    screen.getByTestId('admin-staff-permanent-address-input'),
    '34 Park Street',
  );
  await fireEvent.changeText(
    screen.getByTestId('admin-staff-emergency-contact-input'),
    '9123456789',
  );
}

describe('AdminStaffScreen', () => {
  let attendance: ReturnType<typeof mockAttendance>;

  beforeEach(() => {
    freezeClock();
    useAuthStore.setState({
      status: 'authenticated',
      user: makeUser('admin'),
      meStatus: 'success',
    });
    mockStaff([]);
    attendance = mockAttendance([]);
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
    jest.useRealTimers();
    useAuthStore.setState({status: 'bootstrapping', user: null, meStatus: 'idle'});
  });

  it('shows loading state while fetching staff', async () => {
    jest.spyOn(staffApi, 'listStaff').mockImplementation(
      () => new Promise(() => {}),
    );

    const {getByTestId} = await renderScreen();

    expect(getByTestId('admin-staff-loading')).toBeTruthy();
  });

  it('shows error state and retries loading staff', async () => {
    const listSpy = jest
      .spyOn(staffApi, 'listStaff')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce([makeStaff()]);

    const {findByTestId, findByText} = await renderScreen();

    const error = await findByTestId('admin-staff-error');
    expect(within(error).getByText('Could not load staff')).toBeTruthy();
    expect(within(error).getByText('Network down')).toBeTruthy();

    await fireEvent.press(within(error).getByText('Retry staff'));
    expect(await findByText('Asha Rao')).toBeTruthy();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('renders the empty state, summary values and header details', async () => {
    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();

    expect(await findByTestId('admin-staff-empty')).toBeTruthy();
    expect(getByTestId('admin-staff-empty')).toBeTruthy();
    expect(
      within(getByTestId('admin-staff-count')).getByText('0 staff'),
    ).toBeTruthy();
    expect(getByTestId('admin-staff-current-date').props.children).toBe(
      'Wed, Dec 30, 2026',
    );
    expect(
      within(getByTestId('admin-staff-summary-total')).getAllByText('0').length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-staff-summary-present')).getAllByText('0')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-staff-summary-absent')).getAllByText('0').length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-staff-summary-not-marked')).getAllByText('0')
        .length,
    ).toBeGreaterThan(0);
    expect(queryByTestId('admin-staff-mark-all')).toBeNull();
    expect(
      within(getByTestId('admin-staff-empty')).getByText(
        'No staff members yet.',
      ),
    ).toBeTruthy();
  });

  it('renders normalized staff cards and summaries from recorded attendance', async () => {
    mockStaff([
      makeStaff({staff_id: 1}),
      makeStaff({
        staff_id: 2,
        name: 'Bina Das',
        role: 'Sub-Admin',
        role_title: 'Sub-Admin',
        person_type: 'admin',
        email: null,
      }),
      makeStaff({
        staff_id: 3,
        name: 'Chandan Roy',
        role: 'Office Assistant',
        role_title: null,
        email: 'chandan@example.com',
      }),
    ]);
    attendance = mockAttendance([
      makeAttendance({attendance_id: 1, staff_id: 1, date: TODAY, status: 'Present'}),
      makeAttendance({attendance_id: 2, staff_id: 2, date: TODAY, status: 'Absent'}),
    ]);

    const {findByTestId, getByTestId} = await renderScreen();

    await findByTestId('admin-staff-card-1');
    expect(getByTestId('admin-staff-card-2')).toBeTruthy();
    expect(getByTestId('admin-staff-card-3')).toBeTruthy();
    expect(
      within(getByTestId('admin-staff-count')).getByText('3 staff'),
    ).toBeTruthy();
    expect(getByTestId('admin-staff-current-date').props.children).toBe(
      'Wed, Dec 30, 2026',
    );

    expect(
      within(getByTestId('admin-staff-summary-total')).getAllByText('3').length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-staff-summary-present')).getAllByText('1')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-staff-summary-absent')).getAllByText('1').length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-staff-summary-not-marked')).getAllByText('1')
        .length,
    ).toBeGreaterThan(0);

    const card1 = within(getByTestId('admin-staff-card-1'));
    expect(card1.getByText('Asha Rao')).toBeTruthy();
    expect(card1.getByText('STAFF001')).toBeTruthy();
    expect(card1.getByText('Teacher')).toBeTruthy();
    expect(card1.getByText('asha@example.com')).toBeTruthy();

    const card2 = within(getByTestId('admin-staff-card-2'));
    expect(card2.getByText('Bina Das')).toBeTruthy();
    expect(card2.getByText('Sub-Admin')).toBeTruthy();
    expect(card2.getByText('— Not provided')).toBeTruthy();

    const card3 = within(getByTestId('admin-staff-card-3'));
    expect(card3.getByText('Chandan Roy')).toBeTruthy();
    expect(card3.getByText('Office Assistant')).toBeTruthy();
    expect(card3.getByText('chandan@example.com')).toBeTruthy();

    expect(
      getByTestId('admin-staff-attendance-present-1').props.accessibilityState
        .selected,
    ).toBe(true);
    expect(
      getByTestId('admin-staff-attendance-absent-2').props.accessibilityState
        .selected,
    ).toBe(true);
    // Unrecorded staff default to Present for display but stay "Not Marked"
    // in the recorded summary.
    expect(
      getByTestId('admin-staff-attendance-present-3').props.accessibilityState
        .selected,
    ).toBe(true);
    expect(attendance.getSpy).toHaveBeenCalledWith({
      date_from: TODAY,
      date_to: TODAY,
    });
  });

  it('optimistically updates quick attendance and reverts on failure', async () => {
    mockStaff([
      makeStaff({staff_id: 1}),
      makeStaff({staff_id: 2, name: 'Bina Das', email: 'bina@example.com'}),
    ]);
    attendance = mockAttendance([]);
    const pending = deferred<StaffAttendanceRecord[]>();
    attendance.markSpy.mockImplementationOnce(() => pending.promise);

    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();

    await findByTestId('admin-staff-card-1');
    expect(
      within(getByTestId('admin-staff-summary-not-marked')).getAllByText('2')
        .length,
    ).toBeGreaterThan(0);

    await fireEvent.press(getByTestId('admin-staff-attendance-absent-1'));

    // Optimistic state is applied before the server responds.
    expect(
      getByTestId('admin-staff-attendance-absent-1').props.accessibilityState
        .selected,
    ).toBe(true);
    expect(
      getByTestId('admin-staff-attendance-present-1').props.accessibilityState
        .selected,
    ).toBe(false);
    await waitFor(() => {
      expect(attendance.markSpy).toHaveBeenCalledTimes(1);
    });
    expect(attendance.markSpy).toHaveBeenCalledWith({
      date: TODAY,
      entries: [
        {
          staff_id: 1,
          status: 'Absent',
          check_in: null,
          check_out: null,
          remarks: null,
        },
      ],
    });

    const marked = makeAttendance({
      attendance_id: 5,
      staff_id: 1,
      date: TODAY,
      status: 'Absent',
    });
    attendance.rows.push(marked);
    await act(async () => {
      pending.resolve([marked]);
    });

    await waitFor(() => {
      expect(queryByTestId('admin-staff-notice')).toBeTruthy();
    });
    expect(
      within(getByTestId('admin-staff-notice')).getByText(
        'Attendance marked as Absent',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(
        within(getByTestId('admin-staff-summary-present')).getAllByText('0')
          .length,
      ).toBeGreaterThan(0);
      expect(
        within(getByTestId('admin-staff-summary-absent')).getAllByText('1')
          .length,
      ).toBeGreaterThan(0);
      expect(
        within(getByTestId('admin-staff-summary-not-marked')).getAllByText('1')
          .length,
      ).toBeGreaterThan(0);
    });

    attendance.markSpy.mockRejectedValueOnce(new Error('Save failed'));
    await fireEvent.press(getByTestId('admin-staff-attendance-absent-2'));

    await waitFor(() => {
      expect(
        within(getByTestId('admin-staff-notice')).getByText('Save failed'),
      ).toBeTruthy();
    });
    expect(
      getByTestId('admin-staff-attendance-present-2').props.accessibilityState
        .selected,
    ).toBe(true);
    expect(
      getByTestId('admin-staff-attendance-absent-2').props.accessibilityState
        .selected,
    ).toBe(false);
    expect(
      within(getByTestId('admin-staff-summary-absent')).getAllByText('1').length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-staff-summary-not-marked')).getAllByText('1')
        .length,
    ).toBeGreaterThan(0);
  });

  it('shows a day attendance fetch error banner and defaults to present', async () => {
    mockStaff([makeStaff()]);
    attendance = mockAttendance([]);
    attendance.getSpy.mockRejectedValue(new Error('Attendance unavailable'));

    const {findByTestId, getByTestId} = await renderScreen();

    await findByTestId('admin-staff-card-1');
    const banner = await findByTestId('admin-staff-attendance-error');
    expect(within(banner).getByText('Attendance unavailable')).toBeTruthy();
    expect(
      within(getByTestId('admin-staff-summary-not-marked')).getAllByText('1')
        .length,
    ).toBeGreaterThan(0);
    expect(
      getByTestId('admin-staff-attendance-present-1').props.accessibilityState
        .selected,
    ).toBe(true);
  });

  it('applies and clears search, role, attendance status and date filters', async () => {
    mockStaff([
      makeStaff({staff_id: 1, name: 'Asha Rao', role: 'Teacher'}),
      makeStaff({
        staff_id: 2,
        name: 'Zara Khan',
        role: 'Pilot',
        role_title: null,
        email: 'zara@example.com',
      }),
      makeStaff({
        staff_id: 3,
        name: 'Chandan Roy',
        role: 'Office Assistant',
        role_title: null,
        email: 'chandan@example.com',
      }),
    ]);
    attendance = mockAttendance([
      makeAttendance({attendance_id: 1, staff_id: 1, date: TODAY, status: 'Present'}),
      makeAttendance({attendance_id: 2, staff_id: 2, date: TODAY, status: 'Absent'}),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-staff-card-1');

    await fireEvent.changeText(getByTestId('admin-staff-search'), '  zara  ');
    // Draft filter values do not reshuffle the list until Apply.
    expect(getByTestId('admin-staff-card-1')).toBeTruthy();
    await fireEvent.press(getByTestId('admin-staff-apply-filters'));

    await waitFor(() => {
      expect(queryByTestId('admin-staff-card-1')).toBeNull();
    });
    expect(getByTestId('admin-staff-card-2')).toBeTruthy();
    expect(queryByTestId('admin-staff-card-3')).toBeNull();
    expect(screen.getByText('Staff Members (1)')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-staff-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-staff-card-1')).toBeTruthy();
    });
    expect(getByTestId('admin-staff-card-2')).toBeTruthy();
    expect(getByTestId('admin-staff-card-3')).toBeTruthy();

    // Role filter options include categories and custom titles for Other staff.
    await fireEvent.press(getByTestId('admin-staff-role-filter'));
    let modal = openModal(screen);
    expect(await modal.findByText('Office Assistant')).toBeTruthy();
    expect(modal.getByText('Other staff')).toBeTruthy();
    await fireEvent.press(modal.getByText('Pilot'));
    await fireEvent.press(getByTestId('admin-staff-apply-filters'));
    await waitFor(() => {
      expect(queryByTestId('admin-staff-card-1')).toBeNull();
    });
    expect(getByTestId('admin-staff-card-2')).toBeTruthy();
    expect(queryByTestId('admin-staff-card-3')).toBeNull();

    await fireEvent.press(getByTestId('admin-staff-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-staff-card-1')).toBeTruthy();
    });

    await chooseDropdown(screen, 'admin-staff-attendance-filter', 'Absent');
    expect(getByTestId('admin-staff-card-1')).toBeTruthy();
    await fireEvent.press(getByTestId('admin-staff-apply-filters'));
    await waitFor(() => {
      expect(queryByTestId('admin-staff-card-1')).toBeNull();
    });
    expect(getByTestId('admin-staff-card-2')).toBeTruthy();
    expect(queryByTestId('admin-staff-card-3')).toBeNull();

    await fireEvent.press(getByTestId('admin-staff-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-staff-card-1')).toBeTruthy();
    });

    await chooseDate(
      screen,
      'admin-staff-attendance-date-filter',
      '15 December 2026',
    );
    await fireEvent.press(getByTestId('admin-staff-apply-filters'));

    await waitFor(() => {
      expect(getByTestId('admin-staff-current-date').props.children).toBe(
        'Tue, Dec 15, 2026',
      );
    });
    expect(attendance.getSpy).toHaveBeenCalledWith({
      date_from: '2026-12-15',
      date_to: '2026-12-15',
    });
    await waitFor(() => {
      expect(
        within(getByTestId('admin-staff-summary-not-marked')).getAllByText('3')
          .length,
      ).toBeGreaterThan(0);
    });

    await fireEvent.press(getByTestId('admin-staff-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-staff-current-date').props.children).toBe(
        'Wed, Dec 30, 2026',
      );
    });
    expect(attendance.getSpy).toHaveBeenCalledWith({
      date_from: TODAY,
      date_to: TODAY,
    });
    await waitFor(() => {
      expect(
        within(getByTestId('admin-staff-summary-absent')).getAllByText('1')
          .length,
      ).toBeGreaterThan(0);
    });
  });

  it('paginates locally and changes page size', async () => {
    mockStaff(
      Array.from({length: 12}, (_, index) =>
        makeStaff({
          staff_id: index + 1,
          name: `Staff ${String(index + 1).padStart(2, '0')}`,
          email: `staff${index + 1}@example.com`,
        }),
      ),
    );

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-staff-card-1');

    expect(getByTestId('admin-staff-card-10')).toBeTruthy();
    expect(queryByTestId('admin-staff-card-11')).toBeNull();
    expect(getByTestId('admin-staff-pagination')).toBeTruthy();

    await fireEvent.press(
      within(getByTestId('admin-staff-pagination')).getByLabelText('Next page'),
    );
    await waitFor(() => {
      expect(getByTestId('admin-staff-card-11')).toBeTruthy();
    });
    expect(getByTestId('admin-staff-card-12')).toBeTruthy();
    expect(queryByTestId('admin-staff-card-1')).toBeNull();
    await waitFor(() => {
      expect(getByTestId('admin-staff-range')).toBeTruthy();
    });

    await chooseDropdown(screen, 'admin-staff-page-size', '20 per page');
    await waitFor(() => {
      expect(getByTestId('admin-staff-card-1')).toBeTruthy();
      expect(getByTestId('admin-staff-card-12')).toBeTruthy();
    });
    expect(queryByTestId('admin-staff-pagination')).toBeNull();
  });

  it('validates required and conditional fields in the add form', async () => {
    const createSpy = jest.spyOn(staffApi, 'createStaff');

    const screen = await renderScreen();
    const {findByTestId, findByText, getByTestId, queryByTestId} = screen;

    await fireEvent.press(await findByTestId('admin-staff-add'));
    expect(await findByTestId('admin-staff-form-sheet')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-staff-form-save'));
    for (const message of [
      'Full name is required',
      'Select a role',
      'Phone number is required',
      'Email ID is required',
      'Date of birth is required',
      'Select a marital status',
      'Select a gender',
      'Aadhaar number is required',
      'Present address is required',
      'Permanent address is required',
      'Emergency contact number is required',
    ]) {
      expect(await findByText(message)).toBeTruthy();
    }
    expect(createSpy).not.toHaveBeenCalled();

    await chooseDropdown(screen, 'admin-staff-role-input', 'Other staff');
    expect(getByTestId('admin-staff-custom-role-input')).toBeTruthy();
    await fireEvent.press(getByTestId('admin-staff-form-save'));
    expect(await findByText('Staff title is required')).toBeTruthy();

    await chooseDropdown(screen, 'admin-staff-role-input', 'Pilot');
    expect(queryByTestId('admin-staff-custom-role-input')).toBeNull();
    expect(getByTestId('admin-staff-driving-license-input')).toBeTruthy();
    await fireEvent.press(getByTestId('admin-staff-form-save'));
    expect(await findByText('Driving license number is required')).toBeTruthy();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('creates a staff member with a trimmed full payload and refreshes caches', async () => {
    const created = makeStaff({
      staff_id: 9,
      name: 'Aanya Sen',
      role: 'Admin Assistant',
    });
    const createSpy = jest
      .spyOn(staffApi, 'createStaff')
      .mockResolvedValue(created);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await fireEvent.press(await findByTestId('admin-staff-add'));
    await findByTestId('admin-staff-form-sheet');

    await fillValidStaffForm(screen, {
      name: '  Aanya Sen  ',
      role: 'Other staff',
      customRoleTitle: '  Admin Assistant  ',
      email: ' aanya@example.com ',
      joiningLabel: '10 December 2026',
    });

    const invalidateSpy = jest.spyOn(screen.queryClient, 'invalidateQueries');
    await fireEvent.press(getByTestId('admin-staff-form-save'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy).toHaveBeenCalledWith({
      name: 'Aanya Sen',
      role: 'Admin Assistant',
      phone: '9876543210',
      email: 'aanya@example.com',
      date_of_birth: '2026-12-01',
      date_of_joining: '2026-12-10',
      marital_status: 'Single',
      gender: 'Female',
      present_address: '12 Main Road',
      permanent_address: '34 Park Street',
      aadhaar_card: '123456789012',
      emergency_number: '9123456789',
      driving_license: null,
    });
    await waitFor(() => {
      expect(queryByTestId('admin-staff-form-sheet')).toBeNull();
    });
    const notice = await findByTestId('admin-staff-notice');
    expect(within(notice).getByText('Aanya Sen added')).toBeTruthy();
    expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['staff']});
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['attendance', 'staff-list'],
    });
  });

  it('shows create API failures inline in the add form', async () => {
    jest
      .spyOn(staffApi, 'createStaff')
      .mockRejectedValue(new Error('Email already exists'));

    const screen = await renderScreen();
    await fireEvent.press(await screen.findByTestId('admin-staff-add'));
    await screen.findByTestId('admin-staff-form-sheet');
    await fillValidStaffForm(screen);
    await fireEvent.press(screen.getByTestId('admin-staff-form-save'));

    const banner = await screen.findByTestId('admin-staff-form-error');
    expect(within(banner).getByText('Email already exists')).toBeTruthy();
    expect(screen.getByTestId('admin-staff-form-sheet')).toBeTruthy();
  });

  it('confirms before discarding a dirty add form', async () => {
    const createSpy = jest.spyOn(staffApi, 'createStaff');
    const screen = await renderScreen();
    const {findByTestId, getByTestId, getByLabelText, queryByTestId} = screen;

    await fireEvent.press(await findByTestId('admin-staff-add'));
    await findByTestId('admin-staff-form-sheet');
    await fireEvent.changeText(
      getByTestId('admin-staff-name-input'),
      'Aanya Sen',
    );

    await fireEvent.press(getByLabelText('Close'));
    const dialog = await findByTestId('admin-staff-discard-dialog');
    expect(
      within(dialog).getByText('Discard this new staff member?'),
    ).toBeTruthy();
    await fireEvent.press(within(dialog).getByText('Keep editing'));
    await waitFor(() => {
      expect(queryByTestId('admin-staff-discard-dialog')).toBeNull();
    });
    expect(getByTestId('admin-staff-form-sheet')).toBeTruthy();

    await fireEvent.press(getByLabelText('Close'));
    await fireEvent.press(
      within(await findByTestId('admin-staff-discard-dialog')).getByText(
        'Discard',
      ),
    );
    await waitFor(() => {
      expect(queryByTestId('admin-staff-form-sheet')).toBeNull();
    });
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('blocks dismissing the form while a create is pending', async () => {
    const pending = deferred<StaffRead>();
    const createSpy = jest
      .spyOn(staffApi, 'createStaff')
      .mockReturnValue(pending.promise);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, getByLabelText, queryByTestId} = screen;
    await fireEvent.press(await findByTestId('admin-staff-add'));
    await findByTestId('admin-staff-form-sheet');
    await fillValidStaffForm(screen);
    await fireEvent.press(getByTestId('admin-staff-form-save'));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalled();
    });

    await fireEvent.press(getByLabelText('Close'));
    expect(getByTestId('admin-staff-form-sheet')).toBeTruthy();
    expect(queryByTestId('admin-staff-discard-dialog')).toBeNull();

    await act(async () => {
      pending.resolve(makeStaff({staff_id: 9, name: 'Aanya Sen'}));
    });
    await waitFor(() => {
      expect(queryByTestId('admin-staff-form-sheet')).toBeNull();
    });
    expect(await findByTestId('admin-staff-notice')).toBeTruthy();
  });

  it('edits a staff member with the full payload', async () => {
    const staff = makeStaff();
    mockStaff([staff]);
    const updateSpy = jest
      .spyOn(staffApi, 'updateStaff')
      .mockResolvedValue({...staff, name: 'Asha K Rao'});

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-staff-card-1');
    await fireEvent.press(getByTestId('admin-staff-edit-1'));

    const sheet = within(await findByTestId('admin-staff-form-sheet'));
    expect(sheet.getByDisplayValue('Asha Rao')).toBeTruthy();
    expect(sheet.getByDisplayValue('asha@example.com')).toBeTruthy();
    expect(sheet.getByDisplayValue('123456789012')).toBeTruthy();
    expect(sheet.getByDisplayValue('12 Main Road')).toBeTruthy();
    expect(sheet.getByDisplayValue('9123456789')).toBeTruthy();
    expect(sheet.getByText('Teacher')).toBeTruthy();
    expect(sheet.getByText('Single')).toBeTruthy();
    expect(
      getByTestId('admin-staff-form-save').props.accessibilityState.disabled,
    ).toBe(true);

    await fireEvent.changeText(
      getByTestId('admin-staff-name-input'),
      'Asha K Rao',
    );
    expect(
      getByTestId('admin-staff-form-save').props.accessibilityState.disabled,
    ).toBe(false);
    await fireEvent.press(getByTestId('admin-staff-form-save'));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(updateSpy).toHaveBeenCalledWith(1, {
      name: 'Asha K Rao',
      role: 'Teacher',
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
    });
    await waitFor(() => {
      expect(queryByTestId('admin-staff-form-sheet')).toBeNull();
    });
    const notice = await findByTestId('admin-staff-notice');
    expect(within(notice).getByText('Asha K Rao updated')).toBeTruthy();
  });

  it('opens edit from the details sheet and confirms discarding changes', async () => {
    mockStaff([makeStaff()]);
    const updateSpy = jest.spyOn(staffApi, 'updateStaff');

    const screen = await renderScreen();
    const {findByTestId, getByTestId, getByLabelText, queryByTestId} = screen;
    await findByTestId('admin-staff-card-1');

    await fireEvent.press(getByTestId('admin-staff-view-1'));
    await findByTestId('admin-staff-details-sheet');
    await fireEvent.press(getByTestId('admin-staff-details-edit'));

    await waitFor(() => {
      expect(queryByTestId('admin-staff-details-sheet')).toBeNull();
    });
    await findByTestId('admin-staff-form-sheet');
    await fireEvent.changeText(
      getByTestId('admin-staff-name-input'),
      'Changed Name',
    );
    await fireEvent.press(getByLabelText('Close'));
    const dialog = within(await findByTestId('admin-staff-discard-dialog'));
    expect(dialog.getByText('Discard unsaved changes?')).toBeTruthy();
    await fireEvent.press(dialog.getByText('Discard changes'));
    await waitFor(() => {
      expect(queryByTestId('admin-staff-form-sheet')).toBeNull();
    });
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('shows profile, attendance history and documents in the details sheet', async () => {
    const historyDeferred = deferred<StaffAttendanceRecord[]>();
    const staff = makeStaff({
      staff_id: 1,
      role: 'Pilot',
      person_type: 'pilot',
      marital_status: null,
      driving_license: 'DL-77',
    });
    mockStaff([staff]);
    attendance = mockAttendance([
      makeAttendance({attendance_id: 1, staff_id: 1, date: TODAY, status: 'Present'}),
      makeAttendance({attendance_id: 2, staff_id: 1, date: '2026-12-29', status: 'Present'}),
      makeAttendance({attendance_id: 3, staff_id: 1, date: '2026-12-28', status: 'Absent'}),
    ]);
    const defaultImpl = attendance.getSpy.getMockImplementation()!;
    attendance.getSpy.mockImplementation(params => {
      if (params.date_from !== params.date_to) {
        return historyDeferred.promise;
      }
      return defaultImpl(params);
    });

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-staff-card-1');

    await fireEvent.press(getByTestId('admin-staff-view-1'));
    const details = await findByTestId('admin-staff-details-sheet');
    expect(within(details).getByTestId('admin-staff-details-loading')).toBeTruthy();
    expect(attendance.getSpy).toHaveBeenCalledWith({
      date_from: '2026-12-01',
      date_to: TODAY,
    });

    historyDeferred.resolve(
      attendance.rows.filter(row => row.date < TODAY),
    );
    await waitFor(() => {
      expect(within(details).queryByTestId('admin-staff-details-loading')).toBeNull();
    });
    const sheet = within(details);
    expect(sheet.getAllByText('Asha Rao').length).toBeGreaterThan(0);
    expect(sheet.getAllByText('STAFF001').length).toBeGreaterThan(0);
    expect(sheet.getAllByText('Pilot').length).toBeGreaterThan(0);
    expect(sheet.getAllByText('Active').length).toBeGreaterThan(0);
    expect(sheet.getByText('Personal Information')).toBeTruthy();
    expect(sheet.getByText('15 Aug 1990')).toBeTruthy();
    expect(sheet.getByText('Not provided')).toBeTruthy();
    expect(sheet.getByText('Employment Information')).toBeTruthy();
    expect(sheet.getByText('01 Jun 2021')).toBeTruthy();
    expect(sheet.getByText('DL-77')).toBeTruthy();
    expect(sheet.getByText('Contact Information')).toBeTruthy();
    expect(sheet.getByText('9876543210')).toBeTruthy();
    expect(sheet.getByText('asha@example.com')).toBeTruthy();
    expect(sheet.getByText('Address Information')).toBeTruthy();
    expect(sheet.getByText('12 Main Road')).toBeTruthy();
    expect(sheet.getByText('34 Park Street')).toBeTruthy();
    expect(sheet.getByText('Emergency Contact')).toBeTruthy();
    expect(sheet.getByText('9123456789')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-staff-details-tab-attendance'));
    expect(sheet.getByText('Current Status')).toBeTruthy();
    expect(sheet.getByText('Wed, Dec 30, 2026')).toBeTruthy();
    expect(
      within(getByTestId('admin-staff-attendance-stat-present')).getByText('1'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-staff-attendance-stat-absent')).getByText('1'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-staff-attendance-stat-recorded')).getByText('2'),
    ).toBeTruthy();
    expect(sheet.getByText('Last 30 Days')).toBeTruthy();
    expect(sheet.getByText('Tue, Dec 29, 2026')).toBeTruthy();
    expect(sheet.getByText('Mon, Dec 28, 2026')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-staff-details-tab-documents'));
    expect(getByTestId('admin-staff-documents-empty')).toBeTruthy();
    expect(sheet.getByText('No documents on file')).toBeTruthy();
  });

  it('marks attendance from the details sheet and refreshes history stats', async () => {
    mockStaff([makeStaff({staff_id: 1})]);
    attendance = mockAttendance([
      makeAttendance({
        attendance_id: 1,
        staff_id: 1,
        date: '2026-12-29',
        status: 'Present',
      }),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-staff-card-1');
    await fireEvent.press(getByTestId('admin-staff-view-1'));
    await findByTestId('admin-staff-details-sheet');
    await waitFor(() => {
      expect(screen.queryByTestId('admin-staff-details-loading')).toBeNull();
    });

    await fireEvent.press(getByTestId('admin-staff-details-tab-attendance'));
    expect(
      within(getByTestId('admin-staff-attendance-stat-present')).getByText('1'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-staff-attendance-stat-absent')).getByText('0'),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-staff-details-mark-absent'));

    await waitFor(() => {
      expect(attendance.markSpy).toHaveBeenCalledWith({
        date: TODAY,
        entries: [
          {
            staff_id: 1,
            status: 'Absent',
            check_in: null,
            check_out: null,
            remarks: null,
          },
        ],
      });
    });
    await waitFor(() => {
      expect(
        within(getByTestId('admin-staff-attendance-stat-absent')).getByText('1'),
      ).toBeTruthy();
      expect(
        within(getByTestId('admin-staff-attendance-stat-recorded')).getByText(
          '2',
        ),
      ).toBeTruthy();
    });
    const notice = await findByTestId('admin-staff-notice');
    expect(
      within(notice).getByText('Attendance marked as Absent'),
    ).toBeTruthy();
    expect(
      getByTestId('admin-staff-attendance-absent-1').props.accessibilityState
        .selected,
    ).toBe(true);
  });

  it('shows history errors inside the details sheet', async () => {
    mockStaff([makeStaff()]);
    attendance = mockAttendance([]);
    const defaultImpl = attendance.getSpy.getMockImplementation()!;
    attendance.getSpy.mockImplementation(params => {
      if (params.date_from !== params.date_to) {
        return Promise.reject(new Error('History unavailable'));
      }
      return defaultImpl(params);
    });

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-staff-card-1');
    await fireEvent.press(getByTestId('admin-staff-view-1'));
    const details = within(await findByTestId('admin-staff-details-sheet'));
    const banner = await findByTestId('admin-staff-details-history-error');
    expect(within(banner).getByText('History unavailable')).toBeTruthy();
    expect(details.getByText('Personal Information')).toBeTruthy();
  });

  it('removes a staff member after confirmation and surfaces failures', async () => {
    mockStaff([makeStaff()]);
    const deleteSpy = jest
      .spyOn(staffApi, 'deleteStaff')
      .mockRejectedValueOnce(new Error('Cannot remove staff'))
      .mockResolvedValueOnce(undefined);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-staff-card-1');

    await fireEvent.press(getByTestId('admin-staff-remove-1'));
    let dialog = within(await findByTestId('admin-staff-remove-dialog'));
    expect(dialog.getByText('Remove staff member')).toBeTruthy();
    await fireEvent.press(dialog.getByText('Cancel'));
    await waitFor(() => {
      expect(queryByTestId('admin-staff-remove-dialog')).toBeNull();
    });
    expect(deleteSpy).not.toHaveBeenCalled();

    await fireEvent.press(getByTestId('admin-staff-remove-1'));
    dialog = within(await findByTestId('admin-staff-remove-dialog'));
    await fireEvent.press(dialog.getByText('Remove'));

    expect(await findByTestId('admin-staff-remove-error')).toBeTruthy();
    expect(screen.getByText('Cannot remove staff')).toBeTruthy();
    expect(getByTestId('admin-staff-remove-dialog')).toBeTruthy();

    await fireEvent.press(
      within(getByTestId('admin-staff-remove-dialog')).getByText('Remove'),
    );
    await waitFor(() => {
      expect(queryByTestId('admin-staff-remove-dialog')).toBeNull();
    });
    expect(deleteSpy).toHaveBeenCalledWith(1);
    const notice = await findByTestId('admin-staff-notice');
    expect(within(notice).getByText('Staff removed')).toBeTruthy();
  });

  it('disables Mark All Present when nobody is absent or unmarked', async () => {
    mockStaff([
      makeStaff({staff_id: 1}),
      makeStaff({staff_id: 2, name: 'Bina Das', email: 'bina@example.com'}),
    ]);
    attendance = mockAttendance([
      makeAttendance({attendance_id: 1, staff_id: 1, date: TODAY, status: 'Present'}),
      makeAttendance({attendance_id: 2, staff_id: 2, date: TODAY, status: 'Present'}),
    ]);

    const screen = await renderScreen();
    await screen.findByTestId('admin-staff-card-1');

    expect(
      screen.getByTestId('admin-staff-mark-all').props.accessibilityState
        .disabled,
    ).toBe(true);
    await fireEvent.press(screen.getByTestId('admin-staff-mark-all'));
    expect(screen.queryByTestId('admin-staff-mark-all-dialog')).toBeNull();
  });

  it('marks all staff present after confirmation and surfaces errors', async () => {
    mockStaff([
      makeStaff({staff_id: 1}),
      makeStaff({staff_id: 2, name: 'Bina Das', email: 'bina@example.com'}),
    ]);
    attendance = mockAttendance([
      makeAttendance({attendance_id: 1, staff_id: 1, date: TODAY, status: 'Present'}),
      makeAttendance({attendance_id: 2, staff_id: 2, date: TODAY, status: 'Absent'}),
    ]);
    attendance.markSpy.mockRejectedValueOnce(new Error('Bulk save failed'));

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-staff-card-1');

    expect(
      getByTestId('admin-staff-mark-all').props.accessibilityState.disabled,
    ).toBe(false);
    await fireEvent.press(getByTestId('admin-staff-mark-all'));
    const dialog = within(await findByTestId('admin-staff-mark-all-dialog'));
    expect(dialog.getByText('Mark all present')).toBeTruthy();
    expect(
      dialog.getByText(
        'Mark all 2 staff members as Present for Wed, Dec 30, 2026? This cannot be undone.',
      ),
    ).toBeTruthy();
    await fireEvent.press(dialog.getByText('Mark All Present'));

    expect(await findByTestId('admin-staff-mark-all-error')).toBeTruthy();
    expect(screen.getByText('Bulk save failed')).toBeTruthy();
    expect(getByTestId('admin-staff-mark-all-dialog')).toBeTruthy();

    await fireEvent.press(
      within(getByTestId('admin-staff-mark-all-dialog')).getByText(
        'Mark All Present',
      ),
    );
    await waitFor(() => {
      expect(queryByTestId('admin-staff-mark-all-dialog')).toBeNull();
    });
    expect(attendance.markSpy).toHaveBeenCalledTimes(2);
    expect(attendance.markSpy).toHaveBeenLastCalledWith({
      date: TODAY,
      entries: [
        {
          staff_id: 1,
          status: 'Present',
          check_in: null,
          check_out: null,
          remarks: null,
        },
        {
          staff_id: 2,
          status: 'Present',
          check_in: null,
          check_out: null,
          remarks: null,
        },
      ],
    });
    const notice = await findByTestId('admin-staff-notice');
    expect(
      within(notice).getByText('Attendance saved — 2 marked present'),
    ).toBeTruthy();
    await waitFor(() => {
      expect(
        within(getByTestId('admin-staff-summary-present')).getAllByText('2')
          .length,
      ).toBeGreaterThan(0);
      expect(
        within(getByTestId('admin-staff-summary-absent')).getAllByText('0')
          .length,
      ).toBeGreaterThan(0);
      expect(
        within(getByTestId('admin-staff-summary-not-marked')).getAllByText('0')
          .length,
      ).toBeGreaterThan(0);
    });
  });

  it('hides edit and remove for Sub-Admin rows from sub-admin actors', async () => {
    useAuthStore.setState({
      status: 'authenticated',
      user: makeUser('subadmin'),
      meStatus: 'success',
    });
    mockStaff([
      makeStaff({staff_id: 1, name: 'Asha Rao', role: 'Teacher'}),
      makeStaff({
        staff_id: 2,
        name: 'Bina Das',
        role: 'Sub-Admin',
        role_title: 'Sub-Admin',
        person_type: 'admin',
        email: 'bina@example.com',
      }),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-staff-card-1');

    expect(getByTestId('admin-staff-edit-1')).toBeTruthy();
    expect(getByTestId('admin-staff-remove-1')).toBeTruthy();
    expect(getByTestId('admin-staff-view-2')).toBeTruthy();
    expect(queryByTestId('admin-staff-edit-2')).toBeNull();
    expect(queryByTestId('admin-staff-remove-2')).toBeNull();

    await fireEvent.press(getByTestId('admin-staff-view-2'));
    await findByTestId('admin-staff-details-sheet');
    expect(queryByTestId('admin-staff-details-edit')).toBeNull();
    await waitFor(() => {
      expect(queryByTestId('admin-staff-details-loading')).toBeNull();
    });
    await fireEvent.press(getByTestId('admin-staff-details-tab-attendance'));
    expect(getByTestId('admin-staff-details-mark-present')).toBeTruthy();
    expect(getByTestId('admin-staff-details-mark-absent')).toBeTruthy();
    await fireEvent.press(getByTestId('admin-staff-details-close'));
    await waitFor(() => {
      expect(queryByTestId('admin-staff-details-sheet')).toBeNull();
    });

    await fireEvent.press(getByTestId('admin-staff-add'));
    await findByTestId('admin-staff-form-sheet');
    await fireEvent.press(getByTestId('admin-staff-role-input'));
    const modal = openModal(screen);
    expect(await modal.findByText('Teacher')).toBeTruthy();
    expect(modal.queryByText('Sub-Admin')).toBeNull();
    await fireEvent.press(modal.getByText('Teacher'));
    await fireEvent.press(getByTestId('admin-staff-form-cancel'));
    await waitFor(() => {
      expect(queryByTestId('admin-staff-form-sheet')).toBeNull();
    });
  });

  it('allows admins to manage Sub-Admin rows and assign the Sub-Admin role', async () => {
    mockStaff([
      makeStaff({
        staff_id: 2,
        name: 'Bina Das',
        role: 'Sub-Admin',
        role_title: 'Sub-Admin',
        person_type: 'admin',
        email: 'bina@example.com',
      }),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-staff-card-2');

    expect(getByTestId('admin-staff-edit-2')).toBeTruthy();
    expect(getByTestId('admin-staff-remove-2')).toBeTruthy();
    await fireEvent.press(getByTestId('admin-staff-view-2'));
    await findByTestId('admin-staff-details-sheet');
    expect(getByTestId('admin-staff-details-edit')).toBeTruthy();
    await fireEvent.press(getByTestId('admin-staff-details-edit'));
    await findByTestId('admin-staff-form-sheet');
    expect(
      within(getByTestId('admin-staff-form-sheet')).getByText('Sub-Admin'),
    ).toBeTruthy();
    await fireEvent.press(getByTestId('admin-staff-form-cancel'));
    await waitFor(() => {
      expect(screen.queryByTestId('admin-staff-form-sheet')).toBeNull();
    });

    await fireEvent.press(getByTestId('admin-staff-add'));
    await findByTestId('admin-staff-form-sheet');
    await fireEvent.press(getByTestId('admin-staff-role-input'));
    const modal = openModal(screen);
    expect(await modal.findByText('Sub-Admin')).toBeTruthy();
  });

  it('filters unrecorded staff as Not Marked and searches by STAFF### id', async () => {
    mockStaff([
      makeStaff({staff_id: 1, name: 'Asha Rao', role: 'Teacher'}),
      makeStaff({
        staff_id: 2,
        name: 'Bina Das',
        email: 'bina@example.com',
      }),
    ]);
    attendance = mockAttendance([
      makeAttendance({attendance_id: 1, staff_id: 1, date: TODAY, status: 'Present'}),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-staff-card-1');

    await fireEvent.changeText(getByTestId('admin-staff-search'), 'STAFF002');
    await fireEvent.press(getByTestId('admin-staff-apply-filters'));
    await waitFor(() => {
      expect(queryByTestId('admin-staff-card-1')).toBeNull();
    });
    expect(getByTestId('admin-staff-card-2')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-staff-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-staff-card-1')).toBeTruthy();
    });
    await chooseDropdown(screen, 'admin-staff-attendance-filter', 'Not Marked');
    await fireEvent.press(getByTestId('admin-staff-apply-filters'));
    await waitFor(() => {
      expect(queryByTestId('admin-staff-card-1')).toBeNull();
    });
    expect(getByTestId('admin-staff-card-2')).toBeTruthy();
  });

  it('keeps the newly applied date status when a stale row save fails', async () => {
    mockStaff([makeStaff({staff_id: 1})]);
    attendance = mockAttendance([
      makeAttendance({
        attendance_id: 1,
        staff_id: 1,
        date: '2026-12-29',
        status: 'Present',
      }),
      makeAttendance({
        attendance_id: 2,
        staff_id: 1,
        date: TODAY,
        status: 'Absent',
      }),
    ]);
    const pending = deferred<StaffAttendanceRecord[]>();
    attendance.markSpy.mockImplementationOnce(() => pending.promise);

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-staff-card-1');

    await chooseDate(
      screen,
      'admin-staff-attendance-date-filter',
      '29 December 2026',
    );
    await fireEvent.press(getByTestId('admin-staff-apply-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-staff-current-date').props.children).toBe(
        'Tue, Dec 29, 2026',
      );
      expect(
        getByTestId('admin-staff-attendance-present-1').props.accessibilityState
          .selected,
      ).toBe(true);
    });

    await fireEvent.press(getByTestId('admin-staff-attendance-absent-1'));
    await waitFor(() => {
      expect(attendance.markSpy).toHaveBeenCalledTimes(1);
    });
    expect(
      getByTestId('admin-staff-attendance-absent-1').props.accessibilityState
        .selected,
    ).toBe(true);

    await chooseDate(
      screen,
      'admin-staff-attendance-date-filter',
      '30 December 2026',
    );
    await fireEvent.press(getByTestId('admin-staff-apply-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-staff-current-date').props.children).toBe(
        'Wed, Dec 30, 2026',
      );
      expect(
        getByTestId('admin-staff-attendance-absent-1').props.accessibilityState
          .selected,
      ).toBe(true);
    });
    expect(
      within(getByTestId('admin-staff-summary-absent')).getAllByText('1').length,
    ).toBeGreaterThan(0);

    await act(async () => {
      pending.reject(new Error('Save failed'));
    });
    await waitFor(() => {
      expect(attendance.markSpy).toHaveBeenCalledTimes(1);
    });
    expect(
      getByTestId('admin-staff-attendance-absent-1').props.accessibilityState
        .selected,
    ).toBe(true);
    expect(
      getByTestId('admin-staff-attendance-present-1').props.accessibilityState
        .selected,
    ).toBe(false);
    expect(
      within(getByTestId('admin-staff-summary-absent')).getAllByText('1').length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-staff-summary-not-marked')).getAllByText('0')
        .length,
    ).toBeGreaterThan(0);
  });

  it('excludes removed staff from the attendance summary', async () => {
    const staffRows = [
      makeStaff({staff_id: 1, name: 'Asha Rao', role: 'Teacher'}),
      makeStaff({
        staff_id: 2,
        name: 'Bina Das',
        email: 'bina@example.com',
      }),
    ];
    jest
      .spyOn(staffApi, 'listStaff')
      .mockImplementation(async () => [...staffRows]);
    jest.spyOn(staffApi, 'deleteStaff').mockImplementation(async staffId => {
      const index = staffRows.findIndex(row => row.staff_id === staffId);
      if (index >= 0) staffRows.splice(index, 1);
    });
    attendance = mockAttendance([
      makeAttendance({attendance_id: 1, staff_id: 1, date: TODAY, status: 'Present'}),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-staff-card-1');

    await fireEvent.press(getByTestId('admin-staff-remove-1'));
    const dialog = within(await findByTestId('admin-staff-remove-dialog'));
    await fireEvent.press(dialog.getByText('Remove'));

    await waitFor(() => {
      expect(queryByTestId('admin-staff-card-1')).toBeNull();
    });
    expect(getByTestId('admin-staff-card-2')).toBeTruthy();
    expect(
      within(getByTestId('admin-staff-summary-total')).getAllByText('1').length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-staff-summary-present')).getAllByText('0').length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-staff-summary-not-marked')).getAllByText('1')
        .length,
    ).toBeGreaterThan(0);
    expect(
      getByTestId('admin-staff-mark-all').props.accessibilityState.disabled,
    ).toBe(false);
  });

  it('preserves a stored custom title when editing another field', async () => {
    const staff = makeStaff({
      staff_id: 1,
      name: 'Asha Rao',
      role: 'Senior Teacher',
      role_title: null,
    });
    mockStaff([staff]);
    const updateSpy = jest
      .spyOn(staffApi, 'updateStaff')
      .mockResolvedValue({...staff, phone: '9876543211'});

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-staff-card-1');
    await fireEvent.press(getByTestId('admin-staff-edit-1'));
    const sheet = within(await findByTestId('admin-staff-form-sheet'));
    expect(sheet.getByDisplayValue('Senior Teacher')).toBeTruthy();
    expect(sheet.getByText('Other staff')).toBeTruthy();
    expect(
      getByTestId('admin-staff-form-save').props.accessibilityState.disabled,
    ).toBe(true);

    await fireEvent.changeText(
      getByTestId('admin-staff-phone-input'),
      '9876543211',
    );
    await fireEvent.press(getByTestId('admin-staff-form-save'));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(updateSpy).toHaveBeenCalledWith(1, {
      name: 'Asha Rao',
      role: 'Senior Teacher',
      phone: '9876543211',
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
    });
    await waitFor(() => {
      expect(queryByTestId('admin-staff-form-sheet')).toBeNull();
    });
  });
});
