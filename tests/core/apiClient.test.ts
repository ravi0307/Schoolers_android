import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import {authApi} from '@/core/api/authApi';
import {
  apiErrorMessage,
  apiClient,
  refreshAccessToken,
  resolveMediaUrl,
} from '@/core/api/client';
import {
  getAccessToken,
  getRefreshToken,
  onSessionExpired,
  setSessionTokens,
} from '@/core/auth/session';
import {loadTokens} from '@/core/storage/secureStorage';
import {makeJwt, resetAuthTestState} from '../helpers/testUtils';

const BASE = 'http://10.0.2.2:8000/api/v1';

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
  data: unknown;
}

type MockResult = {status: number; data: unknown};

type MockHandler = (
  config: InternalAxiosRequestConfig,
) => MockResult | Promise<MockResult>;

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return {promise, resolve, reject};
}

const originalApiAdapter = apiClient.defaults.adapter;
const originalAxiosAdapter = axios.defaults.adapter;

function installMockAdapter(handler: MockHandler): {calls: RecordedCall[]} {
  const calls: RecordedCall[] = [];
  const adapter = async (
    config: InternalAxiosRequestConfig,
  ): Promise<AxiosResponse> => {
    const headers = AxiosHeaders.from(config.headers);
    calls.push({
      url: `${config.baseURL ?? ''}${config.url ?? ''}`,
      method: (config.method ?? 'get').toLowerCase(),
      authorization: (headers.get('Authorization') as string | null) ?? null,
      data: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
    });
    const {status, data} = await handler(config);
    const response: AxiosResponse = {
      data,
      status,
      statusText: '',
      headers: {},
      config,
    };
    if (status >= 200 && status < 300) {
      return response;
    }
    throw new AxiosError(
      `Request failed with status code ${status}`,
      status === 401 ? 'ERR_BAD_REQUEST' : 'ERR_BAD_RESPONSE',
      config,
      undefined,
      response,
    );
  };
  apiClient.defaults.adapter = adapter;
  axios.defaults.adapter = adapter;
  return {calls};
}

function isRefresh(config: InternalAxiosRequestConfig): boolean {
  return Boolean(config.url?.endsWith('/auth/refresh'));
}

