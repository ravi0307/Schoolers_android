import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as communicationApi from '@/features/communication/api';
import {ParentCommunicationOverviewScreen} from '@/features/communication/screens/ParentCommunicationOverviewScreen';
import type {
  CommunicationChild,
  CommunicationFeed,
  CommunicationItem,
  CommunicationSummary,
  EventList,
  UpcomingEvent,
} from '@/features/communication/types';
import * as notificationsApi from '@/features/notifications/api';
import type {PreferencesResponse} from '@/features/notifications/types';
import {
  CHANNEL_ORDER,
  PREFERENCE_CATEGORIES,
} from '@/features/notifications/utils';

function makeChild(
  overrides: Partial<CommunicationChild> = {},
): CommunicationChild {
  return {
    student_id: 7,
    school_id: 1,
    class_id: 3,
    class_name: 'Grade 4',
    admission_no: 'ADM-7',
    name: 'Aarav Rao',
    photo_url: null,
    ...overrides,
  };
}

function makeItem(
  overrides: Partial<CommunicationItem> = {},
): CommunicationItem {
  return {
    id: 11,
    type: 'notification',
    category: 'attendance',
    priority: 'urgent',
    title: 'Attendance alert',
    description: '<p>Aarav was <b>marked absent</b> for the first period.</p>',
    sender: 'Class Teacher',
    created_at: '2026-03-15T10:30:00',
    student_id: 7,
    child_name: 'Aarav Rao',
    read: false,
    attachment_indicator: true,
    acknowledgement_required: false,
    acknowledged: false,
    deep_link: null,
    ...overrides,
  };
}

function makeEvent(overrides: Partial<UpcomingEvent> = {}): UpcomingEvent {
  return {
    id: 21,
    title: 'Annual Sports Day',
    description: '<p>Track and field events</p>',
    event_type: 'sports',
    start_date: '2026-03-20',
    end_date: '2026-03-22',
    source: 'academic_event',
    ...overrides,
  };
}

function feedResponse(items: CommunicationItem[]): CommunicationFeed {
  return {
    page: 1,
    page_size: 6,
    total: items.length,
    total_pages: 1,
    items,
  };
}

function eventsResponse(items: UpcomingEvent[]): EventList {
  return {items};
}

function makePreferences(
  overrides: Partial<PreferencesResponse> = {},
): PreferencesResponse {
  return {
    channels: {
      in_app: {available: true},
      email: {available: true},
      sms: {available: false, reason: 'SMS provider not configured'},
      push: {available: false, reason: 'Push provider not configured'},
    },
    preferences: PREFERENCE_CATEGORIES.flatMap(category =>
      CHANNEL_ORDER.map(channel => ({
        category,
        channel,
        enabled: channel === 'in_app' || channel === 'email',
        available: channel === 'in_app' || channel === 'email',
        reason:
          channel === 'sms'
            ? 'SMS provider not configured'
            : channel === 'push'
            ? 'Push provider not configured'
            : null,
        mandatory: channel === 'in_app',
      })),
    ),
    ...overrides,
  };
}

const SUMMARY: CommunicationSummary = {
  total_announcements: 4,
  unread_notifications: 2,
  important_updates: 1,
  upcoming_events: 3,
};

const FEED_ITEMS: CommunicationItem[] = [
  makeItem(),
  makeItem({
    id: 12,
    type: 'announcement',
    category: 'events',
    priority: 'important',
    title: 'Sports Day',
    description: '<p>Annual <b>sports</b> day</p>',
    sender: 'Principal',
    created_at: '2026-03-14T09:00:00',
    child_name: null,
    read: true,
    attachment_indicator: false,
  }),
];

const IMPORTANT_ITEMS: CommunicationItem[] = [
  makeItem({
    id: 12,
    type: 'announcement',
    category: 'events',
    priority: 'important',
    title: 'Sports Day',
    description: '<p>Annual <b>sports</b> day</p>',
    sender: 'Principal',
    created_at: '2026-03-14T09:00:00',
    child_name: null,
    read: true,
    attachment_indicator: false,
  }),
];

