import axios, {AxiosError, InternalAxiosRequestConfig} from 'axios';
import {env} from '@/app/configuration/env';
import {
  clearSessionTokens,
  emitSessionExpired,
  getAccessToken,
  getRefreshToken,
  getSessionVersion,
  updateAccessToken,
} from '@/core/auth/session';
import {tokenNeedsRefresh} from '@/core/security/token';
import type {RefreshResponse} from './types';

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _sessionVersion?: number;
}

interface RefreshState {
  version: number;
  promise: Promise<string>;
}

/**
 * Endpoints that must never be retried through token refresh:
 * login, refresh itself, and the anonymous forgot-password flow.
 */
const AUTH_FREE_PATHS = [
  '/auth/login',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/forgot-password/reset',
];

function isAuthFreeUrl(url?: string): boolean {
  if (!url) {
    return false;
  }
  const path = url.split('?')[0];
  return AUTH_FREE_PATHS.some(
    authPath => path === authPath || path.endsWith(authPath),
  );
}

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: env.apiTimeoutMs,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

let refreshState: RefreshState | null = null;

function sessionChangedError(): Error {
  return new Error('Your session changed while the request was in flight.');
}

async function expireSession(expectedVersion: number): Promise<void> {
  if (getSessionVersion() !== expectedVersion) {
    return;
  }
  const cleared = await clearSessionTokens(expectedVersion);
  // A newer login may have started while the clear was persisting.
  if (cleared) {
    emitSessionExpired();
  }
}

/**
 * Rotates the access token using the stored refresh token. Concurrent callers
 * within the same session share one in-flight refresh request
 * (single-flight). A refresh bound to an older session never installs its
 * token or clears a replacement session. Any refresh failure for the active
 * session clears it and notifies listeners, matching the web client.
 */
export function refreshAccessToken(expectedVersion?: number): Promise<string> {
  const version = expectedVersion ?? getSessionVersion();
  if (version !== getSessionVersion()) {
    return Promise.reject(sessionChangedError());
  }
  if (refreshState && refreshState.version === version) {
    return refreshState.promise;
  }
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return expireSession(version).then(() => {
      throw new Error('Your session has expired. Please sign in again.');
    });
  }

  const state = {version} as RefreshState;
  refreshState = state;
  const promise = (async () => {
    try {
      // Bare axios call so the refresh request never re-enters the
      // interceptors that triggered it.
      const {data} = await axios.post<RefreshResponse>(
        `${env.apiBaseUrl}/auth/refresh`,
        {refresh_token: refreshToken},
        {
          timeout: env.apiTimeoutMs,
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
        },
      );
      if (!data || typeof data.access_token !== 'string' || !data.access_token) {
        throw new Error('The server returned an invalid session refresh.');
      }
      if (getSessionVersion() !== version) {
        throw sessionChangedError();
      }
      await updateAccessToken(data.access_token, version);
      if (getSessionVersion() !== version) {
        throw sessionChangedError();
      }
      return data.access_token;
    } catch (error) {
      if (getSessionVersion() === version) {
        await expireSession(version);
      }
      throw error;
    } finally {
      if (refreshState === state) {
        refreshState = null;
      }
    }
  })();
  state.promise = promise;
  return promise;
}

apiClient.interceptors.request.use(async config => {
  if (isAuthFreeUrl(config.url)) {
    return config;
  }
  const retriable = config as RetriableRequestConfig;
  const currentVersion = getSessionVersion();
  if (
    retriable._sessionVersion !== undefined &&
    retriable._sessionVersion !== currentVersion
  ) {
    // A retried request (or one prepared before a session swap) must never be
    // sent under a replacement account.
    throw sessionChangedError();
  }
  const version = retriable._sessionVersion ?? currentVersion;
  retriable._sessionVersion = version;
  let token = getAccessToken();
  const refreshToken = getRefreshToken();
  if (refreshToken && tokenNeedsRefresh(token)) {
    // Refresh proactively so parallel screen requests do not all 401 first.
    token = await refreshAccessToken(version);
  }
  if (getSessionVersion() !== version) {
    throw sessionChangedError();
  }
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

apiClient.interceptors.response.use(
  response => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableRequestConfig | undefined;
    const status = error.response?.status;
    const requestVersion = original?._sessionVersion;
    if (
      status === 401 &&
      original &&
      !original._retry &&
      !isAuthFreeUrl(original.url) &&
      requestVersion !== undefined &&
      requestVersion === getSessionVersion() &&
      getRefreshToken()
    ) {
      original._retry = true;
      const token = await refreshAccessToken(requestVersion);
      if (getSessionVersion() !== requestVersion) {
        throw sessionChangedError();
      }
      original.headers.set('Authorization', `Bearer ${token}`);
      return apiClient(original);
    }
    return Promise.reject(error);
  },
);

/**
 * Extracts a readable message from an API error for display. FastAPI 422
 * returns `detail` as an array of `{loc, msg, type}` objects; flatten it so it
 * can be rendered as text.
 */
export function apiErrorMessage(error: unknown): string {
  const axiosError = error as AxiosError<{detail?: unknown}> | undefined;
  const detail = axiosError?.response?.data?.detail;
  if (Array.isArray(detail)) {
    const parts = detail
      .map(item => {
        if (item && typeof item === 'object' && 'msg' in item) {
          const msg = (item as {msg?: unknown}).msg;
          return typeof msg === 'string' ? msg : JSON.stringify(item);
        }
        return typeof item === 'string' ? item : JSON.stringify(item);
      })
      .filter(part => part.trim().length > 0);
    return parts.join('; ') || 'Something went wrong';
  }
  if (typeof detail === 'string' && detail.trim().length > 0) {
    return detail;
  }
  if (axiosError?.code === 'ECONNABORTED') {
    return 'The request timed out. Please try again.';
  }
  if (axiosError && !axiosError.response && axiosError.message === 'Network Error') {
    return 'Unable to reach the server. Check your connection and try again.';
  }
  if (axiosError?.message) {
    return axiosError.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Something went wrong';
}

/**
 * Turns a stored upload path into an absolute URL on the API gateway.
 * Absolute URLs are passed through unchanged. Signed media paths
 * (`/api/v1/media/files/...`) resolve against the gateway origin, while
 * other upload paths resolve under the configured `/api/v1` base.
 */
export function resolveMediaUrl(url?: string | null): string {
  if (!url) {
    return '';
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return '';
  }
  if (/^(https?:|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  const base = env.apiBaseUrl.replace(/\/+$/, '');
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  if (path === '/api/v1' || path.startsWith('/api/v1/')) {
    return `${base.replace(/\/api\/v1$/, '')}${path}`;
  }
  return `${base}${path}`;
}

/** Test helper: clears module-level refresh state between test cases. */
export function resetApiClientForTests(): void {
  refreshState = null;
}
