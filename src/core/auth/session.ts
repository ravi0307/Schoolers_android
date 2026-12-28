import {
  clearTokens,
  loadTokens,
  saveTokens,
  type StoredTokens,
} from '@/core/storage/secureStorage';

export type SessionTokens = StoredTokens;

/** In-memory cache of the Keystore-backed tokens used by the API client. */
let tokens: SessionTokens | null = null;

/**
 * Increments whenever the active session changes (login, sign-out, expiry,
 * cold-start hydration). In-flight refreshes capture this value so they can
 * never overwrite a newer session or clear a replacement session.
 */
let sessionVersion = 0;

/** Serialises Keystore writes so an older save cannot clobber a newer one. */
let persistQueue: Promise<void> = Promise.resolve();

function enqueuePersist(task: () => Promise<void>): Promise<void> {
  const run = persistQueue.then(task, task);
  persistQueue = run.catch(() => undefined);
  return run;
}

type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

export function getSessionVersion(): number {
  return sessionVersion;
}

/** Loads tokens from Keystore-backed storage into memory (cold start). */
export async function hydrateSession(): Promise<SessionTokens | null> {
  tokens = await loadTokens();
  sessionVersion += 1;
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
  sessionVersion += 1;
  const version = sessionVersion;
  tokens = next;
  await enqueuePersist(async () => {
    // A newer login/clear superseded this write; do not persist stale tokens.
    if (sessionVersion !== version) {
      return;
    }
    await saveTokens(next);
  });
}

/**
 * Persists a rotated access token while keeping the existing refresh token.
 * No-op when the session was cleared or replaced while the refresh was in
 * flight (or when `expectedVersion` no longer matches the active session).
 */
export async function updateAccessToken(
  accessToken: string,
  expectedVersion?: number,
): Promise<void> {
  const version = expectedVersion ?? sessionVersion;
  if (version !== sessionVersion || !tokens) {
    return;
  }
  await enqueuePersist(async () => {
    if (version !== sessionVersion || !tokens) {
      return;
    }
    const next: SessionTokens = {...tokens, accessToken};
    await saveTokens(next);
    // Only update memory if the session did not change during the write.
    if (version === sessionVersion && tokens) {
      tokens = next;
    }
  });
}

/**
 * Clears tokens from memory and Keystore-backed storage. When `expectedVersion`
 * is supplied, the call is a no-op if a different session is now active.
 * Returns true when no newer session replaced the cleared one.
 */
export async function clearSessionTokens(
  expectedVersion?: number,
): Promise<boolean> {
  if (expectedVersion !== undefined && expectedVersion !== sessionVersion) {
    return false;
  }
  sessionVersion += 1;
  const clearedVersion = sessionVersion;
  tokens = null;
  await enqueuePersist(async () => {
    await clearTokens();
  });
  return sessionVersion === clearedVersion;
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
  sessionVersion = 0;
  persistQueue = Promise.resolve();
  sessionExpiredListeners.clear();
}
