import Constants from 'expo-constants';
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  initializeAuth,
  getAuth,
  inMemoryPersistence,
  connectAuthEmulator,
  type Auth,
} from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, type Functions } from 'firebase/functions';

type AppExtra = {
  firebaseApiKey?: string;
  firebaseAuthDomain?: string;
  firebaseProjectId?: string;
  firebaseStorageBucket?: string;
  firebaseMessagingSenderId?: string;
  firebaseAppId?: string;
  /** When true and `__DEV__`, Auth/Firestore/Functions talk to local Firebase emulators. */
  useFirebaseEmulators?: boolean;
  /** Host only (no scheme). Use your machine LAN IP for a physical device. */
  firebaseEmulatorHost?: string;
};

function extra(): AppExtra {
  return (Constants.expoConfig?.extra as AppExtra | undefined) ?? {};
}

/** True when the app is wired to local Firebase emulators (dev only; production skips emulator hosts). */
export function isFirebaseEmulatorMode(): boolean {
  const e = extra();
  return typeof __DEV__ !== 'undefined' && __DEV__ && Boolean(e.useFirebaseEmulators);
}

export function hasFirebaseConfig(): boolean {
  const e = extra();
  const looksPlaceholder = (v: string | undefined) => {
    const s = (v ?? '').trim().toLowerCase();
    if (!s) return true;
    return (
      s.includes('placeholder') ||
      s.startsWith('your_') ||
      s.startsWith('replace_') ||
      s === 'x' ||
      s === 'todo'
    );
  };
  return Boolean(
    e.firebaseApiKey?.trim() &&
      e.firebaseProjectId?.trim() &&
      e.firebaseAppId?.trim() &&
      !looksPlaceholder(e.firebaseApiKey) &&
      !looksPlaceholder(e.firebaseProjectId) &&
      !looksPlaceholder(e.firebaseAppId),
  );
}

export function getFirebaseApp(): FirebaseApp {
  if (!hasFirebaseConfig()) {
    throw new Error('Firebase is not configured.');
  }
  const e = extra();
  const config = {
    apiKey: e.firebaseApiKey?.trim() ?? '',
    authDomain: e.firebaseAuthDomain?.trim() ?? '',
    projectId: e.firebaseProjectId?.trim() ?? '',
    storageBucket: e.firebaseStorageBucket?.trim() ?? '',
    messagingSenderId: e.firebaseMessagingSenderId?.trim() ?? '',
    appId: e.firebaseAppId?.trim() ?? '',
  };

  if (getApps().length > 0) return getApp();
  return initializeApp(config);
}

let emulatorsConnected = false;

function getOrInitAuth(app: FirebaseApp): Auth {
  try {
    return getAuth(app);
  } catch {
    return initializeAuth(app, {
      persistence: inMemoryPersistence,
    });
  }
}

function connectLocalEmulators(app: FirebaseApp, auth: Auth): void {
  if (emulatorsConnected) return;
  const e = extra();
  if (!__DEV__ || !e.useFirebaseEmulators) return;

  const host = (e.firebaseEmulatorHost ?? '127.0.0.1').replace(/^https?:\/\//, '').split(':')[0];
  const db = getFirestore(app);
  const fns = getFunctions(app);

  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectFunctionsEmulator(fns, host, 5001);

  emulatorsConnected = true;
}

export function getFirebaseAuth(): Auth {
  const app = getFirebaseApp();
  const auth = getOrInitAuth(app);
  connectLocalEmulators(app, auth);
  return auth;
}

export function getFirebaseDb(): Firestore {
  const app = getFirebaseApp();
  const auth = getOrInitAuth(app);
  connectLocalEmulators(app, auth);
  return getFirestore(app);
}

export function getFirebaseFunctions(): Functions {
  const app = getFirebaseApp();
  const auth = getOrInitAuth(app);
  connectLocalEmulators(app, auth);
  return getFunctions(app);
}
