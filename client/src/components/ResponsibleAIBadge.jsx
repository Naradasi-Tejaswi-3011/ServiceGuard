import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function ResponsibleAIBadge({ className = '' }) {
  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700 ${className}`}
      title="ServiceGuard Responsible AI Governance Standard"
    >
      <ShieldCheck className="w-3.5 h-3.5 text-[#3b82f6] shrink-0" />
      <span>Human-in-the-loop. Consent-aware. Explainable. Audit-ready.</span>
    </div>
  );
}
