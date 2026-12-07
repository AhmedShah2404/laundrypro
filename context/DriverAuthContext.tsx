import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

import { getFirebaseAuth, getFirebaseDb, hasFirebaseConfig } from '@/services/firebase';
import { adminApproveDriver, adminRejectDriver } from '@/services/admin';

type DriverUser = {
  id: string;
  name: string;
  email: string;
};

type DriverRecord = {
  uid?: string;
  name: string;
  email: string;
  approved: boolean;
};

type DriverAuthContextValue = {
  ready: boolean;
  isAuthenticated: boolean;
  user: DriverUser | null;
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; reason?: 'invalid' | 'pending' }>;
  signUp: (name: string, email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  pendingDrivers: DriverRecord[];
  approvedDrivers: DriverRecord[];
  approveDriver: (email: string) => Promise<void>;
  rejectDriver: (email: string) => Promise<void>;
  createDriverAccess: (params: {
    name: string;
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; reason?: 'exists' }>;
};

function norm(email: string): string {
  return email.trim().toLowerCase();
}

const DriverAuthContext = createContext<DriverAuthContextValue | undefined>(undefined);

async function loadDriverDoc(uid: string): Promise<DriverRecord | null> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, 'drivers', uid));
  if (!snap.exists()) return null;
  return snap.data() as DriverRecord;
}

async function upsertDriverDoc(uid: string, patch: Partial<DriverRecord> & { email: string; name: string }): Promise<void> {
  const db = getFirebaseDb();
  await setDoc(
    doc(db, 'drivers', uid),
    {
      uid,
      email: patch.email,
      name: patch.name,
      approved: patch.approved ?? false,
      updatedAt: Date.now(),
      createdAt: Date.now(),
    },
    { merge: true },
  );
}

