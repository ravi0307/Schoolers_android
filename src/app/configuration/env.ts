import {APP_ENV, API_BASE_URL, API_TIMEOUT_MS, FCM_SENDER_ID} from '@env';

export type AppEnvironment = 'development' | 'staging' | 'production';

const VALID_ENVS: AppEnvironment[] = ['development', 'staging', 'production'];

function resolveEnvironment(raw: string | undefined): AppEnvironment {
  if (raw && (VALID_ENVS as string[]).includes(raw)) {
    return raw as AppEnvironment;
  }
  return __DEV__ ? 'development' : 'production';
}

function resolveBaseUrl(environment: AppEnvironment): string {
  if (API_BASE_URL && API_BASE_URL.trim().length > 0) {
    return API_BASE_URL.trim().replace(/\/+$/, '');
  }
  // Safe, non-production fallback for local development only.
  if (environment === 'production') {
    throw new Error(
      'API_BASE_URL must be configured for production builds (see .env.example).',
    );
  }
  return 'http://10.0.2.2:8000/api/v1';
}

function resolveTimeout(raw: string | undefined): number {
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 20000;
}

const environment = resolveEnvironment(APP_ENV);

export const env = {
  environment,
  isDevelopment: environment === 'development',
  isProduction: environment === 'production',
  apiBaseUrl: resolveBaseUrl(environment),
  apiTimeoutMs: resolveTimeout(API_TIMEOUT_MS),
  fcmSenderId: FCM_SENDER_ID?.trim() || undefined,
} as const;

/** Production API traffic must be HTTPS; debug builds may use cleartext LAN URLs. */
export function isSecureApiUrl(url: string): boolean {
  return url.trim().toLowerCase().startsWith('https://');
}

export function assertSecureProductionConfig(): void {
  if (env.isProduction && !isSecureApiUrl(env.apiBaseUrl)) {
    throw new Error('Production API_BASE_URL must use HTTPS.');
  }
}