describe('API client', () => {
  beforeEach(async () => {
    await resetAuthTestState();
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalApiAdapter;
    axios.defaults.adapter = originalAxiosAdapter;
  });

  it('attaches the bearer token without refreshing a valid token', async () => {
    const accessToken = makeJwt(600);
    await setSessionTokens({accessToken, refreshToken: 'refresh-1'});
    const {calls} = installMockAdapter(() => ({status: 200, data: {ok: true}}));

    await expect(authApi.me()).resolves.toEqual({ok: true});

    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      url: `${BASE}/auth/me`,
      method: 'get',
      authorization: `Bearer ${accessToken}`,
    });
  });

  it('proactively refreshes an expired token once for parallel requests', async () => {
    await setSessionTokens({
      accessToken: makeJwt(-60),
      refreshToken: 'refresh-1',
    });
    const freshToken = makeJwt(600);
    const {calls} = installMockAdapter(config =>
      isRefresh(config)
        ? {status: 200, data: {access_token: freshToken}}
        : {status: 200, data: {ok: true}},
    );

    await Promise.all([authApi.me(), authApi.me()]);

    const refreshCalls = calls.filter(call => call.url.endsWith('/auth/refresh'));
    expect(refreshCalls).toHaveLength(1);
    expect(refreshCalls[0]).toMatchObject({
      url: `${BASE}/auth/refresh`,
      method: 'post',
      data: {refresh_token: 'refresh-1'},
    });

    const meCalls = calls.filter(call => call.url.endsWith('/auth/me'));
    expect(meCalls).toHaveLength(2);
    meCalls.forEach(call => {
      expect(call.authorization).toBe(`Bearer ${freshToken}`);
    });
    expect(getAccessToken()).toBe(freshToken);
    expect(getRefreshToken()).toBe('refresh-1');
    await expect(loadTokens()).resolves.toEqual({
      accessToken: freshToken,
      refreshToken: 'refresh-1',
    });
  });

  it('retries a 401 response once after refreshing the token', async () => {
    const staleToken = makeJwt(600);
    const freshToken = makeJwt(1200);
    await setSessionTokens({accessToken: staleToken, refreshToken: 'refresh-1'});
    let meAttempts = 0;
    const {calls} = installMockAdapter(config => {
      if (isRefresh(config)) {
        return {status: 200, data: {access_token: freshToken}};
      }
      if (config.url === '/auth/me') {
        meAttempts += 1;
        return meAttempts === 1
          ? {status: 401, data: {detail: 'Token expired'}}
          : {status: 200, data: {ok: true}};
      }
      return {status: 404, data: {}};
    });

    await expect(authApi.me()).resolves.toEqual({ok: true});

    expect(meAttempts).toBe(2);
    expect(calls.filter(call => call.url.endsWith('/auth/refresh'))).toHaveLength(1);
    const meCalls = calls.filter(call => call.url.endsWith('/auth/me'));
    expect(meCalls[0].authorization).toBe(`Bearer ${staleToken}`);
    expect(meCalls[1].authorization).toBe(`Bearer ${freshToken}`);
  });

  it('does not retry more than once when the retried request still returns 401', async () => {
    await setSessionTokens({
      accessToken: makeJwt(600),
      refreshToken: 'refresh-1',
    });
    let meAttempts = 0;
    const {calls} = installMockAdapter(config => {
      if (isRefresh(config)) {
        return {status: 200, data: {access_token: makeJwt(1200)}};
      }
      meAttempts += 1;
      return {status: 401, data: {detail: 'Not authorized'}};
    });

    await expect(authApi.me()).rejects.toBeTruthy();

    expect(meAttempts).toBe(2);
    expect(calls.filter(call => call.url.endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('clears the session and notifies listeners when the refresh fails', async () => {
    await setSessionTokens({
      accessToken: makeJwt(-60),
      refreshToken: 'refresh-expired',
    });
    const expired = jest.fn();
    const unsubscribe = onSessionExpired(expired);
    const {calls} = installMockAdapter(config =>
      isRefresh(config)
        ? {status: 401, data: {detail: 'Invalid refresh token'}}
        : {status: 200, data: {ok: true}},
    );

    await expect(authApi.me()).rejects.toBeTruthy();

    expect(expired).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
    await expect(loadTokens()).resolves.toBeNull();
    unsubscribe();
  });

  it('never attaches a bearer token or refreshes on /auth/login', async () => {
    const accessToken = makeJwt(600);
    await setSessionTokens({accessToken, refreshToken: 'refresh-1'});
    const {calls} = installMockAdapter(config =>
      config.url === '/auth/login'
        ? {status: 401, data: {detail: 'Invalid username or password'}}
        : {status: 200, data: {}},
    );

    await expect(authApi.login('admin1', 'wrong')).rejects.toBeTruthy();

    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      url: `${BASE}/auth/login`,
      authorization: null,
      data: {username: 'admin1', password: 'wrong'},
    });
    // The existing session is untouched by a failed login attempt.
    expect(getAccessToken()).toBe(accessToken);
    expect(getRefreshToken()).toBe('refresh-1');
  });

  it('rejects a refresh without a stored refresh token and expires the session', async () => {
    const expired = jest.fn();
    const unsubscribe = onSessionExpired(expired);

    await expect(refreshAccessToken()).rejects.toThrow(
      'Your session has expired. Please sign in again.',
    );
    expect(expired).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('shares one refresh promise between direct callers', async () => {
    await setSessionTokens({
      accessToken: makeJwt(-60),
      refreshToken: 'refresh-1',
    });
    const freshToken = makeJwt(600);
    const {calls} = installMockAdapter(config =>
      isRefresh(config)
        ? {status: 200, data: {access_token: freshToken}}
        : {status: 200, data: {}},
    );

    const tokens = await Promise.all([
      refreshAccessToken(),
      refreshAccessToken(),
      refreshAccessToken(),
    ]);

    expect(tokens).toEqual([freshToken, freshToken, freshToken]);
    expect(calls.filter(call => call.url.endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('does not let a stale refresh overwrite a replacement login session', async () => {
    const oldToken = makeJwt(-60);
    const staleRotatedToken = makeJwt(1200);
    await setSessionTokens({accessToken: oldToken, refreshToken: 'refresh-old'});
    const expired = jest.fn();
    const unsubscribe = onSessionExpired(expired);
    const refreshStarted = deferred<void>();
    const refreshGate = deferred<MockResult>();
    installMockAdapter(config => {
      if (isRefresh(config)) {
        refreshStarted.resolve();
        return refreshGate.promise;
      }
      return {status: 200, data: {ok: true}};
    });

    const pendingRefresh = refreshAccessToken();
    await refreshStarted.promise;

    const newAccessToken = makeJwt(900);
    await setSessionTokens({
      accessToken: newAccessToken,
      refreshToken: 'refresh-new',
    });

    refreshGate.resolve({
      status: 200,
      data: {access_token: staleRotatedToken},
    });
    await expect(pendingRefresh).rejects.toBeTruthy();

    expect(getAccessToken()).toBe(newAccessToken);
    expect(getRefreshToken()).toBe('refresh-new');
    await expect(loadTokens()).resolves.toEqual({
      accessToken: newAccessToken,
      refreshToken: 'refresh-new',
    });
    expect(expired).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('does not resend a stale request under a replacement session after a 401', async () => {
    const oldAccessToken = makeJwt(600);
    const newAccessToken = makeJwt(900);
    await setSessionTokens({
      accessToken: oldAccessToken,
      refreshToken: 'refresh-old',
    });
    const expired = jest.fn();
    const unsubscribe = onSessionExpired(expired);
    const requestStarted = deferred<void>();
    const responseGate = deferred<MockResult>();
    const {calls} = installMockAdapter(config => {
      if (isRefresh(config)) {
        return {status: 200, data: {access_token: makeJwt(1200)}};
      }
      if (config.url === '/auth/me') {
        requestStarted.resolve();
        return responseGate.promise;
      }
      return {status: 404, data: {}};
    });

    const pendingRequest = authApi.me();
    await requestStarted.promise;

    await setSessionTokens({
      accessToken: newAccessToken,
      refreshToken: 'refresh-new',
    });
    responseGate.resolve({status: 401, data: {detail: 'Token expired'}});

    await expect(pendingRequest).rejects.toBeTruthy();

    expect(calls.filter(call => call.url.endsWith('/auth/refresh'))).toHaveLength(0);
    const meCalls = calls.filter(call => call.url.endsWith('/auth/me'));
    expect(meCalls).toHaveLength(1);
    expect(meCalls[0].authorization).toBe(`Bearer ${oldAccessToken}`);
    expect(getAccessToken()).toBe(newAccessToken);
    expect(getRefreshToken()).toBe('refresh-new');
    expect(expired).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('does not send a request waiting on a proactive refresh after a replacement login', async () => {
    await setSessionTokens({
      accessToken: makeJwt(-60),
      refreshToken: 'refresh-old',
    });
    const refreshStarted = deferred<void>();
    const refreshGate = deferred<MockResult>();
    const {calls} = installMockAdapter(config => {
      if (isRefresh(config)) {
        refreshStarted.resolve();
        return refreshGate.promise;
      }
      return {status: 200, data: {ok: true}};
    });

    const pendingRequest = authApi.me();
    await refreshStarted.promise;

    const newAccessToken = makeJwt(900);
    await setSessionTokens({
      accessToken: newAccessToken,
      refreshToken: 'refresh-new',
    });
    refreshGate.resolve({
      status: 200,
      data: {access_token: makeJwt(1200)},
    });

    await expect(pendingRequest).rejects.toBeTruthy();

    expect(calls.filter(call => call.url.endsWith('/auth/me'))).toHaveLength(0);
    expect(getAccessToken()).toBe(newAccessToken);
    expect(getRefreshToken()).toBe('refresh-new');
    await expect(loadTokens()).resolves.toEqual({
      accessToken: newAccessToken,
      refreshToken: 'refresh-new',
    });
  });
});

describe('apiErrorMessage', () => {
  it('flattens FastAPI 422 validation detail arrays', () => {
    const error = {
      response: {
        data: {
          detail: [
            {loc: ['body', 'username'], msg: 'Field required', type: 'missing'},
            {msg: 'Too short'},
          ],
        },
      },
    };
    expect(apiErrorMessage(error)).toBe('Field required; Too short');
  });

  it('serialises non-object entries in a detail array', () => {
    const error = {response: {data: {detail: ['first', {foo: 'bar'}]}}};
    expect(apiErrorMessage(error)).toBe('first; {"foo":"bar"}');
  });

  it('returns a string detail as-is', () => {
    const error = {response: {data: {detail: 'Invalid username or password'}}};
    expect(apiErrorMessage(error)).toBe('Invalid username or password');
  });

  it('returns a friendly message for network failures', () => {
    const error = new AxiosError('Network Error', 'ERR_NETWORK');
    expect(apiErrorMessage(error)).toBe(
      'Unable to reach the server. Check your connection and try again.',
    );
  });

  it('returns a friendly message for timeouts', () => {
    const error = new AxiosError('timeout of 20000ms exceeded', 'ECONNABORTED');
    expect(apiErrorMessage(error)).toBe('The request timed out. Please try again.');
  });

  it('falls back to the error message and then a generic message', () => {
    expect(apiErrorMessage(new Error('boom'))).toBe('boom');
    expect(apiErrorMessage(undefined)).toBe('Something went wrong');
    expect(apiErrorMessage({response: {data: {detail: []}}})).toBe(
      'Something went wrong',
    );
  });
});

describe('resolveMediaUrl', () => {
  it('returns an empty string for empty input', () => {
    expect(resolveMediaUrl()).toBe('');
    expect(resolveMediaUrl(null)).toBe('');
    expect(resolveMediaUrl('   ')).toBe('');
  });

  it('passes absolute and data URLs through unchanged', () => {
    expect(resolveMediaUrl('https://cdn.example.com/a.png')).toBe(
      'https://cdn.example.com/a.png',
    );
    expect(resolveMediaUrl('data:image/png;base64,abc')).toBe(
      'data:image/png;base64,abc',
    );
  });

  it('resolves signed /api/v1 media paths against the gateway origin', () => {
    expect(resolveMediaUrl('/api/v1/media/files/abc.png')).toBe(
      'http://10.0.2.2:8000/api/v1/media/files/abc.png',
    );
  });

  it('resolves other upload paths under the configured API base', () => {
    expect(resolveMediaUrl('uploads/logo.png')).toBe(
      'http://10.0.2.2:8000/api/v1/uploads/logo.png',
    );
    expect(resolveMediaUrl('/media/files/x.png')).toBe(
      'http://10.0.2.2:8000/api/v1/media/files/x.png',
    );
  });
});
