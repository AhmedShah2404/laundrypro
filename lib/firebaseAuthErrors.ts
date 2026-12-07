import { isFirebaseEmulatorMode } from '@/services/firebase';

function firebaseAuthCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const c = (err as { code?: unknown }).code;
    return typeof c === 'string' ? c : '';
  }
  return '';
}

/** Safe, user-facing copy — no raw Firebase internals. */
export function userMessageFromFirebaseAuthError(err: unknown): string {
  const code = firebaseAuthCode(err);

  const emulatorHint =
    isFirebaseEmulatorMode() &&
    (code === 'auth/network-request-failed' || code === 'auth/internal-error')
      ? ' If you are not running the Firebase emulators, remove EXPO_PUBLIC_USE_FIREBASE_EMULATORS from .env or run npm run firebase:emulators.'
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email or password is incorrect.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email. Try signing in instead.';
    case 'auth/weak-password':
      return 'Choose a stronger password (at least 6 characters).';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
    case 'auth/internal-error':
      return `Network or server error. Check your connection.${emulatorHint}`.trim();
    case 'auth/invalid-api-key':
    case 'auth/app-deleted':
    case 'auth/app-not-authorized':
      return 'App configuration error. Please contact support.';
    default:
      if (isFirebaseEmulatorMode()) {
        return `Could not sign in.${emulatorHint}`.trim();
      }
      return 'Could not sign in. Please try again.';
  }
}
