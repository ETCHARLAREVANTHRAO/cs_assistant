import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth, isJustLoggedOut } from '../context/AuthContext';

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
          <p className="font-label-md text-label-md text-text-muted">Loading...</p>
        </div>
      </div>
    );
  }

  // During or right after logout, always return to the public landing page ('/')
  if (isJustLoggedOut()) {
    return <Navigate to="/" replace />;
  }

  // Unauthenticated access to protected routes redirects to '/login'
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
