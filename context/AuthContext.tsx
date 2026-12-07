import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import Constants from 'expo-constants';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInAnonymously,
  signInWithCredential,
  signOut as fbSignOut,
  GoogleAuthProvider,
  OAuthProvider,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { userMessageFromFirebaseAuthError } from '@/lib/firebaseAuthErrors';
import { devAllowUnauthenticatedHome } from '@/lib/devFlags';
import { getFirebaseAuth, getFirebaseDb, hasFirebaseConfig } from '@/services/firebase';

type AuthUser = {
  id: string; // firebase uid
  fullName: string;
  email: string;
  provider: 'password' | 'google' | 'apple';
};

export type AuthActionResult = { ok: true } | { ok: false; message: string };

type AuthContextValue = {
  ready: boolean;
  isAuthenticated: boolean;
  user: AuthUser | null;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (fullName: string, email: string, password: string) => Promise<AuthActionResult>;
  signInWithGoogle: (params: { idToken: string; accessToken?: string; email?: string; fullName?: string }) => Promise<boolean>;
  signInWithApple: (params: { identityToken: string; nonce?: string; email?: string; fullName?: string }) => Promise<boolean>;
  signOut: () => Promise<void>;
};

const DEV_USER_KEY = 'laundrypro.devUser.v1';

function normalizeEmail(v: string): string {
  return v.trim().toLowerCase();
}

