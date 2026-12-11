import type { Timestamp } from 'firebase/firestore';

export function errorMessage(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (code === 'auth/email-already-in-use') return 'An account already uses that email.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') return 'Email or password is incorrect.';
  if (code === 'auth/weak-password') return 'Use a password with at least 6 characters.';
  if (code === 'auth/popup-closed-by-user') return 'Google sign-in was cancelled.';
  if (code === 'permission-denied') return 'This action is not allowed. Check your account or the Firestore rules.';
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
export function timestampDate(value: Timestamp | Date | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value : value.toDate();
}
export function initials(name = '') { return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'CE'; }
