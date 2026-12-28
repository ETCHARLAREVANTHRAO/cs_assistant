/**
 * Auth utilities – extracted from AuthContext to avoid React Fast Refresh issues
 * with mixed component/non-component exports.
 */

const LOGGED_OUT_KEY = '__my_assistant_just_logged_out__';

export function isJustLoggedOut(): boolean {
  return sessionStorage.getItem(LOGGED_OUT_KEY) === '1';
}

export function setJustLoggedOut(value: boolean): void {
  if (value) {
    sessionStorage.setItem(LOGGED_OUT_KEY, '1');
  } else {
    sessionStorage.removeItem(LOGGED_OUT_KEY);
  }
}

export function friendlyError(code: string, fallback?: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-not-found':
      return 'No account found with this email. Please sign up.';
    case 'auth/wrong-password':
      return 'Incorrect password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please log in.';
    case 'auth/weak-password':
    case 'auth/password-too-weak':
      return 'Password must be at least 8 characters and include letters and numbers.';
    case 'auth/password-mismatch':
      return 'Passwords do not match.';
    case 'auth/disposable-email':
      return 'Disposable or temporary emails are not permitted. Please use your real email address.';
    case 'auth/unverified-email':
      return 'Please verify your email address. We sent a verification link to your inbox.';
    case 'auth/invalid-credential':
      return 'Incorrect email or password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few moments and try again.';
    case 'auth/popup-blocked':
      return 'The Google sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was closed before it finished. Please try again.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'This sign-in method is not supported here. Please use email and password.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup is already open. Please close it and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Google sign-in. Please contact the app administrator.';
    default:
      return fallback
        ? `Authentication notice: ${fallback} (${code})`
        : `Something went wrong (${code}). Please try again.`;
  }
}
