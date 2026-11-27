import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, TrendingDown, IndianRupee, ArrowRight, AlertCircle } from 'lucide-react';
import analyticsService from '../services/analyticsService';
import useApi from '../hooks/useApi';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatCompactCurrency, formatNumber } from '../utils/formatters';

/**
 * OverviewManager - SERVICE MANAGER Dashboard
 * Focus: At-risk customers, campaigns, recovery metrics
 * Action-oriented: "What should I do today?"
 */
export default function OverviewManager() {
  const navigate = useNavigate();
  const { data: overview, loading } = useApi(() => analyticsService.getOverview(), []);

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
		  Find at-risk customers. Send the right offer. Measure what you save.
		</p>
	  </div>

	  {/* 3 Action-Focused KPIs */}
	  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
		{/* KPI 1: At Risk - Most Important for Manager */}
		<div className="bg-red-50 rounded-xl border-2 border-red-200 p-6 shadow-sm hover:shadow-md transition-shadow ring-4 ring-red-100/50">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-sm font-semibold text-slate-600 mb-2">⚠️ URGENT: Customers at Risk</h3>
			  <div className="text-4xl font-bold text-red-600">{formatNumber(atRiskCustomers)}</div>
			  <p className="text-xs text-slate-600 mt-2">{highRiskCount} high priority</p>
			</div>
			<TrendingDown className="w-8 h-8 text-red-400" />
		  </div>
		</div>

		{/* KPI 2: Revenue at Risk */}
		<div className="bg-orange-50 rounded-xl border-2 border-orange-200 p-6 shadow-sm hover:shadow-md transition-shadow">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-sm font-semibold text-slate-600 mb-2">💰 Revenue at Risk</h3>
			  <div className="text-4xl font-bold text-orange-600">
				{formatCompactCurrency(totalRevenueAtRisk)}
			  </div>
			  <p className="text-xs text-slate-600 mt-2">If they don't return</p>
			</div>
			<AlertCircle className="w-8 h-8 text-orange-400" />
		  </div>
		</div>

		{/* KPI 3: Revenue Recovered - Success Metric */}
		<div className="bg-green-50 rounded-xl border-2 border-green-200 p-6 shadow-sm hover:shadow-md transition-shadow">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-sm font-semibold text-slate-600 mb-2">✅ Revenue Recovered</h3>
			  <div className="text-4xl font-bold text-green-600">
				{formatCompactCurrency(revenueRecovered)}
			  </div>
			  <p className="text-xs text-slate-600 mt-2">From your campaigns</p>
			</div>
			<IndianRupee className="w-8 h-8 text-green-400" />
		  </div>
		</div>
	  </div>

	  {/* Large Primary CTA - Manager's #1 Job */}
	  <div className="bg-gradient-to-br from-red-600 to-red-700 rounded-2xl p-8 text-white shadow-lg border-l-4 border-red-900">
		<h2 className="text-3xl font-bold mb-2">Start Working</h2>
		<p className="text-red-100 mb-6 text-base max-w-lg">
		  You have {highRiskCount} customers at immediate risk of not returning. Let's send them recovery offers right now.
		</p>
		<button
		  onClick={() => navigate('/retention?riskBand=High')}
		  className="inline-flex items-center gap-3 px-8 py-3 rounded-lg font-semibold text-red-700 bg-white hover:bg-red-50 transition-colors shadow-md"
		>
		  <span>View High-Risk Customers</span>
		  <ArrowRight className="w-5 h-5" />
		</button>
	  </div>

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
		  <div className="font-semibold text-slate-900">Create Campaign</div>
		  <div className="text-xs text-slate-500 mt-1">Launch bulk outreach</div>
		</button>

		<button
		  onClick={() => navigate('/recovery')}
		  className="p-5 rounded-lg border-2 border-slate-200 hover:border-green-400 hover:bg-green-50 text-left transition-all"
		>
		  <div className="text-2xl mb-2">📊</div>
		  <div className="font-semibold text-slate-900">View Results</div>
		  <div className="text-xs text-slate-500 mt-1">See campaign impact & ROI</div>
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
			<span>Send personalized recovery offers</span>
		  </li>
		  <li className="flex items-center gap-2">
			<input type="checkbox" className="rounded" />
			<span>Check campaign responses</span>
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
