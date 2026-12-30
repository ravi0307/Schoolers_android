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
import * as academicsApi from '@/features/academics/api';
import type {SchoolClass} from '@/features/academics/types';
import * as broadcastApi from '@/features/broadcast/api';
import {AdminBroadcastScreen} from '@/features/broadcast/screens/AdminBroadcastScreen';
import type {
  BroadcastRead,
  TransportRoute,
} from '@/features/broadcast/types';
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

function makeBroadcast(
  overrides: Partial<BroadcastRead> = {},
): BroadcastRead {
  return {
    broadcast_id: 1,
    school_id: 1,
    class_id: null,
    route_id: null,
    scope: 'school',
    role_name: 'School Admin',
    sender_name: 'Admin',
    sender_user_id: 1,
    message: 'School closes tomorrow',
    created_at: '2026-12-30T09:00:00',
    attachments: [],
    ...overrides,
  };
}

function makeClass(overrides: Partial<SchoolClass> = {}): SchoolClass {
  return {
    class_id: 6,
    school_id: 1,
    name: 'Grade 6 - A',
    class_teacher_staff_id: null,
    class_teacher_id: null,
    student_count: 20,
    ...overrides,
  };
}

function makeRoute(overrides: Partial<TransportRoute> = {}): TransportRoute {
  return {
    route_id: 5,
    name: 'North Route',
    school_id: 1,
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
      <AdminBroadcastScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

type Screen = Awaited<ReturnType<typeof renderScreen>>;

function openModal(screen: Screen) {
  const modals = screen.root!.queryAll(
    node =>
      node.type === 'Modal' &&
      (node.props as {visible?: boolean}).visible !== false,
  );
  if (modals.length) {
    return within(modals[modals.length - 1] as never);
  }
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

describe('AdminBroadcastScreen', () => {
  let listBroadcastsSpy: jest.SpyInstance;
  let listClassesSpy: jest.SpyInstance;
  let listRoutesSpy: jest.SpyInstance;

  beforeEach(() => {
    freezeClock();
    useAuthStore.setState({
      status: 'authenticated',
      user: makeUser('admin'),
      meStatus: 'success',
    });
    listBroadcastsSpy = jest
      .spyOn(broadcastApi, 'listBroadcasts')
      .mockResolvedValue([]);
    listClassesSpy = jest
      .spyOn(academicsApi, 'listClasses')
      .mockResolvedValue([makeClass()]);
    listRoutesSpy = jest
      .spyOn(broadcastApi, 'listRoutes')
      .mockResolvedValue([makeRoute()]);
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
    jest.useRealTimers();
    useAuthStore.setState({status: 'bootstrapping', user: null, meStatus: 'idle'});
  });

  it('shows the loading state while fetching broadcasts', async () => {
    listBroadcastsSpy.mockImplementation(() => new Promise(() => {}));

    const {getByTestId} = await renderScreen();

    expect(getByTestId('admin-broadcast-loading')).toBeTruthy();
  });

  it('shows error state and retries loading broadcasts', async () => {
    listBroadcastsSpy
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce([makeBroadcast()]);

    const {findByTestId} = await renderScreen();

    const error = await findByTestId('admin-broadcast-error');
    expect(within(error).getByText('Could not load broadcasts')).toBeTruthy();
    expect(within(error).getByText('Network down')).toBeTruthy();

    await fireEvent.press(within(error).getByText('Retry broadcasts'));
    expect(await findByTestId('admin-broadcast-card-1')).toBeTruthy();
    expect(listBroadcastsSpy).toHaveBeenCalledTimes(2);
  });

  it('renders empty state and zero summaries when there are no broadcasts', async () => {
    const {findByTestId, getByTestId} = await renderScreen();

    const empty = await findByTestId('admin-broadcast-empty');
    expect(
      within(empty).getByText('No broadcasts to display yet.'),
    ).toBeTruthy();
    for (const key of ['total', 'sent', 'received', 'recent']) {
      expect(
        within(getByTestId(`admin-broadcast-summary-${key}`)).getAllByText('0')
          .length,
      ).toBeGreaterThan(0);
    }
    expect(getByTestId('admin-broadcast-add')).toBeTruthy();
  });

  it('renders summaries, cards, tabs and details for every audience', async () => {
    listBroadcastsSpy.mockResolvedValue([
      makeBroadcast({
        broadcast_id: 1,
        sender_user_id: 1,
        sender_name: 'Admin',
        role_name: 'School Admin',
        message: '<p>School <b>closed</b> tomorrow</p>',
        created_at: '2026-12-30T09:00:00',
      }),
      makeBroadcast({
        broadcast_id: 2,
        scope: 'class',
        class_id: 6,
        sender_user_id: 2,
        sender_name: 'Ravi',
        role_name: 'Teacher',
        message: 'Class trip permission',
        created_at: '2026-12-29T09:00:00',
      }),
      makeBroadcast({
        broadcast_id: 3,
        scope: 'route',
        route_id: 5,
        sender_user_id: 2,
        sender_name: 'Ravi',
        role_name: 'Teacher',
        message: 'Bus delayed by 10 minutes',
        created_at: '2026-12-01T09:00:00',
      }),
      makeBroadcast({
        broadcast_id: 4,
        scope: 'pilot',
        sender_user_id: 3,
        sender_name: 'Meera',
        role_name: 'Office Staff',
        message: 'Pilot briefing at noon',
        created_at: '2026-12-30T08:00:00',
      }),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;

    await findByTestId('admin-broadcast-card-1');
    expect(
      within(getByTestId('admin-broadcast-summary-total')).getAllByText('4')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-broadcast-summary-sent')).getAllByText('1')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-broadcast-summary-received')).getAllByText('3')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-broadcast-summary-recent')).getAllByText('3')
        .length,
    ).toBeGreaterThan(0);

    const ownCard = within(getByTestId('admin-broadcast-card-1'));
    expect(ownCard.getAllByText('Admin').length).toBeGreaterThan(0);
    expect(ownCard.getByText('School Admin')).toBeTruthy();
    expect(ownCard.getByText('Posted')).toBeTruthy();
    expect(ownCard.getAllByText('School closed tomorrow').length).toBeGreaterThan(
      0,
    );
    expect(ownCard.getByText('Entire school')).toBeTruthy();
    expect(ownCard.getByText('30 Dec 2026, 9:00 AM')).toBeTruthy();
    expect(getByTestId('admin-broadcast-edit-1')).toBeTruthy();
    expect(getByTestId('admin-broadcast-delete-1')).toBeTruthy();

    // Other users' broadcasts are on the Received tab, which an admin can
    // still manage.
    expect(queryByTestId('admin-broadcast-card-2')).toBeNull();
    await fireEvent.press(getByTestId('admin-broadcast-tab-received'));
    await waitFor(() => {
      expect(getByTestId('admin-broadcast-card-2')).toBeTruthy();
    });
    expect(getByTestId('admin-broadcast-card-3')).toBeTruthy();
    expect(getByTestId('admin-broadcast-card-4')).toBeTruthy();
    expect(queryByTestId('admin-broadcast-card-1')).toBeNull();
    expect(
      within(getByTestId('admin-broadcast-card-2')).getByText(
        'Class: Grade 6 - A',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-broadcast-card-3')).getByText(
        'Route: North Route',
      ),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-broadcast-card-4')).getByText('Pilots'),
    ).toBeTruthy();
    expect(getByTestId('admin-broadcast-edit-2')).toBeTruthy();
    expect(getByTestId('admin-broadcast-delete-2')).toBeTruthy();
    expect(listRoutesSpy).toHaveBeenCalled();

    await fireEvent.press(getByTestId('admin-broadcast-view-2'));
    const details = within(await findByTestId('admin-broadcast-details-sheet'));
    expect(details.getByText('Broadcast Details')).toBeTruthy();
    expect(details.getByText('Ravi')).toBeTruthy();
    expect(details.getByText('Teacher')).toBeTruthy();
    expect(
      details.getByTestId('admin-broadcast-details-audience').props.children,
    ).toBe('Class: Grade 6 - A');
    expect(
      details.getByTestId('admin-broadcast-details-message').props.children,
    ).toBe('Class trip permission');

    await fireEvent.press(getByTestId('admin-broadcast-details-close'));
    await waitFor(() => {
      expect(queryByTestId('admin-broadcast-details-sheet')).toBeNull();
    });
  });

  it('validates the date range and applies/clears filters and direction', async () => {
    listBroadcastsSpy.mockResolvedValue([
      makeBroadcast({
        broadcast_id: 1,
        sender_user_id: 1,
        sender_name: 'Admin',
        message: 'School closed tomorrow',
        created_at: '2026-12-30T09:00:00',
      }),
      makeBroadcast({
        broadcast_id: 2,
        scope: 'class',
        class_id: 6,
        sender_user_id: 2,
        sender_name: 'Ravi',
        role_name: 'Teacher',
        message: 'Class trip permission',
        created_at: '2026-12-29T09:00:00',
      }),
      makeBroadcast({
        broadcast_id: 3,
        scope: 'route',
        route_id: 5,
        sender_user_id: 2,
        sender_name: 'Ravi',
        role_name: 'Teacher',
        message: 'Bus delayed by 10 minutes',
        created_at: '2026-12-20T09:00:00',
      }),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-broadcast-card-1');

    // Invalid range blocks applying.
    await chooseDate(screen, 'admin-broadcast-from-filter', '30 December 2026');
    await chooseDate(screen, 'admin-broadcast-to-filter', '29 December 2026');
    await fireEvent.press(getByTestId('admin-broadcast-apply-filters'));
    expect(
      (await findByTestId('admin-broadcast-filter-error')).props.children,
    ).toBe('From date must be on or before To date.');
    expect(queryByTestId('admin-broadcast-filters-applied')).toBeNull();

    // Search only narrows after Apply.
    await fireEvent.changeText(getByTestId('admin-broadcast-search'), '  trip ');
    expect(getByTestId('admin-broadcast-card-1')).toBeTruthy();

    // Direction=received activates the Received tab and disables Posted.
    await chooseDropdown(screen, 'admin-broadcast-direction-filter', 'Received');
    await fireEvent.press(getByTestId('admin-broadcast-clear-filters'));
    await waitFor(() => {
      expect(queryByTestId('admin-broadcast-filter-error')).toBeNull();
    });
    expect(getByTestId('admin-broadcast-card-1')).toBeTruthy();

    await chooseDropdown(screen, 'admin-broadcast-direction-filter', 'Received');
    await fireEvent.press(getByTestId('admin-broadcast-apply-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-broadcast-card-2')).toBeTruthy();
    });
    expect(queryByTestId('admin-broadcast-card-1')).toBeNull();
    expect(getByTestId('admin-broadcast-filters-applied')).toBeTruthy();
    expect(
      getByTestId('admin-broadcast-tab-posted').props.accessibilityState.disabled,
    ).toBe(true);
    expect(
      getByTestId('admin-broadcast-tab-received').props.accessibilityState
        .selected,
    ).toBe(true);
    expect(
      getByTestId('admin-broadcast-tab-received').props.accessibilityState
        .disabled,
    ).toBe(false);

    await fireEvent.press(getByTestId('admin-broadcast-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-broadcast-card-1')).toBeTruthy();
    });
    expect(queryByTestId('admin-broadcast-filters-applied')).toBeNull();
    expect(
      getByTestId('admin-broadcast-tab-posted').props.accessibilityState.selected,
    ).toBe(true);

    // Valid date range and audience filter apply together.
    listClassesSpy.mockResolvedValue([makeClass()]);
    await chooseDate(screen, 'admin-broadcast-from-filter', '29 December 2026');
    await chooseDate(screen, 'admin-broadcast-to-filter', '30 December 2026');
    await chooseDropdown(screen, 'admin-broadcast-audience-filter', 'Specific class');
    await fireEvent.press(getByTestId('admin-broadcast-apply-filters'));
    await waitFor(() => {
      expect(queryByTestId('admin-broadcast-card-1')).toBeNull();
    });
    expect(queryByTestId('admin-broadcast-card-2')).toBeNull();
    expect(queryByTestId('admin-broadcast-card-3')).toBeNull();
    expect(
      within(getByTestId('admin-broadcast-empty')).getByText(
        'No broadcasts match the selected filters.',
      ),
    ).toBeTruthy();

    // Direction=posted disables the Received tab.
    await fireEvent.press(getByTestId('admin-broadcast-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-broadcast-card-1')).toBeTruthy();
    });
    await chooseDropdown(screen, 'admin-broadcast-direction-filter', 'Posted');
    await fireEvent.press(getByTestId('admin-broadcast-apply-filters'));
    await waitFor(() => {
      expect(
        getByTestId('admin-broadcast-tab-received').props.accessibilityState
          .disabled,
      ).toBe(true);
    });
    expect(getByTestId('admin-broadcast-card-1')).toBeTruthy();

    // Oldest sort puts the received item first when received tab is selected.
    await fireEvent.press(getByTestId('admin-broadcast-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-broadcast-card-1')).toBeTruthy();
    });
    await chooseDropdown(screen, 'admin-broadcast-audience-filter', 'Specific route');
    await chooseDropdown(screen, 'admin-broadcast-direction-filter', 'Received');
    await chooseDropdown(screen, 'admin-broadcast-sort-filter', 'Oldest first');
    await fireEvent.press(getByTestId('admin-broadcast-apply-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-broadcast-card-3')).toBeTruthy();
    });
    expect(queryByTestId('admin-broadcast-card-2')).toBeNull();
  });

  it('paginates locally at ten broadcasts per page', async () => {
    listBroadcastsSpy.mockResolvedValue(
      Array.from({length: 12}, (_, index) => {
        const id = index + 1;
        const day = String(31 - id).padStart(2, '0');
        return makeBroadcast({
          broadcast_id: id,
          sender_user_id: 1,
          message: `Broadcast number ${id}`,
          created_at: `2026-12-${day}T09:00:00`,
        });
      }),
    );

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId, getByLabelText} = screen;
    await findByTestId('admin-broadcast-card-1');

    expect(getByTestId('admin-broadcast-card-10')).toBeTruthy();
    expect(queryByTestId('admin-broadcast-card-11')).toBeNull();
    expect(getByLabelText('Page 1 of 2')).toBeTruthy();

    await fireEvent.press(
      within(getByTestId('admin-broadcast-pagination')).getByLabelText('Next page'),
    );
    await waitFor(() => {
      expect(getByTestId('admin-broadcast-card-11')).toBeTruthy();
    });
    expect(getByTestId('admin-broadcast-card-12')).toBeTruthy();
    expect(queryByTestId('admin-broadcast-card-1')).toBeNull();
    expect(getByLabelText('Page 2 of 2')).toBeTruthy();

    await fireEvent.press(
      within(getByTestId('admin-broadcast-pagination')).getByLabelText(
        'Previous page',
      ),
    );
    await waitFor(() => {
      expect(getByTestId('admin-broadcast-card-1')).toBeTruthy();
    });
  });

  it('validates required form fields and audience targets', async () => {
    const createSpy = jest.spyOn(broadcastApi, 'createBroadcast');

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;

    await fireEvent.press(await findByTestId('admin-broadcast-add'));
    await findByTestId('admin-broadcast-form-sheet');

    await fireEvent.press(getByTestId('admin-broadcast-form-save'));
    expect(await findByTestId('admin-broadcast-form-message')).toBeTruthy();
    expect(screen.getByText('Enter a message')).toBeTruthy();

    await chooseDropdown(screen, 'admin-broadcast-form-audience', 'Specific class');
    expect(getByTestId('admin-broadcast-form-class')).toBeTruthy();
    await fireEvent.changeText(
      getByTestId('admin-broadcast-form-message'),
      'Class picnic',
    );
    await fireEvent.press(getByTestId('admin-broadcast-form-save'));
    expect(await screen.findByText('Select a class')).toBeTruthy();

    await chooseDropdown(screen, 'admin-broadcast-form-audience', 'Specific route');
    expect(getByTestId('admin-broadcast-form-route')).toBeTruthy();
    await fireEvent.press(getByTestId('admin-broadcast-form-save'));
    expect(await screen.findByText('Select a route')).toBeTruthy();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('creates a school broadcast with a trimmed payload and refreshes the feed', async () => {
    const createSpy = jest
      .spyOn(broadcastApi, 'createBroadcast')
      .mockResolvedValue(makeBroadcast({broadcast_id: 99}));

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await fireEvent.press(await findByTestId('admin-broadcast-add'));
    await findByTestId('admin-broadcast-form-sheet');

    await fireEvent.changeText(
      getByTestId('admin-broadcast-form-message'),
      '  School closes tomorrow  ',
    );
    const invalidateSpy = jest.spyOn(screen.queryClient, 'invalidateQueries');
    await fireEvent.press(getByTestId('admin-broadcast-form-save'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy).toHaveBeenCalledWith({
      scope: 'school',
      class_id: null,
      route_id: null,
      message: 'School closes tomorrow',
    });
    await waitFor(() => {
      expect(queryByTestId('admin-broadcast-form-sheet')).toBeNull();
    });
    const notice = await findByTestId('admin-broadcast-notice');
    expect(within(notice).getByText('Broadcast sent')).toBeTruthy();
    expect(invalidateSpy).toHaveBeenCalledWith({queryKey: ['broadcasts']});
  });

  it('creates class and route broadcasts with the selected target id', async () => {
    const createSpy = jest
      .spyOn(broadcastApi, 'createBroadcast')
      .mockImplementation(async payload =>
        makeBroadcast({
          broadcast_id: 100,
          scope: payload.scope,
          class_id: payload.class_id,
          route_id: payload.route_id,
          message: payload.message,
        }),
      );

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await fireEvent.press(await findByTestId('admin-broadcast-add'));
    await findByTestId('admin-broadcast-form-sheet');

    await chooseDropdown(screen, 'admin-broadcast-form-audience', 'Specific class');
    await chooseDropdown(screen, 'admin-broadcast-form-class', 'Grade 6 - A');
    await fireEvent.changeText(
      getByTestId('admin-broadcast-form-message'),
      '  Class picnic tomorrow ',
    );
    await fireEvent.press(getByTestId('admin-broadcast-form-save'));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        scope: 'class',
        class_id: 6,
        route_id: null,
        message: 'Class picnic tomorrow',
      });
    });
    await waitFor(() => {
      expect(queryByTestId('admin-broadcast-form-sheet')).toBeNull();
    });

    await fireEvent.press(getByTestId('admin-broadcast-add'));
    await findByTestId('admin-broadcast-form-sheet');
    await chooseDropdown(screen, 'admin-broadcast-form-audience', 'Specific route');
    await chooseDropdown(screen, 'admin-broadcast-form-route', 'North Route');
    await fireEvent.changeText(
      getByTestId('admin-broadcast-form-message'),
      ' Bus delayed ',
    );
    await fireEvent.press(getByTestId('admin-broadcast-form-save'));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        scope: 'route',
        class_id: null,
        route_id: 5,
        message: 'Bus delayed',
      });
    });
  });

  it('shows create API failures inline in the form', async () => {
    jest
      .spyOn(broadcastApi, 'createBroadcast')
      .mockRejectedValue(new Error('Message is required'));

    const screen = await renderScreen();
    await fireEvent.press(await screen.findByTestId('admin-broadcast-add'));
    await screen.findByTestId('admin-broadcast-form-sheet');
    await fireEvent.changeText(
      screen.getByTestId('admin-broadcast-form-message'),
      'Hello',
    );
    await fireEvent.press(screen.getByTestId('admin-broadcast-form-save'));

    const banner = await screen.findByTestId('admin-broadcast-form-error');
    expect(within(banner).getByText('Message is required')).toBeTruthy();
    expect(screen.getByTestId('admin-broadcast-form-sheet')).toBeTruthy();
  });

  it('confirms before discarding a dirty form', async () => {
    const createSpy = jest.spyOn(broadcastApi, 'createBroadcast');
    const screen = await renderScreen();
    const {findByTestId, getByTestId, getByLabelText, queryByTestId} = screen;

    await fireEvent.press(await findByTestId('admin-broadcast-add'));
    await findByTestId('admin-broadcast-form-sheet');
    await fireEvent.changeText(
      getByTestId('admin-broadcast-form-message'),
      'Draft message',
    );

    await fireEvent.press(getByLabelText('Close'));
    const dialog = within(await findByTestId('admin-broadcast-discard-dialog'));
    expect(dialog.getByText('Discard unsaved changes?')).toBeTruthy();
    await fireEvent.press(dialog.getByText('Keep editing'));
    await waitFor(() => {
      expect(queryByTestId('admin-broadcast-discard-dialog')).toBeNull();
    });
    expect(getByTestId('admin-broadcast-form-sheet')).toBeTruthy();

    await fireEvent.press(getByLabelText('Close'));
    const secondDialog = within(
      await findByTestId('admin-broadcast-discard-dialog'),
    );
    await fireEvent.press(secondDialog.getByText('Discard'));
    await waitFor(() => {
      expect(queryByTestId('admin-broadcast-form-sheet')).toBeNull();
    });
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('blocks dismissing the form while a create is pending', async () => {
    const pending = deferred<BroadcastRead>();
    const createSpy = jest
      .spyOn(broadcastApi, 'createBroadcast')
      .mockReturnValue(pending.promise);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, getByLabelText, queryByTestId} = screen;
    await fireEvent.press(await findByTestId('admin-broadcast-add'));
    await findByTestId('admin-broadcast-form-sheet');
    await fireEvent.changeText(
      getByTestId('admin-broadcast-form-message'),
      'Pending message',
    );
    await fireEvent.press(getByTestId('admin-broadcast-form-save'));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalled();
    });

    await fireEvent.press(getByLabelText('Close'));
    expect(getByTestId('admin-broadcast-form-sheet')).toBeTruthy();
    expect(queryByTestId('admin-broadcast-discard-dialog')).toBeNull();

    await act(async () => {
      pending.resolve(makeBroadcast({broadcast_id: 50}));
    });
    await waitFor(() => {
      expect(queryByTestId('admin-broadcast-form-sheet')).toBeNull();
    });
    expect(await findByTestId('admin-broadcast-notice')).toBeTruthy();
  });

  it('edits a broadcast with the plain-text message and PATCH payload', async () => {
    listBroadcastsSpy.mockResolvedValue([
      makeBroadcast({
        broadcast_id: 1,
        sender_user_id: 1,
        message: '<p>Original</p><p>Second line</p>',
      }),
    ]);
    const updateSpy = jest
      .spyOn(broadcastApi, 'updateBroadcast')
      .mockResolvedValue(makeBroadcast({broadcast_id: 1, message: 'Updated'}));

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-broadcast-card-1');
    await fireEvent.press(getByTestId('admin-broadcast-edit-1'));

    const sheet = within(await findByTestId('admin-broadcast-form-sheet'));
    expect(sheet.getByText('Edit Broadcast')).toBeTruthy();
    expect(sheet.getByDisplayValue('Original\nSecond line')).toBeTruthy();
    expect(queryByTestId('admin-broadcast-form-audience')).toBeNull();

    await fireEvent.changeText(
      getByTestId('admin-broadcast-form-message'),
      '  Updated broadcast  ',
    );
    await fireEvent.press(getByTestId('admin-broadcast-form-save'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(updateSpy).toHaveBeenCalledWith(1, {message: 'Updated broadcast'});
    await waitFor(() => {
      expect(queryByTestId('admin-broadcast-form-sheet')).toBeNull();
    });
    const notice = await findByTestId('admin-broadcast-notice');
    expect(within(notice).getByText('Broadcast updated')).toBeTruthy();
  });

  it('deletes a broadcast after confirmation and surfaces failures', async () => {
    listBroadcastsSpy.mockResolvedValue([makeBroadcast({broadcast_id: 1})]);
    const deleteSpy = jest
      .spyOn(broadcastApi, 'deleteBroadcast')
      .mockRejectedValueOnce(new Error('Delete failed'))
      .mockResolvedValueOnce(undefined);

    const screen = await renderScreen();
    const {findByTestId, getByTestId, queryByTestId} = screen;
    await findByTestId('admin-broadcast-card-1');

    await fireEvent.press(getByTestId('admin-broadcast-delete-1'));
    let dialog = within(await findByTestId('admin-broadcast-delete-dialog'));
    expect(dialog.getByText('Delete this broadcast?')).toBeTruthy();
    expect(
      dialog.getByText('This will remove the broadcast from the school feed.'),
    ).toBeTruthy();
    await fireEvent.press(dialog.getByText('Cancel'));
    await waitFor(() => {
      expect(queryByTestId('admin-broadcast-delete-dialog')).toBeNull();
    });
    expect(deleteSpy).not.toHaveBeenCalled();

    await fireEvent.press(getByTestId('admin-broadcast-delete-1'));
    dialog = within(await findByTestId('admin-broadcast-delete-dialog'));
    await fireEvent.press(dialog.getByText('Delete'));
    const error = await findByTestId('admin-broadcast-delete-error');
    expect(error.props.children).toBe('Delete failed');
    expect(getByTestId('admin-broadcast-delete-dialog')).toBeTruthy();

    await fireEvent.press(
      within(getByTestId('admin-broadcast-delete-dialog')).getByText('Delete'),
    );
    await waitFor(() => {
      expect(queryByTestId('admin-broadcast-delete-dialog')).toBeNull();
    });
    expect(deleteSpy).toHaveBeenCalledTimes(2);
    expect(deleteSpy).toHaveBeenCalledWith(1);
    const notice = await findByTestId('admin-broadcast-notice');
    expect(within(notice).getByText('Broadcast deleted')).toBeTruthy();
  });

  it('keeps the feed usable when class and route lookups fail', async () => {
    listClassesSpy.mockRejectedValue(new Error('Classes unavailable'));
    listRoutesSpy.mockRejectedValue(new Error('Routes unavailable'));
    listBroadcastsSpy.mockResolvedValue([
      makeBroadcast({
        broadcast_id: 1,
        scope: 'class',
        class_id: 6,
        message: 'Class update still visible',
      }),
    ]);

    const {findByTestId, getByTestId} = await renderScreen();

    await findByTestId('admin-broadcast-card-1');
    expect(
      within(getByTestId('admin-broadcast-card-1')).getByText(
        'Class: Unknown class',
      ),
    ).toBeTruthy();
    await fireEvent.press(getByTestId('admin-broadcast-add'));
    await findByTestId('admin-broadcast-form-sheet');
    expect(getByTestId('admin-broadcast-form-audience')).toBeTruthy();
  });

  it('gives Sub-Admin the same audience options and management parity', async () => {
    useAuthStore.setState({
      status: 'authenticated',
      user: makeUser('subadmin'),
      meStatus: 'success',
    });
    listBroadcastsSpy.mockResolvedValue([
      makeBroadcast({
        broadcast_id: 2,
        sender_user_id: 2,
        sender_name: 'Admin',
        role_name: 'School Admin',
        message: 'Admin notice',
      }),
    ]);

    const screen = await renderScreen();
    const {findByTestId, getByTestId} = screen;
    await fireEvent.press(await findByTestId('admin-broadcast-tab-received'));

    expect(await findByTestId('admin-broadcast-card-2')).toBeTruthy();
    expect(getByTestId('admin-broadcast-edit-2')).toBeTruthy();
    expect(getByTestId('admin-broadcast-delete-2')).toBeTruthy();
    expect(listRoutesSpy).toHaveBeenCalled();

    await fireEvent.press(getByTestId('admin-broadcast-add'));
    await findByTestId('admin-broadcast-form-sheet');
    await fireEvent.press(getByTestId('admin-broadcast-form-audience'));
    const modal = openModal(screen);
    for (const label of [
      'Entire school',
      'Specific class',
      'Pilots',
      'Specific route',
    ]) {
      expect(await modal.findByText(label)).toBeTruthy();
    }
  });
});
