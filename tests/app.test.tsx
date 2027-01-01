import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import App from '@/app/App';
import {queryClient} from '@/app/providers/queryClient';
import {authApi} from '@/core/api/authApi';
import type {LoginResponse, MeResponse, MyProfile} from '@/core/api/types';
import type {AuthUser} from '@/core/auth/authTypes';
import {useAuthStore} from '@/core/auth/authStore';
import * as notificationsApi from '@/features/notifications/api';
import {USER_CACHE_KEY} from '@/core/storage/cacheStorage';
import {
  SESSION_KEYCHAIN_SERVICE,
  saveTokens,
} from '@/core/storage/secureStorage';
import {
  getKeychainEntries,
  makeJwt,
  resetAuthTestState,
} from './helpers/testUtils';

function loginResponse(overrides: Partial<LoginResponse> = {}): LoginResponse {
  return {
    access_token: makeJwt(600),
    refresh_token: 'refresh-1',
    token_type: 'bearer',
    role: 'teacher',
    school_id: 5,
    user_id: 42,
    linked_person_id: 9,
    ...overrides,
  };
}

function meResponse(overrides: Partial<MeResponse> = {}): MeResponse {
  return {
    user_id: 42,
    role: 'teacher',
    school_id: 5,
    linked_person_id: 9,
    school_name: 'Green Valley School',
    school_logo_url: null,
    username: 'teacher1',
    email: 'teacher1@example.com',
    display_name: 'Ms. Sharma',
    features: {examinations_enabled: true},
    marking_system: 'percentage',
    ...overrides,
  };
}

function teacherProfile(overrides: Partial<MyProfile> = {}): MyProfile {
  return {
    user_id: 42,
    username: 'teacher1',
    role: 'teacher',
    school_id: 5,
    school_name: 'Green Valley School',
    school_logo_url: null,
    email: 'teacher1@example.com',
    display_name: 'Ms. Sharma',
    avatar_url: null,
    is_active: true,
    account_status: 'Active',
    account_created_at: '2025-06-01T00:00:00',
    joined_on: '2025-06-01',
    phone: '9876543210',
    date_of_birth: null,
    gender: null,
    marital_status: null,
    present_address: null,
    permanent_address: null,
    address: null,
    emergency_number: null,
    designation: 'Teacher',
    person_type: 'teacher',
    editable_fields: [
      'full_name',
      'phone',
      'date_of_birth',
      'gender',
      'marital_status',
      'present_address',
      'permanent_address',
      'emergency_number',
    ],
    ...overrides,
  };
}

function cachedUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    userId: 42,
    role: 'teacher',
    schoolId: 5,
    linkedPersonId: 9,
    username: 'teacher1',
    email: 'teacher1@example.com',
    displayName: 'Cached Teacher',
    schoolName: 'Old School',
    schoolLogoUrl: null,
    features: null,
    markingSystem: null,
    ...overrides,
  };
}

async function seedColdStartSession(
  user: AuthUser,
  tokens = {accessToken: makeJwt(600), refreshToken: 'refresh-1'},
): Promise<void> {
  // Reset the module state first so bootstrap must hydrate from Keystore.
  await resetAuthTestState();
  await saveTokens(tokens);
  await AsyncStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
}

async function signInThroughUi(utils: Awaited<ReturnType<typeof render>>) {
  await fireEvent.changeText(
    utils.getByTestId('login-username-input'),
    'teacher1',
  );
  await fireEvent.changeText(
    utils.getByTestId('login-password-input'),
    'secret123',
  );
  await fireEvent.press(utils.getByTestId('login-submit-button'));
}

