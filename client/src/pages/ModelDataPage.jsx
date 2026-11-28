import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  Database,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Play,
  RefreshCw,
  AlertCircle,
  FileText,
  TrendingUp,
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
} from 'recharts';
import modelService from '../services/modelService';
import analyticsService from '../services/analyticsService';
import settingsService from '../services/settingsService';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { formatDate, formatNumber, formatPercent } from '../utils/formatters';

function formatMetricRatio(val) {
  const num = Number(val || 0);
  if (num > 1) return `${num.toFixed(1)}%`;
  return formatPercent(num * 100);
}

/**
 * ModelDataPage - Combined Model & Data Transparency with Tabs
 * Tabs: Dataset Overview | Model Performance | Data Quality | Safeguards
 */
export default function ModelDataPage() {
  const { showSuccess, showError } = useToast();

  const [latest, setLatest] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [features, setFeatures] = useState([]);
  const [modelAnalytics, setModelAnalytics] = useState(null);
  const [dataStatus, setDataStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

  const loadModelTransparency = useCallback(async () => {
	setLoading(true);
	setError(null);
	try {
	  const [latestRes, perfRes, featRes, analyticsRes, statusRes] = await Promise.all([
		modelService.getLatest().catch(() => null),
		modelService.getPerformance().catch(() => null),
		modelService.getFeatureImportance().catch(() => []),
		analyticsService.getModel().catch(() => null),
		settingsService.getStatus(),
	  ]);

	  setLatest(latestRes);
	  setPerformance(perfRes || latestRes?.metrics || analyticsRes?.performance || {});
	  const featList = Array.isArray(featRes)
		? featRes
		: featRes?.features || featRes?.featureImportance || analyticsRes?.featureImportance || [];
	  setFeatures(featList.slice(0, 10));
	  setModelAnalytics(analyticsRes || {});
	  setDataStatus(statusRes || null);
	} catch (err) {
	  setError(err?.response?.data?.message || err?.message || 'Failed to load model transparency data');
	} finally {
	  setLoading(false);
	}
  }, []);

  useEffect(() => {
	loadModelTransparency();
  }, [loadModelTransparency]);

  const handleRunModel = async () => {
	setRunning(true);
	try {
	  const run = await modelService.runModel();
	  showSuccess(`Trained on ${formatNumber(run.trainingRecords)} records and scored ${formatNumber(run.testRecords)} held-out records.`);
	  await loadModelTransparency();
	} catch (err) {
	  showError(err?.response?.data?.message || err?.message || 'Failed to run model');
	} finally {
	  setRunning(false);
	}
  };

  if (loading && !latest && !modelAnalytics) {
	return <LoadingSpinner message="Loading model diagnostics and data quality checks..." fullHeight />;
  }

  const datasetOverview = dataStatus?.collections || {};
  const metrics = performance?.metrics || performance || latest?.metrics || {};
  const rawConfusion = performance?.confusionMatrix || metrics?.confusionMatrix || latest?.confusionMatrix || {};
  const confusion = {
	tp: Number(rawConfusion.tp ?? rawConfusion.truePositive ?? 0),
	fp: Number(rawConfusion.fp ?? rawConfusion.falsePositive ?? 0),
	fn: Number(rawConfusion.fn ?? rawConfusion.falseNegative ?? 0),
	tn: Number(rawConfusion.tn ?? rawConfusion.trueNegative ?? 0),
  };

  const riskDistRaw = latest?.riskDistribution || modelAnalytics?.latest?.riskDistribution || performance?.riskDistribution || [];
  const riskDistData = Array.isArray(riskDistRaw)
	? riskDistRaw.map((item) => ({
		band: item.band || item.label || item.name,
		count: Number(item.count ?? item.value ?? 0),
	  }))
	: [
		{ band: 'Low', count: Number(riskDistRaw.low ?? riskDistRaw.Low ?? 0) },
		{ band: 'Medium', count: Number(riskDistRaw.medium ?? riskDistRaw.Medium ?? 0) },
		{ band: 'High', count: Number(riskDistRaw.high ?? riskDistRaw.High ?? 0) },
	  ];

  const tabButtons = [
	{ id: 'overview', label: 'Dataset Overview', icon: Database },
	{ id: 'performance', label: 'Model Performance', icon: Cpu },
	{ id: 'quality', label: 'Data Quality', icon: AlertTriangle },
	{ id: 'safeguards', label: 'Safeguards', icon: ShieldCheck },
  ];

  return (
	<div className="space-y-6">
	  {/* Header */}
	  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
		<div>
		  <h1 className="text-2xl font-bold text-slate-900">Model & Data Transparency</h1>
		  <p className="mt-2 text-sm text-slate-600">
			Inspect live database coverage, the fitted model, labeled-data evaluation, and responsible-use safeguards.
		  </p>
		</div>

		<div className="flex items-center gap-2.5">
		  <button
			type="button"
			onClick={loadModelTransparency}
			disabled={loading}
			className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-slate-700 bg-white border border-gray-300 hover:bg-gray-50 transition"
		  >
			<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
			<span>Refresh</span>
		  </button>

		  <button
			type="button"
			onClick={handleRunModel}
			disabled={running || (dataStatus !== null && Number(datasetOverview.customers || 0) === 0)}
			className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#3b82f6] hover:bg-blue-700 disabled:opacity-60 transition shadow-sm"
		  >
			<Play className="w-4 h-4" />
			<span>{running ? 'Running Model...' : 'Run Risk Model'}</span>
		  </button>
		</div>
	  </div>

	  {dataStatus && Number(datasetOverview.customers || 0) === 0 && (
		<div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
		  No customer records are loaded, so the model cannot train. To try the demo pipeline, go to{' '}
		  <Link to="/settings" className="font-semibold underline">Settings</Link> and choose <strong>Regenerate Data</strong>. That creates synthetic example records only; it does not provide real-world validation.
		</div>
	  )}

	  {error && (
		<div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-3">
		  <div className="flex items-center gap-2 text-sm text-red-700">
			<AlertCircle className="w-4 h-4 shrink-0" />
			<span>{error}</span>
		  </div>
		  <button
			type="button"
			onClick={loadModelTransparency}
			className="px-3 py-1 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-700 hover:bg-red-50"
		  >
			Retry
		  </button>
		</div>
	  )}

	  {/* Tab Navigation */}
	  <div className="border-b border-gray-200 bg-white">
		<div className="flex gap-1 overflow-x-auto px-6">
		  {tabButtons.map(({ id, label, icon: Icon }) => (
			<button
			  key={id}
			  onClick={() => setActiveTab(id)}
			  className={`py-4 px-4 border-b-2 font-medium text-sm whitespace-nowrap transition-colors flex items-center gap-2 ${
				activeTab === id
				  ? 'border-[#3b82f6] text-[#3b82f6]'
				  : 'border-transparent text-slate-600 hover:text-slate-900'
			  }`}
			>
			  <Icon className="w-4 h-4" />
			  {label}
			</button>
		  ))}
		</div>
	  </div>

	  {/* Tab Content */}
	  <div>
		{/* OVERVIEW TAB */}
		{activeTab === 'overview' && (
		  <div className="space-y-5">
			<div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
			  <h2 className="text-lg font-semibold text-slate-900 mb-6">Dataset Coverage</h2>
			  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
				{[
				  { label: 'Customers', val: dataStatus ? formatNumber(datasetOverview.customers) : '—' },
				  { label: 'Vehicles', val: dataStatus ? formatNumber(datasetOverview.vehicles) : '—' },
				  { label: 'Service Orders', val: dataStatus ? formatNumber(datasetOverview.serviceOrders) : '—' },
				  { label: 'Appointments', val: dataStatus ? formatNumber(datasetOverview.appointments) : '—' },
				  { label: 'Campaigns', val: dataStatus ? formatNumber(datasetOverview.campaigns) : '—' },
				  { label: 'Dealerships', val: dataStatus ? formatNumber(datasetOverview.dealerships) : '—' },
				].map((item) => (
				  <div key={item.label} className="rounded-lg bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 p-4">
					<p className="text-xs font-medium text-slate-600 uppercase tracking-wide">{item.label}</p>
					<p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{item.val}</p>
				  </div>
				))}
			  </div>
			  <p className="mt-4 text-xs text-slate-600">
				Data origin — production: {formatNumber(dataStatus?.dataOriginCounts?.production || 0)}, synthetic: {formatNumber(dataStatus?.dataOriginCounts?.synthetic || 0)}, unknown: {formatNumber(dataStatus?.dataOriginCounts?.unknown || 0)}. Labeled status records — production: {formatNumber(dataStatus?.labeledCustomerCounts?.production || 0)}, synthetic: {formatNumber(dataStatus?.labeledCustomerCounts?.synthetic || 0)}.
			  </p>
			</div>

			<div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
			  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
				<h3 className="text-sm font-semibold text-slate-900 mb-4">Data Timeline</h3>
				<div className="space-y-3">
				  <div>
					<p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Coverage Period</p>
					<p className="mt-2 text-base font-semibold text-slate-900">
					  {dataStatus?.latestModelRun?.runDate ? `Model data refreshed ${formatDate(dataStatus.latestModelRun.runDate)}` : 'No model run recorded yet'}
					</p>
				  </div>
				  <div className="border-t border-gray-100 pt-3">
					<p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Last Updated</p>
					<p className="mt-2 text-sm text-slate-700">{latest?.runDate ? formatDate(latest.runDate, true) : 'No model run recorded'}</p>
				  </div>
				</div>
			  </div>

			  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
				<h3 className="text-sm font-semibold text-slate-900 mb-4">Risk Band Distribution</h3>
				{riskDistData.some((item) => item.count > 0) ? (
				  <ResponsiveContainer width="100%" height={200}>
					<BarChart data={riskDistData}>
					  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
					  <XAxis dataKey="band" stroke="#94a3b8" style={{ fontSize: '12px' }} />
					  <YAxis stroke="#94a3b8" style={{ fontSize: '12px' }} />
					  <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '6px' }} labelStyle={{ color: '#fff' }} />
					  <Bar dataKey="count" fill="#3b82f6" radius={[8, 8, 0, 0]} />
					</BarChart>
				  </ResponsiveContainer>
				) : (
				  <EmptyState message="No risk distribution data available" />
				)}
			  </div>
			</div>
		  </div>
		)}

		{/* PERFORMANCE TAB */}
		{activeTab === 'performance' && (
		  <div className="space-y-5">
			<div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
			  <h2 className="text-lg font-semibold text-slate-900 mb-2">Held-Out Evaluation Metrics</h2>
			  <p className="text-sm text-slate-600 mb-6">Model predictions on customer records excluded from fitting. Labels are Dormant/Churned versus Active/Recovered customer status; this is a status proxy, not a future retention outcome.</p>
			  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-700">Training data source: {latest?.dataSource || 'No trained model'}</p>
			  <p className="mb-4 text-xs text-slate-600">{latest ? `${formatNumber(latest.trainingRecords)} fit records · ${formatNumber(latest.testRecords)} held-out records · ${latest.labelDefinition}` : 'A model run and sufficient labeled records are required before evaluation metrics can be shown.'}</p>

			  <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
				{[
				  { label: 'ROC-AUC', value: latest ? Number(metrics.rocAuc ?? metrics.auc ?? 0).toFixed(3) : '—', highlight: true, help: 'Ranking ability on held-out records' },
				  { label: 'Precision', value: latest ? formatMetricRatio(metrics.precision) : '—', help: 'Positive prediction accuracy on held-out records' },
				  { label: 'Recall', value: latest ? formatMetricRatio(metrics.recall) : '—', help: 'Positive labels detected in the holdout' },
				  { label: 'F1 Score', value: latest ? formatMetricRatio(metrics.f1 ?? metrics.f1Score) : '—', help: 'Balanced holdout metric' },
				  { label: 'Accuracy', value: latest ? formatMetricRatio(metrics.accuracy) : '—', help: 'Overall holdout correctness' },
				].map((m) => (
				  <div key={m.label} className={`rounded-xl border p-4 ${m.highlight ? 'bg-blue-50/70 border-blue-200' : 'bg-gray-50 border-gray-200'}`} title={m.help}>
					<p className={`text-[11px] font-medium uppercase tracking-wide ${m.highlight ? 'text-blue-600' : 'text-slate-500'}`}>{m.label}</p>
					<p className={`mt-2 text-2xl font-bold tabular-nums ${m.highlight ? 'text-[#3b82f6]' : 'text-slate-900'}`}>{m.value}</p>
				  </div>
				))}
			  </div>
			</div>

			<div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
			  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
				<h3 className="text-sm font-semibold text-slate-900 mb-4">Confusion Matrix</h3>
				<div className="overflow-x-auto">
				  <table className="w-full border-collapse text-xs">
					<thead>
					  <tr>
						<th className="p-2 text-left text-slate-500 font-medium border border-gray-200 bg-gray-50">Status label \ Predicted</th>
						<th className="p-2 font-semibold text-slate-700 border border-gray-200 bg-gray-50">Dormant/Churned</th>
						<th className="p-2 font-semibold text-slate-700 border border-gray-200 bg-gray-50">Active/Recovered</th>
					  </tr>
					</thead>
					<tbody>
					  <tr>
						<td className="p-2 text-left font-semibold text-slate-700 bg-gray-50 border border-gray-200">Dormant/Churned</td>
						<td className="p-3 border border-gray-200 bg-green-50/70 text-center">
						  <span className="block text-lg font-bold text-green-700 tabular-nums">{formatNumber(confusion.tp ?? confusion.truePositive ?? 0)}</span>
						  <span className="text-[10px] text-green-800">TP</span>
						</td>
						<td className="p-3 border border-gray-200 bg-red-50/50 text-center">
						  <span className="block text-lg font-bold text-red-700 tabular-nums">{formatNumber(confusion.fn ?? confusion.falseNegative ?? 0)}</span>
						  <span className="text-[10px] text-red-800">FN</span>
						</td>
					  </tr>
					  <tr>
						<td className="p-2 text-left font-semibold text-slate-700 bg-gray-50 border border-gray-200">Active/Recovered</td>
						<td className="p-3 border border-gray-200 bg-amber-50/50 text-center">
						  <span className="block text-lg font-bold text-amber-700 tabular-nums">{formatNumber(confusion.fp ?? confusion.falsePositive ?? 0)}</span>
						  <span className="text-[10px] text-amber-800">FP</span>
						</td>
						<td className="p-3 border border-gray-200 bg-teal-50/50 text-center">
						  <span className="block text-lg font-bold text-teal-700 tabular-nums">{formatNumber(confusion.tn ?? confusion.trueNegative ?? 0)}</span>
						  <span className="text-[10px] text-teal-800">TN</span>
						</td>
					  </tr>
					</tbody>
				  </table>
				</div>
			  </div>

			  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
				<h3 className="text-sm font-semibold text-slate-900 mb-4">Top Risk Drivers</h3>
				<div className="space-y-3">
				  {features.slice(0, 8).map((f, idx) => {
					const name = f.name || f.feature || `Feature ${idx + 1}`;
					const importance = Number(f.importance ?? f.weight ?? 0);
					const width = Math.max(importance * 100, 5);
					return (
					  <div key={name}>
						<div className="flex items-center justify-between mb-1">
						  <span className="text-xs font-medium text-slate-700">{name}</span>
						  <span className="text-xs font-semibold text-slate-600">{(importance * 100).toFixed(1)}%</span>
						</div>
						<div className="h-2 bg-gray-200 rounded-full overflow-hidden">
						  <div className="h-full bg-[#3b82f6] rounded-full transition-all" style={{ width: `${width}%` }} />
						</div>
					  </div>
					);
				  })}
				</div>
			  </div>
			</div>
		  </div>
		)}

		{/* QUALITY TAB */}
		{activeTab === 'quality' && (
		  <div className="space-y-5">
			<div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
			  <h2 className="text-lg font-semibold text-slate-900 mb-2">Data Quality Assessment</h2>
			  <p className="text-sm text-slate-600 mb-6">Completeness is calculated from required fields in the current database; it is not a model-accuracy score.</p>
			  <div className="space-y-4">
				{(dataStatus?.qualityMetrics || []).map((metric) => (
				  <div key={metric.name}>
					<div className="mb-1 flex items-center justify-between">
					  <span className="text-sm font-medium text-slate-800">{metric.name}</span>
					  <span className="text-sm font-semibold text-slate-700">
						{metric.percentage === null ? 'No records' : `${metric.percentage}% (${formatNumber(metric.complete)}/${formatNumber(metric.total)})`}
					  </span>
					</div>
					<div className="h-2 overflow-hidden rounded bg-slate-100">
					  <div className="h-full rounded bg-blue-600" style={{ width: `${metric.percentage ?? 0}%` }} />
					</div>
				  </div>
				))}
			  </div>
			  <h3 className="mt-8 mb-4 text-sm font-semibold text-slate-900">Observed data quality flags</h3>
			  <div className="space-y-3">
				{(latest?.dataQualityIssues || []).length === 0 ? (
				  <p className="text-sm text-slate-600">No model-run quality findings are available. Run the model to inspect linked records.</p>
				) : latest.dataQualityIssues.map((issue, idx) => (
				  <div key={`${issue.type}-${idx}`} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
					<div className="flex items-start justify-between gap-3">
					  <p className="text-sm text-slate-700">{issue.message}</p>
					  <span className="shrink-0 text-sm font-semibold text-slate-900">{formatNumber(issue.count)}</span>
					</div>
				  </div>
				))}
			  </div>
			</div>
		  </div>
		)}

		{/* SAFEGUARDS TAB */}
		{activeTab === 'safeguards' && (
		  <div className="space-y-5">
			<div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
			  <h2 className="text-lg font-semibold text-slate-900 mb-2">Responsible AI Safeguards</h2>
			  <p className="text-sm text-slate-600 mb-6">Mandatory controls ensure ethical, explainable, and audit-ready customer engagement.</p>

			  <div className="space-y-4">
				{[
				  { title: 'Human-in-the-Loop Approval', detail: 'No customer message is dispatched without advisor or campaign manager review.' },
				  { title: 'Strict Consent & DND Enforcement', detail: 'Opt-out or no-consent customers are suppressed from recommendations and cannot be sent simulated outreach.' },
				  { title: 'No Protected Demographics', detail: 'The prototype does not intentionally use protected demographic attributes such as race, religion, or gender.' },
				  { title: 'Full Governance Audit Log', detail: 'Every model execution, draft edit, approval, suppression, and simulated dispatch is timestamped.' },
				  { title: 'Explainability Required', detail: 'Every customer score shows top risk drivers. Analysts and managers can understand why each score was assigned.' },
				].map((sg, idx) => (
				  <div key={idx} className="rounded-lg border border-blue-200 bg-blue-50/50 p-5">
					<div className="flex items-start gap-3">
					  <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
					  <div className="flex-1">
						<p className="font-semibold text-slate-900">{sg.title}</p>
						<p className="mt-2 text-sm text-slate-700">{sg.detail}</p>
					  </div>
					</div>
				  </div>
				))}
			  </div>
			</div>

			<div className="bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-200 rounded-xl p-6">
			  <div className="flex gap-3">
				<AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
				<div>
				  <p className="font-semibold text-amber-900">Prototype Disclosure</p>
				  <p className="mt-2 text-sm text-amber-800">This prototype demonstrates ServiceGuard's concept using synthetic data and simulated outcomes. Real-world use requires dealer-provided historical data, model retraining, and treatment/control validation.</p>
				</div>
			  </div>
			</div>
		  </div>
		)}
	  </div>
	</div>
  );
}
