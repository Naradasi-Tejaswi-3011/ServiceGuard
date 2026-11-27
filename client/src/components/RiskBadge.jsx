import React from 'react';
import { formatRiskBand, getRiskBgColor } from '../utils/formatters';

export default function RiskBadge({ band, showDot = true, className = '' }) {
  const normalized = formatRiskBand(band);
  const badgeStyle = getRiskBgColor(normalized);

  const dotColor =
    normalized === 'High'
      ? 'bg-red-500'
      : normalized === 'Medium'
      ? 'bg-amber-500'
      : 'bg-green-500';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeStyle} ${className}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />}
      {normalized} Risk
    </span>
  );
}
