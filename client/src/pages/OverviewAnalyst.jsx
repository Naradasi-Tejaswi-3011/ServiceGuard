import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, TrendingUp, Database, Zap, AlertCircle, ArrowRight } from 'lucide-react';
import analyticsService from '../services/analyticsService';
import useApi from '../hooks/useApi';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatNumber, formatCompactCurrency } from '../utils/formatters';

/**
 * OverviewAnalyst - ANALYST Dashboard
 * Focus: Model performance, data quality, ROI analysis, business intelligence
 * Curiosity: "What can the data tell us?"
 */
export default function OverviewAnalyst() {
  const navigate = useNavigate();
  const { data: overview, loading, error, refetch } = useApi(() => analyticsService.getOverview(), []);

  const kpis = overview?.kpis || overview || {};
  const totalCustomers = kpis.totalCustomers ?? 0;
  const atRiskCustomers = kpis.atRiskCustomers ?? 0;
  const totalRevenueAtRisk = kpis.totalRevenueAtRisk ?? 0;
  const revenueRecovered = kpis.revenueRecovered ?? 0;

  if (loading) return <LoadingSpinner message="Loading analysis dashboard..." />;

  return (
	<div className="space-y-8">
	  {/* Analyst Header */}
	  <div className="text-center">
		<h1 className="text-4xl font-bold text-slate-900 mb-2">
		  Analytics & Insights
		</h1>
		<p className="text-lg text-slate-600">
		  Investigate defection-risk patterns, evaluate model performance, and review campaign outcomes.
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

	  {/* 4 Analysis-Focused KPIs */}
	  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
		{/* Total Customers for Analysis */}
		<div className="bg-white rounded-xl border border-blue-200 p-5 shadow-sm">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-xs font-semibold text-slate-500 mb-2">DATASET SIZE</h3>
			  <div className="text-3xl font-bold text-blue-600">{formatNumber(totalCustomers)}</div>
			  <p className="text-xs text-slate-500 mt-1">Customers analyzed</p>
			</div>
			<Database className="w-6 h-6 text-blue-400" />
		  </div>
		</div>

		{/* Risk Identification Accuracy */}
		<div className="bg-white rounded-xl border border-purple-200 p-5 shadow-sm">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-xs font-semibold text-slate-500 mb-2">DEFECTION-RISK COHORT</h3>
			  <div className="text-3xl font-bold text-purple-600">{formatNumber(atRiskCustomers)}</div>
			  <p className="text-xs text-slate-500 mt-1">
				{totalCustomers > 0 ? Math.round((atRiskCustomers / totalCustomers) * 100) : 0}% of dataset
			  </p>
			</div>
			<TrendingUp className="w-6 h-6 text-purple-400" />
		  </div>
		</div>

		{/* Revenue at Risk - Exposure Analysis */}
		<div className="bg-white rounded-xl border border-orange-200 p-5 shadow-sm">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-xs font-semibold text-slate-500 mb-2">EXPOSURE</h3>
			  <div className="text-3xl font-bold text-orange-600">
				{formatCompactCurrency(totalRevenueAtRisk)}
			  </div>
			  <p className="text-xs text-slate-500 mt-1">Revenue at risk</p>
			</div>
			<AlertCircle className="w-6 h-6 text-orange-400" />
		  </div>
		</div>

		{/* Recovery Impact */}
		<div className="bg-white rounded-xl border border-green-200 p-5 shadow-sm">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-xs font-semibold text-slate-500 mb-2">SIMULATED GROSS SERVICE REVENUE</h3>
			  <div className="text-3xl font-bold text-green-600">
				{formatCompactCurrency(revenueRecovered)}
			  </div>
			  <p className="text-xs text-slate-500 mt-1">Attributed in simulation only</p>
			</div>
			<Zap className="w-6 h-6 text-green-400" />
		  </div>
		</div>
	  </div>

	  {/* Analysis Tools Grid */}
	  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
		{/* Model Performance */}
		<div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-xl border border-indigo-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<BarChart3 className="w-6 h-6 text-indigo-600" />
			<h3 className="text-lg font-semibold text-slate-900">Model Performance</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
		  Inspect chronological holdout metrics for observed service-return outcomes. They are not validated production performance.
		  </p>
		  <button
			onClick={() => navigate('/model')}
			className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>Analyze Model</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>

		{/* Data Quality & Patterns */}
		<div className="bg-gradient-to-br from-cyan-50 to-cyan-100 rounded-xl border border-cyan-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<Database className="w-6 h-6 text-cyan-600" />
			<h3 className="text-lg font-semibold text-slate-900">Data Patterns & Quality</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
			Investigate data distributions, missing values, outliers. Understand customer segmentation patterns.
		  </p>
		  <button
			onClick={() => navigate('/model')}
			className="w-full px-4 py-2 bg-cyan-600 text-white rounded-lg font-semibold hover:bg-cyan-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>Explore Data</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>

		{/* Campaign ROI Analysis */}
		<div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<TrendingUp className="w-6 h-6 text-green-600" />
			<h3 className="text-lg font-semibold text-slate-900">Campaign ROI & Effectiveness</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
		  Review simulated outcomes, assumed costs, and attributed value; these do not establish measured ROI or causal impact.
		  </p>
		  <button
			onClick={() => navigate('/recovery')}
			className="w-full px-4 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>View Recovery Metrics</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>

		{/* System Insights */}
		<div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl border border-amber-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<Zap className="w-6 h-6 text-amber-600" />
			<h3 className="text-lg font-semibold text-slate-900">Business Insights</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
			Deep-dive analytics. Revenue exposure trends. Customer churn patterns. Segment performance.
		  </p>
		  <button
			onClick={() => navigate('/recovery')}
			className="w-full px-4 py-2 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>View Insights</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>

		{/* Data Dictionary */}
		<div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<Database className="w-6 h-6 text-blue-600" />
			<h3 className="text-lg font-semibold text-slate-900">Data Dictionary</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
			Review the meaning and structure of the customer, vehicle, service, and outcome data used in analysis.
		  </p>
		  <button
			onClick={() => navigate('/settings')}
			className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>Open Data Dictionary</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>

		{/* Audit & Compliance */}
		<div className="bg-gradient-to-br from-red-50 to-red-100 rounded-xl border border-red-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<AlertCircle className="w-6 h-6 text-red-600" />
			<h3 className="text-lg font-semibold text-slate-900">Audit & Compliance</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
			View system audit logs. Verify data integrity. Ensure compliance with data governance policies.
		  </p>
		  <button
			onClick={() => navigate('/settings')}
			className="w-full px-4 py-2 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>View Audit Logs</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>
	  </div>

	  {/* Analyst Resources */}
	  <div className="bg-slate-50 border border-slate-200 rounded-lg p-6">
		<h3 className="font-semibold text-slate-900 mb-4">Analysis Resources</h3>
		<div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
		  <div>
			<p className="font-semibold text-slate-900 mb-1">📊 Export Data</p>
			<p className="text-slate-600">Download datasets for external analysis (Excel, CSV)</p>
		  </div>
		  <div>
			<p className="font-semibold text-slate-900 mb-1">📈 Visualization Tools</p>
			<p className="text-slate-600">Interactive charts and graphs of key metrics</p>
		  </div>
		  <div>
			<p className="font-semibold text-slate-900 mb-1">📚 Documentation</p>
			<p className="text-slate-600">Risk model documentation, methodology, assumptions</p>
		  </div>
		</div>
	  </div>

	  {/* Info Box */}
	  <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 flex gap-3">
		<AlertCircle className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
		<div>
		  <p className="text-sm font-semibold text-indigo-900">👤 Analyst View</p>
		  <p className="text-xs text-indigo-800 mt-1">
			You are a data analyst and business intelligence specialist. You can investigate customer data patterns, evaluate model performance,
			measure campaign ROI, and access all recovery metrics. You see data but cannot directly manage customers or campaigns.
		  </p>
		</div>
	  </div>
	</div>
  );
}
