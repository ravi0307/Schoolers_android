import AsyncStorage from '@react-native-async-storage/async-storage';
import {isAuthUser, type AuthUser} from '@/core/auth/authTypes';

/**
 * Non-sensitive cache of the signed-in user summary so the portal can render
 * instantly on cold start. Tokens are never written here.
 */
export const USER_CACHE_KEY = 'schoolers.session.user.v1';

export async function saveCachedUser(user: AuthUser): Promise<void> {
  try {
    await AsyncStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
  } catch {
    // Cache writes are best-effort; the session still works without them.
  }
}

export async function loadCachedUser(): Promise<AuthUser | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return isAuthUser(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function clearCachedUser(): Promise<void> {
  try {
    await AsyncStorage.removeItem(USER_CACHE_KEY);
  } catch {
    // Ignore — clearing the Keystore tokens is the security-critical step.
  }
}