describe('App integration', () => {
  beforeEach(async () => {
    await resetAuthTestState();
    queryClient.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    queryClient.clear();
  });

  it('shows the login screen when there is no stored session', async () => {
    const {getByText} = await render(<App />);
    await waitFor(() => {
      expect(getByText('Schoolers Sign In')).toBeTruthy();
    });
  });

  it('navigates from login to the forgot-password screen', async () => {
    const {getByTestId, findByText} = await render(<App />);
    await waitFor(() => {
      expect(getByTestId('login-forgot-link')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('login-forgot-link'));

    expect(await findByText('Reset Password')).toBeTruthy();
    expect(getByTestId('forgot-identifier-input')).toBeTruthy();
  });

  it('signs in, stores tokens only in Keystore and opens the role portal', async () => {
    const login = loginResponse();
    jest.spyOn(authApi, 'login').mockResolvedValue(login);
    jest.spyOn(authApi, 'me').mockResolvedValue(meResponse());

    const utils = await render(<App />);
    await waitFor(() => {
      expect(utils.getByTestId('login-submit-button')).toBeTruthy();
    });

    await signInThroughUi(utils);

    expect(await utils.findByText('Teacher Portal')).toBeTruthy();
    expect(await utils.findByText('Dashboard')).toBeTruthy();
    expect(await utils.findByText('Ms. Sharma')).toBeTruthy();
    expect(utils.getByTestId('portal-app-header')).toBeTruthy();
    await waitFor(() => {
      expect(utils.getAllByText('Green Valley School').length).toBeGreaterThan(
        0,
      );
    });
    // Teacher-safe feature data from /auth/me is displayed as read-only info.
    expect(await utils.findByText('School features')).toBeTruthy();
    expect(utils.getByText('Examinations')).toBeTruthy();
    expect(utils.getByText('Enabled')).toBeTruthy();
    expect(utils.getByText('Marking system: percentage')).toBeTruthy();

    const entries = getKeychainEntries();
    expect(Object.keys(entries)).toEqual([SESSION_KEYCHAIN_SERVICE]);
    expect(JSON.parse(entries[SESSION_KEYCHAIN_SERVICE].password)).toEqual({
      accessToken: login.access_token,
      refreshToken: login.refresh_token,
    });

    const rawCache = await AsyncStorage.getItem(USER_CACHE_KEY);
    expect(rawCache).toBeTruthy();
    expect(rawCache).toContain('Green Valley School');
    expect(rawCache).not.toContain(login.access_token);
    expect(rawCache).not.toContain(login.refresh_token);
  });

  it('opens the drawer and signs out back to login, clearing stored data', async () => {
    jest.spyOn(authApi, 'login').mockResolvedValue(loginResponse());
    jest.spyOn(authApi, 'me').mockResolvedValue(meResponse());

    const utils = await render(<App />);
    await waitFor(() => {
      expect(utils.getByTestId('login-submit-button')).toBeTruthy();
    });
    await signInThroughUi(utils);
    expect(await utils.findByText('Teacher Portal')).toBeTruthy();

    await fireEvent.press(utils.getByLabelText('Open navigation menu'));
    expect(await utils.findByText('Sign out')).toBeTruthy();

    await fireEvent.press(utils.getByLabelText('Sign out'));

    await waitFor(() => {
      expect(utils.getByText('Schoolers Sign In')).toBeTruthy();
    });
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(getKeychainEntries()).toEqual({});
    await expect(AsyncStorage.getItem(USER_CACHE_KEY)).resolves.toBeNull();
  });

  it('signs out from the portal home sign-out button', async () => {
    jest.spyOn(authApi, 'login').mockResolvedValue(loginResponse());
    jest.spyOn(authApi, 'me').mockResolvedValue(meResponse());

    const utils = await render(<App />);
    await waitFor(() => {
      expect(utils.getByTestId('login-submit-button')).toBeTruthy();
    });
    await signInThroughUi(utils);
    expect(await utils.findByText('Teacher Portal')).toBeTruthy();

    await fireEvent.press(utils.getByTestId('portal-sign-out-button'));

    await waitFor(() => {
      expect(utils.getByText('Schoolers Sign In')).toBeTruthy();
    });
    expect(getKeychainEntries()).toEqual({});
    await expect(AsyncStorage.getItem(USER_CACHE_KEY)).resolves.toBeNull();
  });

  it('restores a pilot session from Keystore and opens the pilot portal', async () => {
    const pilot = cachedUser({
      userId: 77,
      role: 'pilot',
      username: 'pilot1',
      displayName: null,
      schoolName: null,
    });
    await seedColdStartSession(pilot);
    jest.spyOn(authApi, 'me').mockResolvedValue(
      meResponse({
        user_id: 77,
        role: 'pilot',
        username: 'pilot1',
        display_name: 'Captain Rao',
        school_name: 'Skyline Academy',
        features: null,
        marking_system: null,
      }),
    );

    const utils = await render(<App />);

    expect(await utils.findByText('Pilot Portal')).toBeTruthy();
    expect(await utils.findByText('Vehicle Status')).toBeTruthy();
    expect(await utils.findByText('Captain Rao')).toBeTruthy();
    await waitFor(() => {
      expect(utils.getAllByText('Skyline Academy').length).toBeGreaterThan(0);
    });
    // Pilot portal has no feature-gated cards.
    expect(utils.queryByText('School features')).toBeNull();
  });

  it('navigates from the teacher drawer to Notifications and My Profile', async () => {
    jest.spyOn(authApi, 'login').mockResolvedValue(loginResponse());
    jest.spyOn(authApi, 'me').mockResolvedValue(meResponse());
    jest.spyOn(authApi, 'getMyProfile').mockResolvedValue(teacherProfile());
    const listSpy = jest
      .spyOn(notificationsApi, 'getTeacherNotifications')
      .mockResolvedValue({
        page: 1,
        page_size: 10,
        total: 0,
        total_pages: 0,
        items: [],
      });
    jest
      .spyOn(notificationsApi, 'getTeacherUnreadCount')
      .mockResolvedValue({count: 0});

    const utils = await render(<App />);
    await waitFor(() => {
      expect(utils.getByTestId('login-submit-button')).toBeTruthy();
    });
    await signInThroughUi(utils);
    expect(await utils.findByText('Teacher Portal')).toBeTruthy();

    // The drawer lists only implemented modules for the teacher portal.
    await fireEvent.press(utils.getByLabelText('Open navigation menu'));
    expect(await utils.findByText('Notifications')).toBeTruthy();
    expect(utils.getByText('My Profile')).toBeTruthy();
    expect(utils.queryByText('Student Directory')).toBeNull();
    expect(await utils.findByText('Broadcasts')).toBeTruthy();

    await fireEvent.press(utils.getByText('Notifications'));

    expect(await utils.findByText('Notifications Inbox')).toBeTruthy();
    expect(
      within(utils.getByTestId('portal-app-header')).getByText('Notifications'),
    ).toBeTruthy();
    expect(await utils.findByText('No notifications found')).toBeTruthy();
    expect(listSpy).toHaveBeenCalledWith({
      sort: 'newest',
      page: 1,
      page_size: 10,
    });
    expect(utils.queryByText('Teacher Portal')).toBeNull();

    // Switch to My Profile from the drawer.
    await fireEvent.press(utils.getByLabelText('Open navigation menu'));
    await fireEvent.press(await utils.findByText('My Profile'));

    expect(await utils.findByTestId('profile-screen')).toBeTruthy();
    expect(
      within(utils.getByTestId('portal-app-header')).getByText('My Profile'),
    ).toBeTruthy();
    expect(await utils.findAllByText('Ms. Sharma')).not.toHaveLength(0);
    expect(await utils.findByText('Professional Information')).toBeTruthy();
    expect(authApi.getMyProfile).toHaveBeenCalled();

    // The portal home entry navigates back to the portal home screen.
    await fireEvent.press(utils.getByLabelText('Open navigation menu'));
    await fireEvent.press(await utils.findByText('Dashboard'));

    expect(await utils.findByText('Teacher Portal')).toBeTruthy();
    expect(
      within(utils.getByTestId('portal-app-header')).getByText('Dashboard'),
    ).toBeTruthy();
  });

  it('keeps the cached portal when /auth/me fails and retries from the banner', async () => {
    const cached = cachedUser();
    await seedColdStartSession(cached);
    const meSpy = jest
      .spyOn(authApi, 'me')
      .mockRejectedValueOnce(new Error('Network Error'));

    const utils = await render(<App />);

    expect(await utils.findByTestId('portal-me-error')).toBeTruthy();
    expect(await utils.findByText('Teacher Portal')).toBeTruthy();
    expect(await utils.findByText('Cached Teacher')).toBeTruthy();
    expect(useAuthStore.getState().meStatus).toBe('error');
    expect(getKeychainEntries()[SESSION_KEYCHAIN_SERVICE]).toBeDefined();

    // Retrying /auth/me refreshes the identity without ending the session.
    meSpy.mockResolvedValueOnce(
      meResponse({display_name: 'Ms. Fresh', school_name: 'New School'}),
    );
    await fireEvent.press(utils.getByText('Try Again'));

    expect(await utils.findByText('Ms. Fresh')).toBeTruthy();
    await waitFor(() => {
      expect(utils.queryByTestId('portal-me-error')).toBeNull();
    });
    expect(useAuthStore.getState().meStatus).toBe('success');
    expect(useAuthStore.getState().user?.schoolName).toBe('New School');
  });
});
