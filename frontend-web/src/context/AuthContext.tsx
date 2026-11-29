import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  GoogleAuthProvider,
  onAuthStateChanged,
  browserPopupRedirectResolver,
  type User,
} from 'firebase/auth';
import { auth } from '../config/firebase';
import { useNavigate } from 'react-router-dom';
import { activityPing } from '../services/api';

interface AuthContextValue {
  currentUser: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

import { isJustLoggedOut, setJustLoggedOut, friendlyError } from '../utils/auth';
export { isJustLoggedOut, setJustLoggedOut, friendlyError };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!auth) {
      setCurrentUser(null);
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user) {
        activityPing({ email: user.email ?? '', display_name: user.displayName ?? '' }).catch(() => {});
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase is not configured for this deployment.');
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signUp = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase is not configured for this deployment.');
    await createUserWithEmailAndPassword(auth, email, password);
  };

  const signInWithGoogle = async () => {
    if (!auth) throw new Error('Firebase is not configured for this deployment.');
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      // Pass browserPopupRedirectResolver explicitly to avoid sessionStorage redirect fallback crashes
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
      setCurrentUser(null);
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
