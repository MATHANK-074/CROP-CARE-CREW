import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import {
  clearSecureSession,
  isSessionExpired,
  loadSecureSession,
  saveSecureSession,
} from '../services/authSessionStorage';
import {
  completeOAuthRegistration as completeOAuthRegistrationApi,
  initiateGoogleSignIn,
  loginWithEmailPassword,
  logoutSessionWithServer,
  refreshAuthSession,
  registerWithEmailPassword,
  shouldRefreshAccessToken,
  verifySessionWithServer,
} from '../services/authService';
import type {
  AuthResult,
  AuthSession,
  AuthStatus,
  LoginCredentials,
  OAuthRegisterPayload,
  RegisterPayload,
} from '../types';

interface AuthContextValue {
  session: AuthSession | null;
  status: AuthStatus;
  isAuthenticated: boolean;
  isHydrating: boolean;
  signIn: (credentials: LoginCredentials) => Promise<AuthResult<AuthSession>>;
  register: (payload: RegisterPayload) => Promise<AuthResult<AuthSession>>;
  signInWithGoogle: () => Promise<AuthResult<AuthSession>>;
  completeOAuthRegistration: (payload: OAuthRegisterPayload) => Promise<AuthResult<AuthSession>>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [status, setStatus] = useState<AuthStatus>('initializing');
  const sessionRef = useRef<AuthSession | null>(null);
  sessionRef.current = session;
  const signOutPromiseRef = useRef<Promise<void> | null>(null);

  const isTransientNetworkError = (code?: string) =>
    code === 'network_error' ||
    code === 'backend_unreachable' ||
    code === 'device_offline' ||
    code === 'timeout' ||
    code === 'server_error';

  const revalidateStoredSession = useCallback(async (stored: AuthSession): Promise<boolean> => {
    // 1. Proactively refresh if access JWT is expired or near expiry and refreshToken exists
    if ((isSessionExpired(stored) || shouldRefreshAccessToken(stored)) && stored.refreshToken) {
      const refreshed = await refreshAuthSession(stored);
      if (refreshed.ok && refreshed.data) {
        setSession(refreshed.data);
        setStatus('authenticated');
        return true;
      }
      if (refreshed.errorCode === 'session_expired') {
        await clearSecureSession();
        setSession(null);
        setStatus('session_expired');
        return false;
      }
      if (isTransientNetworkError(refreshed.errorCode)) {
        setStatus('network_unavailable');
        return true;
      }
    }

    // 2. Validate active access JWT against server
    const verification = await verifySessionWithServer(stored);
    if (verification.ok && verification.data) {
      const updated: AuthSession = { ...stored, user: verification.data };
      setSession(updated);
      setStatus('authenticated');
      await saveSecureSession(updated);
      return true;
    }

    // 3. If access JWT was rejected with 401, attempt silent refresh once before logging out
    if (verification.errorCode === 'session_expired' && stored.refreshToken) {
      const refreshed = await refreshAuthSession(stored);
      if (refreshed.ok && refreshed.data) {
        setSession(refreshed.data);
        setStatus('authenticated');
        return true;
      }
      if (refreshed.errorCode === 'session_expired') {
        await clearSecureSession();
        setSession(null);
        setStatus('session_expired');
        return false;
      }
      if (isTransientNetworkError(refreshed.errorCode)) {
        setStatus('network_unavailable');
        return true;
      }
    }

    if (verification.errorCode === 'session_expired') {
      await clearSecureSession();
      setSession(null);
      setStatus('session_expired');
      return false;
    }

    setStatus(isTransientNetworkError(verification.errorCode) ? 'network_unavailable' : 'authenticated');
    return true;
  }, []);

  useEffect(() => {
    let active = true;

    loadSecureSession()
      .then(async (stored) => {
        if (!active) return;
        if (!stored) {
          setStatus('unauthenticated');
          return;
        }

        // Optimistically hold stored session in memory while validating/refreshing online.
        setSession(stored);
        await revalidateStoredSession(stored);
      })
      .catch(() => {
        if (active) setStatus('unauthenticated');
      });

    return () => {
      active = false;
    };
  }, [revalidateStoredSession]);

  // Revalidate and silently refresh when returning from background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active' && sessionRef.current) {
        void revalidateStoredSession(sessionRef.current);
      }
    });
    return () => sub.remove();
  }, [revalidateStoredSession]);

  const signIn = useCallback(async (credentials: LoginCredentials) => {
    setStatus('authenticating');
    const result = await loginWithEmailPassword(credentials);
    if (result.ok && result.data) {
      setSession(result.data);
      setStatus('authenticated');
    } else {
      setStatus(
        result.errorCode === 'network_error' ||
          result.errorCode === 'backend_unreachable' ||
          result.errorCode === 'device_offline' ||
          result.errorCode === 'timeout'
          ? 'network_unavailable'
          : 'error'
      );
    }
    return result;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    setStatus('authenticating');
    const result = await registerWithEmailPassword(payload);
    if (result.ok && result.data) {
      setSession(result.data);
      setStatus('authenticated');
    } else {
      setStatus(
        result.errorCode === 'network_error' ||
          result.errorCode === 'backend_unreachable' ||
          result.errorCode === 'device_offline' ||
          result.errorCode === 'timeout'
          ? 'network_unavailable'
          : 'error'
      );
    }
    return result;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setStatus('authenticating');
    const result = await initiateGoogleSignIn();
    if (result.ok && result.data) {
      setSession(result.data);
      setStatus('authenticated');
    } else {
      setStatus(session ? 'authenticated' : 'unauthenticated');
    }
    return result;
  }, [session]);

  const completeOAuthRegistration = useCallback(async (payload: OAuthRegisterPayload) => {
    setStatus('authenticating');
    const result = await completeOAuthRegistrationApi(payload);
    if (result.ok && result.data) {
      setSession(result.data);
      setStatus('authenticated');
    } else {
      setStatus('error');
    }
    return result;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session) return;
    const verification = await verifySessionWithServer(session);
    if (verification.ok && verification.data) {
      const updated: AuthSession = { ...session, user: verification.data };
      setSession(updated);
      setStatus('authenticated');
      await saveSecureSession(updated);
    } else if (verification.errorCode === 'session_expired') {
      await clearSecureSession();
      setSession(null);
      setStatus('session_expired');
    }
  }, [session]);

  const signOut = useCallback(async () => {
    if (signOutPromiseRef.current) {
      return signOutPromiseRef.current;
    }

    const task = (async () => {
      const current = sessionRef.current;
      try {
        await logoutSessionWithServer(current);
      } catch {
        // Proceed with local session cleanup even if backend logout fails
      }

      try {
        const { signOutNativeGoogle } = await import('../services/auth/googleAuthService');
        await signOutNativeGoogle();
      } catch {
        // Proceed with local session cleanup even if native Google logout is unavailable or fails
      } finally {
        await clearSecureSession();
        sessionRef.current = null;
        setSession(null);
        setStatus('unauthenticated');
        signOutPromiseRef.current = null;
      }
    })();

    signOutPromiseRef.current = task;
    return task;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      status,
      isAuthenticated: Boolean(session?.token) && status !== 'session_expired',
      isHydrating: status === 'initializing',
      signIn,
      register,
      signInWithGoogle,
      completeOAuthRegistration,
      refreshProfile,
      signOut,
    }),
    [session, status, signIn, register, signInWithGoogle, completeOAuthRegistration, refreshProfile, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
