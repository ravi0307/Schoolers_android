import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import type {AuthUser} from '@/core/auth/authTypes';
import {
  useAuthStore,
  type AuthStatus,
  type MeStatus,
} from '@/core/auth/authStore';
import {onSessionExpired} from '@/core/auth/session';

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  meStatus: MeStatus;
  isAuthenticated: boolean;
  signIn: (username: string, password: string) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  retryMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Owns session startup: registers the unrecoverable-refresh listener, hydrates
 * tokens from Keystore and exposes the auth state to screens.
 */
export function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const status = useAuthStore(state => state.status);
  const user = useAuthStore(state => state.user);
  const meStatus = useAuthStore(state => state.meStatus);
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubscribe = onSessionExpired(() => {
      queryClient.clear();
      void useAuthStore.getState().applySessionExpired();
    });
    void useAuthStore.getState().bootstrap();
    return unsubscribe;
  }, [queryClient]);

  const signIn = useCallback(
    (username: string, password: string) =>
      useAuthStore.getState().signIn(username, password),
    [],
  );

  const signOut = useCallback(async () => {
    await useAuthStore.getState().signOut();
    queryClient.clear();
  }, [queryClient]);

  const retryMe = useCallback(
    () => useAuthStore.getState().refreshMe(),
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      meStatus,
      isAuthenticated: status === 'authenticated' && user !== null,
      signIn,
      signOut,
      retryMe,
    }),
    [status, user, meStatus, signIn, signOut, retryMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
