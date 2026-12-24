import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as leaveApi from '@/features/leave/api';
import {AdminLeaveScreen} from '@/features/leave/screens/AdminLeaveScreen';
import type {LeaveRequest} from '@/features/leave/types';

function makeLeave(overrides: Partial<LeaveRequest> = {}): LeaveRequest {
  return {
    leave_id: 21,
    school_id: 1,
    requester_type: 'Teacher',
    requester_name: 'Neha Shah',
    student_id: null,
    from_date: '2026-03-20',
    to_date: '2026-03-21',
    reason: 'Medical appointment',
    leave_type: 'Sick Leave',
    attachment_url: null,
    status: 'Pending',
    created_at: '2026-03-18T09:00:00',
    reviewed_at: null,
    reviewed_by: null,
    review_remark: null,
    ...overrides,
  };
}

const approvedLeave = makeLeave({
  leave_id: 22,
  requester_type: 'Student',
  requester_name: 'Asha Rao',
  student_id: 7,
  from_date: '2026-03-12',
  to_date: '2026-03-13',
  reason: 'Fever and rest',
  status: 'Approved',
  created_at: '2026-03-10T09:00:00',
  reviewed_at: '2026-03-11T11:00:00',
  reviewed_by: 'School Admin',
  review_remark: 'Approved by class teacher',
  attachment_url: '/api/v1/leave/attachments/1/certificate.pdf',
});

const rejectedLeave = makeLeave({
  leave_id: 23,
  requester_type: 'Staff',
  requester_name: 'Ravi Kumar',
  from_date: '2026-03-05',
  to_date: '2026-03-05',
  reason: 'Personal work',
  status: 'Rejected',
  created_at: '2026-03-04T09:00:00',
  reviewed_at: '2026-03-04T15:00:00',
  reviewed_by: 'School Admin',
  review_remark: 'Insufficient leave balance',
});

const clients: QueryClient[] = [];

async function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <AdminLeaveScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

