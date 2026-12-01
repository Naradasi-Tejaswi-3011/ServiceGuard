import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  TrendingDown,
  IndianRupee,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import analyticsService from '../services/analyticsService';
import useApi from '../hooks/useApi';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  formatCompactCurrency,
  formatNumber,
} from '../utils/formatters';

export default function OverviewPage() {
  const navigate = useNavigate();

  const { data: overview, loading, error } = useApi(() => analyticsService.getOverview(), []);

  const kpis = overview?.kpis || overview || {};
  const totalCustomers = kpis.totalCustomers ?? kpis.customerCount ?? 0;
  const atRiskCustomers = kpis.atRiskCustomers ?? kpis.atRiskCount ?? (kpis.highRiskCount || 0) + (kpis.mediumRiskCount || 0);
  const highRiskCount = kpis.highRiskCount ?? kpis.highRisk ?? 0;
  const totalRevenueAtRisk = kpis.totalRevenueAtRisk ?? kpis.revenueAtRisk ?? 0;
  const revenueRecovered = kpis.revenueRecovered ?? kpis.recoveredRevenue ?? 0;

  if (loading) return <LoadingSpinner message="Loading dashboard..." />;

  return (
	<div className="space-y-8">
	  {/* Hero Section */}
	  <div className="text-center">
		<h1 className="text-4xl font-bold text-slate-900 mb-3">
		  Service Revenue Retention
		</h1>
		<p className="text-lg text-slate-600 max-w-2xl mx-auto">
		  Identify customers at risk of not returning, estimate revenue exposure, review retention actions, and inspect simulated recovery outcomes.
		</p>
	  </div>

	  {/* 4 Core KPIs */}
	  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
		{/* Active Customers */}
		<div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-sm font-semibold text-slate-500 mb-2">Active Customers</h3>
			  <div className="text-4xl font-bold text-slate-900">{formatNumber(totalCustomers)}</div>
			  <p className="text-xs text-slate-500 mt-2">Total customers in network</p>
			</div>
			<Users className="w-8 h-8 text-blue-400" />
		  </div>
		</div>

		{/* At Risk - Highlighted */}
		<div className="bg-red-50 rounded-xl border border-red-200 p-6 shadow-sm hover:shadow-md transition-shadow">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-sm font-semibold text-slate-600 mb-2">⚠️ Customers at Risk</h3>
			  <div className="text-4xl font-bold text-red-600">{formatNumber(atRiskCustomers)}</div>
			  <p className="text-xs text-slate-600 mt-2">{highRiskCount} high priority, rest medium</p>
			</div>
			<TrendingDown className="w-8 h-8 text-red-400" />
		  </div>
		</div>

		{/* Revenue at Risk */}
		<div className="bg-orange-50 rounded-xl border border-orange-200 p-6 shadow-sm hover:shadow-md transition-shadow">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-sm font-semibold text-slate-600 mb-2">💰 Revenue at Risk</h3>
			  <div className="text-4xl font-bold text-orange-600">{formatCompactCurrency(totalRevenueAtRisk)}</div>
			  <p className="text-xs text-slate-600 mt-2">If these customers don't return</p>
			</div>
			<AlertCircle className="w-8 h-8 text-orange-400" />
		  </div>
		</div>

		{/* Revenue Recovered - Success metric */}
		<div className="bg-green-50 rounded-xl border border-green-200 p-6 shadow-sm hover:shadow-md transition-shadow">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-sm font-semibold text-slate-600 mb-2">✅ Revenue Recovered</h3>
			  <div className="text-4xl font-bold text-green-600">{formatCompactCurrency(revenueRecovered)}</div>
			  <p className="text-xs text-slate-600 mt-2">From recovery campaigns</p>
			</div>
			<IndianRupee className="w-8 h-8 text-green-400" />
		  </div>
		</div>
	  </div>

	  {/* Primary CTA */}
	  <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-8 text-white shadow-lg">
		<h2 className="text-3xl font-bold mb-2">Ready to Save Revenue?</h2>
		<p className="text-blue-100 mb-6 text-base max-w-lg">
		  Let's identify your at-risk customers and send them the right offer to bring them back.
		</p>
		<button
		  onClick={() => navigate('/retention?riskBand=High')}
		  className="inline-flex items-center gap-3 px-8 py-3 rounded-lg font-semibold text-blue-700 bg-white hover:bg-blue-50 transition-colors shadow-md"
		>
		  <span>View At-Risk Customers</span>
		  <ArrowRight className="w-5 h-5" />
		</button>
	  </div>

	  {/* Process Cards */}
	  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8">
		<div className="bg-slate-50 border border-slate-200 rounded-lg p-5">
		  <div className="text-3xl font-bold text-blue-600 mb-3">①</div>
		  <h4 className="font-semibold text-slate-900 mb-2">Find At-Risk Customers</h4>
		  <p className="text-sm text-slate-600">See which customers are likely to leave based on their service history, appointment patterns, and engagement.</p>
		</div>
		<div className="bg-slate-50 border border-slate-200 rounded-lg p-5">
		  <div className="text-3xl font-bold text-blue-600 mb-3">②</div>
		  <h4 className="font-semibold text-slate-900 mb-2">Choose Best Action</h4>
		  <p className="text-sm text-slate-600">Understand why they're risky and which offer works best—discount, free pickup, express slot, etc.</p>
		</div>
		<div className="bg-slate-50 border border-slate-200 rounded-lg p-5">
		  <div className="text-3xl font-bold text-blue-600 mb-3">③</div>
		  <h4 className="font-semibold text-slate-900 mb-2">Measure Success</h4>
		  <p className="text-sm text-slate-600">Track who responded, who booked service, who completed it, and calculate total revenue protected.</p>
		</div>
	  </div>

	  {/* Navigation Grid */}
	  <div className="mt-8 pt-6 border-t border-gray-200">
		<h3 className="text-sm font-semibold text-slate-600 mb-4">Navigate to:</h3>
		<div className="grid grid-cols-2 md:grid-cols-4 gap-3">
		  <button
			onClick={() => navigate('/retention?riskBand=High')}
			className="p-4 rounded-lg border border-gray-200 hover:border-blue-400 hover:bg-blue-50 text-left transition-all"
		  >
			<div className="font-semibold text-slate-900">Customers</div>
			<div className="text-xs text-slate-500">View at-risk list</div>
		  </button>
		  <button
			onClick={() => navigate('/campaigns')}
			className="p-4 rounded-lg border border-gray-200 hover:border-blue-400 hover:bg-blue-50 text-left transition-all"
		  >
			<div className="font-semibold text-slate-900">Campaigns</div>
			<div className="text-xs text-slate-500">Create & send</div>
		  </button>
		  <button
			onClick={() => navigate('/recovery')}
			className="p-4 rounded-lg border border-gray-200 hover:border-blue-400 hover:bg-blue-50 text-left transition-all"
		  >
			<div className="font-semibold text-slate-900">Results</div>
			<div className="text-xs text-slate-500">View impact</div>
		  </button>
		  <button
			onClick={() => navigate('/model')}
			className="p-4 rounded-lg border border-gray-200 hover:border-blue-400 hover:bg-blue-50 text-left transition-all"
		  >
			<div className="font-semibold text-slate-900">How It Works</div>
			<div className="text-xs text-slate-500">Risk model</div>
		  </button>
		</div>
	  </div>

	  {/* Info Box */}
	  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex gap-3">
		<AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
		<div>
		  <p className="text-sm font-semibold text-amber-900">📊 Prototype Demo Mode</p>
		  <p className="text-xs text-amber-800 mt-1">
			Using synthetic customer data. Campaigns are simulated (no real messages sent). Perfect for exploring the platform workflow and measuring revenue impact.
		  </p>
		</div>
	  </div>
	</div>
  );
}
