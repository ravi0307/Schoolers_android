import AsyncStorage from '@react-native-async-storage/async-storage';
import {waitFor} from '@testing-library/react-native';
import {authApi} from '@/core/api/authApi';
import type {LoginResponse, MeResponse} from '@/core/api/types';
import {useAuthStore} from '@/core/auth/authStore';
import type {AuthUser} from '@/core/auth/authTypes';
import {
  getAccessToken,
  getRefreshToken,
  resetSessionModuleForTests,
  setSessionTokens,
} from '@/core/auth/session';
import {USER_CACHE_KEY} from '@/core/storage/cacheStorage';
import {SESSION_KEYCHAIN_SERVICE} from '@/core/storage/secureStorage';
import {
  getKeychainEntries,
  makeJwt,
  resetAuthTestState,
} from '../helpers/testUtils';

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
    school_logo_url: '/api/v1/media/files/logo.png',
    username: 'teacher1',
    email: 'teacher1@example.com',
    display_name: 'Ms. Sharma',
    features: {examinations_enabled: true},
    marking_system: 'percentage',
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
    email: null,
    displayName: 'Cached Teacher',
    schoolName: 'Old School',
    schoolLogoUrl: null,
    features: null,
    markingSystem: null,
    ...overrides,
  };
}

/** Seeds Keystore tokens + AsyncStorage cache, then simulates a cold start. */
async function seedColdStartSession(
  user: AuthUser = cachedUser(),
  tokens = {accessToken: makeJwt(600), refreshToken: 'refresh-1'},
): Promise<void> {
  await setSessionTokens(tokens);
  await AsyncStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
  resetSessionModuleForTests();
  useAuthStore.setState({status: 'bootstrapping', user: null, meStatus: 'idle'});
}

async function readCachedUser(): Promise<AuthUser | null> {
  const raw = await AsyncStorage.getItem(USER_CACHE_KEY);
  return raw ? (JSON.parse(raw) as AuthUser) : null;
}

