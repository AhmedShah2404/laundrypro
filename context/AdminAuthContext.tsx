import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from 'react';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

import { getFirebaseAuth, getFirebaseDb, hasFirebaseConfig } from '@/services/firebase';

const SESSION_KEY = 'loomis_admin_session_v1';

function getExpectedPinFromConfig(): string {
  const extra = Constants.expoConfig?.extra as
    | { adminPin?: string }
    | undefined;
  const fromExtra = extra?.adminPin;
  if (fromExtra != null && String(fromExtra).length > 0) {
    return String(fromExtra);
  }
  return '0000';
}

export type AdminAuthContextValue = {
  /** SecureStore + config finished loading */
  ready: boolean;
  /** True after correct PIN (persisted until logout) */
  isAuthenticated: boolean;
  /** When locked, login attempts are rejected until this timestamp */
  lockedUntilMs: number;
  login: (pin: string) => Promise<boolean>;
  logout: () => Promise<void>;
};

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(
  undefined,
);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntilMs, setLockedUntilMs] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // If Firebase is configured, prefer server-side role checks.
    if (hasFirebaseConfig()) {
      const auth = getFirebaseAuth();
      const unsub = onAuthStateChanged(auth, async (fbUser) => {
        if (cancelled) return;
        if (!fbUser) {
          setIsAuthenticated(false);
          setReady(true);
          return;
        }
        try {
          const snap = await getDoc(doc(getFirebaseDb(), 'users', fbUser.uid));
          const role = (snap.data() as { role?: string } | undefined)?.role;
          setIsAuthenticated(role === 'admin');
        } catch {
          setIsAuthenticated(false);
        } finally {
          setReady(true);
        }
      });
      return () => {
        cancelled = true;
        unsub();
      };
    }

    (async () => {
      try {
        const token = await SecureStore.getItemAsync(SESSION_KEY);
        if (!cancelled && token === '1') {
          setIsAuthenticated(true);
        }
      } catch {
        // Web / unsupported: treat as logged out
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (pin: string): Promise<boolean> => {
    // When Firebase is configured, do not allow a client-side PIN gate in production.
    if (hasFirebaseConfig()) {
      if (__DEV__) return false;
      return false;
    }
    const now = Date.now();
    if (lockedUntilMs && now < lockedUntilMs) {
      return false;
    }
    const expected = getExpectedPinFromConfig();
    if (pin !== expected) {
      setFailedAttempts((prev) => {
        const next = prev + 1;
        if (next >= 5) {
          // 30s cooldown after repeated failures.
          setLockedUntilMs(Date.now() + 30_000);
          return 0;
        }
        return next;
      });
      return false;
    }
    try {
      await SecureStore.setItemAsync(SESSION_KEY, '1');
    } catch {
      // Still allow in-memory success if storage fails (e.g. web dev)
    }
    setFailedAttempts(0);
    setLockedUntilMs(0);
    setIsAuthenticated(true);
    return true;
  }, [lockedUntilMs]);

  const logout = useCallback(async () => {
    try {
      await SecureStore.deleteItemAsync(SESSION_KEY);
    } catch {
      /* ignore */
    }
    setIsAuthenticated(false);
  }, []);

  const value = useMemo(
    () => ({
      ready,
      isAuthenticated,
      lockedUntilMs,
      login,
      logout,
    }),
    [ready, isAuthenticated, lockedUntilMs, login, logout],
  );

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
}
