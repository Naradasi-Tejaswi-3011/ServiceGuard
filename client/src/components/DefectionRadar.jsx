import React from 'react';
import { AlertOctagon, ShieldAlert, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { formatCompactCurrency, formatNumber } from '../utils/formatters';

export default function DefectionRadar({ data, onSelectQuadrant }) {
  const summary = data || {};
  const highCount =
    summary.immediateRisk ?? summary.highRisk ?? summary.high ?? summary.red;
  const mediumCount =
    summary.preventable ?? summary.mediumRisk ?? summary.medium ?? summary.amber;
  const lowCount =
    summary.healthy ?? summary.lowRisk ?? summary.low ?? summary.green;
  const recoveredCount =
    summary.recovered ?? summary.recoveredCount ?? summary.blue;

  const quadrants = [
    {
      key: 'High',
      title: 'Immediate Risk',
      subtitle: 'Defection score ≥ 70% • Urgent outreach',
      count: highCount,
      revenue: summary.immediateRiskRevenue ?? summary.highRiskRevenue,
      icon: AlertOctagon,
      cardClass: 'bg-red-50/70 border-red-200 hover:border-red-300',
      titleClass: 'text-red-800',
      countClass: 'text-red-700',
      iconClass: 'bg-red-100 text-red-600',
    },
    {
      key: 'Medium',
      title: 'Preventable Risk',
      subtitle: 'Defection score 40%–69% • High persuasion',
      count: mediumCount,
      revenue: summary.preventableRevenue ?? summary.mediumRiskRevenue,
      icon: ShieldAlert,
      cardClass: 'bg-amber-50/70 border-amber-200 hover:border-amber-300',
      titleClass: 'text-amber-800',
      countClass: 'text-amber-700',
      iconClass: 'bg-amber-100 text-amber-600',
    },
    {
      key: 'Low',
      title: 'Lower Risk',
      subtitle: 'Defection score < 40% • not proof of retention',
      count: lowCount,
      revenue: summary.healthyRevenue ?? summary.lowRiskRevenue,
      icon: ShieldCheck,
      cardClass: 'bg-green-50/70 border-green-200 hover:border-green-300',
      titleClass: 'text-green-800',
      countClass: 'text-green-700',
      iconClass: 'bg-green-100 text-green-600',
    },
    {
      key: 'Recovered',
      title: 'Recovered / Booked',
      subtitle: 'Marked recovered or has an upcoming booking',
      count: recoveredCount,
      revenue: summary.recoveredRevenue,
      icon: CheckCircle2,
      cardClass: 'bg-blue-50/70 border-blue-200 hover:border-blue-300',
      titleClass: 'text-blue-900',
      countClass: 'text-[#3b82f6]',
      iconClass: 'bg-blue-100 text-[#3b82f6]',
    },
  ];

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Defection Radar Summary</h3>
          <p className="text-xs text-slate-500">
            Counts show risk distribution across the matching cohort, regardless of the selected risk-band filter. Logistic-regression labels reflect current status, not verified future churn.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {quadrants.map((q) => {
          const Icon = q.icon;
          const clickable = Boolean(onSelectQuadrant);
          return (
            <div
              key={q.key}
              onClick={() => onSelectQuadrant?.(q.key)}
              role={clickable ? 'button' : undefined}
              tabIndex={clickable ? 0 : undefined}
              onKeyDown={(e) => {
                if (clickable && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelectQuadrant(q.key);
                }
              }}
              className={`rounded-xl border p-3.5 transition-colors ${q.cardClass} ${
                clickable ? 'cursor-pointer' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-semibold ${q.titleClass}`}>{q.title}</span>
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${q.iconClass}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className={`text-2xl font-bold tabular-nums ${q.countClass}`}>
                  {q.count === undefined || q.count === null ? '—' : formatNumber(q.count)}
                </span>
                {q.revenue !== undefined && q.revenue !== null && (
                  <span className="text-xs font-semibold text-slate-700 tabular-nums">
                    {formatCompactCurrency(q.revenue)}
                  </span>
                )}
              </div>

              <p className="mt-1 text-[11px] text-slate-600">{q.subtitle}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
