import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import type {AuthUser} from '@/core/auth/authTypes';
import {useAuthStore} from '@/core/auth/authStore';
import * as broadcastApi from '@/features/broadcast/api';
import type {BroadcastRead} from '@/features/broadcast/types';
import {TeacherCommunicationOverviewScreen} from '@/features/communication/screens/TeacherCommunicationOverviewScreen';
import {TEACHER_BROADCAST_DEFERRED_MESSAGE} from '@/features/communication/utils';
import * as notificationsApi from '@/features/notifications/api';
import type {
  TeacherNotificationListResponse,
  TeacherNotificationRecord,
} from '@/features/notifications/types';

const NOW = new Date(2026, 11, 30, 10, 0, 0);

const LONG_MESSAGE =
  '<p>Grade 5 mathematics marks have been published for all sections and parents have already been notified.</p>';
const LONG_MESSAGE_SNIPPET = `${LONG_MESSAGE.replace(/<[^>]*>/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, 74)}…`;

function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    userId: 12,
    role: 'teacher',
    schoolId: 1,
    linkedPersonId: 4,
    username: 'ms.rao',
    email: 'ms.rao@example.com',
    displayName: 'Ms Rao',
    schoolName: 'Schoolers',
    schoolLogoUrl: null,
    features: null,
    markingSystem: null,
    ...overrides,
  };
}

function makeBroadcast(
  overrides: Partial<BroadcastRead> = {},
): BroadcastRead {
  return {
    broadcast_id: 1,
    school_id: 1,
    class_id: null,
    route_id: null,
    scope: 'school',
    role_name: 'Teacher',
    sender_name: 'Ms Rao',
    sender_user_id: 12,
    message: 'School closes early',
    title: 'Early closure',
    publication_status: 'published',
    published_at: '2026-12-20T10:00:00',
    created_at: '2026-12-20T09:00:00',
    attachments: [],
    ...overrides,
  };
}

function makeNotification(
  overrides: Partial<TeacherNotificationRecord> = {},
): TeacherNotificationRecord {
  return {
    notification_id: 51,
    category: 'marks',
    title: 'Marks published',
    message: LONG_MESSAGE,
    priority: 'important',
    source_module: 'examination',
    source_type: 'exam',
    source_event_key: null,
    created_at: '2026-12-26T10:00:00',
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
    page_size: 100,
    total: items.length,
    total_pages: 1,
    items,
    ...overrides,
  };
}

const OWN_BROADCASTS: BroadcastRead[] = [
  makeBroadcast(),
  makeBroadcast({
    broadcast_id: 2,
    title: 'Draft notice',
    publication_status: 'draft',
    scope: 'class',
    class_id: 5,
    published_at: null,
    created_at: '2026-12-25T09:00:00',
  }),
  makeBroadcast({
    broadcast_id: 3,
    title: 'Sports day',
    publication_status: 'published',
    scope: 'class',
    class_id: 5,
    published_at: '2026-12-18T10:00:00',
    created_at: '2026-12-18T09:00:00',
  }),
  makeBroadcast({
    broadcast_id: 4,
    title: 'Old broadcast',
    publication_status: 'published',
    published_at: '2026-10-01T10:00:00',
    created_at: '2026-10-01T09:00:00',
  }),
];

const OTHER_BROADCAST = makeBroadcast({
  broadcast_id: 5,
  title: 'Principal update',
  sender_name: 'Principal',
  sender_user_id: 99,
  created_at: '2026-12-28T09:00:00',
  published_at: '2026-12-28T10:00:00',
});

const NOTIFICATIONS: TeacherNotificationRecord[] = [
  makeNotification(),
  makeNotification({
    notification_id: 52,
    category: 'attendance',
    title: 'Attendance alert',
    message: '<p>Attendance was <b>not marked</b> for Grade 5.</p>',
    created_at: '2026-12-22T08:00:00',
    read_at: '2026-12-22T09:00:00',
  }),
  makeNotification({
    notification_id: 53,
    category: 'general',
    title: 'General notice',
    message: 'School office closes for the holidays.',
    created_at: '2026-10-01T08:00:00',
    read_at: '2026-10-01T09:00:00',
  }),
];

