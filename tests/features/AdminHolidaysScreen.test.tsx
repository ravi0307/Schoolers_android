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
import * as api from '@/features/academics/api';
import {AdminHolidaysScreen} from '@/features/academics/screens/AdminHolidaysScreen';
import {
  resetSessionModuleForTests,
  setSessionTokens,
} from '@/core/auth/session';
import type {
  AcademicYear,
  Holiday,
  HolidayConflicts,
} from '@/features/academics/types';

function makeHoliday(overrides: Partial<Holiday> = {}): Holiday {
  return {
    holiday_id: Math.floor(Math.random() * 1000),
    school_id: 1,
    occasion: 'Winter Break',
    holiday_date: '2026-12-24',
    category: 'vacation',
    description: null,
    ...overrides,
  };
}

function makeYear(active: boolean = true): AcademicYear {
  return {
    year_id: 1,
    school_id: 1,
    name: '2026-2027',
    start_date: '2026-04-01',
    end_date: '2027-03-31',
    is_active: active,
    is_founding: false,
  };
}

function makeConflicts(
  overrides: Partial<HolidayConflicts> = {},
): HolidayConflicts {
  return {
    start_date: '2026-12-24',
    end_date: '2026-12-25',
    holidays: [],
    academic_events: [],
    examination_sessions: [],
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(res => {
    resolve = res;
  });
  return {promise, resolve};
}

async function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <AdminHolidaysScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

const clients: QueryClient[] = [];

describe('AdminHolidaysScreen', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    resetSessionModuleForTests();
    clients.splice(0).forEach(client => client.clear());
  });

  it('shows loading state while fetching holidays', async () => {
    jest.spyOn(api, 'listHolidays').mockImplementation(() => new Promise(() => {}));
    jest.spyOn(api, 'listAcademicYears').mockImplementation(() => new Promise(() => {}));
    const {getByTestId} = await renderScreen();
    expect(getByTestId('admin-holidays-loading')).toBeTruthy();
  });

  it('shows error state when holidays fail to load', async () => {
    jest.spyOn(api, 'listHolidays').mockRejectedValue(new Error('Network error'));
    jest.spyOn(api, 'listAcademicYears').mockResolvedValue([makeYear()]);
    const {findByTestId} = await renderScreen();
    const error = await findByTestId('admin-holidays-error');
    expect(error).toBeTruthy();
    expect(within(error).getByText('Could not load holidays')).toBeTruthy();
  });

  it('renders the holiday list while academic years are still loading', async () => {
    const holiday = makeHoliday({holiday_id: 10});
    jest.spyOn(api, 'listHolidays').mockResolvedValue([holiday]);
    jest
      .spyOn(api, 'listAcademicYears')
      .mockImplementation(() => new Promise(() => {}));

    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();
    expect(await findByTestId('admin-holidays-group-10')).toBeTruthy();
    expect(queryByTestId('admin-holidays-loading')).toBeNull();
    expect(getByTestId('admin-holidays-years-loading')).toBeTruthy();
  });

  it('renders empty state when no holidays exist', async () => {
    jest.spyOn(api, 'listHolidays').mockResolvedValue([]);
    jest.spyOn(api, 'listAcademicYears').mockResolvedValue([makeYear()]);
    const {findByTestId} = await renderScreen();
    const empty = await findByTestId('admin-holidays-empty');
    expect(empty).toBeTruthy();
  });

  it('displays holiday groups and allows navigation to edit sheet', async () => {
    const holiday = makeHoliday({holiday_id: 10, occasion: 'Winter Break', holiday_date: '2026-12-24'});
    const holiday2 = makeHoliday({holiday_id: 11, occasion: 'Winter Break', holiday_date: '2026-12-25'});
    jest.spyOn(api, 'listHolidays').mockResolvedValue([holiday, holiday2]);
    jest.spyOn(api, 'listAcademicYears').mockResolvedValue([makeYear()]);
    const {findByTestId, getByTestId} = await renderScreen();
    const group = await findByTestId('admin-holidays-group-10');
    expect(group).toBeTruthy();
    await fireEvent.press(getByTestId('admin-holidays-edit-10'));
    await expect(findByTestId('admin-holidays-form-sheet')).resolves.toBeTruthy();
  });

  it('allows navigating to the form sheet from add button', async () => {
    jest.spyOn(api, 'listHolidays').mockResolvedValue([]);
    jest.spyOn(api, 'listAcademicYears').mockResolvedValue([makeYear()]);
    const {findByTestId} = await renderScreen();
    await fireEvent.press(await findByTestId('admin-holidays-add'));
    await expect(findByTestId('admin-holidays-form-sheet')).resolves.toBeTruthy();
  });

  it('submits the checked payload snapshot when confirming conflicts', async () => {
    jest.spyOn(api, 'listHolidays').mockResolvedValue([]);
    jest.spyOn(api, 'listAcademicYears').mockResolvedValue([makeYear()]);
    const conflicts = deferred<HolidayConflicts>();
    const conflictsSpy = jest
      .spyOn(api, 'holidayConflicts')
      .mockReturnValue(conflicts.promise);
    const createSpy = jest.spyOn(api, 'createHoliday').mockResolvedValue([]);

    const {findByTestId, getByTestId} = await renderScreen();
    await fireEvent.press(await findByTestId('admin-holidays-add'));
    await fireEvent.changeText(
      getByTestId('admin-holidays-occasion-input'),
      'Winter Break',
    );
    await fireEvent.changeText(
      getByTestId('admin-holidays-start-input'),
      '2026-12-24',
    );
    await fireEvent.changeText(
      getByTestId('admin-holidays-end-input'),
      '2026-12-25',
    );
    await fireEvent.press(getByTestId('admin-holidays-form-save'));

    await waitFor(() => {
      expect(conflictsSpy).toHaveBeenCalledWith({
        start_date: '2026-12-24',
        end_date: '2026-12-25',
        exclude_holiday_id: undefined,
      });
    });

    // Edit the dates while the conflict lookup is still in flight.
    await fireEvent.changeText(
      getByTestId('admin-holidays-start-input'),
      '2027-01-10',
    );
    await fireEvent.changeText(
      getByTestId('admin-holidays-end-input'),
      '2027-01-12',
    );

    await act(async () => {
      conflicts.resolve(
        makeConflicts({
          holidays: [
            {
              holiday_id: 99,
              occasion: 'Existing',
              start_date: '2026-12-24',
              end_date: '2026-12-25',
              category: null,
            },
          ],
        }),
      );
    });

    const dialog = await findByTestId('admin-holidays-conflict-confirm');
    await fireEvent.press(within(dialog).getByText('Save anyway'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        occasion: 'Winter Break',
        holiday_date: '2026-12-24',
        end_date: '2026-12-25',
        category: 'other',
        description: undefined,
      });
    });
  });

  it('ignores a conflict lookup result after the form is canceled', async () => {
    jest.spyOn(api, 'listHolidays').mockResolvedValue([]);
    jest.spyOn(api, 'listAcademicYears').mockResolvedValue([makeYear()]);
    const conflicts = deferred<HolidayConflicts>();
    const conflictsSpy = jest
      .spyOn(api, 'holidayConflicts')
      .mockReturnValue(conflicts.promise);
    const createSpy = jest.spyOn(api, 'createHoliday').mockResolvedValue([]);

    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();
    await fireEvent.press(await findByTestId('admin-holidays-add'));
    await fireEvent.changeText(
      getByTestId('admin-holidays-occasion-input'),
      'Winter Break',
    );
    await fireEvent.changeText(
      getByTestId('admin-holidays-start-input'),
      '2026-12-24',
    );
    await fireEvent.press(getByTestId('admin-holidays-form-save'));
    await waitFor(() => {
      expect(conflictsSpy).toHaveBeenCalled();
    });

    const sheet = within(getByTestId('admin-holidays-form-sheet'));
    await fireEvent.press(sheet.getByText('Cancel'));
    await waitFor(() => {
      expect(queryByTestId('admin-holidays-form-sheet')).toBeNull();
    });

    await act(async () => {
      conflicts.resolve(makeConflicts());
      await Promise.resolve();
    });
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('does not write when the session changes during the conflict lookup', async () => {
    jest.spyOn(api, 'listHolidays').mockResolvedValue([]);
    jest.spyOn(api, 'listAcademicYears').mockResolvedValue([makeYear()]);
    const conflicts = deferred<HolidayConflicts>();
    const conflictsSpy = jest
      .spyOn(api, 'holidayConflicts')
      .mockReturnValue(conflicts.promise);
    const createSpy = jest.spyOn(api, 'createHoliday').mockResolvedValue([]);

    const {findByTestId, getByTestId} = await renderScreen();
    await fireEvent.press(await findByTestId('admin-holidays-add'));
    await fireEvent.changeText(
      getByTestId('admin-holidays-occasion-input'),
      'Winter Break',
    );
    await fireEvent.changeText(
      getByTestId('admin-holidays-start-input'),
      '2026-12-24',
    );
    await fireEvent.press(getByTestId('admin-holidays-form-save'));
    await waitFor(() => {
      expect(conflictsSpy).toHaveBeenCalled();
    });

    await act(async () => {
      await setSessionTokens({accessToken: 'next-user', refreshToken: 'next'});
      conflicts.resolve(makeConflicts());
      await Promise.resolve();
    });
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('shows holiday removal failures inside the confirmation dialog', async () => {
    const holiday = makeHoliday({holiday_id: 10});
    jest.spyOn(api, 'listHolidays').mockResolvedValue([holiday]);
    jest.spyOn(api, 'listAcademicYears').mockResolvedValue([makeYear()]);
    jest
      .spyOn(api, 'deleteHoliday')
      .mockRejectedValue(new Error('Holiday cannot be removed'));

    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('admin-holidays-group-10');
    await fireEvent.press(getByTestId('admin-holidays-remove-10'));
    const dialog = await findByTestId('admin-holidays-remove-confirm');
    await fireEvent.press(within(dialog).getByText('Remove'));

    await waitFor(() => {
      expect(
        within(dialog).getByText('Holiday cannot be removed'),
      ).toBeTruthy();
    });
    expect(getByTestId('admin-holidays-remove-confirm')).toBeTruthy();
  });

  it('resets a failed save error when a new form session starts', async () => {
    jest.spyOn(api, 'listHolidays').mockResolvedValue([]);
    jest.spyOn(api, 'listAcademicYears').mockResolvedValue([makeYear()]);
    jest.spyOn(api, 'holidayConflicts').mockResolvedValue(makeConflicts());
    jest
      .spyOn(api, 'createHoliday')
      .mockRejectedValue(new Error('Could not save holiday'));

    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();
    await fireEvent.press(await findByTestId('admin-holidays-add'));
    await fireEvent.changeText(
      getByTestId('admin-holidays-occasion-input'),
      'Winter Break',
    );
    await fireEvent.changeText(
      getByTestId('admin-holidays-start-input'),
      '2026-12-24',
    );
    await fireEvent.press(getByTestId('admin-holidays-form-save'));
    const banner = await findByTestId('admin-holidays-form-error');
    expect(within(banner).getByText('Could not save holiday')).toBeTruthy();

    const sheet = within(getByTestId('admin-holidays-form-sheet'));
    await fireEvent.press(sheet.getByText('Cancel'));
    await waitFor(() => {
      expect(queryByTestId('admin-holidays-form-sheet')).toBeNull();
    });
    await fireEvent.press(getByTestId('admin-holidays-add'));
    expect(queryByTestId('admin-holidays-form-error')).toBeNull();
  });
});
