import React, { useCallback, useEffect, useState } from 'react';
import {
  Database,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  TrendingDown,
  RefreshCw,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import analyticsService from '../services/analyticsService';
import settingsService from '../services/settingsService';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatNumber, formatPercent } from '../utils/formatters';

/**
 * DataQualityPage - Analyst dashboard for data validation & quality checks
 * Focus: How clean and complete is our customer data?
 */
export default function DataQualityPage() {
  const [analytics, setAnalytics] = useState(null);
  const [dataStatus, setDataStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDataQuality = useCallback(async () => {
	setLoading(true);
	setError(null);
	try {
	  const [analyticsRes, statusRes] = await Promise.all([
		analyticsService.getModel().catch(() => null),
		settingsService.getStatus(),
	  ]);
	  setAnalytics(analyticsRes || {});
	  setDataStatus(statusRes || null);
	} catch (err) {
	  setError(err?.response?.data?.message || err?.message || 'Failed to load data quality metrics');
	} finally {
	  setLoading(false);
	}
  }, []);

  useEffect(() => {
	loadDataQuality();
  }, [loadDataQuality]);

  if (loading) {
	return <LoadingSpinner message="Analyzing data quality..." fullHeight />;
  }

  const collections = dataStatus?.collections || {};
  const datasetOverview = {
	customers: collections.customers,
	vehicles: collections.vehicles,
	serviceOrders: collections.serviceOrders,
	appointments: collections.appointments,
	dealershipCount: collections.dealerships,
  };
  const qualityMetrics = dataStatus?.qualityMetrics || [];
  const latestModelRun = analytics?.latest || dataStatus?.latestModelRun;
  const distribution = latestModelRun?.riskDistribution || {};
  const riskDistribution = [
	{ name: 'Low Risk', value: Number(distribution.low || 0), fill: '#10b981' },
	{ name: 'Medium Risk', value: Number(distribution.medium || 0), fill: '#f59e0b' },
	{ name: 'High Risk', value: Number(distribution.high || 0), fill: '#ef4444' },
  ];
  const riskTotal = riskDistribution.reduce((total, item) => total + item.value, 0);
  const dataQualityIssues = (latestModelRun?.dataQualityIssues || []).map((issue) => ({
	category: issue.message || issue.type,
	count: Number(issue.count || 0),
	severity: issue.severity || 'info',
	impact: issue.impact || 'Review these records before using them for decisions.',
  }));
  const vehicleDistribution = dataStatus?.vehicleBrandDistribution || [];
  const measuredRecords = qualityMetrics.reduce((sum, metric) => sum + metric.total, 0);
  const overallQualityScore = measuredRecords > 0
	? (qualityMetrics.reduce((sum, metric) => sum + metric.complete, 0) / measuredRecords) * 100
	: null;

  return (
	<div className="space-y-6">
	  {/* Header */}
	  <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl border border-emerald-200 shadow-sm p-6">
		<div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
		  <div>
			<h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
			  <Database className="w-6 h-6 text-emerald-600" />
			  Data Quality Report
			</h1>
			<p className="mt-2 text-sm text-slate-600">
			  Completeness, consistency, and validation checks across your customer database
			</p>
		  </div>
		  <button
			type="button"
			onClick={loadDataQuality}
			disabled={loading}
			className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-slate-700 bg-white border border-gray-300 hover:bg-gray-50 transition"
		  >
			<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
			<span>Refresh</span>
		  </button>
		</div>
	  </div>

	  {error && (
		<div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
		  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
		  <span className="text-sm text-red-700">{error}</span>
		</div>
	  )}

	  {/* Overall Quality Score */}
	  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
		<div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
		  <div>
			<p className="text-sm text-slate-600 font-medium mb-1">Required-Field Completeness</p>
			<div className="flex items-baseline gap-2">
			  <span className="text-4xl font-bold text-emerald-600">{overallQualityScore === null ? '—' : overallQualityScore.toFixed(1)}</span>
			  <span className="text-lg text-slate-500">{overallQualityScore === null ? '' : '%'}</span>
			</div>
			<p className="text-xs text-slate-600 mt-2">{overallQualityScore === null ? 'No records available to assess' : `Required fields present across ${formatNumber(measuredRecords)} measured records`}</p>
		  </div>
		  <div className="w-full md:w-32 h-32">
			<svg className="w-full h-full" viewBox="0 0 100 100">
			  <circle
				cx="50"
				cy="50"
				r="45"
				fill="none"
				stroke="#e5e7eb"
				strokeWidth="8"
			  />
			  <circle
				cx="50"
				cy="50"
				r="45"
				fill="none"
				stroke="#10b981"
				strokeWidth="8"
				strokeDasharray={`${((overallQualityScore || 0) / 100) * 282.6} 282.6`}
				strokeLinecap="round"
				style={{ transform: 'rotate(-90deg)', transformOrigin: '50% 50%' }}
			  />
			  <text x="50" y="50" textAnchor="middle" dy="0.3em" fontSize="20" fontWeight="bold" fill="#1e293b">
				{overallQualityScore === null ? '—' : `${overallQualityScore.toFixed(0)}%`}
			  </text>
			</svg>
		  </div>
		</div>
	  </div>

	  {/* Dataset Overview */}
	  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
		<h2 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2">
		  <BarChart3 className="w-4 h-4 text-blue-600" />
		  Dataset Overview
		</h2>
		<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-sm">
		  {[
			{
			  label: 'Customers',
			  value: dataStatus ? formatNumber(datasetOverview.customers) : '—',
			  detail: 'Customer records',
			},
			{
			  label: 'Vehicles',
			  value: dataStatus ? formatNumber(datasetOverview.vehicles) : '—',
			  detail: 'Registered vehicles',
			},
			{
			  label: 'Service Orders',
			  value: dataStatus ? formatNumber(datasetOverview.serviceOrders) : '—',
			  detail: 'Total services',
			},
			{
			  label: 'Appointments',
			  value: dataStatus ? formatNumber(datasetOverview.appointments) : '—',
			  detail: 'Scheduled visits',
			},
			{
			  label: 'Dealerships',
			  value: dataStatus ? formatNumber(datasetOverview.dealershipCount) : '—',
			  detail: 'Locations',
			},
			{
			  label: 'Last Model Run',
			  value: latestModelRun?.runDate ? new Date(latestModelRun.runDate).toLocaleDateString() : '—',
			  detail: 'Training/evaluation timestamp',
			},
		  ].map((item, idx) => (
			<div key={idx} className="rounded-lg bg-slate-50 border border-slate-200 p-3">
			  <p className="text-slate-500 text-[11px] font-medium">{item.label}</p>
			  <p className="mt-1 text-base font-bold text-slate-900">{item.value}</p>
			  <p className="text-[10px] text-slate-600 mt-0.5">{item.detail}</p>
			</div>
		  ))}
		</div>
	  </div>

	  {/* Data Completeness Grid */}
	  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
		{/* Completeness by Field */}
		<div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
		  <h2 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2">
			<CheckCircle2 className="w-4 h-4 text-emerald-600" />
			Completeness by Field
		  </h2>
		  <div className="space-y-4">
			{qualityMetrics.map((metric, idx) => (
			  <div key={idx}>
				<div className="flex items-center justify-between mb-1">
				  <p className="text-xs font-medium text-slate-900">{metric.name}</p>
				  <p className="text-xs font-bold text-emerald-600">{metric.percentage === null ? 'No records' : `${metric.percentage.toFixed(1)}%`}</p>
				</div>
				<div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
				  <div
					className="bg-gradient-to-r from-emerald-400 to-emerald-600 h-full rounded-full transition-all"
					style={{ width: `${metric.percentage ?? 0}%` }}
				  />
				</div>
				<p className="text-[10px] text-slate-500 mt-1">
				  {formatNumber(metric.complete)} complete, {formatNumber(metric.missing)} missing of {formatNumber(metric.total)}
				</p>
			  </div>
			))}
		  </div>
		</div>

		{/* Risk Distribution */}
		<div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
		  <h2 className="text-sm font-semibold text-slate-900 mb-4">Risk Score Distribution</h2>
		  {riskTotal > 0 ? <ResponsiveContainer width="100%" height={250}>
			<PieChart>
			  <Pie
				data={riskDistribution}
				cx="50%"
				cy="50%"
				labelLine={false}
				label={({ name, value }) => `${name}: ${value}`}
				outerRadius={80}
				fill="#8884d8"
				dataKey="value"
			  >
				{riskDistribution.map((entry, index) => (
				  <Cell key={`cell-${index}`} fill={entry.fill} />
				))}
			  </Pie>
			  <Tooltip
				contentStyle={{
				  backgroundColor: '#1e293b',
				  border: 'none',
				  borderRadius: '0.5rem',
				  color: '#fff',
				}}
			  />
			</PieChart>
		  </ResponsiveContainer> : <p className="py-16 text-center text-sm text-slate-500">No model risk distribution recorded yet.</p>}
		  <div className="mt-4 space-y-2 text-sm">
			{riskDistribution.map((item, idx) => (
			  <div key={idx} className="flex items-center justify-between">
				<div className="flex items-center gap-2">
				  <div
					className="w-3 h-3 rounded-full"
					style={{ backgroundColor: item.fill }}
				  />
				  <span className="text-slate-700">{item.name}</span>
				</div>
				<span className="font-semibold text-slate-900">
				  {formatNumber(item.value)} ({formatPercent(riskTotal > 0 ? (item.value / riskTotal) * 100 : 0)})
				</span>
			  </div>
			))}
		  </div>
		</div>
	  </div>

	  {/* Data Quality Issues */}
	  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
		<h2 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2">
		  <AlertTriangle className="w-4 h-4 text-amber-600" />
		  Data Quality Issues & Resolution
		</h2>
		<div className="space-y-3">
		  {dataQualityIssues.length === 0 ? <p className="text-sm text-slate-600">No recorded model-run quality findings. Run the model to assess linked records.</p> : dataQualityIssues.map((issue, idx) => (
			<div
			  key={idx}
			  className={`rounded-lg border p-4 ${
				issue.severity === 'high'
				  ? 'bg-red-50 border-red-200'
				  : issue.severity === 'medium'
					? 'bg-amber-50 border-amber-200'
					: 'bg-blue-50 border-blue-200'
			  }`}
			>
			  <div className="flex items-start justify-between gap-3">
				<div className="flex-1">
				  <p
					className={`text-sm font-semibold ${
					  issue.severity === 'high'
						? 'text-red-900'
						: issue.severity === 'medium'
						  ? 'text-amber-900'
						  : 'text-blue-900'
					}`}
				  >
					{issue.category}
				  </p>
				  <p className="text-xs mt-1 text-slate-700">{issue.impact}</p>
				</div>
				<div className="text-right flex-shrink-0">
				  <p className="text-sm font-bold text-slate-900">{issue.count}</p>
				  <p
					className={`text-xs font-semibold uppercase tracking-wide ${
					  issue.severity === 'high'
						? 'text-red-600'
						: issue.severity === 'medium'
						  ? 'text-amber-600'
						  : 'text-blue-600'
					}`}
				  >
					{issue.severity}
				  </p>
				</div>
			  </div>
			</div>
		  ))}
		</div>
	  </div>

	  {/* Vehicle Brand Distribution */}
	  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
		<h2 className="text-sm font-semibold text-slate-900 mb-4">Vehicle Brand Distribution</h2>
		{vehicleDistribution.length > 0 ? <ResponsiveContainer width="100%" height={250}>
		  <BarChart data={vehicleDistribution}>
			<CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
			<XAxis dataKey="brand" tick={{ fontSize: 12 }} />
			<YAxis tick={{ fontSize: 12 }} />
			<Tooltip
			  contentStyle={{
				backgroundColor: '#1e293b',
				border: 'none',
				borderRadius: '0.5rem',
				color: '#fff',
			  }}
			/>
			<Bar dataKey="count" fill="#3b82f6" radius={[8, 8, 0, 0]} />
		  </BarChart>
		</ResponsiveContainer> : <p className="py-16 text-center text-sm text-slate-500">No vehicle records available.</p>}
		<div className="mt-4 text-xs text-slate-600">
		  <p>Counts are grouped by vehicle make from the current database.</p>
		</div>
	  </div>

	  <div className="rounded-xl border border-blue-200 bg-blue-50 p-5">
		<p className="text-sm font-semibold text-blue-900">Data provenance</p>
		<p className="mt-2 text-sm text-blue-800">
		  Production records: {formatNumber(dataStatus?.dataOriginCounts?.production || 0)}; synthetic demo records: {formatNumber(dataStatus?.dataOriginCounts?.synthetic || 0)}; unknown origin: {formatNumber(dataStatus?.dataOriginCounts?.unknown || 0)}.
		  Model metrics are only as trustworthy as their source labels and outcomes.
		</p>
	  </div>
	</div>
  );
}
