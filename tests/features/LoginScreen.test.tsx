import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {fireEvent, render, waitFor} from '@testing-library/react-native';
import {AuthProvider} from '@/app/providers/AuthProvider';
import {authApi} from '@/core/api/authApi';
import type {LoginResponse, MeResponse} from '@/core/api/types';
import {useAuthStore} from '@/core/auth/authStore';
import {SESSION_KEYCHAIN_SERVICE} from '@/core/storage/secureStorage';
import {LoginScreen} from '@/features/authentication/screens/LoginScreen';
import {LOGIN_REQUIRED_MESSAGE} from '@/features/authentication/validation';
import {
  getKeychainEntries,
  makeJwt,
  resetAuthTestState,
} from '../helpers/testUtils';

type LoginProps = React.ComponentProps<typeof LoginScreen>;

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
    features: null,
    marking_system: null,
    ...overrides,
  };
}

async function renderLogin() {
  const navigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as LoginProps['navigation'];
  const route = {
    key: 'Login',
    name: 'Login',
    params: undefined,
  } as unknown as LoginProps['route'];
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <LoginScreen navigation={navigation} route={route} />
      </AuthProvider>
    </QueryClientProvider>,
  );

  // Let AuthProvider finish its bootstrap before interacting.
  await waitFor(() => {
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });

  return {navigation, ...utils};
}

describe('LoginScreen', () => {
  beforeEach(async () => {
    await resetAuthTestState();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the sign-in form', async () => {
    const {getByText, getByTestId} = await renderLogin();

    expect(getByText('Schoolers Sign In')).toBeTruthy();
    expect(getByTestId('login-username-input')).toBeTruthy();
    expect(getByTestId('login-password-input')).toBeTruthy();
    expect(getByTestId('login-forgot-link')).toBeTruthy();
    expect(getByTestId('login-submit-button')).toBeTruthy();
  });

  it('requires both username and password before calling the API', async () => {
    const loginSpy = jest.spyOn(authApi, 'login');
    const {getAllByText, getByTestId} = await renderLogin();

    await fireEvent.press(getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(getAllByText(LOGIN_REQUIRED_MESSAGE).length).toBeGreaterThan(0);
    });
    expect(loginSpy).not.toHaveBeenCalled();
  });

  it('signs in with a trimmed username and stores the session', async () => {
    const login = loginResponse();
    const loginSpy = jest.spyOn(authApi, 'login').mockResolvedValue(login);
    const meSpy = jest
      .spyOn(authApi, 'me')
      .mockResolvedValue(meResponse());
    const {getByTestId} = await renderLogin();

    await fireEvent.changeText(
      getByTestId('login-username-input'),
      '  teacher1  ',
    );
    await fireEvent.changeText(
      getByTestId('login-password-input'),
      'secret123',
    );
    await fireEvent.press(getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith('teacher1', 'secret123');
    });
    await waitFor(() => {
      expect(useAuthStore.getState().status).toBe('authenticated');
    });
    await waitFor(() => {
      expect(meSpy).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(useAuthStore.getState().meStatus).toBe('success');
    });

    const entries = getKeychainEntries();
    expect(JSON.parse(entries[SESSION_KEYCHAIN_SERVICE].password)).toEqual({
      accessToken: login.access_token,
      refreshToken: login.refresh_token,
    });
    expect(useAuthStore.getState().user).toMatchObject({
      role: 'teacher',
      username: 'teacher1',
      schoolName: 'Green Valley School',
    });
  });

  it('shows an API error banner and keeps the form usable', async () => {
    const loginSpy = jest.spyOn(authApi, 'login').mockRejectedValue({
      response: {data: {detail: 'Invalid username or password'}},
    });
    const {getByTestId, getByText} = await renderLogin();

    await fireEvent.changeText(getByTestId('login-username-input'), 'admin1');
    await fireEvent.changeText(getByTestId('login-password-input'), 'wrong');
    await fireEvent.press(getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(getByTestId('login-error-banner')).toBeTruthy();
    });
    expect(getByText('Invalid username or password')).toBeTruthy();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(getKeychainEntries()).toEqual({});
    expect(loginSpy).toHaveBeenCalledTimes(1);

    // Editing the username clears the stale error.
    await fireEvent.changeText(getByTestId('login-username-input'), 'admin2');
    await waitFor(() => {
      expect(() => getByTestId('login-error-banner')).toThrow();
    });
  });

  it('navigates to the forgot-password screen', async () => {
    const {navigation, getByTestId} = await renderLogin();

    await fireEvent.press(getByTestId('login-forgot-link'));

    expect(navigation.navigate).toHaveBeenCalledWith('ForgotPassword');
  });

  it('toggles password visibility', async () => {
    const {getByTestId} = await renderLogin();
    const passwordInput = () => getByTestId('login-password-input');

    expect(passwordInput().props.secureTextEntry).toBe(true);
    expect(getByTestId('login-password-toggle').props.accessibilityLabel).toBe(
      'Show password',
    );

    await fireEvent.press(getByTestId('login-password-toggle'));

    expect(passwordInput().props.secureTextEntry).toBe(false);
    expect(getByTestId('login-password-toggle').props.accessibilityLabel).toBe(
      'Hide password',
    );
  });
});
