import * as Keychain from 'react-native-keychain';

/**
 * Access + refresh tokens live only in Android Keystore-backed storage
 * (react-native-keychain), never in AsyncStorage, logs, or source.
 */
export const SESSION_KEYCHAIN_SERVICE = 'com.schoolers.app.session';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

const GET_OPTIONS: Keychain.GetOptions = {
  service: SESSION_KEYCHAIN_SERVICE,
};

const SET_OPTIONS: Keychain.SetOptions = {
  service: SESSION_KEYCHAIN_SERVICE,
  // iOS-only accessibility flag, ignored on Android; keeps tokens on-device.
  accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  // Android Keystore AES-GCM without a biometric prompt on every API call.
  storage: Keychain.STORAGE_TYPE.AES_GCM_NO_AUTH,
};

function isStoredTokens(value: unknown): value is StoredTokens {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<StoredTokens>;
  return (
    typeof candidate.accessToken === 'string' &&
    candidate.accessToken.length > 0 &&
    typeof candidate.refreshToken === 'string' &&
    candidate.refreshToken.length > 0
  );
}

export async function saveTokens(tokens: StoredTokens): Promise<void> {
  const payload = JSON.stringify({
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  });
  const result = await Keychain.setGenericPassword('session', payload, SET_OPTIONS);
  if (!result) {
    throw new Error('Unable to store the session securely on this device.');
  }
}

export async function loadTokens(): Promise<StoredTokens | null> {
  try {
    const credentials = await Keychain.getGenericPassword(GET_OPTIONS);
    if (!credentials) {
      return null;
    }
    const parsed: unknown = JSON.parse(credentials.password);
    if (!isStoredTokens(parsed)) {
      await clearTokens();
      return null;
    }
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
    };
  } catch {
    // Corrupt or unreadable entry: drop it so the user signs in cleanly.
    await clearTokens();
    return null;
  }
}

export async function clearTokens(): Promise<void> {
  try {
    await Keychain.resetGenericPassword(GET_OPTIONS);
  } catch {
    // Best effort: nothing else to clear if the entry is already gone.
  }
}
