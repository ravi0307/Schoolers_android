import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as notificationsApi from '@/features/notifications/api';
import {TeacherNotificationsScreen} from '@/features/notifications/screens/TeacherNotificationsScreen';
import type {
  TeacherNotificationListResponse,
  TeacherNotificationRecord,
} from '@/features/notifications/types';

function makeNotification(
  overrides: Partial<TeacherNotificationRecord> = {},
): TeacherNotificationRecord {
  return {
    notification_id: 51,
    category: 'marks',
    title: 'Marks published',
    message: 'Grade 5 mathematics marks have been published.',
    priority: 'important',
    source_module: 'examination',
    source_type: 'exam',
    source_event_key: 'exam:12:student:88:session:3:published',
    created_at: '2026-03-15T10:30:00',
    read_at: null,
    deep_link: null,
    ...overrides,
  };
}

function listResponse(
  items: TeacherNotificationRecord[],
  overrides: Partial<TeacherNotificationListResponse> = {},
): TeacherNotificationListResponse {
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
      <TeacherNotificationsScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

describe('TeacherNotificationsScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('renders the teacher inbox with the server unread count', async () => {
    const listSpy = jest
      .spyOn(notificationsApi, 'getTeacherNotifications')
      .mockResolvedValue(listResponse([makeNotification()]));
    const unreadSpy = jest
      .spyOn(notificationsApi, 'getTeacherUnreadCount')
      .mockResolvedValue({count: 3});

    const {findByText, getByText, getByTestId} = await renderScreen();

    expect(await findByText('Marks published')).toBeTruthy();
    expect(getByText('Notifications Inbox')).toBeTruthy();
    expect(
      await findByText('Stay updated with important announcements, alerts and updates.'),
    ).toBeTruthy();
    expect(getByText('3 unread')).toBeTruthy();
    expect(
      getByText('Marks · Examination · 15 Mar 2026, 10:30 AM'),
    ).toBeTruthy();
    expect(getByText('Important')).toBeTruthy();
    expect(getByText('Unread')).toBeTruthy();
    expect(getByTestId('notification-mark-read-51')).toBeTruthy();
    expect(getByTestId('teacher-unread-badge')).toBeTruthy();
    await waitFor(() => {
      expect(
        getByTestId('teacher-mark-all-button').props.accessibilityState
          .disabled,
      ).toBe(false);
    });
    expect(listSpy).toHaveBeenCalledWith({
      sort: 'newest',
      page: 1,
      page_size: 10,
    });
    expect(unreadSpy).toHaveBeenCalledTimes(1);
  });

  it('shows source context and toggles read state in the detail sheet', async () => {
    const unread = makeNotification();
    const read = {...unread, read_at: '2026-03-15T13:00:00'};
    const listSpy = jest
      .spyOn(notificationsApi, 'getTeacherNotifications')
      .mockResolvedValueOnce(listResponse([unread]))
      .mockResolvedValue(listResponse([read]));
    const unreadCountSpy = jest
      .spyOn(notificationsApi, 'getTeacherUnreadCount')
      .mockResolvedValueOnce({count: 1})
      .mockResolvedValue({count: 0});
    const detailSpy = jest
      .spyOn(notificationsApi, 'getTeacherNotificationDetail')
      .mockResolvedValue(unread);
    const readSpy = jest
      .spyOn(notificationsApi, 'markTeacherNotificationRead')
      .mockResolvedValue(read);

    const {findByText, getByTestId, findByTestId} = await renderScreen();
    await findByText('Marks published');

    await fireEvent.press(getByTestId('notification-card-51'));
    const sheet = await findByTestId('notification-detail-sheet');
    expect(detailSpy).toHaveBeenCalledWith(51);
    const inSheet = within(sheet);
    expect(
      await inSheet.findByText(
        'Grade 5 mathematics marks have been published.',
      ),
    ).toBeTruthy();
    expect(inSheet.getByText('Source details')).toBeTruthy();
    expect(inSheet.getAllByText('Examination')).not.toHaveLength(0);
    expect(inSheet.getByText('#12')).toBeTruthy();
    expect(inSheet.getByText('Academic session')).toBeTruthy();
    expect(inSheet.getByText('#3')).toBeTruthy();
    expect(inSheet.getByText('Publication')).toBeTruthy();
    expect(inSheet.getByText('Published')).toBeTruthy();
    expect(
      inSheet.getByText(
        'Read state is per teacher. Sender details and attachments are not recorded for this notification type.',
      ),
    ).toBeTruthy();
    expect(inSheet.getByText('Mark as read')).toBeTruthy();

    await fireEvent.press(getByTestId('notification-detail-toggle-button'));
    await waitFor(() => {
      expect(readSpy).toHaveBeenCalledWith(51);
    });
    expect(await inSheet.findByText('Marked as read')).toBeTruthy();
    expect(await inSheet.findByText('Mark unread')).toBeTruthy();
    const card = within(getByTestId('notification-card-51'));
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
      expect(unreadCountSpy).toHaveBeenCalledTimes(2);
      expect(card.getByText('Read')).toBeTruthy();
    });
    expect(await findByText('0 unread')).toBeTruthy();
  });

  it('offers only teacher notification categories in the filter sheet', async () => {
    const listSpy = jest
      .spyOn(notificationsApi, 'getTeacherNotifications')
      .mockResolvedValueOnce(listResponse([makeNotification()]))
      .mockResolvedValue(
        listResponse([
          makeNotification({
            notification_id: 52,
            category: 'gallery',
            title: 'Gallery photos uploaded',
          }),
        ]),
      );
    jest
      .spyOn(notificationsApi, 'getTeacherUnreadCount')
      .mockResolvedValue({count: 1});

    const {findByText, getByTestId} = await renderScreen();
    await findByText('Marks published');

    await fireEvent.press(
      getByTestId('teacher-notifications-filters-button'),
    );
    const sheet = within(getByTestId('teacher-notifications-filter-sheet'));
    expect(sheet.getByText('Attendance')).toBeTruthy();
    expect(sheet.getByText('Marks')).toBeTruthy();
    expect(sheet.getByText('Gallery')).toBeTruthy();
    expect(sheet.queryByText('Events')).toBeNull();
    expect(sheet.queryByText('Fees')).toBeNull();

    await fireEvent.press(sheet.getByText('Gallery'));
    await fireEvent.press(sheet.getByText('Oldest first'));
    await fireEvent.press(sheet.getByText('Apply Filters'));

    expect(await findByText('Gallery photos uploaded')).toBeTruthy();
    expect(listSpy).toHaveBeenLastCalledWith({
      category: 'gallery',
      sort: 'oldest',
      page: 1,
      page_size: 10,
    });
  });

  it('marks all teacher notifications as read and updates the badge', async () => {
    const unread = makeNotification();
    const read = {...unread, read_at: '2026-03-15T13:00:00'};
    const listSpy = jest
      .spyOn(notificationsApi, 'getTeacherNotifications')
      .mockResolvedValueOnce(listResponse([unread]))
      .mockResolvedValue(listResponse([read]));
    const unreadCountSpy = jest
      .spyOn(notificationsApi, 'getTeacherUnreadCount')
      .mockResolvedValueOnce({count: 3})
      .mockResolvedValue({count: 0});
    const markAllSpy = jest
      .spyOn(notificationsApi, 'markAllTeacherNotificationsRead')
      .mockResolvedValue({updated: 3});

    const {findByText, getByTestId} = await renderScreen();
    await findByText('Marks published');
    await findByText('3 unread');

    await fireEvent.press(getByTestId('teacher-mark-all-button'));

    await waitFor(() => {
      expect(markAllSpy).toHaveBeenCalledTimes(1);
    });
    expect(
      await findByText('All notifications marked as read'),
    ).toBeTruthy();
    expect(await findByText('0 unread')).toBeTruthy();
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
      expect(unreadCountSpy).toHaveBeenCalledTimes(2);
      expect(
        getByTestId('teacher-mark-all-button').props.accessibilityState
          .disabled,
      ).toBe(true);
    });
    expect(await findByText('Read')).toBeTruthy();
  });

  it('shows the empty state and retries after a failed load', async () => {
    const listSpy = jest
      .spyOn(notificationsApi, 'getTeacherNotifications')
      .mockRejectedValueOnce(new Error('Teacher inbox unavailable'))
      .mockResolvedValueOnce(listResponse([]));
    jest
      .spyOn(notificationsApi, 'getTeacherUnreadCount')
      .mockResolvedValue({count: 0});

    const {findByTestId, findByText, getByText} = await renderScreen();

    expect(await findByTestId('teacher-notifications-error-banner')).toBeTruthy();
    expect(getByText('Teacher inbox unavailable')).toBeTruthy();
    expect(getByText('Try Again')).toBeTruthy();

    await fireEvent.press(getByText('Try Again'));

    expect(await findByText('No notifications found')).toBeTruthy();
    expect(listSpy).toHaveBeenCalledTimes(2);
    expect(
      getByText(
        'Try another search or filter. New notices for your account will appear here.',
      ),
    ).toBeTruthy();
  });
});
