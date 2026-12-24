import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as leaveApi from '@/features/leave/api';
import {ParentLeaveScreen} from '@/features/leave/screens/ParentLeaveScreen';
import type {
  AcademicYear,
  Holiday,
  LeaveRequest,
  ParentChild,
} from '@/features/leave/types';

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

function makeLeave(overrides: Partial<LeaveRequest> = {}): LeaveRequest {
  return {
    leave_id: 21,
    school_id: 1,
    requester_type: 'Student',
    requester_name: 'Asha Rao',
    student_id: 7,
    from_date: '2026-03-12',
    to_date: '2026-03-13',
    reason: 'Fever and rest',
    leave_type: 'Sick Leave',
    attachment_url: null,
    status: 'Approved',
    created_at: '2026-03-10T09:00:00',
    reviewed_at: '2026-03-11T11:00:00',
    reviewed_by: 'School Admin',
    review_remark: 'Approved by class teacher',
    ...overrides,
  };
}

const year: AcademicYear = {
  year_id: 2,
  school_id: 1,
  name: '2025 – 2026',
  start_date: '2025-04-01',
  end_date: '2026-03-31',
  is_active: true,
  is_founding: false,
};

const holiday: Holiday = {
  holiday_id: 1,
  school_id: 1,
  occasion: 'Holi',
  holiday_date: '2026-03-16',
  category: 'festival',
  description: null,
};

const clients: QueryClient[] = [];

async function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <ParentLeaveScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

function mockSupportingReads(leaves: LeaveRequest[]) {
  jest.spyOn(leaveApi, 'getMyChildren').mockResolvedValue([makeChild()]);
  jest.spyOn(leaveApi, 'listMyLeaves').mockResolvedValue(leaves);
  jest.spyOn(leaveApi, 'listAcademicYears').mockResolvedValue([year]);
  jest.spyOn(leaveApi, 'listHolidays').mockResolvedValue([holiday]);
}

describe('ParentLeaveScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('renders parent leave summaries and opens request details', async () => {
    mockSupportingReads([
      makeLeave(),
      makeLeave({
        leave_id: 22,
        leave_type: 'Casual Leave',
        status: 'Pending',
        from_date: '2026-03-20',
        to_date: '2026-03-20',
        reason: 'Family event',
      }),
    ]);

    const {findByText, findByTestId, getByTestId, queryByText} =
      await renderScreen();

    expect(await findByText('Leave Management')).toBeTruthy();
    expect(await findByTestId('leave-request-card-21')).toBeTruthy();
    expect(getByTestId('leave-request-card-22')).toBeTruthy();
    expect(queryByText(/Requests filed for/)).toBeTruthy();

    await fireEvent.press(getByTestId('leave-request-card-21'));
    const sheet = within(await findByTestId('leave-details-sheet'));
    expect(sheet.getByText('Leave Request LV-0021')).toBeTruthy();
    expect(sheet.getByText('Fever and rest')).toBeTruthy();
    expect(sheet.getByText('Approved by class teacher')).toBeTruthy();
    expect(sheet.getByText('School Admin')).toBeTruthy();
    expect(sheet.getByText('Grade 4')).toBeTruthy();
  });

  it('filters requests by search and clears filters', async () => {
    mockSupportingReads([
      makeLeave(),
      makeLeave({
        leave_id: 22,
        leave_type: 'Casual Leave',
        status: 'Pending',
        reason: 'Family event',
      }),
    ]);

    const {findByText, findByTestId, getByTestId, getByText, queryByTestId} =
      await renderScreen();
    await findByText('Leave Management');
    expect(await findByTestId('leave-request-card-21')).toBeTruthy();

    await fireEvent.changeText(getByTestId('leave-search-input'), 'family');
    await waitFor(() => {
      expect(queryByTestId('leave-request-card-21')).toBeNull();
    });
    expect(getByTestId('leave-request-card-22')).toBeTruthy();

    await fireEvent.press(getByText('Clear Filters'));
    await waitFor(() => {
      expect(getByTestId('leave-request-card-21')).toBeTruthy();
    });
  });

  it('validates the apply form and submits a new leave request', async () => {
    mockSupportingReads([makeLeave()]);
    const createSpy = jest
      .spyOn(leaveApi, 'createLeaveRequest')
      .mockResolvedValue(
        makeLeave({
          leave_id: 30,
          status: 'Pending',
          reason: 'Medical appointment',
          from_date: '2026-12-24',
          to_date: '2026-12-24',
          created_at: '2026-12-24T09:00:00',
          reviewed_at: null,
          reviewed_by: null,
          review_remark: null,
        }),
      );

    const {findByText, findByTestId, getByLabelText, getByTestId, getByText} =
      await renderScreen();
    await findByText('Leave Management');
    await findByTestId('leave-request-card-21');

    await fireEvent.press(getByText('Apply for Leave'));
    const sheet = within(await findByTestId('leave-apply-sheet'));

    await fireEvent.press(sheet.getByText('Submit Leave Request'));
    expect(await sheet.findByText('Please fix the highlighted fields')).toBeTruthy();
    expect(sheet.getByText('Choose a start date.')).toBeTruthy();
    expect(sheet.getByText('Choose an end date.')).toBeTruthy();
    expect(
      sheet.getByText('Add a short reason for this leave request.'),
    ).toBeTruthy();
    expect(createSpy).not.toHaveBeenCalled();

    await fireEvent.press(getByTestId('leave-form-from'));
    await fireEvent.press(getByLabelText('Select today'));
    await fireEvent.press(getByTestId('leave-form-to'));
    await fireEvent.press(getByLabelText('Select today'));
    await fireEvent.changeText(
      getByTestId('leave-form-reason'),
      'Medical appointment',
    );
    await fireEvent.press(sheet.getByText('Submit Leave Request'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        requester_type: 'Student',
        requester_name: 'Asha Rao',
        student_id: 7,
        reason: 'Medical appointment',
        leave_type: 'Sick Leave',
        attachment_url: null,
      }),
    );
    expect(
      await findByText('Leave request sent to School Admin for Asha Rao.'),
    ).toBeTruthy();
  });
});
