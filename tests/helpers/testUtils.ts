import AsyncStorage from '@react-native-async-storage/async-storage';
import {resetApiClientForTests} from '@/core/api/client';
import {useAuthStore} from '@/core/auth/authStore';
import {resetSessionModuleForTests} from '@/core/auth/session';

interface KeychainMock {
  __resetKeychainStore: () => void;
  __getKeychainEntries: () => Record<
    string,
    {username: string; password: string; service: string; storage: string}
  >;
  setGenericPassword: jest.Mock;
  getGenericPassword: jest.Mock;
  resetGenericPassword: jest.Mock;
}

function getKeychainMock(): KeychainMock {
  return jest.requireMock('react-native-keychain') as KeychainMock;
}

export function resetKeychainMock(): void {
  getKeychainMock().__resetKeychainStore();
  getKeychainMock().setGenericPassword.mockClear();
  getKeychainMock().getGenericPassword.mockClear();
  getKeychainMock().resetGenericPassword.mockClear();
}

export function getKeychainEntries() {
  return getKeychainMock().__getKeychainEntries();
}

function base64Url(input: string): string {
  return globalThis
    .btoa(input)
    .replace(/\+/g, '-')
    .split('/').join('_')
    .replace(/[=]+$/, '');
}

/** Creates an unsigned JWT whose `exp` is offset from now in seconds. */
export function makeJwt(expiresInSeconds: number): string {
  const header = base64Url(JSON.stringify({alg: 'HS256', typ: 'JWT'}));
  const payload = base64Url(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
      sub: '1',
    }),
  );
  return `${header}.${payload}.test-signature`;
}

/** Resets all auth/session/API module state and device storage doubles. */
export async function resetAuthTestState(): Promise<void> {
  resetApiClientForTests();
  resetSessionModuleForTests();
  resetKeychainMock();
  await AsyncStorage.clear();
  useAuthStore.setState({
    status: 'bootstrapping',
    user: null,
    meStatus: 'idle',
  });
}
