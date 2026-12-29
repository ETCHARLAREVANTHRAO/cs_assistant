import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  sendEmailVerification,
  GoogleAuthProvider,
  onAuthStateChanged,
  browserPopupRedirectResolver,
  type User,
} from 'firebase/auth';
import { auth } from '../config/firebase';
import { useNavigate } from 'react-router-dom';
import { activityPing } from '../services/api';
import { isUserAdmin } from '../utils/admin';

export { ADMIN_EMAILS, isUserAdmin } from '../utils/admin';

export function isAccountVerified(user: User | null): boolean {
  if (!user) return false;
  if (user.emailVerified) return true;
  if (isUserAdmin(user.email)) return true;
  // If provider is Google, email is inherently verified
  if (user.providerData?.some((p) => p.providerId === 'google.com')) return true;
  return false;
}

interface AuthContextValue {
  currentUser: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (email: string, password: string) => Promise<User>;
  sendVerificationEmail: (user?: User | null) => Promise<void>;
  resendVerificationForEmail: (email: string, password: string) => Promise<void>;
  reloadUser: () => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

import { isJustLoggedOut, setJustLoggedOut, friendlyError } from '../utils/auth';
export { isJustLoggedOut, setJustLoggedOut, friendlyError };

export function AuthProvider({ children }: { children: ReactNode }) {
  // Firebase mutates User in place. Publish a fresh state object while retaining
  // the SDK instance and its prototype methods for consumers.
  const [{ currentUser, loading }, setSession] = useState<Pick<AuthContextValue, 'currentUser' | 'loading'>>({
    currentUser: null,
    loading: true,
  });
  const navigate = useNavigate();
  const returnToLanding = useEffectEvent(() => {
    setJustLoggedOut(true);
    navigate('/', { replace: true });
    window.setTimeout(() => setJustLoggedOut(false), 500);
  });

  useEffect(() => {
    if (!auth) {
      setSession({ currentUser: null, loading: false });
      return;
    }

    let previousUser: User | null = null;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      // Firebase also reports sign-outs from other tabs. Keep initial guest visits
      // and the unverified registration flow separate from a session ending.
      if (!user && isAccountVerified(previousUser) && !isJustLoggedOut()) {
        returnToLanding();
      }
      previousUser = user;
      setSession({ currentUser: user, loading: false });
      if (user && isAccountVerified(user)) {
        activityPing({ email: user.email ?? '', display_name: user.displayName ?? '' }).catch(() => {});
      }
    });
    return unsubscribe;
  }, []);

  const sendVerificationEmail = async (user?: User | null) => {
    const target = user || auth?.currentUser;
    if (!target) {
      throw new Error('No user is currently available to send a verification email to.');
    }
    await sendEmailVerification(target);
  };

  const resendVerificationForEmail = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase is not configured for this deployment.');
    const cred = await signInWithEmailAndPassword(auth, email, password);
    try {
      await sendEmailVerification(cred.user);
    } finally {
      await signOut(auth);
    }
  };

  const reloadUser = async (): Promise<boolean> => {
    if (!auth?.currentUser) return false;
    const user = auth.currentUser;
    await user.reload();
    if (auth.currentUser !== user) return false;
    // reload() updates the profile, but the API checks the token's email_verified claim.
    if (user.emailVerified) await user.getIdToken(true);
    if (auth.currentUser !== user) return false;
    setSession({ currentUser: user, loading: false });
    return isAccountVerified(user);
  };

  const signIn = async (email: string, password: string): Promise<User> => {
    if (!auth) throw new Error('Firebase is not configured for this deployment.');
    const cred = await signInWithEmailAndPassword(auth, email, password);

    // Enforce email verification check for email/password users
    if (!isAccountVerified(cred.user)) {
      await signOut(auth);
      const err: any = new Error('Email verification required.');
      err.code = 'auth/unverified-email';
      err.email = cred.user.email;
      throw err;
    }

    return cred.user;
  };

  const signUp = async (email: string, password: string): Promise<User> => {
    if (!auth) throw new Error('Firebase is not configured for this deployment.');
    const cred = await createUserWithEmailAndPassword(auth, email, password);

    // Immediately dispatch email verification link
    try {
      await sendEmailVerification(cred.user);
    } catch (verr) {
      console.warn('[Auth] Failed to dispatch verification email:', verr);
    }

    return cred.user;
  };

  const signInWithGoogle = async () => {
    if (!auth) throw new Error('Firebase is not configured for this deployment.');
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    } catch (err: any) {
      console.error('[Google sign-in error]', err);
      throw err;
    }
  };

  const signOutUser = async () => {
    setJustLoggedOut(true);
    try {
      if (auth) {
        await signOut(auth);
      }
    } catch (err) {
      console.error('[Sign out error]', err);
    } finally {
      setSession({ currentUser: null, loading: false });
      navigate('/', { replace: true });
      if (window.location.protocol !== 'file:' && window.location.pathname !== '/' && window.location.pathname !== '/landing') {
        window.location.replace('/');
      }
      setTimeout(() => {
        setJustLoggedOut(false);
      }, 500);
    }
  };

  const value: AuthContextValue = {
    currentUser,
    loading,
    signIn,
    signUp,
    sendVerificationEmail,
    resendVerificationForEmail,
    reloadUser,
    signInWithGoogle,
    signOutUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
