import {create} from 'zustand';
import {authApi} from '@/core/api/authApi';
import {clearCachedUser, loadCachedUser, saveCachedUser} from '@/core/storage/cacheStorage';
import {
  buildUserFromLogin,
  buildUserFromMe,
  isAuthUser,
  mergeUserWithMe,
  type AuthUser,
} from './authTypes';
import {
  clearSessionTokens,
  hydrateSession,
  setSessionTokens,
} from './session';

export type AuthStatus = 'bootstrapping' | 'unauthenticated' | 'authenticated';
export type MeStatus = 'idle' | 'loading' | 'success' | 'error';

export interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  meStatus: MeStatus;
  /** Restores the session from Keystore + non-sensitive user cache. */
  bootstrap: () => Promise<void>;
  /** Authenticates against `POST /auth/login` and stores tokens in Keystore. */
  signIn: (username: string, password: string) => Promise<AuthUser>;
  /** Clears tokens, cached identity and returns to signed-out state. */
  signOut: () => Promise<void>;
  /** Loads fresh `/auth/me` details without ending the session on failure. */
  refreshMe: () => Promise<void>;
  /** Handles an unrecoverable refresh failure from the API client. */
  applySessionExpired: () => Promise<void>;
}

let bootstrapInFlight: Promise<void> | null = null;

async function clearLocalSession(): Promise<void> {
  await clearSessionTokens();
  await clearCachedUser();
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'bootstrapping',
  user: null,
  meStatus: 'idle',

  bootstrap: () => {
    if (bootstrapInFlight) {
      return bootstrapInFlight;
    }
    bootstrapInFlight = (async () => {
      const tokens = await hydrateSession();
      if (!tokens) {
        set({status: 'unauthenticated', user: null, meStatus: 'idle'});
        return;
      }

      const cached = await loadCachedUser();
      if (cached && isAuthUser(cached)) {
        set({status: 'authenticated', user: cached, meStatus: 'loading'});
        await get().refreshMe();
        return;
      }

      // Tokens exist but the cached identity is gone (e.g. app data cleared
      // partially). Rebuild the session identity from /auth/me.
      set({meStatus: 'loading'});
      try {
        const me = await authApi.me();
        const user = buildUserFromMe(me);
        await saveCachedUser(user);
        set({status: 'authenticated', user, meStatus: 'success'});
      } catch {
        await clearLocalSession();
        set({status: 'unauthenticated', user: null, meStatus: 'idle'});
      }
    })().finally(() => {
      bootstrapInFlight = null;
    });
    return bootstrapInFlight;
  },

  signIn: async (username, password) => {
    const trimmedUsername = username.trim();
    const data = await authApi.login(trimmedUsername, password);
    if (
      typeof data.access_token !== 'string' ||
      !data.access_token ||
      typeof data.refresh_token !== 'string' ||
      !data.refresh_token
    ) {
      throw new Error('The server returned an incomplete session.');
    }
    // Validates the role and throws before anything is persisted.
    const user = buildUserFromLogin(data, trimmedUsername);
    await setSessionTokens({
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
    });
    await saveCachedUser(user);
    set({status: 'authenticated', user, meStatus: 'loading'});
    // Branding/name arrive from /auth/me; a failure must not end the session.
    void get().refreshMe();
    return user;
  },

  signOut: async () => {
    await clearLocalSession();
    set({status: 'unauthenticated', user: null, meStatus: 'idle'});
  },

  refreshMe: async () => {
    if (!get().user) {
      return;
    }
    set({meStatus: 'loading'});
    try {
      const me = await authApi.me();
      const previous = get().user;
      if (!previous) {
        return;
      }
      const next = mergeUserWithMe(previous, me);
      await saveCachedUser(next);
      set({user: next, meStatus: 'success'});
    } catch {
      // Keep the cached session; surface the failed settings load so screens
      // can show an error and retry.
      if (get().status === 'authenticated') {
        set({meStatus: 'error'});
      }
    }
  },

  applySessionExpired: async () => {
    await clearLocalSession();
    set({status: 'unauthenticated', user: null, meStatus: 'idle'});
  },
}));