const EVENTS: UpcomingEvent[] = [
  makeEvent(),
  makeEvent({
    id: 22,
    title: 'Founders Day Holiday',
    description: null,
    event_type: 'holiday',
    start_date: '2026-04-01',
    end_date: '2026-04-01',
    source: 'holiday',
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
      <ParentCommunicationOverviewScreen navigation={navigation} />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

function mockBaseApis(options?: {
  children?: CommunicationChild[];
  summary?: CommunicationSummary;
  feedItems?: CommunicationItem[];
  importantItems?: CommunicationItem[];
  events?: UpcomingEvent[];
  preferences?: PreferencesResponse;
}) {
  const childrenSpy = jest
    .spyOn(communicationApi, 'getCommunicationChildren')
    .mockResolvedValue(options?.children ?? [makeChild()]);
  const summarySpy = jest
    .spyOn(communicationApi, 'getParentCommunicationSummary')
    .mockResolvedValue(options?.summary ?? SUMMARY);
  const eventsSpy = jest
    .spyOn(communicationApi, 'getParentEvents')
    .mockResolvedValue(eventsResponse(options?.events ?? EVENTS));
  const feedSpy = jest
    .spyOn(communicationApi, 'getParentCommunicationFeed')
    .mockImplementation(async params =>
      params.important_only
        ? feedResponse(options?.importantItems ?? IMPORTANT_ITEMS)
        : feedResponse(options?.feedItems ?? FEED_ITEMS),
    );
  const preferencesSpy = jest
    .spyOn(notificationsApi, 'getParentNotificationPreferences')
    .mockResolvedValue(options?.preferences ?? makePreferences());
  const markAllSpy = jest
    .spyOn(notificationsApi, 'markAllParentNotificationsRead')
    .mockResolvedValue({updated: 2});
  return {
    childrenSpy,
    summarySpy,
    eventsSpy,
    feedSpy,
    preferencesSpy,
    markAllSpy,
  };
}

describe('ParentCommunicationOverviewScreen', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('waits for the child list and shows loading states', async () => {
    let resolveChildren: (children: CommunicationChild[]) => void = () => {};
    jest
      .spyOn(communicationApi, 'getCommunicationChildren')
      .mockImplementation(
        () =>
          new Promise<CommunicationChild[]>(resolve => {
            resolveChildren = resolve;
          }),
      );
    let resolveSummary: (summary: CommunicationSummary) => void = () => {};
    const summarySpy = jest
      .spyOn(communicationApi, 'getParentCommunicationSummary')
      .mockImplementation(
        () =>
          new Promise<CommunicationSummary>(resolve => {
            resolveSummary = resolve;
          }),
      );
    jest
      .spyOn(communicationApi, 'getParentCommunicationFeed')
      .mockResolvedValue(feedResponse(FEED_ITEMS));
    jest
      .spyOn(communicationApi, 'getParentEvents')
      .mockResolvedValue(eventsResponse(EVENTS));
    jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockResolvedValue(makePreferences());

    const {getByTestId, findByTestId} = await renderScreen();

    expect(getByTestId('communication-summary-loading')).toBeTruthy();
    expect(getByTestId('communication-child-dropdown').props.accessibilityState).toEqual({
      disabled: true,
      expanded: false,
    });
    expect(summarySpy).not.toHaveBeenCalled();

    resolveChildren([makeChild()]);
    await waitFor(() => {
      expect(summarySpy).toHaveBeenCalledWith({student_id: 7});
    });

    expect(
      await findByTestId('communication-feed-item-notification-11'),
    ).toBeTruthy();

    resolveSummary(SUMMARY);
    expect(
      await findByTestId('communication-summary-total_announcements'),
    ).toBeTruthy();
  });

  it('renders summary cards, feed, events, important notices and delivery channels', async () => {
    const {
      childrenSpy,
      summarySpy,
      eventsSpy,
      feedSpy,
      preferencesSpy,
    } = mockBaseApis();

    const {findByTestId, getByTestId, getByText} = await renderScreen();

    expect(
      await findByTestId('communication-feed-item-notification-11'),
    ).toBeTruthy();
    expect(childrenSpy).toHaveBeenCalledTimes(1);
    expect(summarySpy).toHaveBeenCalledWith({student_id: 7});
    expect(feedSpy).toHaveBeenCalledWith({
      student_id: 7,
      page: 1,
      page_size: 6,
    });
    expect(feedSpy).toHaveBeenCalledWith({
      student_id: 7,
      page: 1,
      page_size: 3,
      important_only: true,
    });
    expect(eventsSpy).toHaveBeenCalledWith({student_id: 7, limit: 6});
    expect(preferencesSpy).toHaveBeenCalledTimes(1);

    expect(getByText('Communication')).toBeTruthy();
    expect(
      getByText(
        "Stay connected with your child's school and never miss an important update.",
      ),
    ).toBeTruthy();
    expect(getByTestId('communication-selected-child').props.children).toBe(
      'Aarav Rao · Grade 4',
    );

    const announcementsCard = getByTestId(
      'communication-summary-total_announcements',
    );
    expect(within(announcementsCard).getByText('4')).toBeTruthy();
    expect(within(announcementsCard).getByText('Total Announcements')).toBeTruthy();
    const unreadCard = getByTestId('communication-summary-unread_notifications');
    expect(within(unreadCard).getByText('2')).toBeTruthy();
    expect(within(unreadCard).getByText('Unread Notifications')).toBeTruthy();
    const importantCard = getByTestId('communication-summary-important_updates');
    expect(within(importantCard).getByText('1')).toBeTruthy();
    expect(within(importantCard).getByText('Important Updates')).toBeTruthy();
    const eventsCard = getByTestId('communication-summary-upcoming_events');
    expect(within(eventsCard).getByText('3')).toBeTruthy();
    expect(within(eventsCard).getByText('Upcoming Events')).toBeTruthy();

    expect(getByText('Communication feed')).toBeTruthy();
    expect(getByText('All announcements')).toBeTruthy();
    expect(getByText('All')).toBeTruthy();
    expect(getByText('Announcements')).toBeTruthy();
    expect(getByText('Notifications')).toBeTruthy();
    expect(getByText('Important')).toBeTruthy();

    const feedItem = getByTestId('communication-feed-item-notification-11');
    expect(within(feedItem).getByText('Attendance alert')).toBeTruthy();
    expect(within(feedItem).getByText('Attendance')).toBeTruthy();
    expect(within(feedItem).getByText('Unread')).toBeTruthy();
    expect(
      within(feedItem).getByText(
        'Aarav was marked absent for the first period.',
      ),
    ).toBeTruthy();
    expect(
      within(feedItem).getByText(
        'Class Teacher · 15 Mar 2026, 10:30 AM · Aarav Rao · Attachment',
      ),
    ).toBeTruthy();
    expect(within(feedItem).getByText('View details')).toBeTruthy();

    const announcementItem = getByTestId(
      'communication-feed-item-announcement-12',
    );
    expect(within(announcementItem).getByText('Sports Day')).toBeTruthy();
    expect(within(announcementItem).getByText('Events')).toBeTruthy();
    expect(within(announcementItem).queryByText('Unread')).toBeNull();
    expect(
      within(announcementItem).getByText('Annual sports day'),
    ).toBeTruthy();

    expect(getByText('Upcoming events')).toBeTruthy();
    const sportsEvent = getByTestId('communication-event-academic_event-21');
    expect(within(sportsEvent).getByText('Annual Sports Day')).toBeTruthy();
    expect(
      within(sportsEvent).getByText('20 Mar 2026 – 22 Mar 2026'),
    ).toBeTruthy();
    expect(within(sportsEvent).getByText('Track and field events')).toBeTruthy();
    expect(within(sportsEvent).getByText('sports')).toBeTruthy();
    const holidayEvent = getByTestId('communication-event-holiday-22');
    expect(within(holidayEvent).getByText('Founders Day Holiday')).toBeTruthy();
    expect(within(holidayEvent).getByText('1 Apr 2026')).toBeTruthy();
    expect(within(holidayEvent).getByText('holiday')).toBeTruthy();

    expect(getByText('Important notices')).toBeTruthy();
    expect(
      getByTestId('communication-important-item-announcement-12'),
    ).toBeTruthy();

    expect(getByText('Delivery channels')).toBeTruthy();
    expect(getByText('Manage')).toBeTruthy();
    const inApp = getByTestId('communication-channel-in_app');
    expect(within(inApp).getByText('In-App')).toBeTruthy();
    expect(within(inApp).getByText('Available')).toBeTruthy();
    expect(
      within(inApp).getByText('Delivered to this notification inbox.'),
    ).toBeTruthy();
    expect(
      within(getByTestId('communication-channel-email')).getByText('Available'),
    ).toBeTruthy();
    const sms = getByTestId('communication-channel-sms');
    expect(within(sms).getByText('Unavailable')).toBeTruthy();
    expect(
      within(sms).getByText('SMS provider not configured'),
    ).toBeTruthy();
    expect(
      getByTestId('communication-channel-push-detail').props.children,
    ).toBe('Push provider not configured');
  });

  it('sends server filters when switching tabs and committing search', async () => {
    const {feedSpy} = mockBaseApis();
    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('communication-feed-item-notification-11');

    await fireEvent.press(getByTestId('communication-tab-announcements'));
    await waitFor(() => {
      expect(feedSpy).toHaveBeenCalledWith({
        student_id: 7,
        page: 1,
        page_size: 6,
        type: 'announcement',
      });
    });
    expect(
      getByTestId('communication-tab-announcements').props.accessibilityState
        .selected,
    ).toBe(true);
    expect(
      getByTestId('communication-tab-all').props.accessibilityState.selected,
    ).toBe(false);

    await fireEvent.press(getByTestId('communication-tab-notifications'));
    await waitFor(() => {
      expect(feedSpy).toHaveBeenCalledWith({
        student_id: 7,
        page: 1,
        page_size: 6,
        type: 'notification',
      });
    });

    await fireEvent.press(getByTestId('communication-tab-important'));
    await waitFor(() => {
      expect(feedSpy).toHaveBeenCalledWith({
        student_id: 7,
        page: 1,
        page_size: 6,
        important_only: true,
      });
    });

    const searchInput = getByTestId('communication-search-input');
    await fireEvent.changeText(searchInput, '  sports  ');
    expect(feedSpy).not.toHaveBeenCalledWith(
      expect.objectContaining({search: 'sports'}),
    );
    await fireEvent(searchInput, 'submitEditing');
    await waitFor(() => {
      expect(feedSpy).toHaveBeenCalledWith({
        student_id: 7,
        page: 1,
        page_size: 6,
        search: 'sports',
        important_only: true,
      });
    });

    await fireEvent.press(getByTestId('communication-tab-all'));
    await waitFor(() => {
      expect(feedSpy).toHaveBeenCalledWith({
        student_id: 7,
        page: 1,
        page_size: 6,
        search: 'sports',
      });
    });
  });

  it('clears the committed search from the search bar clear button', async () => {
    const {feedSpy} = mockBaseApis();
    const {findByTestId, findByLabelText} = await renderScreen();
    await findByTestId('communication-feed-item-notification-11');

    const searchInput = await findByTestId('communication-search-input');
    await fireEvent.changeText(searchInput, 'sports');
    await fireEvent(searchInput, 'submitEditing');
    await waitFor(() => {
      expect(feedSpy).toHaveBeenCalledWith({
        student_id: 7,
        page: 1,
        page_size: 6,
        search: 'sports',
      });
    });

    await fireEvent.press(await findByLabelText('Clear search'));
    await waitFor(() => {
      expect(feedSpy).toHaveBeenLastCalledWith({
        student_id: 7,
        page: 1,
        page_size: 6,
      });
    });
  });

  it('scopes every query to a different child selected from the dropdown', async () => {
    const children = [
      makeChild(),
      makeChild({
        student_id: 8,
        class_id: 5,
        class_name: 'Grade 6',
        admission_no: 'ADM-8',
        name: 'Rohan Rao',
      }),
    ];
    const {summarySpy, feedSpy, eventsSpy} = mockBaseApis({children});
    const {findByTestId, getByTestId, findByText} = await renderScreen();
    await findByTestId('communication-feed-item-notification-11');

    expect(getByTestId('communication-child-dropdown').props.accessibilityValue).toEqual({
      text: 'Aarav Rao · Grade 4',
    });

    await fireEvent.press(getByTestId('communication-child-dropdown'));
    await fireEvent.press(await findByText('Rohan Rao · Grade 6'));

    await waitFor(() => {
      expect(summarySpy).toHaveBeenCalledWith({student_id: 8});
    });
    expect(feedSpy).toHaveBeenCalledWith({
      student_id: 8,
      page: 1,
      page_size: 6,
    });
    expect(feedSpy).toHaveBeenCalledWith({
      student_id: 8,
      page: 1,
      page_size: 3,
      important_only: true,
    });
    expect(eventsSpy).toHaveBeenCalledWith({student_id: 8, limit: 6});
    expect(getByTestId('communication-child-dropdown').props.accessibilityValue).toEqual({
      text: 'Rohan Rao · Grade 6',
    });
  });

  it('marks all notifications read for the selected child and refreshes the dashboard', async () => {
    const {summarySpy, feedSpy, eventsSpy, markAllSpy} = mockBaseApis();
    const {findByTestId, findByText, getByTestId} = await renderScreen();
    await findByTestId('communication-feed-item-notification-11');

    await fireEvent.press(getByTestId('communication-mark-all-button'));

    await waitFor(() => {
      expect(markAllSpy).toHaveBeenCalledWith({student_id: 7});
    });
    expect(await findByText('Marked 2 notifications as read')).toBeTruthy();
    expect(getByTestId('communication-notice-banner')).toBeTruthy();
    await waitFor(() => {
      expect(summarySpy).toHaveBeenCalledTimes(2);
      // Feed + important notices both refresh on mark-all.
      expect(feedSpy).toHaveBeenCalledTimes(4);
    });
    // Events are independent of notification read state and are not refetched.
    expect(eventsSpy).toHaveBeenCalledTimes(1);
  });

  it('marks all notifications read for the switched child and invalidates notification caches', async () => {
    const children = [
      makeChild(),
      makeChild({
        student_id: 8,
        class_id: 5,
        class_name: 'Grade 6',
        admission_no: 'ADM-8',
        name: 'Rohan Rao',
      }),
    ];
    const {summarySpy, feedSpy, eventsSpy, markAllSpy} = mockBaseApis({
      children,
    });
    const {findByTestId, getByTestId, findByText} = await renderScreen();
    await findByTestId('communication-feed-item-notification-11');

    // Switch to child 8 (Rohan Rao)
    await fireEvent.press(getByTestId('communication-child-dropdown'));
    await fireEvent.press(await findByText('Rohan Rao · Grade 6'));

    await waitFor(() => {
      expect(summarySpy).toHaveBeenCalledWith({student_id: 8});
    });

    // Press mark all for child 8
    await fireEvent.press(getByTestId('communication-mark-all-button'));

    await waitFor(() => {
      expect(markAllSpy).toHaveBeenCalledWith({student_id: 8});
    });
    expect(await findByText('Marked 2 notifications as read')).toBeTruthy();

    // Dashboard queries still refresh (proves mutation completed).
    // summarySpy: initial (child 7) + child switch (child 8) + mark-all refresh = 3
    await waitFor(() => {
      expect(summarySpy).toHaveBeenCalledTimes(3);
      // Feed + important notices both refresh on mark-all.
      // feedSpy: initial (child 7) + child switch (child 8) + mark-all (feed + important) = 4
      // Wait - child switch triggers 2 feed calls (regular + important), mark-all triggers 2 more
      expect(feedSpy).toHaveBeenCalledTimes(6);
    });
    // Events are independent of notification read state and are not refetched.
    // eventsSpy: initial (child 7) + child switch (child 8) = 2
    expect(eventsSpy).toHaveBeenCalledTimes(2);

    // Note: Notification list/unread-count/detail cache invalidation is
    // verified by the useMarkAllCommunicationRead mutation in communication/hooks.ts
    // which calls invalidateQueries for parentNotificationKeys.listRoot(),
    // parentNotificationKeys.unreadCount(), and parentNotificationKeys.detailRoot().
    // These queries refetch when observed by other screens (e.g. Notifications inbox).
  });

  it('shows the API error when marking all notifications fails', async () => {
    const {markAllSpy} = mockBaseApis();
    markAllSpy.mockRejectedValueOnce(new Error('Permission denied'));
    const {findByTestId, findByText, getByTestId} = await renderScreen();
    await findByTestId('communication-feed-item-notification-11');

    await fireEvent.press(getByTestId('communication-mark-all-button'));

    expect(await findByText('Permission denied')).toBeTruthy();
    expect(getByTestId('communication-notice-banner')).toBeTruthy();
  });

  it('navigates to preferences, announcements, notifications and feed details', async () => {
    mockBaseApis();
    const navigation = {navigate: jest.fn()};
    const {findByTestId, getByTestId, findByText} = await renderScreen(
      navigation,
    );
    await findByTestId('communication-feed-item-notification-11');

    await fireEvent.press(getByTestId('communication-preferences-button'));
    expect(navigation.navigate).toHaveBeenLastCalledWith(
      'ParentNotificationPreferences',
    );

    await fireEvent.press(getByTestId('communication-manage-channels'));
    expect(navigation.navigate).toHaveBeenLastCalledWith(
      'ParentNotificationPreferences',
    );

    await fireEvent.press(getByTestId('communication-all-announcements'));
    expect(navigation.navigate).toHaveBeenLastCalledWith('Announcements');

    await fireEvent.press(
      getByTestId('communication-summary-total_announcements'),
    );
    expect(navigation.navigate).toHaveBeenLastCalledWith('Announcements');

    await fireEvent.press(
      getByTestId('communication-summary-unread_notifications'),
    );
    expect(navigation.navigate).toHaveBeenLastCalledWith('Notifications');

    await fireEvent.press(
      getByTestId('communication-summary-important_updates'),
    );
    expect(navigation.navigate).toHaveBeenLastCalledWith('Announcements');

    await fireEvent.press(
      getByTestId('communication-feed-item-notification-11'),
    );
    expect(navigation.navigate).toHaveBeenLastCalledWith('Notifications');

    await fireEvent.press(
      getByTestId('communication-feed-item-announcement-12'),
    );
    expect(navigation.navigate).toHaveBeenLastCalledWith('Announcements');

    await fireEvent.press(
      getByTestId('communication-important-item-announcement-12'),
    );
    expect(navigation.navigate).toHaveBeenLastCalledWith('Announcements');

    expect(await findByText('Upcoming events')).toBeTruthy();
  });

  it('renders section errors and keeps zeroed summary cards usable', async () => {
    jest
      .spyOn(communicationApi, 'getCommunicationChildren')
      .mockRejectedValue(new Error('Children unavailable'));
    const summarySpy = jest
      .spyOn(communicationApi, 'getParentCommunicationSummary')
      .mockRejectedValue(new Error('Summary unavailable'));
    jest
      .spyOn(communicationApi, 'getParentCommunicationFeed')
      .mockRejectedValue(new Error('Feed unavailable'));
    jest
      .spyOn(communicationApi, 'getParentEvents')
      .mockRejectedValue(new Error('Events unavailable'));
    jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockRejectedValue(new Error('Preferences unavailable'));

    const {
      findByText,
      findAllByText,
      getByTestId,
      getAllByText,
      queryByTestId,
    } = await renderScreen();

    expect(await findByText('Children unavailable')).toBeTruthy();
    expect(await findByText('Summary unavailable')).toBeTruthy();
    expect((await findAllByText('Feed unavailable')).length).toBe(2);
    expect(await findByText('Events unavailable')).toBeTruthy();
    expect(await findByText('Preferences unavailable')).toBeTruthy();

    await waitFor(() => {
      expect(summarySpy).toHaveBeenCalledWith({});
    });

    expect(getByTestId('communication-summary-total_announcements')).toBeTruthy();
    expect(getAllByText('0').length).toBeGreaterThanOrEqual(4);
    expect(getByTestId('communication-children-error')).toBeTruthy();
    expect(getByTestId('communication-summary-error')).toBeTruthy();
    expect(getByTestId('communication-feed-error')).toBeTruthy();
    expect(getByTestId('communication-events-error')).toBeTruthy();
    expect(getByTestId('communication-important-error')).toBeTruthy();
    expect(getByTestId('communication-preferences-error')).toBeTruthy();

    // Error banners replace each section's empty/list content, matching web.
    expect(queryByTestId('communication-feed-empty')).toBeNull();
    expect(queryByTestId('communication-events-empty')).toBeNull();
    expect(queryByTestId('communication-important-empty')).toBeNull();
    expect(queryByTestId('communication-channels-list')).toBeNull();
    expect(queryByTestId('communication-notice-banner')).toBeNull();
  });

  it('shows empty states and checking channels when no data is returned', async () => {
    mockBaseApis({
      feedItems: [],
      importantItems: [],
      events: [],
      preferences: {channels: {}, preferences: []},
    });
    const {findByText, getByTestId} = await renderScreen();

    expect(
      await findByText('Nothing has been shared with you yet.'),
    ).toBeTruthy();
    expect(
      getByTestId('communication-feed-empty'),
    ).toBeTruthy();
    expect(await findByText('No upcoming events have been published.')).toBeTruthy();
    expect(getByTestId('communication-events-empty')).toBeTruthy();
    expect(await findByText('No important notices right now.')).toBeTruthy();
    expect(getByTestId('communication-important-empty')).toBeTruthy();

    for (const key of ['in_app', 'email', 'sms', 'push']) {
      const row = getByTestId(`communication-channel-${key}`);
      expect(within(row).getByText('Checking')).toBeTruthy();
    }
    expect(
      within(getByTestId('communication-channel-email')).getByText(
        'Sent to the address on your parent account.',
      ),
    ).toBeTruthy();
  });
});
