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
import {clearSessionTokens, resetSessionModuleForTests} from '@/core/auth/session';
import * as notificationsApi from '@/features/notifications/api';
import {PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY} from '@/features/notifications/hooks';
import {ParentNotificationPreferencesScreen} from '@/features/notifications/screens/ParentNotificationPreferencesScreen';
import type {
  ChannelAvailability,
  PreferenceEntry,
  PreferencesResponse,
} from '@/features/notifications/types';
import {
  CHANNEL_ORDER,
  PREFERENCE_CATEGORIES,
} from '@/features/notifications/utils';

const DEFAULT_CHANNELS: Record<string, ChannelAvailability> = {
  in_app: {available: true},
  email: {available: true},
  sms: {available: false, reason: 'SMS provider not configured'},
  push: {available: false, reason: 'Push provider not configured'},
};

function makePreferencesResponse(options?: {
  channels?: Record<string, ChannelAvailability>;
  enabled?: Record<string, boolean>;
  preferences?: PreferenceEntry[];
}): PreferencesResponse {
  if (options?.preferences) {
    return {
      channels: options.channels ?? DEFAULT_CHANNELS,
      preferences: options.preferences,
    };
  }
  const channels = options?.channels ?? DEFAULT_CHANNELS;
  const enabledOverrides = options?.enabled ?? {};
  const preferences: PreferenceEntry[] = [];
  for (const category of PREFERENCE_CATEGORIES) {
    for (const channel of CHANNEL_ORDER) {
      const key = `${category}:${channel}`;
      const info = channels[channel] ?? {
        available: false,
        reason: 'Availability has not been reported by the server.',
      };
      if (channel === 'in_app') {
        preferences.push({
          category,
          channel,
          enabled: true,
          available: info.available,
          reason: info.reason ?? null,
          mandatory: true,
        });
      } else if (!info.available) {
        preferences.push({
          category,
          channel,
          enabled: false,
          available: false,
          reason: info.reason ?? null,
          mandatory: false,
        });
      } else {
        preferences.push({
          category,
          channel,
          enabled: enabledOverrides[key] ?? true,
          available: true,
          reason: null,
          mandatory: false,
        });
      }
    }
  }
  return {channels, preferences};
}

const clients: QueryClient[] = [];

