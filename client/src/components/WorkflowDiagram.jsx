import React from 'react';
import {
  Database,
  ShieldAlert,
  IndianRupee,
  Sparkles,
  Send,
  TrendingUp,
  ArrowRight,
} from 'lucide-react';

const STEPS = [
  {
    step: '01',
    label: 'Data',
    sublabel: 'DMS & RO History',
    icon: Database,
    accent: 'text-slate-700 bg-slate-100 border-slate-200',
  },
  {
    step: '02',
    label: 'Risk',
    sublabel: 'Defection Scoring',
    icon: ShieldAlert,
    accent: 'text-red-600 bg-red-50 border-red-200',
  },
  {
    step: '03',
    label: 'Revenue-at-Risk',
    sublabel: 'Probability Exposure',
    icon: IndianRupee,
    accent: 'text-amber-600 bg-amber-50 border-amber-200',
  },
  {
    step: '04',
    label: 'Best Action',
    sublabel: 'Uplift Optimization',
    icon: Sparkles,
    accent: 'text-[#3b82f6] bg-blue-50 border-blue-200',
  },
  {
    step: '05',
    label: 'Outreach',
    sublabel: 'Human-Approved Send',
    icon: Send,
    accent: 'text-[#3b82f6] bg-blue-50 border-blue-200',
  },
  {
    step: '06',
    label: 'Recovery',
    sublabel: 'RO Bookings & ROI',
    icon: TrendingUp,
    accent: 'text-green-600 bg-green-50 border-green-200',
  },
];

export default function WorkflowDiagram() {
  return (
    <div className="sg-workflow bg-white rounded-xl border border-gray-200 shadow-sm p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Closed-Loop Retention Decision Pipeline
        </h3>
        <span className="text-[11px] text-slate-400">End-to-end fixed-ops workflow</span>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-1.5">
        {STEPS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <React.Fragment key={item.step}>
              <div className="sg-workflow__step flex-1 rounded-lg border border-gray-200 bg-gray-50/70 px-3 py-2.5 flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${item.accent}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-400">{item.step}</span>
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {item.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{item.sublabel}</p>
                </div>
              </div>

              {idx < STEPS.length - 1 && (
                <div className="hidden lg:flex items-center justify-center text-slate-400 shrink-0 px-0.5">
                  <ArrowRight className="w-4 h-4" />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