export function DriverAuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<DriverUser | null>(null);
  const [pendingDrivers, setPendingDrivers] = useState<DriverRecord[]>([]);
  const [approvedDrivers, setApprovedDrivers] = useState<DriverRecord[]>([]);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntilMs, setLockedUntilMs] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let unsubDrivers: (() => void) | undefined;

    if (!hasFirebaseConfig()) {
      setUser(null);
      setPendingDrivers([]);
      setApprovedDrivers([]);
      setReady(true);
      return () => {
        cancelled = true;
      };
    }

    const auth = getFirebaseAuth();
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (cancelled) return;
      unsubDrivers?.();
      unsubDrivers = undefined;
      setPendingDrivers([]);
      setApprovedDrivers([]);

      if (!fbUser) {
        setUser(null);
        setReady(true);
        return;
      }

      try {
        const d = await loadDriverDoc(fbUser.uid);
        if (!d) {
          setUser(null);
        } else {
          setUser({ id: fbUser.uid, name: d.name, email: d.email });
        }
      } catch {
        setUser(null);
      } finally {
        setReady(true);
      }

      const db = getFirebaseDb();
      unsubDrivers = onSnapshot(
        query(collection(db, 'drivers')),
        (snap) => {
          const all = snap.docs.map((d) => ({ uid: d.id, ...(d.data() as DriverRecord) }));
          setPendingDrivers(all.filter((x) => !x.approved));
          setApprovedDrivers(all.filter((x) => x.approved));
        },
        () => {
          setPendingDrivers([]);
          setApprovedDrivers([]);
        },
      );
    });

    return () => {
      cancelled = true;
      unsubDrivers?.();
      unsubAuth();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const now = Date.now();
    if (lockedUntilMs && now < lockedUntilMs) {
      return { ok: false, reason: 'invalid' as const };
    }
    if (!hasFirebaseConfig()) return { ok: false, reason: 'invalid' as const };
    try {
      const auth = getFirebaseAuth();
      const cred = await signInWithEmailAndPassword(auth, norm(email), password);
      const d = await loadDriverDoc(cred.user.uid);
      if (!d) {
        await fbSignOut(auth);
        return { ok: false, reason: 'invalid' as const };
      }
      if (!d.approved) {
        await fbSignOut(auth);
        return { ok: false, reason: 'pending' as const };
      }
      setUser({ id: cred.user.uid, name: d.name, email: d.email });
      setFailedAttempts(0);
      setLockedUntilMs(0);
      return { ok: true as const };
    } catch {
      setFailedAttempts((prev) => {
        const next = prev + 1;
        if (next >= 6) {
          setLockedUntilMs(Date.now() + 30_000);
          return 0;
        }
        return next;
      });
      return { ok: false, reason: 'invalid' as const };
    }
  }, [lockedUntilMs]);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    if (!hasFirebaseConfig()) return false;
    try {
      const auth = getFirebaseAuth();
      const cred = await createUserWithEmailAndPassword(auth, norm(email), password);
      await upsertDriverDoc(cred.user.uid, { name: name.trim(), email: norm(email), approved: false });
      // Do not keep them signed in until approved
      await fbSignOut(auth);
      return true;
    } catch {
      return false;
    }
  }, []);

  const signOut = useCallback(async () => {
    setUser(null);
    try {
      const auth = getFirebaseAuth();
      if (auth.currentUser) {
        await fbSignOut(auth);
      }
    } catch {
      // ignore
    }
  }, []);

  const approveDriver = useCallback(async (email: string) => {
    const target = [...pendingDrivers, ...approvedDrivers].find((d) => d.email === norm(email));
    if (!target?.uid) return;
    // Prefer server-side admin action (audited + App Check).
    try {
      const ok = await adminApproveDriver(target.uid);
      if (ok) return;
    } catch {
      // fall back below
    }
    const db = getFirebaseDb();
    await updateDoc(doc(db, 'drivers', target.uid), { approved: true, updatedAt: Date.now() });
  }, [pendingDrivers, approvedDrivers]);

  const rejectDriver = useCallback(async (email: string) => {
    const target = [...pendingDrivers, ...approvedDrivers].find((d) => d.email === norm(email));
    if (!target?.uid) return;
    try {
      const ok = await adminRejectDriver(target.uid);
      if (ok) return;
    } catch {
      // fall back below
    }
    const db = getFirebaseDb();
    await deleteDoc(doc(db, 'drivers', target.uid));
  }, [pendingDrivers, approvedDrivers]);

  const createDriverAccess = useCallback(async (params: {
    name: string;
    email: string;
    password: string;
  }) => {
    // NOTE: In production, creating users must be done server-side using Firebase Admin SDK.
    // We keep this client helper for early staging only; it may sign out the current user.
    if (!hasFirebaseConfig()) return { ok: false as const, reason: 'exists' as const };
    try {
      const auth = getFirebaseAuth();
      const cred = await createUserWithEmailAndPassword(auth, norm(params.email), params.password);
      await upsertDriverDoc(cred.user.uid, { name: params.name.trim(), email: norm(params.email), approved: true });
      await fbSignOut(auth);
      return { ok: true as const };
    } catch {
      return { ok: false as const, reason: 'exists' as const };
    }
  }, []);

  const value = useMemo<DriverAuthContextValue>(() => ({
    ready,
    isAuthenticated: !!user,
    user,
    signIn,
    signUp,
    signOut,
    pendingDrivers,
    approvedDrivers,
    approveDriver,
    rejectDriver,
    createDriverAccess,
  }), [
    ready,
    user,
    signIn,
    signUp,
    signOut,
    pendingDrivers,
    approvedDrivers,
    approveDriver,
    rejectDriver,
    createDriverAccess,
  ]);

  return <DriverAuthContext.Provider value={value}>{children}</DriverAuthContext.Provider>;
}

export function useDriverAuth(): DriverAuthContextValue {
  const ctx = useContext(DriverAuthContext);
  if (!ctx) throw new Error('useDriverAuth must be used within DriverAuthProvider');
  return ctx;
}

