import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import {
  SESSION_KEYCHAIN_SERVICE,
  clearTokens,
  loadTokens,
  saveTokens,
} from '@/core/storage/secureStorage';
import {getKeychainEntries, resetAuthTestState} from '../helpers/testUtils';

describe('secure session storage (Android Keystore)', () => {
  beforeEach(async () => {
    await resetAuthTestState();
  });

  it('stores tokens in Keychain under the session service, never AsyncStorage', async () => {
    await saveTokens({accessToken: 'access-1', refreshToken: 'refresh-1'});

    const entries = getKeychainEntries();
    expect(Object.keys(entries)).toEqual([SESSION_KEYCHAIN_SERVICE]);
    expect(JSON.parse(entries[SESSION_KEYCHAIN_SERVICE].password)).toEqual({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
    });
    expect(Keychain.setGenericPassword).toHaveBeenCalledWith(
      'session',
      expect.any(String),
      expect.objectContaining({
        service: SESSION_KEYCHAIN_SERVICE,
        storage: 'KeystoreAESGCM_NoAuth',
      }),
    );
    expect(await AsyncStorage.getAllKeys()).toHaveLength(0);
  });

  it('loads saved tokens back', async () => {
    await saveTokens({accessToken: 'access-2', refreshToken: 'refresh-2'});
    await expect(loadTokens()).resolves.toEqual({
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
    });
  });

  it('returns null when no session is stored', async () => {
    await expect(loadTokens()).resolves.toBeNull();
  });

  it('clears stored tokens', async () => {
    await saveTokens({accessToken: 'access-3', refreshToken: 'refresh-3'});
    await clearTokens();
    await expect(loadTokens()).resolves.toBeNull();
    expect(getKeychainEntries()).toEqual({});
  });

  it('drops corrupt credential entries instead of returning partial data', async () => {
    await Keychain.setGenericPassword('session', 'not-json', {
      service: SESSION_KEYCHAIN_SERVICE,
    });
    await expect(loadTokens()).resolves.toBeNull();
    expect(getKeychainEntries()[SESSION_KEYCHAIN_SERVICE]).toBeUndefined();

    await Keychain.setGenericPassword(
      'session',
      JSON.stringify({accessToken: 'only-access'}),
      {service: SESSION_KEYCHAIN_SERVICE},
    );
    await expect(loadTokens()).resolves.toBeNull();
    expect(getKeychainEntries()[SESSION_KEYCHAIN_SERVICE]).toBeUndefined();
  });

  it('throws when the platform refuses to store the session', async () => {
    (Keychain.setGenericPassword as jest.Mock).mockResolvedValueOnce(false);
    await expect(
      saveTokens({accessToken: 'a', refreshToken: 'r'}),
    ).rejects.toThrow('Unable to store the session securely on this device.');
  });
});
