import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Activity, AlertTriangle, LogOut, Radio, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function Sidebar({ isOpen = false, onClose, openIncidentCount }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const isMonitorsActive =
    location.pathname === '/' || location.pathname.startsWith('/monitors');
  const isIncidentsActive = location.pathname.startsWith('/incidents');

  const displayName =
    user?.name?.trim() || user?.email?.split('@')[0] || 'Operator';
  const initials = (
    user?.name?.trim()?.[0] ||
    user?.email?.[0] ||
    'O'
  ).toUpperCase();

  const handleLogout = () => {
    onClose?.();
    logout?.();
    navigate('/login', { replace: true });
  };

  const navLinkClass = (active) =>
    [
      'flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 border',
      active
        ? 'bg-[#6366F1]/10 text-indigo-300 border-[#6366F1]/25'
        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/80 border-transparent',
    ].join(' ');

  return (
    <>
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={[
          'fixed inset-y-0 left-0 z-50 w-64 bg-[#111114] border-r border-[#27272A] flex flex-col shrink-0',
          'transition-transform duration-200 ease-out lg:static lg:translate-x-0',
          isOpen ? 'translate-x-0 visible' : '-translate-x-full invisible lg:visible',
        ].join(' ')}
      >
        {/* Brand Header */}
        <div className="h-16 px-5 border-b border-[#27272A] flex items-center justify-between gap-3 shrink-0">
          <Link
            to="/"
            onClick={onClose}
            className="flex items-center gap-3 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] rounded-lg"
          >
            <div className="h-8 w-8 rounded-lg bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center shrink-0">
              <Activity className="h-4 w-4 text-[#6366F1]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-zinc-100 tracking-tight truncate">
                OpsPulse
              </div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                Uptime &amp; Runbooks
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <div className="px-3 pb-2 text-[11px] font-mono uppercase tracking-wider text-zinc-500">
            Workspace
          </div>

          <Link
            to="/"
            onClick={onClose}
            aria-current={isMonitorsActive ? 'page' : undefined}
            className={navLinkClass(isMonitorsActive)}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Monitors</span>
            </span>
          </Link>

          <Link
            to="/incidents"
            onClick={onClose}
            aria-current={isIncidentsActive ? 'page' : undefined}
            className={navLinkClass(isIncidentsActive)}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Incidents</span>
            </span>
            {typeof openIncidentCount === 'number' && openIncidentCount > 0 && (
              <span className="px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30">
                {openIncidentCount}
              </span>
            )}
          </Link>
        </nav>

        {/* Worker Heartbeat Indicator */}
        <div className="px-4 py-3 mx-3 mb-3 rounded-lg bg-[#09090B] border border-[#27272A] flex items-center gap-2.5">
          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            <span className="animate-ping motion-reduce:hidden absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-zinc-200 truncate">Probe Engine</p>
            <p className="text-[11px] font-mono text-zinc-500">30s cron cycle</p>
          </div>
        </div>

        {/* User Profile & Logout */}
        <div className="p-3 border-t border-[#27272A] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              aria-hidden="true"
              className="h-8 w-8 rounded-full bg-zinc-800 border border-[#27272A] flex items-center justify-center text-xs font-mono font-semibold text-zinc-200 shrink-0"
            >
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-zinc-100 truncate">{displayName}</p>
              {user?.email && (
                <p className="text-[11px] text-zinc-500 truncate">{user.email}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
            className="p-2 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
