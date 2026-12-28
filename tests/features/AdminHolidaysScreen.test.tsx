import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  fireEvent,
  render,
  within,
} from '@testing-library/react-native';
import * as api from '@/features/academics/api';
import {AdminHolidaysScreen} from '@/features/academics/screens/AdminHolidaysScreen';
import type {Holiday, AcademicYear} from '@/features/academics/types';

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
  afterEach(() => {
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('shows loading state while fetching data', async () => {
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
    fireEvent.press(getByTestId('admin-holidays-edit-10'));
    await expect(findByTestId('admin-holidays-form-sheet')).resolves.toBeTruthy();
  });

  it('allows navigating to the form sheet from add button', async () => {
    jest.spyOn(api, 'listHolidays').mockResolvedValue([]);
    jest.spyOn(api, 'listAcademicYears').mockResolvedValue([makeYear()]);
    const {findByTestId} = await renderScreen();
    fireEvent.press(await findByTestId('admin-holidays-add'));
    await expect(findByTestId('admin-holidays-form-sheet')).resolves.toBeTruthy();
  });
});
