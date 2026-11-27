import React from 'react';
import { AlertTriangle, TrendingDown } from 'lucide-react';

/**
 * RiskExplanationCard
 * Shows WHY a customer is risky in simple, visual blocks
 */
export default function RiskExplanationCard({ riskDrivers = [] }) {
  if (!riskDrivers || riskDrivers.length === 0) {
	return null;
  }

  // Sort by impact (high -> low)
  const sorted = [...riskDrivers].sort((a, b) => 
	(b.impact || b.weight || 0) - (a.impact || a.weight || 0)
  );

  return (
	<div className="bg-white rounded-xl border border-gray-200 p-6">
	  <div className="flex items-center gap-2 mb-4">
		<AlertTriangle className="w-5 h-5 text-orange-600" />
		<h3 className="text-lg font-semibold text-slate-900">Why This Customer Is At Risk</h3>
	  </div>

	  <div className="space-y-3">
		{sorted.map((driver, i) => (
		  <div key={i} className="flex items-start gap-3 pb-3 border-b border-gray-100 last:border-0 last:pb-0">
			{/* Impact badge */}
			<div className="flex-shrink-0">
			  {driver.impact === 'high' || driver.weight > 0.15 ? (
				<div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 font-semibold text-xs">
				  🔴
				</div>
			  ) : driver.impact === 'medium' || driver.weight > 0.08 ? (
				<div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-semibold text-xs">
				  🟠
				</div>
			  ) : (
				<div className="w-8 h-8 rounded-full bg-yellow-100 flex items-center justify-center text-yellow-600 font-semibold text-xs">
				  🟡
				</div>
			  )}
			</div>

			{/* Content */}
			<div className="flex-1">
			  <p className="font-semibold text-slate-900 text-sm">{driver.label || driver.name}</p>
			  <p className="text-xs text-slate-600 mt-1">{driver.description || driver.reason}</p>
			  {driver.value && (
				<p className="text-xs font-mono text-slate-500 mt-1">{driver.value}</p>
			  )}
			</div>

			{/* Weight/Impact % */}
			{driver.weight && (
			  <div className="flex-shrink-0 text-right">
				<p className="text-xs font-semibold text-slate-700">
				  {Math.round((driver.weight || 0) * 100)}%
				</p>
				<p className="text-[10px] text-slate-500">impact</p>
			  </div>
			)}
		  </div>
		))}
	  </div>

	  {/* Summary */}
	  <div className="mt-4 pt-4 border-t border-gray-200">
		<p className="text-xs text-slate-600">
		  <strong>What this means:</strong> This customer shows multiple warning signs indicating they're unlikely to return for their next service appointment.
		</p>
	  </div>
	</div>
  );
}
