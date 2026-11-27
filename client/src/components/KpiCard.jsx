import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

const COLOR_STYLES = {
  blue: {
    iconBg: 'bg-blue-50 text-[#3b82f6] border-blue-100',
    accentBorder: 'border-t-2 border-t-[#3b82f6]',
  },
  green: {
    iconBg: 'bg-green-50 text-green-600 border-green-100',
    accentBorder: 'border-t-2 border-t-green-500',
  },
  red: {
    iconBg: 'bg-red-50 text-red-600 border-red-100',
    accentBorder: 'border-t-2 border-t-red-500',
  },
  amber: {
    iconBg: 'bg-amber-50 text-amber-600 border-amber-100',
    accentBorder: 'border-t-2 border-t-amber-500',
  },
};

export default function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend = 'neutral',
  trendValue,
  color = 'blue',
  className = '',
}) {
  const styles = COLOR_STYLES[color] || COLOR_STYLES.blue;

  const renderTrend = () => {
    if (!trendValue) return null;

    if (trend === 'up') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-green-600 bg-green-50 px-2 py-0.5 rounded-full border border-green-200">
          <TrendingUp className="w-3 h-3" />
          {trendValue}
        </span>
      );
    }

    if (trend === 'down') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
          <TrendingDown className="w-3 h-3" />
          {trendValue}
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
        <Minus className="w-3 h-3" />
        {trendValue}
      </span>
    );
  };

  return (
    <div
      className={`sg-kpi-card bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex flex-col justify-between ${styles.accentBorder} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
        </div>

        {Icon && (
          <div
            className={`sg-kpi-card__icon w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${styles.iconBg}`}
          >
            {React.isValidElement(Icon) ? Icon : <Icon className="w-4 h-4" />}
          </div>
        )}
      </div>

      {(subtitle || trendValue) && (
        <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500 truncate">{subtitle || ''}</span>
          {renderTrend()}
        </div>
      )}
    </div>
  );
}
