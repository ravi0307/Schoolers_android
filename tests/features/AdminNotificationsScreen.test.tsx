import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as adminNotificationsApi from '@/features/notifications/api';
import {AdminNotificationsScreen} from '@/features/notifications/screens/AdminNotificationsScreen';
import type {AdminNotificationRecord} from '@/features/notifications/types';
import {useAuthStore} from '@/core/auth/authStore';
import type {AuthUser} from '@/core/auth/authTypes';
import type {UserRole} from '@/core/auth/roles';

const NOW = new Date(2026, 11, 30, 10, 0, 0); // Wednesday 30 Dec 2026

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

function makeNotification(
  overrides: Partial<AdminNotificationRecord> = {},
): AdminNotificationRecord {
  return {
    notification_id: 1,
    school_id: 1,
    type: 'General',
    message: 'School closes tomorrow',
    status: 'Unread',
    sent_at: '2026-12-30T09:00:00',
    email_recipients: [],
    sender: 'Master Admin',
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
      <AdminNotificationsScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

type Screen = Awaited<ReturnType<typeof renderScreen>>;

function openSheet(screen: Screen) {
  const modals = screen.root!.queryAll(
    node =>
      node.type === 'Modal' &&
      (node.props as {visible?: boolean}).visible !== false,
  );
  if (modals.length) {
    return within(modals[modals.length - 1] as never);
  }
  const backdrops = screen.queryAllByLabelText('Close sheet');
  if (backdrops.length) {
    return within(backdrops[backdrops.length - 1]);
  }
  throw new Error('No open sheet found');
}

async function chooseDropdown(
  screen: Screen,
  testID: string,
  optionLabel: string,
) {
  await fireEvent.press(screen.getByTestId(testID));
  const modal = openSheet(screen);
  await fireEvent.press(await modal.findByText(optionLabel));
}

async function chooseDate(screen: Screen, testID: string, dayLabel: string) {
  await fireEvent.press(screen.getByTestId(testID));
  let modal: ReturnType<typeof within> | null = null;
  try {
    modal = openSheet(screen);
  } catch {
    modal = null;
  }
  if (modal) {
    await fireEvent.press(await modal.findByLabelText(dayLabel));
  } else {
    await fireEvent.press(await screen.findByLabelText(dayLabel));
  }
}

describe('AdminNotificationsScreen', () => {
  let listNotificationsSpy: jest.SpyInstance;
  let markReadSpy: jest.SpyInstance;

  beforeEach(() => {
    freezeClock();
    useAuthStore.setState({
      status: 'authenticated',
      user: makeUser('admin'),
      meStatus: 'success',
    });
    listNotificationsSpy = jest
      .spyOn(adminNotificationsApi, 'getSchoolNotifications')
      .mockResolvedValue([]);
    markReadSpy = jest
      .spyOn(adminNotificationsApi, 'markSchoolNotificationRead')
      .mockResolvedValue(makeNotification({status: 'Read'}));
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
    jest.useRealTimers();
    useAuthStore.setState({
      status: 'bootstrapping',
      user: null,
      meStatus: 'idle',
    });
  });

  it('shows the loading state while fetching notifications', async () => {
    listNotificationsSpy.mockImplementation(() => new Promise(() => {}));

    const {getByTestId} = await renderScreen();

    expect(getByTestId('admin-notifications-loading')).toBeTruthy();
  });

  it('shows error state and retries loading notifications', async () => {
    listNotificationsSpy
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce([makeNotification({notification_id: 1})]);

    const {findByTestId} = await renderScreen();

    const error = await findByTestId('admin-notifications-error');
    expect(
      within(error).getByText('Could not load notifications'),
    ).toBeTruthy();
    expect(within(error).getByText('Network down')).toBeTruthy();

    await fireEvent.press(within(error).getByText('Retry'));
    expect(await findByTestId('admin-notifications-card-1')).toBeTruthy();
    expect(listNotificationsSpy).toHaveBeenCalledTimes(2);
  });

  it('renders empty state and zero summaries when there are no notifications', async () => {
    const {findByTestId, getByTestId} = await renderScreen();

    const empty = await findByTestId('admin-notifications-empty');
    expect(
      within(empty).getByText('No notifications match your search or filters.'),
    ).toBeTruthy();
    for (const key of ['total', 'unread', 'read', 'recent']) {
      expect(
        within(getByTestId(`admin-notifications-summary-${key}`))
          .getAllByText('0').length,
      ).toBeGreaterThan(0);
    }
  });

  it('renders summaries, cards and details for every notification', async () => {
    listNotificationsSpy.mockResolvedValue([
      makeNotification({
        notification_id: 1,
        type: 'General',
        message: 'School closed tomorrow',
        sent_at: '2026-12-30T09:00:00',
      }),
      makeNotification({
        notification_id: 2,
        type: 'Dues',
        message: 'Class trip permission',
        status: 'Read',
        sent_at: '2026-12-29T09:00:00',
        sender: 'Admin',
      }),
      makeNotification({
        notification_id: 3,
        type: 'Activation',
        message: 'Bus delayed by 10 minutes',
        sent_at: '2026-12-01T09:00:00',
      }),
      makeNotification({
        notification_id: 4,
        type: 'General',
        message: 'Pilot briefing at noon',
        status: 'Read',
        sent_at: '2026-12-30T08:00:00',
      }),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;

    await findByTestId('admin-notifications-card-1');
    expect(
      within(getByTestId('admin-notifications-summary-total')).getAllByText('4')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-notifications-summary-unread')).getAllByText('2')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-notifications-summary-read')).getAllByText('2')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-notifications-summary-recent')).getAllByText('3')
        .length,
    ).toBeGreaterThan(0);

    const ownCard = within(getByTestId('admin-notifications-card-1'));
    expect(ownCard.getByText('Master Admin')).toBeTruthy();
    expect(ownCard.getByText('General')).toBeTruthy();
    expect(ownCard.getByText('Unread')).toBeTruthy();
    expect(ownCard.getAllByText('School closed tomorrow').length).toBeGreaterThan(
      0,
    );
    expect(ownCard.getByText('30 Dec 2026, 9:00 AM')).toBeTruthy();
    expect(getByTestId('admin-notifications-view-1')).toBeTruthy();

    expect(queryByTestId('admin-notifications-card-2')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-notifications-view-2'));
    const sheet = within(await screen.findByTestId('admin-notification-details'));
    expect(sheet.getByText('Notification Details')).toBeTruthy();
    expect(sheet.getAllByText('Class trip permission').length).toBeGreaterThan(0);
    expect(sheet.getAllByText('Admin').length).toBeGreaterThan(0);
    expect(sheet.getAllByText('Dues').length).toBeGreaterThan(0);
    expect(sheet.getAllByText('Read').length).toBeGreaterThan(0);
    expect(sheet.getByText('29 Dec 2026, 9:00 AM')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-notification-details-close'));
    await waitFor(() => {
      expect(queryByTestId('admin-notification-details')).toBeNull();
    });
  });


  it('validates the date range and applies/clears filters', async () => {
    listNotificationsSpy.mockResolvedValue([
      makeNotification({
        notification_id: 1,
        message: 'School closed tomorrow',
        sent_at: '2026-12-30T09:00:00',
      }),
      makeNotification({
        notification_id: 2,
        type: 'Dues',
        message: 'Class trip permission',
        sent_at: '2026-12-29T09:00:00',
      }),
      makeNotification({
        notification_id: 3,
        type: 'Activation',
        message: 'Bus delayed by 10 minutes',
        sent_at: '2026-12-20T09:00:00',
      }),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-notifications-card-1');

    // Invalid range blocks applying.
    await chooseDate(screen, 'admin-notifications-from-filter', '30 December 2026');
    await chooseDate(screen, 'admin-notifications-to-filter', '29 December 2026');
    await fireEvent.press(getByTestId('admin-notifications-apply-filters'));
    expect(
      (await findByTestId('admin-notifications-filter-error')).props.children,
    ).toBe('From date must be on or before To date.');
    expect(queryByTestId('admin-notifications-filters-applied')).toBeNull();

    // Search only narrows after Apply.
    await fireEvent.changeText(getByTestId('admin-notifications-search'), '  trip ');
    expect(getByTestId('admin-notifications-card-1')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-notifications-clear-filters'));
    await waitFor(() => {
      expect(queryByTestId('admin-notifications-filter-error')).toBeNull();
    });
    expect(getByTestId('admin-notifications-card-1')).toBeTruthy();

    await chooseDate(screen, 'admin-notifications-from-filter', '29 December 2026');
    await chooseDate(screen, 'admin-notifications-to-filter', '30 December 2026');
    await fireEvent.press(getByTestId('admin-notifications-apply-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-notifications-card-1')).toBeTruthy();
    });
    expect(queryByTestId('admin-notifications-card-3')).toBeNull();
    expect(getByTestId('admin-notifications-filters-applied')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-notifications-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-notifications-card-1')).toBeTruthy();
    });
    expect(queryByTestId('admin-notifications-filters-applied')).toBeNull();

    // Category filter
    await chooseDropdown(screen, 'admin-notifications-category-filter', 'Dues');
    await fireEvent.press(getByTestId('admin-notifications-apply-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-notifications-card-2')).toBeTruthy();
    });
    expect(queryByTestId('admin-notifications-card-1')).toBeNull();

    // Sort oldest
    await fireEvent.press(getByTestId('admin-notifications-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-notifications-card-1')).toBeTruthy();
    });
    await chooseDropdown(screen, 'admin-notifications-sort-filter', 'Oldest First');
    await fireEvent.press(getByTestId('admin-notifications-apply-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-notifications-card-3')).toBeTruthy();
    });
    const list = within(getByTestId('admin-notifications-list'));
    expect(list.getAllByTestId(/^admin-notifications-card-\d+$/).map(n => n.props.testID)).toEqual([
      'admin-notifications-card-3',
      'admin-notifications-card-2',
      'admin-notifications-card-1',
    ]);
  });

  it('paginates locally at ten notifications per page', async () => {
    listNotificationsSpy.mockResolvedValue(
      Array.from({length: 12}, (_, index) => {
        const id = index + 1;
        return makeNotification({
          notification_id: id,
          message: `Notification number ${id}`,
          sent_at: `2026-12-${String(31 - id).padStart(2, '0')}T09:00:00`,
        });
      }),
    );

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId, getByLabelText} = screen;
    await findByTestId('admin-notifications-card-1');

    expect(getByTestId('admin-notifications-card-10')).toBeTruthy();
    expect(queryByTestId('admin-notifications-card-11')).toBeNull();
    expect(getByLabelText('Page 1 of 2')).toBeTruthy();

    await fireEvent.press(
      within(getByTestId('admin-notifications-pagination')).getByLabelText(
        'Next page',
      ),
    );
    await waitFor(() => {
      expect(getByTestId('admin-notifications-card-11')).toBeTruthy();
    });
    expect(getByTestId('admin-notifications-card-12')).toBeTruthy();
    expect(queryByTestId('admin-notifications-card-1')).toBeNull();
    expect(getByLabelText('Page 2 of 2')).toBeTruthy();

    await fireEvent.press(
      within(getByTestId('admin-notifications-pagination')).getByLabelText(
        'Previous page',
      ),
    );
    await waitFor(() => {
      expect(getByTestId('admin-notifications-card-1')).toBeTruthy();
    });

    // Page size change
    await chooseDropdown(screen, 'admin-notifications-page-size', '5 per page');
    await waitFor(() => {
      expect(queryByTestId('admin-notifications-card-6')).toBeNull();
    });
    expect(getByTestId('admin-notifications-card-5')).toBeTruthy();
  });

  it('marks all as read successfully and refreshes the displayed read state', async () => {
    listNotificationsSpy
      .mockResolvedValueOnce([
        makeNotification({notification_id: 1, status: 'Unread'}),
        makeNotification({notification_id: 2, status: 'Unread'}),
      ])
      .mockResolvedValue([
        makeNotification({notification_id: 1, status: 'Read'}),
        makeNotification({notification_id: 2, status: 'Read'}),
      ]);
    markReadSpy.mockImplementation(async (id: number) =>
      makeNotification({notification_id: id, status: 'Read'}),
    );

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-notifications-card-1');

    await fireEvent.press(getByTestId('admin-notifications-mark-all'));
    const notice = await findByTestId('admin-notifications-notice');
    expect(
      within(notice).getByText('Marked 2 notifications as read'),
    ).toBeTruthy();
    expect(markReadSpy).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(listNotificationsSpy).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(screen.getByTestId('admin-notifications-card-1-status')).toBeTruthy();
    });
    expect(
      within(screen.getByTestId('admin-notifications-summary-unread')).getAllByText(
        '0',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('shows partial failure message when some mark-all reads fail', async () => {
    listNotificationsSpy.mockResolvedValue([
      makeNotification({notification_id: 1, status: 'Unread'}),
      makeNotification({notification_id: 2, status: 'Unread'}),
    ]);
    markReadSpy
      .mockResolvedValueOnce(makeNotification({notification_id: 1, status: 'Read'}))
      .mockRejectedValueOnce(new Error('Network down'));

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-notifications-card-1');

    await fireEvent.press(getByTestId('admin-notifications-mark-all'));
    const notice = await findByTestId('admin-notifications-notice');
    expect(
      within(notice).getByText('1 marked as read, 1 could not be updated'),
    ).toBeTruthy();
  });

  it('shows no unread notifications when none are unread', async () => {
    listNotificationsSpy.mockResolvedValue([
      makeNotification({notification_id: 1, status: 'Read'}),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-notifications-card-1');

    const markAllBtn = getByTestId('admin-notifications-mark-all');
    expect(markAllBtn.props.accessibilityState.disabled).toBeTruthy();

    // Force call through button disabled check bypass
    expect(
      within(getByTestId('admin-notifications-summary-unread'))
        .getAllByText('0').length,
    ).toBeGreaterThan(0);
  });

  it('refreshes notifications when refresh button is pressed', async () => {
    listNotificationsSpy.mockResolvedValue([
      makeNotification({notification_id: 1}),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-notifications-card-1');

    const initialCalls = listNotificationsSpy.mock.calls.length;
    await fireEvent.press(getByTestId('admin-notifications-refresh'));
    await waitFor(() => {
      expect(listNotificationsSpy.mock.calls.length).toBeGreaterThan(
        initialCalls,
      );
    });
  });

  it('filters by read status via summary card taps', async () => {
    listNotificationsSpy.mockResolvedValue([
      makeNotification({notification_id: 1, status: 'Unread'}),
      makeNotification({notification_id: 2, status: 'Read'}),
      makeNotification({
        notification_id: 3,
        status: 'Read',
        sent_at: '2026-12-01T09:00:00',
      }),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-notifications-card-1');

    // Recent tap applies the same 7-day rule as the Recent summary count,
    // excluding both the older record and undated records.
    await fireEvent.press(getByTestId('admin-notifications-summary-recent'));
    await waitFor(() => {
      expect(queryByTestId('admin-notifications-card-3')).toBeNull();
    });
    expect(getByTestId('admin-notifications-card-1')).toBeTruthy();
    expect(getByTestId('admin-notifications-card-2')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-notifications-summary-unread'));
    await waitFor(() => {
      expect(queryByTestId('admin-notifications-card-2')).toBeNull();
    });
    expect(getByTestId('admin-notifications-card-1')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-notifications-summary-read'));
    await waitFor(() => {
      expect(queryByTestId('admin-notifications-card-1')).toBeNull();
    });
    expect(getByTestId('admin-notifications-card-2')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-notifications-summary-total'));
    await waitFor(() => {
      expect(getByTestId('admin-notifications-card-1')).toBeTruthy();
    });
  });

  it('gives Sub-Admin the same view parity', async () => {
    useAuthStore.setState({
      status: 'authenticated',
      user: makeUser('subadmin'),
      meStatus: 'success',
    });
    listNotificationsSpy.mockResolvedValue([
      makeNotification({
        notification_id: 2,
        status: 'Unread',
      }),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await findByTestId('admin-notifications-card-2');
    expect(getByTestId('admin-notifications-mark-all')).toBeTruthy();
    expect(getByTestId('admin-notifications-refresh')).toBeTruthy();
  });
});
