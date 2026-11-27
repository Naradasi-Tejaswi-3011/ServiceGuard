import React, { useState } from 'react';
import { AlertCircle, Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import ResponsibleAIBadge from './ResponsibleAIBadge';

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-gray-50 text-slate-900">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top utility bar */}
        <header className="h-14 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-gray-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">ServiceGuard Decision Platform</span>
              <span>•</span>
              <span>Dealership Fixed-Ops Revenue Protection</span>
            </div>
          </div>

          <ResponsibleAIBadge />
        </header>

        <div
          role="status"
          className="sticky top-14 z-10 flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs leading-5 text-amber-900 sm:px-6"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            <strong>Demo environment:</strong> synthetic sample data and fixed-weight scoring.
            Outreach, campaign outcomes, and recovery figures are simulated; no real messages are sent.
          </p>
        </div>

        {/* Main workspace content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
