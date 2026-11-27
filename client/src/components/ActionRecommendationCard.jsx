import React from 'react';
import { CheckCircle, DollarSign, Zap } from 'lucide-react';

/**
 * ActionRecommendationCard  
 * Shows THE RECOMMENDED ACTION in a clear, actionable format
 */
export default function ActionRecommendationCard({ recommendation = {} }) {
  if (!recommendation) return null;

  const {
	interventionType = 'Standard Reminder',
	channel = 'SMS',
	offerCost = 0,
	expectedRecoveryProbability = 0,
	expectedRecoverableRevenue = 0,
	expectedValueAfterCost = 0,
	reason = '',
	alternativeActions = [],
  } = recommendation;

  return (
	<div className="bg-gradient-to-br from-blue-50 to-indigo-50rounded-xl border border-blue-200 p-6">
	  <div className="flex items-center gap-2 mb-4">
		<CheckCircle className="w-5 h-5 text-blue-600" />
		<h3 className="text-lg font-semibold text-slate-900">Recommended Action</h3>
	  </div>

	  {/* Main Recommendation */}
	  <div className="bg-white rounded-lg p-5 mb-5 border border-blue-100">
		<div className="flex items-start justify-between mb-4">
		  <div>
			<p className="text-sm text-slate-500 font-semibold mb-1">ACTION</p>
			<p className="text-2xl font-bold text-slate-900">{interventionType}</p>
		  </div>
		  <div className="text-right">
			<p className="text-sm text-slate-500 font-semibold mb-1">CHANNEL</p>
			<p className="text-xl font-bold text-blue-600">{channel}</p>
		  </div>
		</div>

		{reason && (
		  <p className="text-sm text-slate-700 bg-blue-50 rounded p-3 mb-4">
			<strong>Why this action?</strong> {reason}
		  </p>
		)}

		{/* Key Metrics */}
		<div className="grid grid-cols-3 gap-4">
		  <div className="text-center">
			<p className="text-[11px] text-slate-500 font-semibold uppercase mb-1">Cost</p>
			<p className="text-xl font-bold text-slate-900">₹{Math.round(offerCost)}</p>
		  </div>
		  <div className="text-center">
			<p className="text-[11px] text-slate-500 font-semibold uppercase mb-1">Success Rate</p>
			<p className="text-xl font-bold text-green-600">{Math.round(expectedRecoveryProbability * 100)}%</p>
		  </div>
		  <div className="text-center">
			<p className="text-[11px] text-slate-500 font-semibold uppercase mb-1">Expected Revenue</p>
			<p className="text-xl font-bold text-slate-900">₹{Math.round(expectedRecoverableRevenue).toLocaleString()}</p>
		  </div>
		</div>
	  </div>

	  {/* Expected Value */}
	  <div className="bg-green-50 rounded-lg p-4 border border-green-200 mb-5 flex items-center gap-4">
		<Zap className="w-8 h-8 text-green-600 flex-shrink-0" />
		<div>
		  <p className="text-sm text-slate-600 mb-1">
			<strong className="text-slate-900">Net Value After Cost:</strong>
		  </p>
		  <p className="text-3xl font-bold text-green-600">
			₹{Math.round(expectedValueAfterCost).toLocaleString()}
		  </p>
		  <p className="text-xs text-slate-600 mt-1">Profit if customer responds</p>
		</div>
	  </div>

	  {/* Alternative Actions */}
	  {alternativeActions && alternativeActions.length > 0 && (
		<div className="pt-4 border-t border-gray-200">
		  <p className="text-xs font-semibold text-slate-600 mb-2">Other options if this action doesn't work:</p>
		  <div className="space-y-2">
			{alternativeActions.slice(0, 2).map((alt, i) => (
			  <p key={i} className="text-xs text-slate-600 flex items-center gap-2">
				<span className="text-gray-400">•</span>
				{typeof alt === 'string' ? alt : alt.interventionType} ({alt.channel || ''})
			  </p>
			))}
		  </div>
		</div>
	  )}
	</div>
  );
}
