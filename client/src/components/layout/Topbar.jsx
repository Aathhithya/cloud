import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Menu } from 'lucide-react';
import Badge from '../ui/Badge';

function getFallbackTitle(pathname) {
  if (pathname === '/') return 'Monitors';
  if (pathname.startsWith('/monitors')) return 'Monitor Details';
  if (pathname.startsWith('/incidents')) return 'Incidents';
  return 'OpsPulse';
}

export function Topbar({
  title,
  subtitle,
  breadcrumbs,
  actions,
  openIncidentCount,
  onMenuClick,
}) {
  const { pathname } = useLocation();
  const resolvedTitle = title || getFallbackTitle(pathname);

  return (
    <header className="h-16 bg-[#111114]/90 backdrop-blur-md border-b border-[#27272A] sticky top-0 z-30 shrink-0">
      <div className="h-full px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation"
            className="lg:hidden p-2 -ml-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            {Array.isArray(breadcrumbs) && breadcrumbs.length > 0 && (
              <nav
                aria-label="Breadcrumb"
                className="hidden sm:flex items-center gap-1 text-xs text-zinc-400 mb-0.5"
              >
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={`${crumb.label}-${idx}`}>
                    {idx > 0 && (
                      <ChevronRight className="h-3 w-3 text-zinc-600" aria-hidden="true" />
                    )}
                    {crumb.to ? (
                      <Link
                        to={crumb.to}
                        className="hover:text-zinc-200 transition-colors truncate"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="text-zinc-300 truncate">{crumb.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            )}
            <h1 className="text-base sm:text-lg font-semibold text-zinc-100 tracking-tight truncate">
              {resolvedTitle}
            </h1>
            {subtitle && (
              <p className="text-xs text-zinc-400 hidden sm:block truncate">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {typeof openIncidentCount === 'number' && openIncidentCount > 0 && (
            <Link
              to="/incidents"
              className="hidden sm:inline-flex focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded-full"
            >
              <Badge status="OPEN" size="sm">
                <span className="tabular-nums">{openIncidentCount}</span>&nbsp;Open
              </Badge>
            </Link>
          )}
          {actions}
        </div>
      </div>
    </header>
  );
}

export default Topbar;
