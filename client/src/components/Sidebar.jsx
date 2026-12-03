import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShieldAlert,
  Megaphone,
  TrendingUp,
  Cpu,
  Settings,
  LogOut,
  ShieldCheck,
  X,
  FlaskConical,
  Zap,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ROLE_LABELS } from '../utils/constants';

/**
 * Get navigation items based on user role
 */
function getNavItemsByRole(role) {
  const commonItems = [
    { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/demo', label: 'Decision Scenarios', icon: FlaskConical },
  ];

  if (role === 'service_manager' || role === 'admin') {
    return [
      ...commonItems,
      { to: '/moments', label: 'Trigger Moments', icon: Zap },
      { to: '/retention', label: 'View Customers', icon: ShieldAlert },
      { to: '/campaigns', label: 'Campaign Studio', icon: Megaphone },
      { to: '/recovery', label: 'Recovery Analytics', icon: TrendingUp },
      { to: '/model', label: 'Model & Data', icon: Cpu },
      { to: '/settings', label: 'Settings & Audit', icon: Settings },
    ];
  }

  if (role === 'advisor') {
    return [
      ...commonItems,
      { to: '/moments', label: 'Trigger Moments', icon: Zap },
      { to: '/retention', label: 'Search Customers', icon: ShieldAlert },
    ];
  }

  if (role === 'analyst') {
    return [
      ...commonItems,
      { to: '/recovery', label: 'Recovery Analytics', icon: TrendingUp },
      { to: '/model', label: 'Model & Data', icon: Cpu },
      { to: '/settings', label: 'Audit & Data Dictionary', icon: Settings },
    ];
  }

  return commonItems;
}

export default function Sidebar({ isOpen = false, onClose }) {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = getNavItemsByRole(role);
  const roleDisplay = ROLE_LABELS[role] || role || 'User';
  const initials = (user?.name || user?.email || 'SG')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true }); // Redirect to login after logout
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sg-sidebar fixed inset-y-0 left-0 z-40 w-64 bg-[#0f172a] text-slate-100 flex flex-col border-r border-slate-800 transition-transform duration-200 ease-in-out lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand header */}
        <div className="sg-sidebar__brand h-16 px-5 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="sg-sidebar__mark w-9 h-9 rounded-lg bg-[#3b82f6] flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-white">ServiceGuard</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-blue-400 border border-slate-700">
                  AI
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-tight">Fixed-Ops Retention</p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Role-specific Navigation links */}
        <nav className="sg-sidebar__nav flex-1 py-5 space-y-1 overflow-y-auto sidebar-scroll" aria-label="Main navigation">
          <div className="px-5 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {role === 'service_manager' && 'Service Operations'}
            {role === 'admin' && 'Admin Panel'}
            {role === 'advisor' && 'Customer Support'}
            {role === 'analyst' && 'Analytics'}
            {!role && 'Navigation'}
          </div>

          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => onClose && onClose()}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors border-l-4 ${
                  isActive
                    ? 'border-[#3b82f6] bg-slate-800/80 text-white'
                    : 'border-transparent text-slate-300 hover:bg-slate-800/40 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#3b82f6]' : 'text-slate-400'}`}
                  />
                  <span className="truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Bottom user profile & logout */}
        <div className="sg-sidebar__profile p-4 border-t border-slate-800 bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-semibold text-blue-400 shrink-0">
              {initials || 'SG'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">
                {user?.name || 'Dealership User'}
              </p>
              <p className="text-xs text-slate-400 truncate">{user?.email || 'session@serviceguard.in'}</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-blue-500/15 text-blue-300 border border-blue-500/30">
              {roleDisplay}
            </span>
            {user?.dealership && (
              <span className="text-[11px] text-slate-400 truncate" title={user.dealership}>
                {user.dealership}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 hover:text-white border border-slate-700 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
