import axios, {AxiosError, InternalAxiosRequestConfig} from 'axios';
import {env} from '@/app/configuration/env';
import {
  clearSessionTokens,
  emitSessionExpired,
  getAccessToken,
  getRefreshToken,
  updateAccessToken,
} from '@/core/auth/session';
import {tokenNeedsRefresh} from '@/core/security/token';
import type {RefreshResponse} from './types';

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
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

let refreshPromise: Promise<string> | null = null;

async function expireSession(): Promise<void> {
  await clearSessionTokens();
  emitSessionExpired();
}

/**
 * Rotates the access token using the stored refresh token. Concurrent callers
 * share one in-flight refresh request (single-flight). Any refresh failure
 * clears the session and notifies listeners, matching the web client.
 */
export function refreshAccessToken(): Promise<string> {
  if (refreshPromise) {
    return refreshPromise;
  }
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return expireSession().then(() => {
      throw new Error('Your session has expired. Please sign in again.');
    });
  }

  refreshPromise = (async () => {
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
      await updateAccessToken(data.access_token);
      return data.access_token;
    } catch (error) {
      await expireSession();
      throw error;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

apiClient.interceptors.request.use(async config => {
  if (isAuthFreeUrl(config.url)) {
    return config;
  }
  let token = getAccessToken();
  const refreshToken = getRefreshToken();
  if (refreshToken && tokenNeedsRefresh(token)) {
    // Refresh proactively so parallel screen requests do not all 401 first.
    token = await refreshAccessToken();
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
    if (
      status === 401 &&
      original &&
      !original._retry &&
      !isAuthFreeUrl(original.url) &&
      getRefreshToken()
    ) {
      original._retry = true;
      const token = await refreshAccessToken();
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
  refreshPromise = null;
}
