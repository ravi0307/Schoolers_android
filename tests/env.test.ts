import {
  assertSecureProductionConfig,
  env,
  isSecureApiUrl,
} from '@/app/configuration/env';

describe('environment configuration', () => {
  it('resolves the development environment from the mock values', () => {
    expect(env.environment).toBe('development');
    expect(env.isDevelopment).toBe(true);
    expect(env.isProduction).toBe(false);
  });

  it('normalizes the API base URL', () => {
    expect(env.apiBaseUrl).toBe('http://10.0.2.2:8000/api/v1');
    expect(env.apiBaseUrl.endsWith('/')).toBe(false);
  });

  it('parses the timeout into a positive number', () => {
    expect(env.apiTimeoutMs).toBe(20000);
  });

  it('allows cleartext API URLs only outside production', () => {
    expect(isSecureApiUrl('https://api.schoolers.app/api/v1')).toBe(true);
    expect(isSecureApiUrl('  HTTPS://api.schoolers.app/api/v1 ')).toBe(true);
    expect(isSecureApiUrl('http://10.0.2.2:8000/api/v1')).toBe(false);
    expect(isSecureApiUrl('')).toBe(false);
    // Development build with the mock environment must not throw.
    expect(() => assertSecureProductionConfig()).not.toThrow();
  });
});
