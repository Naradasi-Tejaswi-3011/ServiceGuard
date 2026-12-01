import React, { useState } from 'react';
import { Menu } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import ResponsibleAIBadge from './ResponsibleAIBadge';

const PAGE_TITLES = [
  ['/retention', 'Retention Command Center'],
  ['/campaigns', 'Campaign Studio'],
  ['/recovery', 'Recovery Dashboard'],
  ['/model', 'Model & Data'],
  ['/settings', 'Settings & Governance'],
  ['/demo', 'Decision Scenarios'],
];

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  const pageTitle = pathname.startsWith('/customers/')
    ? 'Customer 360'
    : PAGE_TITLES.find(([path]) => pathname === path)?.[1] || 'Executive Overview';

  return (
    <div className="sg-shell min-h-screen flex bg-gray-50 text-slate-900">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top utility bar */}
        <header className="sg-topbar h-14 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-gray-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="sg-topbar__context">
              <span className="sg-topbar__eyebrow">Operations workspace</span>
              <span className="sg-topbar__divider" aria-hidden="true" />
              <span className="sg-topbar__title">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="sg-topbar__state">
              <span className="sg-topbar__state-dot" aria-hidden="true" />
              Service workspace
            </span>
            <ResponsibleAIBadge className="hidden sm:inline-flex" />
          </div>
        </header>

        {/* Main workspace content */}
        <main className="sg-main flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
