function firestoreCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const c = (err as { code?: unknown }).code;
    return typeof c === 'string' ? c : '';
  }
  return '';
}

/** User-safe message; never leak raw Firebase internals. */
export function userMessageFromFirestoreError(err: unknown): string {
  const code = firestoreCode(err);

  switch (code) {
    case 'permission-denied':
      return 'You do not have permission to do that. Sign in again if this keeps happening.';
    case 'unavailable':
    case 'deadline-exceeded':
      return 'Network issue. Check your connection and try again.';
    case 'resource-exhausted':
      return 'Service is busy. Please try again in a moment.';
    case 'unauthenticated':
      return 'Please sign in and try again.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

export function isRetriableFirestoreError(err: unknown): boolean {
  const code = firestoreCode(err);
  return code === 'unavailable' || code === 'deadline-exceeded' || code === 'resource-exhausted';
}

export function isPermissionDenied(err: unknown): boolean {
  return firestoreCode(err) === 'permission-denied';
}
