import {
  clearTokens,
  loadTokens,
  saveTokens,
  type StoredTokens,
} from '@/core/storage/secureStorage';

export type SessionTokens = StoredTokens;

/** In-memory cache of the Keystore-backed tokens used by the API client. */
let tokens: SessionTokens | null = null;

type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

/** Loads tokens from Keystore-backed storage into memory (cold start). */
export async function hydrateSession(): Promise<SessionTokens | null> {
  tokens = await loadTokens();
  return tokens;
}

export function getSessionTokens(): SessionTokens | null {
  return tokens;
}

export function getAccessToken(): string | null {
  return tokens?.accessToken ?? null;
}

export function getRefreshToken(): string | null {
  return tokens?.refreshToken ?? null;
}

/** Replaces the whole token pair (login) and persists it to Keystore. */
export async function setSessionTokens(next: SessionTokens): Promise<void> {
  await saveTokens(next);
  tokens = next;
}

/**
 * Persists a rotated access token while keeping the existing refresh token.
 * No-op when the session was cleared while the refresh was in flight.
 */
export async function updateAccessToken(accessToken: string): Promise<void> {
  if (!tokens) {
    return;
  }
  const next: SessionTokens = {...tokens, accessToken};
  await saveTokens(next);
  // Only update memory if the session was not cleared during the write.
  if (tokens) {
    tokens = next;
  }
}

/** Clears tokens from memory and Keystore-backed storage. */
export async function clearSessionTokens(): Promise<void> {
  tokens = null;
  await clearTokens();
}

export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

/** Notifies auth state listeners that the session can no longer be refreshed. */
export function emitSessionExpired(): void {
  sessionExpiredListeners.forEach(listener => {
    try {
      listener();
    } catch {
      // A listener failure must not stop other listeners from signing out.
    }
  });
}

/** Test helper: resets module state between test cases. */
export function resetSessionModuleForTests(): void {
  tokens = null;
  sessionExpiredListeners.clear();
}
