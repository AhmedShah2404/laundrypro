import Constants from 'expo-constants';

type DevExtra = {
  devBypassLoginUi?: boolean;
  devGuestHome?: boolean;
};

function readDevExtra(): DevExtra {
  const fromConfig = Constants.expoConfig?.extra as DevExtra | undefined;
  if (fromConfig && typeof fromConfig === 'object') return fromConfig;
  const man = Constants.manifest;
  if (man && typeof man === 'object' && 'extra' in man) {
    const e = (man as { extra?: unknown }).extra;
    if (e && typeof e === 'object') return e as DevExtra;
  }
  return {};
}

/** Dev-only: hide login routes and open main app (use with dev auto-login or expect limited data until auth resolves). */
export function devBypassLoginUi(): boolean {
  if (typeof __DEV__ === 'undefined' || !__DEV__) return false;
  return readDevExtra().devBypassLoginUi === true;
}

/** Dev-only: skip Firebase auth — local "guest" user so the main app opens immediately (Firestore/rules need real sign-in for cloud data). */
export function devGuestHome(): boolean {
  if (typeof __DEV__ === 'undefined' || !__DEV__) return false;
  return readDevExtra().devGuestHome === true;
}

/**
 * Dev-only: open main tabs without sign-in even when guest/bypass env vars are unset.
 * Release builds are unaffected (`__DEV__` is false).
 */
export function devOpenHomeWithoutSignIn(): boolean {
  return typeof __DEV__ !== 'undefined' && !!__DEV__;
}

/** Guest from env, or any debug build (see devOpenHomeWithoutSignIn). */
export function devAllowUnauthenticatedHome(): boolean {
  return devGuestHome() || devOpenHomeWithoutSignIn();
}