describe('auth store', () => {
  beforeEach(async () => {
    await resetAuthTestState();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('bootstraps to unauthenticated when no tokens are stored', async () => {
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      user: null,
      meStatus: 'idle',
    });
  });

  it('signs in, stores tokens in Keystore and enriches the user from /auth/me', async () => {
    const login = loginResponse();
    const loginSpy = jest
      .spyOn(authApi, 'login')
      .mockResolvedValue(login);
    const meSpy = jest.spyOn(authApi, 'me').mockResolvedValue(meResponse());

    const user = await useAuthStore
      .getState()
      .signIn('  teacher1  ', 'secret123');

    expect(loginSpy).toHaveBeenCalledWith('teacher1', 'secret123');
    expect(user).toMatchObject({
      userId: 42,
      role: 'teacher',
      schoolId: 5,
      linkedPersonId: 9,
      username: 'teacher1',
      schoolName: null,
    });
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(getAccessToken()).toBe(login.access_token);
    expect(getRefreshToken()).toBe('refresh-1');

    const entries = getKeychainEntries();
    expect(JSON.parse(entries[SESSION_KEYCHAIN_SERVICE].password)).toEqual({
      accessToken: login.access_token,
      refreshToken: 'refresh-1',
    });

    await waitFor(() => {
      expect(useAuthStore.getState().meStatus).toBe('success');
    });
    expect(meSpy).toHaveBeenCalledTimes(1);

    const merged = useAuthStore.getState().user;
    expect(merged).toMatchObject({
      displayName: 'Ms. Sharma',
      schoolName: 'Green Valley School',
      schoolLogoUrl: '/api/v1/media/files/logo.png',
      email: 'teacher1@example.com',
      features: {examinations_enabled: true},
      markingSystem: 'percentage',
    });

    // The cache holds identity only — never tokens.
    const rawCache = await AsyncStorage.getItem(USER_CACHE_KEY);
    expect(rawCache).toBeTruthy();
    expect(rawCache).not.toContain(login.access_token);
    expect(rawCache).not.toContain(login.refresh_token);
    expect(await readCachedUser()).toMatchObject({
      schoolName: 'Green Valley School',
    });
  });

  it('rejects an unsupported role before persisting anything', async () => {
    jest.spyOn(authApi, 'login').mockResolvedValue(loginResponse({role: 'student'}));

    await expect(
      useAuthStore.getState().signIn('student1', 'secret123'),
    ).rejects.toThrow('This account role is not supported by the Android app.');

    expect(getAccessToken()).toBeNull();
    expect(getKeychainEntries()).toEqual({});
    await expect(readCachedUser()).resolves.toBeNull();
    expect(useAuthStore.getState().status).toBe('bootstrapping');
  });

  it('rejects a login response without tokens', async () => {
    jest
      .spyOn(authApi, 'login')
      .mockResolvedValue(loginResponse({access_token: '', refresh_token: ''}));

    await expect(
      useAuthStore.getState().signIn('teacher1', 'secret123'),
    ).rejects.toThrow('The server returned an incomplete session.');
    expect(getKeychainEntries()).toEqual({});
  });

  it('restores a cached session on cold start and merges fresh /auth/me data', async () => {
    const cached = cachedUser();
    await seedColdStartSession(cached);
    let resolveMe: (value: MeResponse) => void = () => {};
    const mePromise = new Promise<MeResponse>(resolve => {
      resolveMe = resolve;
    });
    jest.spyOn(authApi, 'me').mockReturnValue(mePromise);

    const bootstrapPromise = useAuthStore.getState().bootstrap();

    await waitFor(() => {
      expect(useAuthStore.getState().status).toBe('authenticated');
    });
    expect(useAuthStore.getState().user).toEqual(cached);
    expect(useAuthStore.getState().meStatus).toBe('loading');

    resolveMe(meResponse({school_name: 'New School', display_name: 'Ms. New'}));
    await bootstrapPromise;

    expect(useAuthStore.getState().user).toMatchObject({
      userId: 42,
      role: 'teacher',
      schoolName: 'New School',
      displayName: 'Ms. New',
    });
    expect(useAuthStore.getState().meStatus).toBe('success');
  });

  it('keeps the cached session when /auth/me fails and exposes an error state', async () => {
    const cached = cachedUser();
    await seedColdStartSession(cached);
    jest.spyOn(authApi, 'me').mockRejectedValue(new Error('Network Error'));

    await useAuthStore.getState().bootstrap();

    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().user).toEqual(cached);
    expect(useAuthStore.getState().meStatus).toBe('error');
    expect(getAccessToken()).not.toBeNull();
    expect(getKeychainEntries()[SESSION_KEYCHAIN_SERVICE]).toBeDefined();
  });

  it('rebuilds identity from /auth/me when tokens exist without a cached user', async () => {
    await setSessionTokens({
      accessToken: makeJwt(600),
      refreshToken: 'refresh-1',
    });
    resetSessionModuleForTests();
    useAuthStore.setState({status: 'bootstrapping', user: null, meStatus: 'idle'});
    jest.spyOn(authApi, 'me').mockResolvedValue(meResponse());

    await useAuthStore.getState().bootstrap();

    expect(useAuthStore.getState()).toMatchObject({
      status: 'authenticated',
      meStatus: 'success',
    });
    expect(useAuthStore.getState().user).toMatchObject({
      userId: 42,
      role: 'teacher',
      schoolName: 'Green Valley School',
      displayName: 'Ms. Sharma',
    });
    expect(await readCachedUser()).toMatchObject({
      displayName: 'Ms. Sharma',
    });
  });

  it('ignores an invalid cached user payload and falls back to /auth/me', async () => {
    await setSessionTokens({
      accessToken: makeJwt(600),
      refreshToken: 'refresh-1',
    });
    await AsyncStorage.setItem(
      USER_CACHE_KEY,
      JSON.stringify({userId: 'oops', role: 'wizard'}),
    );
    resetSessionModuleForTests();
    useAuthStore.setState({status: 'bootstrapping', user: null, meStatus: 'idle'});
    jest.spyOn(authApi, 'me').mockResolvedValue(meResponse());

    await useAuthStore.getState().bootstrap();

    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().user?.role).toBe('teacher');
  });

  it('clears a partial session when tokens exist but identity cannot be loaded', async () => {
    await setSessionTokens({
      accessToken: makeJwt(600),
      refreshToken: 'refresh-1',
    });
    resetSessionModuleForTests();
    useAuthStore.setState({status: 'bootstrapping', user: null, meStatus: 'idle'});
    jest.spyOn(authApi, 'me').mockRejectedValue(new Error('Network Error'));

    await useAuthStore.getState().bootstrap();

    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      user: null,
      meStatus: 'idle',
    });
    expect(getAccessToken()).toBeNull();
    expect(getKeychainEntries()).toEqual({});
    await expect(readCachedUser()).resolves.toBeNull();
  });

  it('signs out by clearing Keystore, cache and state', async () => {
    jest.spyOn(authApi, 'login').mockResolvedValue(loginResponse());
    jest.spyOn(authApi, 'me').mockResolvedValue(meResponse());
    await useAuthStore.getState().signIn('teacher1', 'secret123');
    await waitFor(() => {
      expect(useAuthStore.getState().meStatus).toBe('success');
    });

    await useAuthStore.getState().signOut();

    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      user: null,
      meStatus: 'idle',
    });
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
    expect(getKeychainEntries()).toEqual({});
    await expect(readCachedUser()).resolves.toBeNull();
  });

  it('applySessionExpired clears local state and tokens', async () => {
    jest.spyOn(authApi, 'login').mockResolvedValue(loginResponse());
    jest.spyOn(authApi, 'me').mockResolvedValue(meResponse());
    await useAuthStore.getState().signIn('teacher1', 'secret123');

    await useAuthStore.getState().applySessionExpired();

    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(getKeychainEntries()).toEqual({});
    await expect(readCachedUser()).resolves.toBeNull();
  });

  it('does not start a second /auth/me request while one is already loading', async () => {
    await seedColdStartSession();
    const meSpy = jest.spyOn(authApi, 'me').mockResolvedValue(meResponse());

    await useAuthStore.getState().bootstrap();
    expect(meSpy).toHaveBeenCalledTimes(1);
    await useAuthStore.getState().refreshMe();
    expect(meSpy).toHaveBeenCalledTimes(2);
  });
});
