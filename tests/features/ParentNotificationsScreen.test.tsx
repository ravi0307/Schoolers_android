import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as notificationsApi from '@/features/notifications/api';
import {ParentNotificationsScreen} from '@/features/notifications/screens/ParentNotificationsScreen';
import type {
  ParentNotificationListResponse,
  ParentNotificationRecord,
} from '@/features/notifications/types';

function makeNotification(
  overrides: Partial<ParentNotificationRecord> = {},
): ParentNotificationRecord {
  return {
    notification_id: 31,
    category: 'attendance',
    title: 'Attendance alert',
    message: 'Aarav was marked absent for the first period.',
    priority: 'urgent',
    source_module: 'attendance',
    source_type: 'attendance',
    student_id: 7,
    child_name: 'Aarav Rao',
    created_at: '2026-03-15T10:30:00',
    read_at: null,
    deep_link: null,
    ...overrides,
  };
}

function listResponse(
  items: ParentNotificationRecord[],
  overrides: Partial<ParentNotificationListResponse> = {},
): ParentNotificationListResponse {
  return {
    page: 1,
    page_size: 10,
    total: items.length,
    total_pages: 1,
    items,
    ...overrides,
  };
}

const clients: QueryClient[] = [];

async function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <ParentNotificationsScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

describe('ParentNotificationsScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('renders the inbox, unread summary and per-card actions', async () => {
    const unread = makeNotification();
    const read = makeNotification({
      notification_id: 32,
      category: 'fees',
      title: 'Fee receipt ready',
      message: 'The term fee receipt is available.',
      priority: 'normal',
      source_module: 'fees',
      source_type: 'fee_payment',
      read_at: '2026-03-15T12:00:00',
      child_name: null,
    });
    const listSpy = jest
      .spyOn(notificationsApi, 'getParentNotifications')
      .mockResolvedValue(listResponse([unread, read]));
    jest
      .spyOn(notificationsApi, 'getParentUnreadCount')
      .mockResolvedValue({count: 2});

    const {findByText, getByText, getByTestId, queryByTestId, getByLabelText} =
      await renderScreen();

    expect(await findByText('Attendance alert')).toBeTruthy();
    expect(await findByText('Fee receipt ready')).toBeTruthy();
    expect(getByText('Notifications')).toBeTruthy();
    expect(await findByText('Important updates and activity related to your child · 2 unread.')).toBeTruthy();
    expect(
      getByText('Attendance · 15 Mar 2026, 10:30 AM · Aarav Rao'),
    ).toBeTruthy();
    expect(getByText('Fees · 15 Mar 2026, 10:30 AM')).toBeTruthy();
    expect(getByText('Urgent')).toBeTruthy();
    expect(getByText('Unread')).toBeTruthy();
    expect(getByText('Read')).toBeTruthy();
    expect(getByTestId('notification-mark-read-31')).toBeTruthy();
    expect(queryByTestId('notification-mark-read-32')).toBeNull();
    expect(getByText('Mark all as read')).toBeTruthy();
    await waitFor(() => {
      expect(
        getByTestId('notifications-mark-all-button').props.accessibilityState
          .disabled,
      ).toBe(false);
    });
    expect(getByLabelText('Open notification: Attendance alert')).toBeTruthy();
    expect(listSpy).toHaveBeenCalledWith({
      sort: 'newest',
      page: 1,
      page_size: 10,
    });
  });

  it('marks a single notification as read from the card and refreshes unread count', async () => {
    const unread = makeNotification();
    const read = {...unread, read_at: '2026-03-15T13:00:00'};
    const listSpy = jest
      .spyOn(notificationsApi, 'getParentNotifications')
      .mockResolvedValueOnce(listResponse([unread]))
      .mockResolvedValue(listResponse([read]));
    const unreadSpy = jest
      .spyOn(notificationsApi, 'getParentUnreadCount')
      .mockResolvedValueOnce({count: 2})
      .mockResolvedValue({count: 1});
    const readSpy = jest
      .spyOn(notificationsApi, 'markParentNotificationRead')
      .mockResolvedValue(read);

    const {findByText, getByTestId, queryByTestId} = await renderScreen();
    await findByText('Attendance alert');
    await findByText(
      'Important updates and activity related to your child · 2 unread.',
    );

    await fireEvent.press(getByTestId('notification-mark-read-31'));

    await waitFor(() => {
      expect(readSpy).toHaveBeenCalledWith(31);
    });
    expect(await findByText('Marked as read')).toBeTruthy();
    expect(
      await findByText(
        'Important updates and activity related to your child · 1 unread.',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
      expect(unreadSpy).toHaveBeenCalledTimes(2);
    });
    expect(await findByText('Read')).toBeTruthy();
    expect(queryByTestId('notification-mark-read-31')).toBeNull();
  });

  it('marks all notifications as read and reports how many were updated', async () => {
    const unread = makeNotification();
    const read = {...unread, read_at: '2026-03-15T13:00:00'};
    const listSpy = jest
      .spyOn(notificationsApi, 'getParentNotifications')
      .mockResolvedValueOnce(listResponse([unread]))
      .mockResolvedValue(listResponse([read]));
    const unreadSpy = jest
      .spyOn(notificationsApi, 'getParentUnreadCount')
      .mockResolvedValueOnce({count: 2})
      .mockResolvedValue({count: 0});
    const markAllSpy = jest
      .spyOn(notificationsApi, 'markAllParentNotificationsRead')
      .mockResolvedValue({updated: 2});

    const {findByText, getByTestId} = await renderScreen();
    await findByText('Attendance alert');
    await findByText(
      'Important updates and activity related to your child · 2 unread.',
    );

    await fireEvent.press(getByTestId('notifications-mark-all-button'));

    await waitFor(() => {
      expect(markAllSpy).toHaveBeenCalledTimes(1);
    });
    expect(await findByText('Marked 2 notifications as read')).toBeTruthy();
    expect(
      await findByText(
        'Important updates and activity related to your child.',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
      expect(unreadSpy).toHaveBeenCalledTimes(2);
      expect(
        getByTestId('notifications-mark-all-button').props.accessibilityState
          .disabled,
      ).toBe(true);
    });
    expect(await findByText('Read')).toBeTruthy();
  });

  it('opens the detail sheet, shows the child and toggles read state', async () => {
    const unread = makeNotification();
    const read = {...unread, read_at: '2026-03-15T13:00:00'};
    const listSpy = jest
      .spyOn(notificationsApi, 'getParentNotifications')
      .mockResolvedValueOnce(listResponse([unread]))
      .mockResolvedValueOnce(listResponse([read]))
      .mockResolvedValue(listResponse([unread]));
    const unreadCountSpy = jest
      .spyOn(notificationsApi, 'getParentUnreadCount')
      .mockResolvedValueOnce({count: 1})
      .mockResolvedValueOnce({count: 0})
      .mockResolvedValue({count: 1});
    const detailSpy = jest
      .spyOn(notificationsApi, 'getParentNotificationDetail')
      .mockResolvedValue(unread);
    const readSpy = jest
      .spyOn(notificationsApi, 'markParentNotificationRead')
      .mockResolvedValue(read);
    const unreadSpy = jest
      .spyOn(notificationsApi, 'markParentNotificationUnread')
      .mockResolvedValue({...unread, read_at: null});

    const {
      findByText,
      getByTestId,
      findByTestId,
      findAllByText,
      queryByTestId,
    } = await renderScreen();
    await findByText('Attendance alert');

    await fireEvent.press(getByTestId('notification-card-31'));
    const sheet = await findByTestId('notification-detail-sheet');
    expect(detailSpy).toHaveBeenCalledWith(31);
    const inSheet = within(sheet);
    expect(
      await inSheet.findByText('Aarav was marked absent for the first period.'),
    ).toBeTruthy();
    expect(inSheet.getByText('Child')).toBeTruthy();
    expect(inSheet.getByText('Aarav Rao')).toBeTruthy();
    expect(inSheet.getByText('Details')).toBeTruthy();
    expect(inSheet.getByText('Mark as read')).toBeTruthy();

    await fireEvent.press(getByTestId('notification-detail-toggle-button'));
    await waitFor(() => {
      expect(readSpy).toHaveBeenCalledWith(31);
    });
    expect(await inSheet.findByText('Marked as read')).toBeTruthy();
    expect(await inSheet.findByText('Mark unread')).toBeTruthy();
    expect(
      (await findAllByText('Marked as read')).length,
    ).toBeGreaterThanOrEqual(1);
    const card = within(getByTestId('notification-card-31'));
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
      expect(unreadCountSpy).toHaveBeenCalledTimes(2);
      expect(card.getByText('Read')).toBeTruthy();
    });
    expect(
      await findByText('Important updates and activity related to your child.'),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('notification-detail-toggle-button'));
    await waitFor(() => {
      expect(unreadSpy).toHaveBeenCalledWith(31);
    });
    expect(await inSheet.findByText('Marked as unread')).toBeTruthy();
    expect(await inSheet.findByText('Mark as read')).toBeTruthy();
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(3);
      expect(unreadCountSpy).toHaveBeenCalledTimes(3);
      expect(card.getByText('Unread')).toBeTruthy();
    });
    expect(
      await findByText(
        'Important updates and activity related to your child · 1 unread.',
      ),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('notification-detail-close-button'));
    await waitFor(() => {
      expect(queryByTestId('notification-detail-sheet')).toBeNull();
    });
  });

  it('applies filters through the filter sheet and sends them to the API', async () => {
    const listSpy = jest
      .spyOn(notificationsApi, 'getParentNotifications')
      .mockResolvedValueOnce(listResponse([makeNotification()]))
      .mockResolvedValue(
        listResponse([
          makeNotification({
            notification_id: 33,
            title: 'Filtered attendance notice',
          }),
        ]),
      );
    jest
      .spyOn(notificationsApi, 'getParentUnreadCount')
      .mockResolvedValue({count: 1});

    const {findByText, getByTestId} = await renderScreen();
    await findByText('Attendance alert');

    await fireEvent.press(getByTestId('notifications-filters-button'));
    const sheet = within(await getByTestId('notifications-filter-sheet'));
    await fireEvent.press(sheet.getByText('Attendance'));
    await fireEvent.press(sheet.getByText('Unread'));
    await fireEvent.press(sheet.getByText('Apply Filters'));

    expect(await findByText('Filtered attendance notice')).toBeTruthy();
    expect(listSpy).toHaveBeenLastCalledWith({
      category: 'attendance',
      read_status: 'unread',
      sort: 'newest',
      page: 1,
      page_size: 10,
    });
  });

  it('supports search submit and rejects a failed list with retry', async () => {
    const listSpy = jest
      .spyOn(notificationsApi, 'getParentNotifications')
      .mockRejectedValueOnce(new Error('Inbox unavailable'))
      .mockResolvedValueOnce(listResponse([makeNotification()]))
      .mockResolvedValue(
        listResponse([
          makeNotification({
            notification_id: 34,
            title: 'Search result notice',
          }),
        ]),
      );
    jest
      .spyOn(notificationsApi, 'getParentUnreadCount')
      .mockResolvedValue({count: 1});

    const {findByTestId, findByText, getByText, getByTestId} =
      await renderScreen();

    expect(await findByTestId('notifications-error-banner')).toBeTruthy();
    expect(getByText('Inbox unavailable')).toBeTruthy();

    await fireEvent.press(getByText('Try Again'));
    expect(await findByText('Attendance alert')).toBeTruthy();
    expect(listSpy).toHaveBeenCalledTimes(2);

    await fireEvent.changeText(
      getByTestId('notifications-search-input'),
      'absent',
    );
    await fireEvent(
      getByTestId('notifications-search-input'),
      'submitEditing',
    );
    expect(await findByText('Search result notice')).toBeTruthy();
    expect(listSpy).toHaveBeenLastCalledWith({
      search: 'absent',
      sort: 'newest',
      page: 1,
      page_size: 10,
    });
  });

  it('shows an empty state when there are no notifications', async () => {
    jest
      .spyOn(notificationsApi, 'getParentNotifications')
      .mockResolvedValue(listResponse([]));
    jest
      .spyOn(notificationsApi, 'getParentUnreadCount')
      .mockResolvedValue({count: 0});

    const {findByText, getByTestId} = await renderScreen();

    expect(
      await findByText('No notifications match these filters.'),
    ).toBeTruthy();
    expect(getByTestId('notifications-empty-state')).toBeTruthy();
    expect(
      getByTestId('notifications-mark-all-button').props.accessibilityState
        .disabled,
    ).toBe(true);
  });
});