async function renderScreen(options?: {cached?: PreferencesResponse}) {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  if (options?.cached) {
    queryClient.setQueryData(
      [PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY],
      options.cached,
    );
  }
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <ParentNotificationPreferencesScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

describe('ParentNotificationPreferencesScreen', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
    resetSessionModuleForTests();
  });

  it('shows a loading state while preferences are fetched', async () => {
    let resolvePreferences: (value: PreferencesResponse) => void = () => {};
    jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockImplementation(
        () =>
          new Promise<PreferencesResponse>(resolve => {
            resolvePreferences = resolve;
          }),
      );

    const {getByTestId, findByTestId} = await renderScreen();
    expect(getByTestId('parent-preferences-loading')).toBeTruthy();

    resolvePreferences(makePreferencesResponse());
    expect(await findByTestId('parent-preferences-card')).toBeTruthy();
  });

  it('shows the initial error state and retries loading preferences', async () => {
    const getSpy = jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce(makePreferencesResponse());

    const {findByTestId, getByText} = await renderScreen();

    expect(await findByTestId('parent-preferences-error-state')).toBeTruthy();
    expect(getByText('Could not load notification preferences')).toBeTruthy();
    expect(getByText('Network down')).toBeTruthy();

    await fireEvent.press(getByText('Try Again'));

    expect(await findByTestId('parent-preferences-card')).toBeTruthy();
    expect(getSpy).toHaveBeenCalledTimes(2);
  });

  it('renders the channel summary, availability notes and preference matrix', async () => {
    jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockResolvedValue(
        makePreferencesResponse({enabled: {'attendance:email': false}}),
      );

    const {findByTestId, getByTestId, getByText, getByLabelText} =
      await renderScreen();
    await findByTestId('parent-preferences-card');

    expect(getByText('Notification Preferences')).toBeTruthy();
    expect(
      getByText(
        'Choose how your school reaches you. Critical updates are always delivered in the app.',
      ),
    ).toBeTruthy();
    expect(getByText('2 channels currently available')).toBeTruthy();
    expect(
      getByText(
        'In-App and Email are active. SMS and Push are not connected and stay switched off until the school enables a provider.',
      ),
    ).toBeTruthy();
    expect(getByText('Delivery channels')).toBeTruthy();
    expect(
      getByText(
        'In-App is mandatory for every category so important notices are never missed.',
      ),
    ).toBeTruthy();

    const inAppNote = getByTestId('parent-preferences-channel-in_app');
    expect(within(inAppNote).getByText('In-App')).toBeTruthy();
    expect(within(inAppNote).getByText('Available')).toBeTruthy();

    const emailNote = getByTestId('parent-preferences-channel-email');
    expect(within(emailNote).getByText('Email')).toBeTruthy();
    expect(within(emailNote).getByText('Available')).toBeTruthy();

    const smsNote = getByTestId('parent-preferences-channel-sms');
    expect(within(smsNote).getByText('SMS')).toBeTruthy();
    expect(within(smsNote).getByText('Unavailable')).toBeTruthy();
    expect(
      within(smsNote).getByText('SMS provider not configured'),
    ).toBeTruthy();
    expect(
      getByTestId('parent-preferences-channel-sms-reason').props.children,
    ).toBe('SMS provider not configured');

    expect(
      getByTestId('parent-preferences-channel-push-status'),
    ).toBeTruthy();

    expect(getByText('Attendance')).toBeTruthy();
    expect(getByText('Fees')).toBeTruthy();

    const mandatoryToggle = getByLabelText('In-App for Attendance');
    expect(mandatoryToggle.props.accessibilityState).toEqual({
      checked: true,
      disabled: true,
    });
    expect(
      within(getByTestId('parent-preferences-toggle-attendance-in_app')).getByText(
        'Always on',
      ),
    ).toBeTruthy();

    const emailToggle = getByLabelText('Email for Attendance');
    expect(emailToggle.props.accessibilityState).toEqual({
      checked: false,
      disabled: false,
    });
    expect(
      within(getByTestId('parent-preferences-toggle-attendance-email')).getByText(
        'Off',
      ),
    ).toBeTruthy();

    const smsToggle = getByLabelText('SMS for Attendance');
    expect(smsToggle.props.accessibilityState).toEqual({
      checked: false,
      disabled: true,
    });
    expect(
      within(getByTestId('parent-preferences-toggle-attendance-sms')).getByText(
        'Unavailable',
      ),
    ).toBeTruthy();
  });

  it('tracks dirty state, discards edits and saves optional available channels only', async () => {
    const getSpy = jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockResolvedValue(
        makePreferencesResponse({enabled: {'attendance:email': false}}),
      );
    const updateSpy = jest
      .spyOn(notificationsApi, 'updateParentNotificationPreferences')
      .mockResolvedValue(
        makePreferencesResponse({
          enabled: {'attendance:email': true, 'leave:email': false},
        }),
      );

    const {
      findByTestId,
      findByText,
      getByTestId,
      getByLabelText,
      getByText,
      queryByTestId,
    } = await renderScreen();
    await findByTestId('parent-preferences-card');

    expect(
      getByTestId('parent-preferences-discard').props.accessibilityState
        .disabled,
    ).toBe(true);
    expect(queryByTestId('parent-preferences-unsaved')).toBeNull();

    await fireEvent.press(getByLabelText('Email for Attendance'));
    await waitFor(() => {
      expect(
        getByTestId('parent-preferences-toggle-attendance-email').props
          .accessibilityState.checked,
      ).toBe(true);
    });
    expect(
      getByText('You have unsaved changes. Use Save preferences to keep them.'),
    ).toBeTruthy();
    expect(
      getByTestId('parent-preferences-discard').props.accessibilityState
        .disabled,
    ).toBe(false);

    await fireEvent.press(getByTestId('parent-preferences-discard'));
    await waitFor(() => {
      expect(
        getByTestId('parent-preferences-toggle-attendance-email').props
          .accessibilityState.checked,
      ).toBe(false);
    });
    expect(queryByTestId('parent-preferences-unsaved')).toBeNull();

    await fireEvent.press(getByLabelText('Email for Attendance'));
    await fireEvent.press(getByLabelText('Email for Leave'));
    await waitFor(() => {
      expect(
        getByTestId('parent-preferences-toggle-leave-email').props
          .accessibilityState.checked,
      ).toBe(false);
    });

    await fireEvent.press(getByTestId('parent-preferences-save'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });

    expect(updateSpy).toHaveBeenCalledWith(
      PREFERENCE_CATEGORIES.map(category => ({
        category,
        channel: 'email',
        enabled: category !== 'leave',
      })),
    );
    expect(await findByTestId('parent-preferences-notice-banner')).toBeTruthy();
    expect(await findByText('Notification preferences saved')).toBeTruthy();
    await waitFor(() => {
      expect(queryByTestId('parent-preferences-unsaved')).toBeNull();
    });
    expect(
      getByTestId('parent-preferences-toggle-attendance-email').props
        .accessibilityState.checked,
    ).toBe(true);
    expect(
      getByTestId('parent-preferences-toggle-leave-email').props
        .accessibilityState.checked,
    ).toBe(false);
    expect(getSpy).toHaveBeenCalledTimes(1);
  });

  it('keeps mandatory and unavailable toggles locked', async () => {
    jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockResolvedValue(makePreferencesResponse());

    const {findByTestId, getByLabelText, getByTestId, queryByTestId} =
      await renderScreen();
    await findByTestId('parent-preferences-card');

    await fireEvent.press(getByLabelText('In-App for Attendance'));
    await fireEvent.press(getByLabelText('SMS for Attendance'));

    expect(queryByTestId('parent-preferences-unsaved')).toBeNull();
    expect(
      getByTestId('parent-preferences-toggle-attendance-in_app').props
        .accessibilityState.checked,
    ).toBe(true);
    expect(
      getByTestId('parent-preferences-toggle-attendance-sms').props
        .accessibilityState.checked,
    ).toBe(false);
  });

  it('resets all optional available preferences to default', async () => {
    jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockResolvedValue(
        makePreferencesResponse({
          enabled: {'attendance:email': false, 'fees:email': false},
        }),
      );
    const updateSpy = jest
      .spyOn(notificationsApi, 'updateParentNotificationPreferences')
      .mockResolvedValue(makePreferencesResponse());

    const {findByTestId, getByTestId, findByText, queryByTestId} =
      await renderScreen();
    await findByTestId('parent-preferences-card');

    await fireEvent.press(getByTestId('parent-preferences-reset'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });

    expect(updateSpy).toHaveBeenCalledWith(
      PREFERENCE_CATEGORIES.map(category => ({
        category,
        channel: 'email',
        enabled: true,
      })),
    );
    expect(await findByText('Preferences reset to default')).toBeTruthy();
    await waitFor(() => {
      expect(
        getByTestId('parent-preferences-toggle-attendance-email').props
          .accessibilityState.checked,
      ).toBe(true);
    });
    expect(
      getByTestId('parent-preferences-toggle-fees-email').props
        .accessibilityState.checked,
    ).toBe(true);
    expect(queryByTestId('parent-preferences-unsaved')).toBeNull();
  });

  it('keeps the draft and shows an error notice when saving fails', async () => {
    jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockResolvedValue(
        makePreferencesResponse({enabled: {'attendance:email': false}}),
      );
    const updateSpy = jest
      .spyOn(notificationsApi, 'updateParentNotificationPreferences')
      .mockRejectedValue(new Error('Permission denied'));

    const {findByTestId, getByTestId, getByLabelText, findByText} =
      await renderScreen();
    await findByTestId('parent-preferences-card');

    await fireEvent.press(getByLabelText('Email for Attendance'));
    await fireEvent.press(getByTestId('parent-preferences-save'));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(await findByText('Permission denied')).toBeTruthy();
    expect(
      getByTestId('parent-preferences-toggle-attendance-email').props
        .accessibilityState.checked,
    ).toBe(true);
    expect(getByTestId('parent-preferences-unsaved')).toBeTruthy();
  });

  it('shows the empty state when preferences are not configured', async () => {
    jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockResolvedValue(makePreferencesResponse({preferences: []}));

    const {findByTestId, getByTestId, getByText, getAllByText} =
      await renderScreen();

    expect(await findByTestId('parent-preferences-empty-state')).toBeTruthy();
    expect(
      getByText('Preferences are not configured for this school yet.'),
    ).toBeTruthy();
    expect(getByTestId('parent-preferences-card')).toBeTruthy();
    expect(getAllByText('—').length).toBeGreaterThan(0);
  });

  it('reports unreported channel availability with fallback copy', async () => {
    jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockResolvedValue(
        makePreferencesResponse({channels: {}, preferences: []}),
      );

    const {findByTestId, getByTestId, getByText} = await renderScreen();
    await findByTestId('parent-preferences-card');

    expect(getByText('0 channels currently available')).toBeTruthy();
    expect(
      getByText('No delivery channel is configured for this school yet.'),
    ).toBeTruthy();
    expect(
      within(getByTestId('parent-preferences-channel-email')).getByText(
        'Availability has not been reported by the server.',
      ),
    ).toBeTruthy();
  });

  it('cancels a pending preferences GET so it cannot overwrite a saved response', async () => {
    const cached = makePreferencesResponse({
      enabled: {'attendance:email': false},
    });
    let resolveGet: (value: PreferencesResponse) => void = () => {};
    const getSpy = jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockImplementation(
        () =>
          new Promise<PreferencesResponse>(resolve => {
            resolveGet = resolve;
          }),
      );
    const saved = makePreferencesResponse({
      enabled: {'attendance:email': true},
    });
    jest
      .spyOn(notificationsApi, 'updateParentNotificationPreferences')
      .mockResolvedValue(saved);

    const {
      findByTestId,
      findByText,
      getByLabelText,
      getByTestId,
      queryClient,
    } = await renderScreen({cached});
    await findByTestId('parent-preferences-card');
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledTimes(1);
    });

    await fireEvent.press(getByLabelText('Email for Attendance'));
    await fireEvent.press(getByTestId('parent-preferences-save'));
    expect(await findByText('Notification preferences saved')).toBeTruthy();

    await act(async () => {
      resolveGet(cached);
    });

    expect(
      queryClient.getQueryData<PreferencesResponse>([
        PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY,
      ])?.preferences,
    ).toEqual(saved.preferences);
    await waitFor(() => {
      expect(
        getByTestId('parent-preferences-toggle-attendance-email').props
          .accessibilityState.checked,
      ).toBe(true);
    });
  });

  it('does not repopulate the shared cache when a save settles after sign-out', async () => {
    jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockResolvedValue(
        makePreferencesResponse({enabled: {'attendance:email': false}}),
      );
    let resolveUpdate: (value: PreferencesResponse) => void = () => {};
    const updateSpy = jest
      .spyOn(notificationsApi, 'updateParentNotificationPreferences')
      .mockImplementation(
        () =>
          new Promise<PreferencesResponse>(resolve => {
            resolveUpdate = resolve;
          }),
      );

    const {
      findByTestId,
      getByLabelText,
      getByTestId,
      queryClient,
      unmount,
    } = await renderScreen();
    await findByTestId('parent-preferences-card');

    await fireEvent.press(getByLabelText('Email for Attendance'));
    await fireEvent.press(getByTestId('parent-preferences-save'));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });

    unmount();
    await clearSessionTokens();
    queryClient.clear();

    await act(async () => {
      resolveUpdate(
        makePreferencesResponse({enabled: {'attendance:email': true}}),
      );
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(
      queryClient.getQueryData([PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY]),
    ).toBeUndefined();
  });

  it('preserves unsaved edits when refreshed preferences change other values', async () => {
    jest
      .spyOn(notificationsApi, 'getParentNotificationPreferences')
      .mockResolvedValue(
        makePreferencesResponse({
          enabled: {'attendance:email': false, 'leave:email': true},
        }),
      );

    const {
      findByTestId,
      getByTestId,
      getByLabelText,
      queryByTestId,
      queryClient,
    } = await renderScreen();
    await findByTestId('parent-preferences-card');

    await fireEvent.press(getByLabelText('Email for Attendance'));
    await waitFor(() => {
      expect(
        getByTestId('parent-preferences-toggle-attendance-email').props
          .accessibilityState.checked,
      ).toBe(true);
    });

    await act(async () => {
      queryClient.setQueryData(
        [PARENT_NOTIFICATION_PREFERENCES_QUERY_KEY],
        makePreferencesResponse({
          enabled: {'attendance:email': false, 'leave:email': false},
        }),
      );
    });

    await waitFor(() => {
      expect(
        getByTestId('parent-preferences-toggle-attendance-email').props
          .accessibilityState.checked,
      ).toBe(true);
      expect(
        getByTestId('parent-preferences-toggle-leave-email').props
          .accessibilityState.checked,
      ).toBe(false);
    });
    expect(getByTestId('parent-preferences-unsaved')).toBeTruthy();

    await fireEvent.press(getByTestId('parent-preferences-discard'));
    await waitFor(() => {
      expect(
        getByTestId('parent-preferences-toggle-attendance-email').props
          .accessibilityState.checked,
      ).toBe(false);
    });
    expect(queryByTestId('parent-preferences-unsaved')).toBeNull();
  });
});