function toAuthUser(fbUser: User, provider: AuthUser['provider'], fullNameFallback?: string, emailFallback?: string): AuthUser {
  return {
    id: fbUser.uid,
    fullName: fbUser.displayName || fullNameFallback || 'LaundryPro User',
    email: fbUser.email || emailFallback || '',
    provider,
  };
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntilMs, setLockedUntilMs] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (typeof __DEV__ !== 'undefined' && __DEV__ && devAllowUnauthenticatedHome() && !hasFirebaseConfig()) {
      void (async () => {
        const guest: AuthUser = {
          id: 'dev-local-guest',
          email: 'guest@loomi.local',
          fullName: 'Guest',
          provider: 'password',
        };
        try {
          await AsyncStorage.setItem(DEV_USER_KEY, JSON.stringify(guest));
        } catch {
          // ignore
        }
        if (!cancelled) {
          setUser(guest);
          setReady(true);
        }
      })();
      return () => {
        cancelled = true;
      };
    }
    if (!hasFirebaseConfig()) {
      void (async () => {
        try {
          const raw = await AsyncStorage.getItem(DEV_USER_KEY);
          if (cancelled) return;
          if (raw) {
            const parsed = JSON.parse(raw) as AuthUser;
            if (parsed?.id && parsed?.email) {
              setUser(parsed);
            } else {
              setUser(null);
            }
          } else {
            setUser(null);
          }
        } catch {
          setUser(null);
        } finally {
          setReady(true);
        }
      })();
      return () => {
        cancelled = true;
      };
    }
    if (typeof __DEV__ !== 'undefined' && __DEV__ && devAllowUnauthenticatedHome() && hasFirebaseConfig()) {
      return () => {
        cancelled = true;
      };
    }
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (cancelled) return;
      if (!fbUser) {
        setUser(null);
        setReady(true);
        return;
      }
      // Best-effort: infer provider from linked providers list.
      const providerId = fbUser.providerData[0]?.providerId;
      const provider: AuthUser['provider'] =
        providerId === 'google.com' ? 'google' : providerId === 'apple.com' ? 'apple' : 'password';
      setUser(toAuthUser(fbUser, provider));
      setReady(true);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  const upsertUserProfile = useCallback(async (fbUser: User, patch: { fullName?: string; email?: string; provider?: string }) => {
    try {
      const db = getFirebaseDb();
      await setDoc(
        doc(db, 'users', fbUser.uid),
        {
          uid: fbUser.uid,
          email: patch.email ?? fbUser.email ?? '',
          fullName: patch.fullName ?? fbUser.displayName ?? '',
          provider: patch.provider ?? fbUser.providerData[0]?.providerId ?? 'password',
          updatedAt: Date.now(),
          createdAt: Date.now(),
        },
        { merge: true },
      );
    } catch {
      // ignore in-app; rules/network may not be ready during early setup
    }
  }, []);

  /**
   * Dev guest + Firebase: mark ready immediately with a local guest so navigation never spins;
   * then optionally upgrade to Firebase anonymous auth in the background for Firestore.
   */
  useEffect(() => {
    if (typeof __DEV__ === 'undefined' || !__DEV__ || !devAllowUnauthenticatedHome() || !hasFirebaseConfig()) return;
    let cancelled = false;

    const local: AuthUser = {
      id: 'dev-local-guest',
      email: 'guest@loomi.local',
      fullName: 'Guest',
      provider: 'password',
    };
    void AsyncStorage.setItem(DEV_USER_KEY, JSON.stringify(local)).catch(() => undefined);
    setUser(local);
    setReady(true);

    const auth = getFirebaseAuth();
    void signInAnonymously(auth)
      .then((cred) => {
        if (cancelled) return;
        const u = cred.user;
        const anon = u.isAnonymous;
        const providerId = u.providerData[0]?.providerId;
        const provider: AuthUser['provider'] =
          providerId === 'google.com' ? 'google' : providerId === 'apple.com' ? 'apple' : 'password';
        setUser({
          id: u.uid,
          fullName: anon ? 'Guest' : u.displayName || 'LaundryPro User',
          email: u.email || (anon ? 'guest@loomi.local' : ''),
          provider,
        });
        void upsertUserProfile(u, {
          fullName: anon ? 'Guest' : u.displayName ?? undefined,
          email: anon ? 'guest@loomi.local' : u.email ?? undefined,
          provider: anon ? 'anonymous' : 'password',
        });
      })
      .catch((err) => {
        if (__DEV__) {
          console.warn(
            '[Auth] Anonymous sign-in failed — staying on offline guest. Enable Anonymous in Firebase Console → Auth for full Firestore access.',
            err,
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [upsertUserProfile]);

  /** __DEV__ + Firebase only: optional silent sign-in from .env (see app.config.js). */
  const devAutoLoginDone = useRef(false);
  useEffect(() => {
    if (typeof __DEV__ === 'undefined' || !__DEV__) return;
    if (!hasFirebaseConfig()) return;
    if (!ready || user) return;
    if (devAutoLoginDone.current) return;

    const ex = Constants.expoConfig?.extra as
      | { devAutoLogin?: boolean; devAutoLoginEmail?: string; devAutoLoginPassword?: string }
      | undefined;
    if (!ex?.devAutoLogin) return;
    const email = ex.devAutoLoginEmail?.trim();
    const password = ex.devAutoLoginPassword;
    if (!email || !password) return;

    devAutoLoginDone.current = true;
    void (async () => {
      try {
        const auth = getFirebaseAuth();
        const cred = await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
        setUser(toAuthUser(cred.user, 'password'));
        void upsertUserProfile(cred.user, { provider: 'password' });
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        if (code !== 'auth/user-not-found') {
          if (__DEV__) {
            console.warn('[Auth] Dev auto-login failed:', code || err);
          }
          return;
        }
        try {
          const auth = getFirebaseAuth();
          const cred = await createUserWithEmailAndPassword(auth, normalizeEmail(email), password);
          const label = normalizeEmail(email).split('@')[0] ?? 'Dev';
          await updateProfile(cred.user, { displayName: label });
          setUser(toAuthUser(cred.user, 'password', label, cred.user.email ?? normalizeEmail(email)));
          void upsertUserProfile(cred.user, { fullName: label, provider: 'password' });
        } catch (createErr) {
          if (__DEV__) {
            console.warn('[Auth] Dev auto sign-up failed:', createErr);
          }
        }
      }
    })();
  }, [ready, user, upsertUserProfile]);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    const now = Date.now();
    if (lockedUntilMs && now < lockedUntilMs) {
      return { ok: false, message: 'Too many attempts. Wait a moment before trying again.' };
    }
    if (!hasFirebaseConfig()) {
      if (!__DEV__) return { ok: false, message: 'Sign-in is not available in this build.' };
      const e = normalizeEmail(email);
      if (!e || !password.trim()) return { ok: false, message: 'Enter your email and password.' };
      const dev: AuthUser = { id: `dev-${e}`, email: e, fullName: e.split('@')[0] ?? 'Dev User', provider: 'password' };
      setUser(dev);
      try {
        await AsyncStorage.setItem(DEV_USER_KEY, JSON.stringify(dev));
      } catch {
        // ignore
      }
      return { ok: true };
    }
    try {
      const auth = getFirebaseAuth();
      const cred = await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
      // Set state immediately so navigation to /(tabs) does not run before onAuthStateChanged flushes (avoids bounce back to sign-in).
      setUser(toAuthUser(cred.user, 'password'));
      setFailedAttempts(0);
      setLockedUntilMs(0);
      void upsertUserProfile(cred.user, { provider: 'password' });
      return { ok: true };
    } catch (err) {
      let lockedNow = false;
      setFailedAttempts((prev) => {
        const next = prev + 1;
        if (next >= 6) {
          setLockedUntilMs(Date.now() + 30_000);
          lockedNow = true;
          return 0;
        }
        return next;
      });
      if (lockedNow) {
        return { ok: false, message: 'Too many failed attempts. Try again in about 30 seconds.' };
      }
      return { ok: false, message: userMessageFromFirebaseAuthError(err) };
    }
  }, [lockedUntilMs, upsertUserProfile]);

  const signUp = useCallback(async (fullName: string, email: string, password: string): Promise<AuthActionResult> => {
    if (!hasFirebaseConfig()) {
      if (!__DEV__) return { ok: false, message: 'Sign-up is not available in this build.' };
      const e = normalizeEmail(email);
      if (!e || password.trim().length < 6) {
        return { ok: false, message: 'Use a valid email and a password with at least 6 characters.' };
      }
      const dev: AuthUser = { id: `dev-${e}`, email: e, fullName: fullName.trim() || (e.split('@')[0] ?? 'Dev User'), provider: 'password' };
      setUser(dev);
      try {
        await AsyncStorage.setItem(DEV_USER_KEY, JSON.stringify(dev));
      } catch {
        // ignore
      }
      return { ok: true };
    }
    try {
      const auth = getFirebaseAuth();
      const cred = await createUserWithEmailAndPassword(auth, normalizeEmail(email), password);
      const name = fullName.trim();
      if (name) {
        await updateProfile(cred.user, { displayName: name });
      }
      setUser(toAuthUser(cred.user, 'password', name, cred.user.email ?? normalizeEmail(email)));
      void upsertUserProfile(cred.user, { fullName: name, provider: 'password' });
      return { ok: true };
    } catch (err) {
      return { ok: false, message: userMessageFromFirebaseAuthError(err) };
    }
  }, [upsertUserProfile]);

  const signInWithGoogle = useCallback(async (params: { idToken: string; accessToken?: string; email?: string; fullName?: string }) => {
    if (!hasFirebaseConfig()) {
      if (!__DEV__ || params.idToken !== 'dev') return false;
      const e = normalizeEmail(params.email ?? 'google-user@loomi.local');
      const dev: AuthUser = {
        id: `dev-g-${e}`,
        email: e,
        fullName: params.fullName?.trim() || 'Google User',
        provider: 'google',
      };
      setUser(dev);
      try {
        await AsyncStorage.setItem(DEV_USER_KEY, JSON.stringify(dev));
      } catch {
        // ignore
      }
      return true;
    }
    if (!params.idToken) return false;
    try {
      const auth = getFirebaseAuth();
      const credential = GoogleAuthProvider.credential(params.idToken, params.accessToken);
      const cred = await signInWithCredential(auth, credential);
      const fullName = params.fullName?.trim();
      if (fullName && !cred.user.displayName) {
        await updateProfile(cred.user, { displayName: fullName });
      }
      setUser(toAuthUser(cred.user, 'google', fullName, params.email));
      void upsertUserProfile(cred.user, { fullName, email: params.email, provider: 'google.com' });
      return true;
    } catch {
      return false;
    }
  }, [upsertUserProfile]);

  const signInWithApple = useCallback(async (params: { identityToken: string; nonce?: string; email?: string; fullName?: string }) => {
    if (!hasFirebaseConfig()) {
      if (!__DEV__ || params.identityToken !== 'dev') return false;
      const e = normalizeEmail(params.email ?? 'apple-user@loomi.local');
      const dev: AuthUser = {
        id: `dev-a-${e}`,
        email: e,
        fullName: params.fullName?.trim() || 'Apple User',
        provider: 'apple',
      };
      setUser(dev);
      try {
        await AsyncStorage.setItem(DEV_USER_KEY, JSON.stringify(dev));
      } catch {
        // ignore
      }
      return true;
    }
    if (!params.identityToken) return false;
    try {
      const auth = getFirebaseAuth();
      const provider = new OAuthProvider('apple.com');
      const credential = provider.credential({
        idToken: params.identityToken,
        rawNonce: params.nonce,
      });
      const cred = await signInWithCredential(auth, credential);
      const fullName = params.fullName?.trim();
      if (fullName && !cred.user.displayName) {
        await updateProfile(cred.user, { displayName: fullName });
      }
      setUser(toAuthUser(cred.user, 'apple', fullName, params.email));
      void upsertUserProfile(cred.user, { fullName, email: params.email, provider: 'apple.com' });
      return true;
    } catch {
      return false;
    }
  }, [upsertUserProfile]);

  const signOut = useCallback(async () => {
    try {
      if (hasFirebaseConfig()) {
        const auth = getFirebaseAuth();
        if (auth.currentUser) {
          await fbSignOut(auth);
        }
      }
    } finally {
      setUser(null);
      try {
        await AsyncStorage.removeItem(DEV_USER_KEY);
      } catch {
        // ignore
      }
    }
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    ready,
    isAuthenticated: !!user,
    user,
    signIn,
    signUp,
    signInWithGoogle,
    signInWithApple,
    signOut,
  }), [ready, user, signIn, signUp, signInWithGoogle, signInWithApple, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