const clients: QueryClient[] = [];

async function renderScreen(navigation?: {navigate: jest.Mock}) {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <TeacherCommunicationOverviewScreen navigation={navigation} />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

interface MockOptions {
  broadcasts?: BroadcastRead[];
  notifications?: TeacherNotificationRecord[];
  notificationTotal?: number;
  unreadCount?: number;
}

function mockBaseApis(options: MockOptions = {}) {
  const broadcastsSpy = jest
    .spyOn(broadcastApi, 'listBroadcasts')
    .mockResolvedValue(options.broadcasts ?? [...OWN_BROADCASTS, OTHER_BROADCAST]);
  const notifications = options.notifications ?? NOTIFICATIONS;
  const notificationsSpy = jest
    .spyOn(notificationsApi, 'getTeacherNotifications')
    .mockResolvedValue(
      listResponse(notifications, {
        total: options.notificationTotal ?? 8,
      }),
    );
  const unreadSpy = jest
    .spyOn(notificationsApi, 'getTeacherUnreadCount')
    .mockResolvedValue({count: options.unreadCount ?? 2});
  return {broadcastsSpy, notificationsSpy, unreadSpy};
}

describe('TeacherCommunicationOverviewScreen', () => {
  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW.getTime());
    useAuthStore.setState({
      status: 'authenticated',
      user: makeUser(),
      meStatus: 'success',
    });
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
    useAuthStore.setState({
      status: 'bootstrapping',
      user: null,
      meStatus: 'idle',
    });
  });

  it('shows loading placeholders and loaders while requests are pending', async () => {
    jest
      .spyOn(broadcastApi, 'listBroadcasts')
      .mockImplementation(() => new Promise(() => {}));
    jest
      .spyOn(notificationsApi, 'getTeacherNotifications')
      .mockImplementation(() => new Promise(() => {}));
    jest
      .spyOn(notificationsApi, 'getTeacherUnreadCount')
      .mockImplementation(() => new Promise(() => {}));

    const {getByTestId, getByText} = await renderScreen();

    expect(getByText('Communication & Notifications')).toBeTruthy();
    expect(
      getByText(
        'Manage announcements, broadcasts and stay updated with school notifications.',
      ),
    ).toBeTruthy();
    expect(getByTestId('teacher-communication-screen')).toBeTruthy();

    expect(
      getByTestId('teacher-summary-total_broadcasts-value').props.children,
    ).toBe('—');
    expect(
      getByTestId('teacher-summary-published_broadcasts-value').props.children,
    ).toBe('—');
    expect(
      getByTestId('teacher-summary-draft_broadcasts-value').props.children,
    ).toBe('—');
    expect(
      getByTestId('teacher-summary-notifications_received-value').props
        .children,
    ).toBe('—');
    expect(
      getByTestId('teacher-summary-unread_notifications-value').props.children,
    ).toBe('—');
    expect(
      getByTestId('teacher-summary-communication_activity-value').props
        .children,
    ).toBe('—');

    expect(getByTestId('teacher-recent-broadcasts-loading')).toBeTruthy();
    expect(getByTestId('teacher-recent-notifications-loading')).toBeTruthy();
    expect(getByTestId('teacher-recent-activity-loading')).toBeTruthy();
    expect(
      within(getByTestId('teacher-quick-action-notifications')).getByText(
        'Notifications (—)',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-quick-action-drafts')).getByText(
        'Drafts (0)',
      ),
    ).toBeTruthy();
  });

  it('renders summary cards, recent broadcasts, notifications, quick actions and activity', async () => {
    const {broadcastsSpy, notificationsSpy, unreadSpy} = mockBaseApis();

    const {findByTestId, getByTestId, getByText, queryByTestId} =
      await renderScreen();

    expect(await findByTestId('teacher-broadcast-row-2')).toBeTruthy();
    expect(await findByTestId('teacher-notification-row-51')).toBeTruthy();

    expect(broadcastsSpy).toHaveBeenCalledTimes(1);
    expect(notificationsSpy).toHaveBeenCalledWith({
      page: 1,
      page_size: 100,
      sort: 'newest',
    });
    expect(unreadSpy).toHaveBeenCalledTimes(1);

    expect(getByText('Communication & Notifications')).toBeTruthy();
    expect(
      getByText(
        'Manage announcements, broadcasts and stay updated with school notifications.',
      ),
    ).toBeTruthy();

    const totalCard = getByTestId('teacher-summary-total_broadcasts');
    expect(within(totalCard).getByText('4')).toBeTruthy();
    expect(within(totalCard).getByText('Total Broadcasts')).toBeTruthy();
    expect(within(totalCard).getByText('Created by you')).toBeTruthy();

    const publishedCard = getByTestId('teacher-summary-published_broadcasts');
    expect(within(publishedCard).getByText('3')).toBeTruthy();
    expect(
      within(publishedCard).getByText('Published Broadcasts'),
    ).toBeTruthy();
    expect(
      within(publishedCard).getByText('Visible to recipients'),
    ).toBeTruthy();

    const draftCard = getByTestId('teacher-summary-draft_broadcasts');
    expect(within(draftCard).getByText('1')).toBeTruthy();
    expect(within(draftCard).getByText('Draft Broadcasts')).toBeTruthy();
    expect(within(draftCard).getByText('Saved for later')).toBeTruthy();

    const receivedCard = getByTestId(
      'teacher-summary-notifications_received',
    );
    expect(within(receivedCard).getByText('8')).toBeTruthy();
    expect(
      within(receivedCard).getByText('Notifications Received'),
    ).toBeTruthy();
    expect(
      within(receivedCard).getByText('Updates for your account'),
    ).toBeTruthy();

    const unreadCard = getByTestId('teacher-summary-unread_notifications');
    expect(within(unreadCard).getByText('2')).toBeTruthy();
    expect(
      within(unreadCard).getByText('Unread Notifications'),
    ).toBeTruthy();
    expect(
      within(unreadCard).getByText('Awaiting your review'),
    ).toBeTruthy();

    const activityCard = getByTestId(
      'teacher-summary-communication_activity',
    );
    expect(within(activityCard).getByText('5')).toBeTruthy();
    expect(
      within(activityCard).getByText('Communication Activity'),
    ).toBeTruthy();
    expect(within(activityCard).getByText('In the last 30 days')).toBeTruthy();

    expect(getByText('Recent Broadcasts')).toBeTruthy();
    expect(getByText('Recent Notifications')).toBeTruthy();
    expect(getByText('Quick Actions')).toBeTruthy();
    expect(getByText('Recent Communication Activity')).toBeTruthy();

    const broadcastList = getByTestId('teacher-recent-broadcasts-list');
    expect(within(broadcastList).getAllByText(/Dec 2026|Oct 2026/)).toHaveLength(
      4,
    );
    const draftRow = getByTestId('teacher-broadcast-row-2');
    expect(within(draftRow).getByText('Draft notice')).toBeTruthy();
    expect(within(draftRow).getByText('Draft')).toBeTruthy();
    expect(within(draftRow).getByText('Class #5')).toBeTruthy();
    expect(
      within(draftRow).getByText('25 Dec 2026, 9:00 AM'),
    ).toBeTruthy();
    const publishedRow = getByTestId('teacher-broadcast-row-1');
    expect(within(publishedRow).getByText('Early closure')).toBeTruthy();
    expect(within(publishedRow).getByText('Published')).toBeTruthy();
    expect(within(publishedRow).getByText('School-wide')).toBeTruthy();
    expect(
      within(publishedRow).getByText('20 Dec 2026, 9:00 AM'),
    ).toBeTruthy();
    expect(queryByTestId('teacher-broadcast-row-5')).toBeNull();

    const notificationList = getByTestId('teacher-recent-notifications-list');
    const rows = within(notificationList).getAllByText(
      /Marks published|Attendance alert|General notice/,
    );
    expect(rows).toHaveLength(3);

    const unreadRow = getByTestId('teacher-notification-row-51');
    expect(within(unreadRow).getByText('Marks published')).toBeTruthy();
    expect(
      within(unreadRow).getByText(LONG_MESSAGE_SNIPPET),
    ).toBeTruthy();
    expect(within(unreadRow).getByText('26 Dec, 10:00 AM')).toBeTruthy();
    expect(
      getByTestId('teacher-notification-unread-51').props.accessibilityLabel,
    ).toBe('Unread');

    const readRow = getByTestId('teacher-notification-row-52');
    expect(within(readRow).getByText('Attendance alert')).toBeTruthy();
    expect(
      within(readRow).getByText('Attendance was not marked for Grade 5.'),
    ).toBeTruthy();
    expect(within(readRow).getByText('22 Dec, 8:00 AM')).toBeTruthy();
    expect(queryByTestId('teacher-notification-unread-52')).toBeNull();

    expect(
      within(getByTestId('teacher-quick-action-create-broadcast')).getByText(
        'Create Broadcast',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-quick-action-sent-broadcasts')).getByText(
        'Sent Broadcasts',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-quick-action-notifications')).getByText(
        'Notifications (2)',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-quick-action-drafts')).getByText(
        'Drafts (1)',
      ),
    ).toBeTruthy();

    const activityList = getByTestId('teacher-recent-activity-list');
    expect(within(activityList).getAllByText(/Draft saved|Broadcast published|Notification received/)).toHaveLength(
      4,
    );
    const notificationActivity = getByTestId(
      'teacher-activity-notification-51',
    );
    expect(
      within(notificationActivity).getByText('Notification received'),
    ).toBeTruthy();
    expect(within(notificationActivity).getByText('Marks published')).toBeTruthy();
    expect(
      within(notificationActivity).getByText('26 Dec, 10:00 AM'),
    ).toBeTruthy();
    const draftActivity = getByTestId('teacher-activity-broadcast-2');
    expect(within(draftActivity).getByText('Draft saved')).toBeTruthy();
    expect(within(draftActivity).getByText('Draft notice')).toBeTruthy();
    expect(within(draftActivity).getByText('25 Dec, 9:00 AM')).toBeTruthy();
    const publishedActivity = getByTestId('teacher-activity-broadcast-1');
    expect(
      within(publishedActivity).getByText('Broadcast published'),
    ).toBeTruthy();
    expect(within(publishedActivity).getByText('Early closure')).toBeTruthy();
    expect(
      within(publishedActivity).getByText('20 Dec, 10:00 AM'),
    ).toBeTruthy();
    expect(queryByTestId('teacher-activity-broadcast-3')).toBeNull();
    expect(queryByTestId('teacher-activity-broadcast-4')).toBeNull();
    expect(queryByTestId('teacher-activity-broadcast-5')).toBeNull();
    expect(queryByTestId('teacher-communication-notice-banner')).toBeNull();
    expect(queryByTestId('teacher-communication-error-banner')).toBeNull();
  });

  it('shows deferred notices for broadcast actions instead of dead links', async () => {
    mockBaseApis();
    const navigation = {navigate: jest.fn()};
    const {findByTestId, getByTestId, queryByTestId} = await renderScreen(
      navigation,
    );
    await findByTestId('teacher-broadcast-row-2');
    await findByTestId('teacher-notification-row-51');

    const deferredActions = [
      'teacher-header-create-broadcast',
      'teacher-header-sent-broadcasts',
      'teacher-header-drafts',
      'teacher-summary-total_broadcasts',
      'teacher-summary-published_broadcasts',
      'teacher-summary-draft_broadcasts',
      'teacher-summary-communication_activity',
      'teacher-recent-broadcasts-view-all',
      'teacher-broadcast-row-2',
      'teacher-quick-action-create-broadcast',
      'teacher-quick-action-sent-broadcasts',
      'teacher-quick-action-drafts',
      'teacher-activity-broadcast-2',
    ];

    for (const testID of deferredActions) {
      await fireEvent.press(getByTestId(testID));
      expect(
        within(getByTestId('teacher-communication-notice-banner')).getByText(
          TEACHER_BROADCAST_DEFERRED_MESSAGE,
        ),
      ).toBeTruthy();
    }
    expect(navigation.navigate).not.toHaveBeenCalled();
    expect(queryByTestId('teacher-communication-error-banner')).toBeNull();
  });

  it('navigates all notification actions to the teacher inbox and clears notices', async () => {
    mockBaseApis();
    const navigation = {navigate: jest.fn()};
    const {findByTestId, getByTestId, queryByTestId} = await renderScreen(
      navigation,
    );
    await findByTestId('teacher-notification-row-51');

    // Show a notice first so navigation clearing it can be verified.
    await fireEvent.press(getByTestId('teacher-header-create-broadcast'));
    expect(getByTestId('teacher-communication-notice-banner')).toBeTruthy();

    const notificationActions = [
      'teacher-header-notifications',
      'teacher-summary-notifications_received',
      'teacher-summary-unread_notifications',
      'teacher-recent-notifications-view-all',
      'teacher-notification-row-51',
      'teacher-quick-action-notifications',
      'teacher-activity-notification-51',
    ];

    for (const testID of notificationActions) {
      await fireEvent.press(getByTestId(testID));
      expect(navigation.navigate).toHaveBeenLastCalledWith('Notifications');
      expect(queryByTestId('teacher-communication-notice-banner')).toBeNull();
      if (testID !== 'teacher-activity-notification-51') {
        await fireEvent.press(getByTestId('teacher-header-create-broadcast'));
      }
    }
    expect(
      navigation.navigate.mock.calls.filter(
        call => call[0] === 'Notifications',
      ),
    ).toHaveLength(notificationActions.length);
  });

  it('shows the broadcast error banner and section unavailable states', async () => {
    jest
      .spyOn(broadcastApi, 'listBroadcasts')
      .mockRejectedValue(new Error('Broadcasts unavailable'));
    jest
      .spyOn(notificationsApi, 'getTeacherNotifications')
      .mockResolvedValue(listResponse([], {total: 0}));
    jest
      .spyOn(notificationsApi, 'getTeacherUnreadCount')
      .mockResolvedValue({count: 0});

    const {findByText, getByText, getByTestId, queryByTestId} =
      await renderScreen();

    expect(await findByText('Broadcasts unavailable')).toBeTruthy();
    expect(getByTestId('teacher-communication-error-banner')).toBeTruthy();

    // Broadcast and activity sections are unavailable instead of showing
    // misleading empty states.
    expect(
      await findByText('Recent broadcasts unavailable'),
    ).toBeTruthy();
    expect(getByTestId('teacher-recent-broadcasts-error')).toBeTruthy();
    expect(queryByTestId('teacher-recent-broadcasts-empty')).toBeNull();
    expect(await findByText('Recent activity unavailable')).toBeTruthy();
    expect(getByTestId('teacher-recent-activity-error')).toBeTruthy();
    expect(queryByTestId('teacher-recent-activity-empty')).toBeNull();

    // Notifications loaded successfully (empty), so its empty state remains.
    expect(await findByText("You're all caught up")).toBeTruthy();
    expect(
      getByText('New notices for your teacher account will appear here.'),
    ).toBeTruthy();

    // Dependent counts show unavailable placeholders, not zero.
    expect(
      within(getByTestId('teacher-summary-total_broadcasts')).getByText('—'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-summary-published_broadcasts')).getByText(
        '—',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-summary-draft_broadcasts')).getByText('—'),
    ).toBeTruthy();
    expect(
      within(
        getByTestId('teacher-summary-communication_activity'),
      ).getByText('—'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-quick-action-drafts')).getByText(
        'Drafts (—)',
      ),
    ).toBeTruthy();

    // Notifications counts still reflect the successful response.
    expect(
      within(
        getByTestId('teacher-summary-notifications_received'),
      ).getByText('0'),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-quick-action-notifications')).getByText(
        'Notifications (0)',
      ),
    ).toBeTruthy();
  });

  it('shows the notifications error banner while keeping broadcasts visible', async () => {
    jest
      .spyOn(broadcastApi, 'listBroadcasts')
      .mockResolvedValue([makeBroadcast()]);
    jest
      .spyOn(notificationsApi, 'getTeacherNotifications')
      .mockRejectedValue(new Error('Notifications unavailable'));
    jest
      .spyOn(notificationsApi, 'getTeacherUnreadCount')
      .mockResolvedValue({count: 1});

    const {findByText, findByTestId, getByTestId, queryByTestId} =
      await renderScreen();

    expect(await findByText('Notifications unavailable')).toBeTruthy();
    expect(await findByTestId('teacher-broadcast-row-1')).toBeTruthy();

    // Notifications and activity sections are unavailable (not empty states).
    expect(
      await findByText('Recent notifications unavailable'),
    ).toBeTruthy();
    expect(getByTestId('teacher-recent-notifications-error')).toBeTruthy();
    expect(queryByTestId('teacher-recent-notifications-empty')).toBeNull();
    expect(await findByText('Recent activity unavailable')).toBeTruthy();
    expect(getByTestId('teacher-recent-activity-error')).toBeTruthy();
    expect(queryByTestId('teacher-recent-activity-empty')).toBeNull();

    expect(
      within(
        getByTestId('teacher-summary-notifications_received'),
      ).getByText('—'),
    ).toBeTruthy();
    expect(
      within(
        getByTestId('teacher-summary-communication_activity'),
      ).getByText('—'),
    ).toBeTruthy();
    // Unread count endpoint succeeded independently of the notification list.
    expect(
      within(getByTestId('teacher-summary-unread_notifications')).getByText(
        '1',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-quick-action-notifications')).getByText(
        'Notifications (1)',
      ),
    ).toBeTruthy();
    // Broadcast counts remain visible because broadcasts loaded successfully.
    expect(
      within(getByTestId('teacher-summary-total_broadcasts')).getByText('1'),
    ).toBeTruthy();
  });

  it('shows the unread-count failure in the error banner and unavailable placeholder', async () => {
    jest
      .spyOn(broadcastApi, 'listBroadcasts')
      .mockResolvedValue([makeBroadcast()]);
    jest
      .spyOn(notificationsApi, 'getTeacherNotifications')
      .mockResolvedValue(listResponse(NOTIFICATIONS, {total: 8}));
    jest
      .spyOn(notificationsApi, 'getTeacherUnreadCount')
      .mockRejectedValue(new Error('Unread count unavailable'));

    const {findByText, findByTestId, getByTestId} = await renderScreen();

    expect(await findByText('Unread count unavailable')).toBeTruthy();
    expect(getByTestId('teacher-communication-error-banner')).toBeTruthy();
    // The notification list still rendered normally.
    expect(await findByTestId('teacher-notification-row-51')).toBeTruthy();
    expect(
      within(
        getByTestId('teacher-summary-notifications_received'),
      ).getByText('8'),
    ).toBeTruthy();
    // Failed unread count shows unavailable instead of a confirmed zero.
    expect(
      within(getByTestId('teacher-summary-unread_notifications')).getByText(
        '—',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('teacher-quick-action-notifications')).getByText(
        'Notifications (—)',
      ),
    ).toBeTruthy();
    // Activity does not depend on the unread count endpoint
    // (1 recent broadcast + 2 recent notifications).
    expect(
      within(
        getByTestId('teacher-summary-communication_activity'),
      ).getByText('3'),
    ).toBeTruthy();
  });

  it('warns when the notification page is capped at 100 rows', async () => {
    const hundred = Array.from({length: 100}, (_, index) =>
      makeNotification({
        notification_id: index + 1,
        title: `Notice ${index + 1}`,
        created_at: `2026-12-${String((index % 28) + 1).padStart(2, '0')}T08:00:00`,
      }),
    );
    mockBaseApis({
      broadcasts: [],
      notifications: hundred,
      notificationTotal: 150,
      unreadCount: 4,
    });

    const {findByTestId, getByTestId} = await renderScreen();
    await waitFor(() => {
      expect(getByTestId('teacher-recent-notifications-list')).toBeTruthy();
    });

    expect(
      within(getByTestId('teacher-summary-communication_activity')).getByText(
        'In the last 30 days (may be more)',
      ),
    ).toBeTruthy();
    // Only the five most recent notifications are rendered in the panel.
    expect(
      getByTestId('teacher-recent-notifications-list').props.children,
    ).toHaveLength(5);
    expect(await findByTestId('teacher-notification-row-1')).toBeTruthy();
  });
});