describe('AdminLeaveScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('renders summaries, separates pending from history and opens details', async () => {
    jest
      .spyOn(leaveApi, 'listAllLeaves')
      .mockResolvedValue([makeLeave(), approvedLeave, rejectedLeave]);

    const {
      findByText,
      findByTestId,
      getByTestId,
      queryByTestId,
    } = await renderScreen();

    expect(await findByText('Leave Requests')).toBeTruthy();
    expect(await findByTestId('admin-leave-pending-card-21')).toBeTruthy();
    expect(getByTestId('admin-leave-history-card-22')).toBeTruthy();
    expect(getByTestId('admin-leave-history-card-23')).toBeTruthy();

    const pendingSummary = within(
      getByTestId('admin-leave-summary-pending'),
    );
    expect(pendingSummary.getByText('1')).toBeTruthy();
    const totalSummary = within(getByTestId('admin-leave-summary-total'));
    expect(totalSummary.getByText('3')).toBeTruthy();

    expect(getByTestId('admin-leave-pending-section')).toBeTruthy();
    expect(
      within(getByTestId('admin-leave-history-card-22')).getByText(
        'Approved by class teacher',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-leave-history-card-23')).getByText(
        'Insufficient leave balance',
      ),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-leave-view-21'));
    const sheet = within(await findByTestId('admin-leave-details-sheet'));
    expect(sheet.getAllByText('Leave Request Details').length).toBeGreaterThan(0);
    expect(sheet.getByText('Neha Shah')).toBeTruthy();
    expect(sheet.getByText('Medical appointment')).toBeTruthy();
    expect(sheet.getByText('Sick Leave')).toBeTruthy();
    expect(sheet.getByText('2 days')).toBeTruthy();
    expect(
      sheet.getByText(
        'This request is awaiting review. Use Approve or Reject from the Pending Requests queue.',
      ),
    ).toBeTruthy();

    await fireEvent.press(sheet.getByText('Close'));
    await waitFor(() => {
      expect(queryByTestId('admin-leave-details-sheet')).toBeNull();
    });

    await fireEvent.press(getByTestId('admin-leave-view-22'));
    const historySheet = within(
      await findByTestId('admin-leave-details-sheet'),
    );
    expect(historySheet.getByText('Fever and rest')).toBeTruthy();
    expect(historySheet.getByText('certificate.pdf')).toBeTruthy();
    expect(historySheet.getByText('School Admin')).toBeTruthy();
    expect(historySheet.getByText('Approved by class teacher')).toBeTruthy();
  });

  it('filters by search, applies summary status filters and clears filters', async () => {
    jest
      .spyOn(leaveApi, 'listAllLeaves')
      .mockResolvedValue([makeLeave(), approvedLeave, rejectedLeave]);

    const {
      findByText,
      findByTestId,
      getByTestId,
      queryByTestId,
      findByLabelText,
    } = await renderScreen();
    await findByText('Leave Requests');
    await findByTestId('admin-leave-pending-card-21');

    await fireEvent.changeText(getByTestId('admin-leave-search'), 'asha');
    await waitFor(() => {
      expect(queryByTestId('admin-leave-pending-card-21')).toBeNull();
    });
    expect(getByTestId('admin-leave-history-card-22')).toBeTruthy();
    expect(queryByTestId('admin-leave-history-card-23')).toBeNull();
    expect(getByTestId('admin-leave-clear-filters')).toBeTruthy();

    await fireEvent.changeText(getByTestId('admin-leave-search'), '');
    await waitFor(() => {
      expect(getByTestId('admin-leave-pending-card-21')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('admin-leave-summary-pending'));
    await waitFor(() => {
      expect(queryByTestId('admin-leave-history-card-22')).toBeNull();
    });
    expect(getByTestId('admin-leave-pending-card-21')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-leave-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-leave-history-card-22')).toBeTruthy();
    });
    expect(getByTestId('admin-leave-history-card-23')).toBeTruthy();
    expect(queryByTestId('admin-leave-clear-filters')).toBeNull();

    await fireEvent.press(getByTestId('admin-leave-apply-filters'));
    expect(
      await findByText('Showing all leave requests'),
    ).toBeTruthy();

    await fireEvent.press(await findByLabelText('Export'));
    expect(
      await findByText(
        'CSV export is not available in the Android app yet. You can export leave requests from the Schoolers web portal.',
      ),
    ).toBeTruthy();
  });

  it('requires a remark before approving and refreshes the queue', async () => {
    const updated = makeLeave({
      status: 'Approved',
      reviewed_at: '2026-03-19T10:00:00',
      reviewed_by: 'School Admin',
      review_remark: 'Approved - handover complete',
    });
    const listSpy = jest
      .spyOn(leaveApi, 'listAllLeaves')
      .mockResolvedValueOnce([makeLeave()])
      .mockResolvedValue([updated]);
    const approveSpy = jest
      .spyOn(leaveApi, 'approveLeaveRequest')
      .mockResolvedValue(updated);

    const {
      findByText,
      findByTestId,
      getByTestId,
      queryByTestId,
    } = await renderScreen();
    await findByTestId('admin-leave-pending-card-21');

    await fireEvent.press(getByTestId('admin-leave-approve-21'));
    const sheet = within(await findByTestId('admin-leave-decision-sheet'));
    expect(sheet.getAllByText('Approve leave request').length).toBeGreaterThan(0);
    expect(sheet.getByText('Neha Shah · Teacher')).toBeTruthy();

    await fireEvent.press(sheet.getByTestId('admin-leave-confirm-decision'));
    expect(
      await sheet.findByText('Remarks are required before submitting.'),
    ).toBeTruthy();
    expect(approveSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(
      getByTestId('admin-leave-remark-input'),
      '  Approved - handover complete  ',
    );
    await fireEvent.press(sheet.getByTestId('admin-leave-confirm-decision'));

    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledWith(21, {
        remark: 'Approved - handover complete',
      });
    });
    expect(await findByText('Leave request approved')).toBeTruthy();
    expect(await findByTestId('admin-leave-history-card-21')).toBeTruthy();
    expect(queryByTestId('admin-leave-pending-card-21')).toBeNull();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('shows API errors on rejection and retries the decision', async () => {
    const rejected = makeLeave({
      status: 'Rejected',
      reviewed_at: '2026-03-19T10:00:00',
      reviewed_by: 'School Admin',
      review_remark: 'Insufficient documentation',
    });
    const listSpy = jest
      .spyOn(leaveApi, 'listAllLeaves')
      .mockResolvedValueOnce([makeLeave()])
      .mockResolvedValue([rejected]);
    const rejectSpy = jest
      .spyOn(leaveApi, 'rejectLeaveRequest')
      .mockRejectedValueOnce(new Error('Leave request not found'))
      .mockResolvedValue(rejected);

    const {findByText, findByTestId, getByTestId} = await renderScreen();
    await findByTestId('admin-leave-pending-card-21');

    await fireEvent.press(getByTestId('admin-leave-reject-21'));
    const sheet = within(await findByTestId('admin-leave-decision-sheet'));
    expect(sheet.getAllByText('Reject leave request').length).toBeGreaterThan(0);

    await fireEvent.changeText(
      getByTestId('admin-leave-remark-input'),
      'Insufficient documentation',
    );
    await fireEvent.press(sheet.getByTestId('admin-leave-confirm-decision'));
    expect(await sheet.findByText('Leave request not found')).toBeTruthy();
    expect(rejectSpy).toHaveBeenCalledTimes(1);

    await fireEvent.press(sheet.getByTestId('admin-leave-confirm-decision'));
    await waitFor(() => {
      expect(rejectSpy).toHaveBeenCalledTimes(2);
    });
    expect(rejectSpy).toHaveBeenLastCalledWith(21, {
      remark: 'Insufficient documentation',
    });
    expect(await findByText('Leave request rejected')).toBeTruthy();
    expect(await findByTestId('admin-leave-history-card-21')).toBeTruthy();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('paginates the pending queue at five requests per page', async () => {
    const leaves = Array.from({length: 6}, (_, index) =>
      makeLeave({
        leave_id: index + 1,
        requester_name: `Teacher ${index + 1}`,
        created_at: `2026-03-0${index + 1}T09:00:00`,
      }),
    );
    jest.spyOn(leaveApi, 'listAllLeaves').mockResolvedValue(leaves);

    const {
      findByTestId,
      getByTestId,
      queryByTestId,
    } = await renderScreen();
    await findByTestId('admin-leave-pending-pagination');
    expect(getByTestId('admin-leave-pending-card-6')).toBeTruthy();
    expect(queryByTestId('admin-leave-pending-card-1')).toBeNull();

    const pagination = within(getByTestId('admin-leave-pending-pagination'));
    await fireEvent.press(pagination.getByLabelText('Next page'));
    expect(await findByTestId('admin-leave-pending-card-1')).toBeTruthy();
    expect(queryByTestId('admin-leave-pending-card-6')).toBeNull();
  });
});
