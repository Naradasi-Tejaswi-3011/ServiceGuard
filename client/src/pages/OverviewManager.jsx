import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, TrendingDown, IndianRupee, ArrowRight, AlertCircle } from 'lucide-react';
import analyticsService from '../services/analyticsService';
import useApi from '../hooks/useApi';
import LoadingSpinner from '../components/LoadingSpinner';
import DecisionWorkflow from '../components/DecisionWorkflow';
import { formatCompactCurrency, formatNumber } from '../utils/formatters';

/**
 * OverviewManager - SERVICE MANAGER Dashboard
 * Focus: At-risk customers, campaigns, recovery metrics
 * Action-oriented: "What should I do today?"
 */
export default function OverviewManager() {
  const navigate = useNavigate();
  const { data: overview, loading, error, refetch } = useApi(() => analyticsService.getOverview(), []);

  const kpis = overview?.kpis || overview || {};
  const atRiskCustomers = kpis.atRiskCustomers ?? kpis.atRiskCount ?? 0;
  const highRiskCount = kpis.highRiskCount ?? 0;
  const totalRevenueAtRisk = kpis.totalRevenueAtRisk ?? kpis.revenueAtRisk ?? 0;
  const revenueRecovered = kpis.revenueRecovered ?? 0;

  if (loading) return <LoadingSpinner message="Loading your dashboard..." />;

  return (
	<div className="space-y-8">
	  {/* Personalized Header */}
	  <div className="text-center">
		<h1 className="text-4xl font-bold text-slate-900 mb-2">
		  Your Action Dashboard
		</h1>
		<p className="text-lg text-slate-600">
		Prioritize customer follow-up. Review an action. Track campaign outcomes.
		</p>
	  </div>

	  {error && (
		<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
		  <span>{error}</span>
		  <button
			type="button"
			onClick={refetch}
			className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
		  >
			Retry
		  </button>
		</div>
	  )}

	  {/* 3 Action-Focused KPIs */}
	  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
		{/* KPI 1: At Risk - Most Important for Manager */}
		<div className="bg-red-50 rounded-xl border-2 border-red-200 p-6 shadow-sm hover:shadow-md transition-shadow ring-4 ring-red-100/50">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 title="Customers in the current model-scored high- and medium-risk cohort." className="text-sm font-semibold text-slate-600 mb-2">Model-flagged customers</h3>
			  <div className="text-4xl font-bold text-red-600">{formatNumber(atRiskCustomers)}</div>
			  <p className="text-xs text-slate-600 mt-2">{highRiskCount} high score · not verified churn</p>
			</div>
			<TrendingDown className="w-8 h-8 text-red-400" />
		  </div>
		</div>

		{/* KPI 2: Revenue at Risk */}
		<div className="bg-orange-50 rounded-xl border-2 border-orange-200 p-6 shadow-sm hover:shadow-md transition-shadow">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 title="Probability-weighted service revenue exposure; not confirmed loss." className="text-sm font-semibold text-slate-600 mb-2">💰 Revenue at Risk</h3>
			  <div className="text-4xl font-bold text-orange-600">
				{formatCompactCurrency(totalRevenueAtRisk)}
			  </div>
			  <p className="text-xs text-slate-600 mt-2">If they don't return</p>
			</div>
			<AlertCircle className="w-8 h-8 text-orange-400" />
		  </div>
		</div>

		{/* KPI 3: Simulated Gross Service Revenue */}
		<div className="bg-green-50 rounded-xl border-2 border-green-200 p-6 shadow-sm hover:shadow-md transition-shadow">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 title="Revenue attributed to recorded prototype outcomes; this is simulated and does not establish that outreach caused a return." className="text-sm font-semibold text-slate-600 mb-2">Simulated service revenue attributed</h3>
			  <div className="text-4xl font-bold text-green-600">
				{formatCompactCurrency(revenueRecovered)}
			  </div>
			  <p className="text-xs text-slate-600 mt-2">Attribution is not proof of causal impact</p>
			</div>
			<IndianRupee className="w-8 h-8 text-green-400" />
		  </div>
		</div>
	  </div>

	  {/* Large Primary CTA - Manager's #1 Job */}
	  <div className="bg-gradient-to-br from-red-600 to-red-700 rounded-2xl p-8 text-white shadow-lg border-l-4 border-red-900">
		<h2 className="text-3xl font-bold mb-2">Start Working</h2>
		<p className="text-red-100 mb-6 text-base max-w-lg">
		  You have {highRiskCount} customers at immediate risk of not returning. 		  Review the highest-risk customers and their cost-aware action recommendations.
		</p>
		<button
		  onClick={() => navigate('/retention?riskBand=High')}
		  className="inline-flex items-center gap-3 px-8 py-3 rounded-lg font-semibold text-red-700 bg-white hover:bg-red-50 transition-colors shadow-md"
		>
		  <span>Review High-Risk Customers</span>
		  <ArrowRight className="w-5 h-5" />
		</button>
	  </div>

	  <DecisionWorkflow activeStep={0} />

	  {/* Quick Action Grid */}
	  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
		<button
		  onClick={() => navigate('/retention')}
		  className="p-5 rounded-lg border-2 border-slate-200 hover:border-blue-400 hover:bg-blue-50 text-left transition-all"
		>
		  <div className="text-2xl mb-2">👥</div>
		  <div className="font-semibold text-slate-900">Browse All Customers</div>
		  <div className="text-xs text-slate-500 mt-1">See your full at-risk queue</div>
		</button>

		<button
		  onClick={() => navigate('/campaigns')}
		  className="p-5 rounded-lg border-2 border-slate-200 hover:border-blue-400 hover:bg-blue-50 text-left transition-all"
		>
		  <div className="text-2xl mb-2">📢</div>
		  <div className="font-semibold text-slate-900">Configure Campaign</div>
		  <div className="text-xs text-slate-500 mt-1">Preview eligibility and run a simulation</div>
		</button>

		<button
		  onClick={() => navigate('/recovery')}
		  className="p-5 rounded-lg border-2 border-slate-200 hover:border-green-400 hover:bg-green-50 text-left transition-all"
		>
		  <div className="text-2xl mb-2">📊</div>
		  <div className="font-semibold text-slate-900">View Simulated Results</div>
		  <div className="text-xs text-slate-500 mt-1">Inspect recorded outcomes and holdout comparison</div>
		</button>

		<button
		  onClick={() => navigate('/model')}
		  className="p-5 rounded-lg border-2 border-slate-200 hover:border-slate-400 hover:bg-slate-50 text-left transition-all"
		>
		  <div className="text-2xl mb-2">📈</div>
		  <div className="font-semibold text-slate-900">Understand Risk Model</div>
		  <div className="text-xs text-slate-500 mt-1">How we find at-risk customers</div>
		</button>
	  </div>

	  {/* Daily Task List */}
	  <div className="bg-blue-50 border-l-4 border-blue-600 rounded-lg p-5">
		<h3 className="font-semibold text-slate-900 mb-3">Your Daily Checklist</h3>
		<ul className="space-y-2 text-sm">
		  <li className="flex items-center gap-2">
			<input type="checkbox" className="rounded" />
			<span>Review {highRiskCount} high-risk customers</span>
		  </li>
		  <li className="flex items-center gap-2">
			<input type="checkbox" className="rounded" />
			<span>Review and simulate approved outreach</span>
		  </li>
		  <li className="flex items-center gap-2">
			<input type="checkbox" className="rounded" />
			<span>Review simulated campaign outcomes</span>
		  </li>
		  <li className="flex items-center gap-2">
			<input type="checkbox" className="rounded" />
			<span>Follow up with non-responders</span>
		  </li>
		</ul>
	  </div>

	  {/* Info Box */}
	  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex gap-3">
		<AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
		<div>
		  <p className="text-sm font-semibold text-amber-900">💡 Manager View</p>
		  <p className="text-xs text-amber-800 mt-1">
			You're seeing {atRiskCustomers} at-risk customers across your dealership. Focus on the high-risk ones first (red badge). 
			Each customer profile shows the best offer to send and expected recovery value.
		  </p>
		</div>
	  </div>
	</div>
  );
}
