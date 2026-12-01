import React from 'react';
import { Award, CheckCircle2, ArrowUpRight } from 'lucide-react';
import { INTERVENTION_LABELS } from '../utils/constants';
import { formatCurrency, formatPercent, normalizeScorePercent } from '../utils/formatters';

export default function InterventionCard({
  intervention = {},
  rank = 1,
  recommended = false,
  selected = false,
  onSelect,
}) {
  const typeKey = intervention.interventionType || intervention.type || intervention.action;
  const label =
    intervention.title ||
    intervention.label ||
    INTERVENTION_LABELS[typeKey] ||
    typeKey ||
    'Retention Offer';

  const cost = intervention.cost ?? intervention.offerCost ?? 0;
  const incrementalProb = normalizeScorePercent(
    intervention.incrementalRecoveryProbability ??
      intervention.incrementalProbability ??
      intervention.upliftProbability ??
      intervention.uplift ??
      0
  );
  const expectedValue =
    intervention.expectedValueAfterCost ??
    intervention.expectedValue ??
    intervention.expectedNetValue ??
    intervention.netValue ??
    0;
  const channel = intervention.channel || intervention.recommendedChannel || 'WhatsApp';
  const reason =
    intervention.recommendedReason ||
    intervention.reason ||
    intervention.rationale ||
    intervention.explanation ||
    'Matched to customer risk profile and historical service elasticity.';

  return (
    <div
      onClick={() => onSelect?.(intervention)}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={(e) => {
        if (onSelect && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect(intervention);
        }
      }}
      className={`rounded-xl border p-4 transition-all ${
        onSelect ? 'cursor-pointer hover:border-blue-400' : ''
      } ${
        selected
          ? 'bg-blue-50/40 border-[#3b82f6] ring-2 ring-[#3b82f6]/20'
          : recommended
          ? 'bg-white border-blue-300 shadow-sm ring-1 ring-blue-200'
          : 'bg-white border-gray-200 shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
              recommended
                ? 'bg-[#3b82f6] text-white'
                : 'bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            #{rank}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold text-slate-900">{label}</h4>
              {recommended && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-blue-50 text-[#3b82f6] border border-blue-200">
                  <Award className="w-3 h-3" />
                  Best Action
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500 capitalize">
              Channel: <span className="font-medium text-slate-700">{channel}</span>
            </p>
          </div>
        </div>

        {selected && <CheckCircle2 className="w-4 h-4 text-[#3b82f6] shrink-0 mt-0.5" />}
      </div>

      {/* Metrics row */}
      <div className="mt-3 grid grid-cols-3 gap-2 pt-3 border-t border-gray-100">
        <div>
          <p className="text-[11px] text-slate-500">Offer Cost</p>
          <p className="text-sm font-semibold text-slate-800 tabular-nums">{formatCurrency(cost)}</p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500">Assumed incremental lift</p>
          <p className="text-sm font-semibold text-[#3b82f6] tabular-nums inline-flex items-center gap-0.5">
            +{formatPercent(incrementalProb)}
            <ArrowUpRight className="w-3 h-3" />
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500">Expected Value</p>
          <p className="text-sm font-bold text-green-600 tabular-nums">
            {formatCurrency(expectedValue)}
          </p>
        </div>
      </div>

      {/* Reason */}
      <p className="mt-2.5 text-xs text-slate-600 bg-gray-50 rounded-lg px-3 py-2 border border-gray-100 leading-relaxed">
        {reason}
      </p>
    </div>
  );
}
