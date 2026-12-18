import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Activity } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Skeleton from '../ui/Skeleton';

export function ProtectedRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();
  const authed = typeof isAuthenticated === 'boolean' ? isAuthenticated : Boolean(user);

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Verifying session"
        className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col items-center justify-center p-6"
      >
        <div className="w-full max-w-xs bg-[#111114] border border-[#27272A] rounded-xl p-6 flex flex-col items-center gap-4">
          <div className="h-10 w-10 rounded-lg bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center">
            <Activity className="h-5 w-5 text-[#6366F1] animate-pulse" aria-hidden="true" />
          </div>
          <div className="w-full space-y-2">
            <Skeleton className="h-3.5 w-32 mx-auto" />
            <Skeleton className="h-3 w-48 mx-auto" />
          </div>
          <span className="text-xs font-mono text-zinc-500">Verifying session...</span>
        </div>
      </div>
    );
  }

  if (!authed) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children ?? <Outlet />;
}

export default ProtectedRoute;
