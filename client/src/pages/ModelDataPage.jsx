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
  LineChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import modelService from '../services/modelService';
import analyticsService from '../services/analyticsService';
import settingsService from '../services/settingsService';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { formatCurrency, formatDate, formatNumber, formatPercent } from '../utils/formatters';
import { useAuth } from '../hooks/useAuth';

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
  const { role } = useAuth();
  const canChangeModelSettings = role === 'admin';

  const [latest, setLatest] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [features, setFeatures] = useState([]);
  const [modelAnalytics, setModelAnalytics] = useState(null);
  const [dataStatus, setDataStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [riskThreshold, setRiskThreshold] = useState(70);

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
	  if (latestRes?.evaluationThreshold !== undefined) {
		setRiskThreshold(Number(latestRes.evaluationThreshold) * 100);
	  }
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
	  const run = await modelService.runModel(
		canChangeModelSettings
		  ? { riskThreshold: Number(riskThreshold) / 100 }
		  : {}
	  );
	  showSuccess(`Model evaluation completed: ${formatNumber(run.trainingRecords)} fit records and ${formatNumber(run.testRecords)} held-out records.`);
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
  const businessMetrics = latest?.businessMetrics || {};
  const thresholdMetrics = Array.isArray(latest?.thresholdMetrics)
    ? latest.thresholdMetrics
    : [];
  const selectedThresholdResult = thresholdMetrics.find(
    (item) => Math.round(Number(item.threshold) * 100) === riskThreshold
  );
  const thresholdBusinessMetrics =
    selectedThresholdResult ||
    (businessMetrics.threshold !== undefined &&
    Math.round(Number(businessMetrics.threshold) * 100) === riskThreshold
      ? businessMetrics
      : null);
  const calibrationMetrics = latest?.calibrationMetrics || {};
  const rawConfusion =
    thresholdBusinessMetrics?.confusionMatrix ||
    performance?.confusionMatrix ||
    metrics?.confusionMatrix ||
    latest?.confusionMatrix ||
    {};
  const confusion = {
	tp: Number(rawConfusion.tp ?? rawConfusion.truePositive ?? 0),
	fp: Number(rawConfusion.fp ?? rawConfusion.falsePositive ?? 0),
	fn: Number(rawConfusion.fn ?? rawConfusion.falseNegative ?? 0),
	tn: Number(rawConfusion.tn ?? rawConfusion.trueNegative ?? 0),
  };
  const thresholdChartData = thresholdMetrics.map((item) => ({
    threshold: Number(item.threshold) * 100,
    precision: Number(item.precision || 0) * 100,
    recall: Number(item.recall || 0) * 100,
    falsePositiveRate: Number(item.falsePositiveRate || 0) * 100,
  }));
  const reliabilityData = Array.isArray(calibrationMetrics.bins)
    ? calibrationMetrics.bins.map((bin) => ({
        predicted: Number(bin.meanPredicted || 0),
        observed: Number(bin.observedRate || 0),
        ideal: Number(bin.meanPredicted || 0),
        count: Number(bin.count || 0),
      }))
    : [];
  const productionRecordCount = Number(dataStatus?.dataOriginCounts?.production || 0);
  const syntheticRecordCount = Number(dataStatus?.dataOriginCounts?.synthetic || 0);
  const unknownRecordCount = Number(dataStatus?.dataOriginCounts?.unknown || 0);
  const pilotGates = [
    {
      area: 'DMS / CRM / appointment integration',
      status: 'Not connected',
      detail: 'Customer, repair-order, appointment, consent, and outcome events are not synchronized from dealership systems.',
    },
    {
      area: 'Training-data provenance',
      status: productionRecordCount > 0 ? 'Source needs verification' : 'No production-marked data',
      detail: `${formatNumber(productionRecordCount)} production-marked · ${formatNumber(syntheticRecordCount)} synthetic · ${formatNumber(unknownRecordCount)} unknown-origin customer records. A source flag alone does not verify data quality or permission.`,
    },
    {
      area: 'Future outcome validation',
      status: latest?.dataSource === 'production' ? 'Not validated' : latest ? 'Synthetic demonstration' : 'No model run',
      detail: latest?.evaluationNotes || 'The model derives mature outcomes from completed service orders and evaluates on a later chronological holdout. Real-world validation still requires dealership histories, verified event timestamps, and a validated service-due policy.',
    },
    {
      area: 'Messaging and consent operations',
      status: 'Not connected',
      detail: 'No WhatsApp, SMS, or email provider or external consent-management system is configured. The app records simulations only.',
    },
    {
      area: 'Causal campaign measurement',
      status: 'Not established',
      detail: 'Campaign launch now randomizes the treatment/holdout allocation, but outcomes remain simulated and attribution windows are not linked to verified event timestamps.',
    },
    {
      area: 'Production monitoring and review',
      status: 'Not implemented',
      detail: 'Drift monitoring, model-performance alerting, fairness review, and legal/privacy approval require a governed pilot.',
    },
  ];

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
		  <p className="font-semibold">Risk scoring is waiting for customer records.</p>
		  <p className="mt-1 text-sm">
			Ask your platform administrator to connect the dealership service data source. In an evaluation environment, an authorized user can load sample records from{' '}
			<Link to="/settings" className="font-semibold underline">Settings</Link>; sample records do not validate real-world model performance.
		  </p>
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
			<section className="rounded-xl border border-blue-200 bg-blue-50/60 p-6">
			  <h2 className="text-sm font-bold text-slate-900">Model decision contract</h2>
			  <div className="mt-4 grid gap-4 text-xs leading-5 sm:grid-cols-2 lg:grid-cols-3">
				<div>
				  <p className="font-semibold text-slate-800">Purpose</p>
				  <p className="text-slate-600">Estimate whether a customer will miss a dealership service visit by more than 90 days after an estimated due date, using their service history available at that date.</p>
				</div>
				<div>
				  <p className="font-semibold text-slate-800">Output</p>
				  <p className="text-slate-600">A defection-risk score and risk band used for operational triage; not a calibrated business probability.</p>
				</div>
				<div>
				  <p className="font-semibold text-slate-800">Intended use</p>
				  <p className="text-slate-600">Prioritize human-reviewed retention outreach and estimate probability-weighted revenue at risk.</p>
				</div>
				<div>
				  <p className="font-semibold text-slate-800">Not intended for</p>
				  <p className="text-slate-600">Automated messaging without approval, credit or insurance eligibility, employment decisions, pricing decisions, or guaranteed recovery predictions.</p>
				</div>
				<div>
				  <p className="font-semibold text-slate-800">Training outcome</p>
				  <p className="text-slate-600">{latest?.labelDefinition || 'A mature service-history cohort is required. Positive means no subsequent completed service from the anchor visit through 90 days after the estimated due date; negative means a completed service in that interval.'}</p>
				</div>
				<div>
				  <p className="font-semibold text-slate-800">Validation status</p>
				  <p className="text-slate-600">Evaluation uses a later chronological holdout, with one latest mature snapshot per customer. Due dates are estimated from prior service gaps (180 days when no prior gap exists). Synthetic or unverified records cannot establish real-world accuracy.</p>
				</div>
			  </div>
			</section>

			<div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
			  <h2 className="text-lg font-semibold text-slate-900 mb-2">Discrimination · later-period holdout</h2>
			  <p className="text-sm text-slate-600 mb-6">Metrics measure ranking and classification against observed service returns in the chronological holdout. They do not prove calibrated probabilities or real-world effectiveness.</p>
			  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-700">Training data source: {latest?.dataSource || 'No trained model'}</p>
			  <p className="mb-4 text-xs text-slate-600">{latest ? `${formatNumber(latest.trainingRecords)} fit records · ${formatNumber(latest.testRecords)} held-out records · ${latest.labelDefinition}` : 'A model run and sufficient labeled records are required before evaluation metrics can be shown.'}</p>

			  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
				{[
				  { label: 'ROC-AUC', value: latest ? Number(metrics.rocAuc ?? metrics.auc ?? 0).toFixed(3) : '—', highlight: true, help: 'Ranking ability on held-out records' },
				  { label: 'PR-AUC', value: latest && (latest.prAuc ?? metrics.prAuc) != null ? Number(latest.prAuc ?? metrics.prAuc).toFixed(3) : '—', help: 'Precision-recall area (average precision) on held-out records' },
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

			<div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
			  <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
				<div className="flex flex-wrap items-start justify-between gap-3">
				  <div>
					<h3 className="text-sm font-semibold text-slate-900">Threshold trade-off</h3>
					<p className="mt-1 text-xs text-slate-600">
					  Explore how the selected threshold changes classifications on the saved holdout.
					</p>
				  </div>
				  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
					Latest run: {businessMetrics.threshold !== undefined
					  ? formatPercent(Number(businessMetrics.threshold) * 100)
					  : 'not evaluated'}
				  </span>
				</div>
				{canChangeModelSettings ? (
				  <>
					<label htmlFor="risk-threshold" className="mt-5 block text-xs font-semibold text-slate-700">
					  High-risk threshold: {riskThreshold}%
					</label>
					<input
					  id="risk-threshold"
					  type="range"
					  min="50"
					  max="95"
					  step="1"
					  value={riskThreshold}
					  onChange={(event) => setRiskThreshold(Number(event.target.value))}
					  className="mt-2 w-full accent-blue-600"
					  aria-describedby="risk-threshold-help"
					/>
					<p id="risk-threshold-help" className="text-[11px] text-slate-500">
					  Admin-controlled evaluation threshold. It affects the next model run, not current customer scores.
					</p>
				  </>
				) : (
				  <p className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
					Current evaluation threshold: {riskThreshold}%. Only an Admin can change this setting.
				  </p>
				)}
				<div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
				  {[
					{
					  label: 'Flagged high risk',
					  value: selectedThresholdResult?.flaggedCount ??
						(thresholdBusinessMetrics?.confusionMatrix
						  ? Number(thresholdBusinessMetrics.confusionMatrix.truePositive || 0) +
							Number(thresholdBusinessMetrics.confusionMatrix.falsePositive || 0)
						  : undefined),
					},
					{
					  label: 'True positives captured',
					  value: selectedThresholdResult?.confusionMatrix?.truePositive ??
						thresholdBusinessMetrics?.confusionMatrix?.truePositive,
					},
					{
					  label: 'Missed positives',
					  value: selectedThresholdResult?.confusionMatrix?.falseNegative ??
						thresholdBusinessMetrics?.confusionMatrix?.falseNegative,
					},
					{
					  label: 'False positives',
					  value: selectedThresholdResult?.confusionMatrix?.falsePositive ??
						thresholdBusinessMetrics?.confusionMatrix?.falsePositive,
					},
					{ label: 'Precision', value: selectedThresholdResult?.precision ?? thresholdBusinessMetrics?.precision, ratio: true },
					{ label: 'Recall', value: selectedThresholdResult?.recall ?? thresholdBusinessMetrics?.recall, ratio: true },
					{
					  label: 'Revenue-at-risk coverage',
					  value: selectedThresholdResult?.capturedRevenueAtRisk ??
						thresholdBusinessMetrics?.revenueAtRiskCoverage,
					  ratio: true,
					},
					{
					  label: 'Revenue-at-risk exposure flagged',
					  value: selectedThresholdResult?.capturedRevenueAtRiskAmount,
					  currency: true,
					},
				  ].map((metric) => (
					<div key={metric.label} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
					  <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{metric.label}</p>
					  <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
						{metric.value === null || metric.value === undefined
						  ? '—'
						  : metric.ratio
							? formatMetricRatio(metric.value)
							: metric.currency
							  ? formatCurrency(metric.value)
							: formatNumber(metric.value)}
					  </p>
					</div>
				  ))}
				</div>
				{thresholdChartData.length > 0 ? (
				  <div className="mt-5 h-56" aria-label="Precision, recall, and false-positive rate by risk threshold">
					<ResponsiveContainer width="100%" height="100%">
					  <LineChart data={thresholdChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
						<CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
						<XAxis dataKey="threshold" tickFormatter={(value) => `${value}%`} stroke="#94a3b8" />
						<YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} stroke="#94a3b8" />
						<Tooltip formatter={(value) => `${Number(value).toFixed(1)}%`} labelFormatter={(value) => `Threshold: ${value}%`} />
						<Line type="monotone" dataKey="precision" name="Precision" stroke="#2563eb" dot={false} />
						<Line type="monotone" dataKey="recall" name="Recall" stroke="#16a34a" dot={false} />
						<Line type="monotone" dataKey="falsePositiveRate" name="False-positive rate" stroke="#dc2626" dot={false} />
					  </LineChart>
					</ResponsiveContainer>
				  </div>
				) : (
				  <p className="mt-4 rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-600">
					Threshold curve is not stored for this model run. Run the supervised model to evaluate the full holdout across thresholds.
				  </p>
				)}
				<p className="mt-3 text-[11px] text-amber-800">
				  Lower thresholds flag more customers and can increase false positives; higher thresholds reduce outreach volume but may miss positive labels. Status-proxy holdout results are not validated future churn or causal campaign effects.
				</p>
			  </section>

			  <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
				<h3 className="text-sm font-semibold text-slate-900">Calibration diagnostics</h3>
				<p className="mt-1 text-xs text-slate-600">
				  Calibration asks whether predicted probabilities match observed rates; it is distinct from discrimination/ranking.
				</p>
				<div className="mt-4 grid grid-cols-2 gap-3">
				  <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
					<p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Brier score</p>
					<p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
					  {calibrationMetrics.brierScore == null ? '—' : Number(calibrationMetrics.brierScore).toFixed(3)}
					</p>
					<p className="text-[10px] text-slate-500">Lower is better; not a guarantee of calibration.</p>
				  </div>
				  <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
					<p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Expected calibration error</p>
					<p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
					  {calibrationMetrics.expectedCalibrationError == null
						? '—'
						: formatMetricRatio(calibrationMetrics.expectedCalibrationError)}
					</p>
					<p className="text-[10px] text-slate-500">Average gap across populated score bins.</p>
				  </div>
				</div>
				<div className="mt-4">
				  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
					Reliability diagram · observed rate by predicted-score bin
				  </p>
				  {reliabilityData.length > 0 ? (
					<div className="mt-2 h-44">
					  <ResponsiveContainer width="100%" height="100%">
						<LineChart data={reliabilityData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
						  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
						  <XAxis
							type="number"
							dataKey="predicted"
							domain={[0, 1]}
							tickFormatter={(value) => `${Math.round(value * 100)}%`}
						  />
						  <YAxis domain={[0, 1]} tickFormatter={(value) => `${Math.round(value * 100)}%`} />
						  <Tooltip
							formatter={(value, name) => [`${(Number(value) * 100).toFixed(1)}%`, name]}
							labelFormatter={(value) => `Mean predicted: ${(Number(value) * 100).toFixed(1)}%`}
						  />
						  <Line type="linear" dataKey="ideal" name="Ideal calibration" stroke="#94a3b8" strokeDasharray="4 4" dot={false} />
						  <Line type="monotone" dataKey="observed" name="Observed missed-return rate" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />
						</LineChart>
					  </ResponsiveContainer>
					</div>
				  ) : (
					<p className="mt-2 text-xs text-slate-500">No populated score bins are available for this run.</p>
				  )}
				</div>
				<p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
				  Calibration chart is diagnostic only; no calibration method has been applied. The model uses a chronological holdout built from service-order history, but scores are not calibrated business probabilities and production accuracy is not established.
				</p>
			  </section>
			</div>

			<div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
			  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
				<h3 className="text-sm font-semibold text-slate-900 mb-4">
				  Confusion Matrix · {thresholdBusinessMetrics ? `${riskThreshold}% selected threshold` : '50% baseline threshold'}
				</h3>
				<div className="overflow-x-auto">
				  <table className="w-full border-collapse text-xs">
					<thead>
					  <tr>
						<th className="p-2 text-left text-slate-500 font-medium border border-gray-200 bg-gray-50">Status label \ Predicted</th>
						<th className="p-2 font-semibold text-slate-700 border border-gray-200 bg-gray-50">Missed return</th>
						<th className="p-2 font-semibold text-slate-700 border border-gray-200 bg-gray-50">Returned</th>
					  </tr>
					</thead>
					<tbody>
					  <tr>
						<td className="p-2 text-left font-semibold text-slate-700 bg-gray-50 border border-gray-200">Missed return</td>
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
						<td className="p-2 text-left font-semibold text-slate-700 bg-gray-50 border border-gray-200">Returned</td>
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
			  <section className="mt-8 border-t border-slate-200 pt-6">
				<h3 className="text-sm font-semibold text-slate-900">Production data contract</h3>
				<p className="mt-1 text-xs leading-5 text-slate-600">
				  These are integration requirements; the current application does not yet include live DMS, CRM, appointment, or messaging connectors.
				  Use stable customer, vehicle, appointment, and repair-order identifiers with event timestamps.
				</p>
				<div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
				  <table className="min-w-[700px] w-full text-left text-xs">
					<thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
					  <tr>
						<th className="px-3 py-2">Source</th>
						<th className="px-3 py-2">Required fields</th>
						<th className="px-3 py-2">Suggested refresh</th>
					  </tr>
					</thead>
					<tbody className="divide-y divide-slate-100">
					  {[
						['DMS / service orders', 'Stable customer and vehicle IDs; service date, status, mileage, labor/parts revenue, dealership', 'Daily batch or event feed'],
						['CRM / consent', 'Marketing consent with source and timestamp; channel preference; opt-out status; customer segment', 'Event-driven for consent changes'],
						['Appointment system', 'Appointment ID; created, scheduled, rescheduled, canceled, no-show and completed timestamps/statuses', 'Near real time'],
						['Communication platform', 'Intervention/campaign ID; channel; send/delivery/reply/opt-out events and timestamps', 'Event-driven'],
						['Dealer finance', 'Closed repair-order revenue, discount/incentive cost, and margin definitions', 'Daily reconciliation'],
					  ].map(([source, fields, cadence]) => (
						<tr key={source}>
						  <td className="px-3 py-2 font-semibold text-slate-800">{source}</td>
						  <td className="px-3 py-2 leading-5 text-slate-600">{fields}</td>
						  <td className="px-3 py-2 text-slate-600">{cadence}</td>
						</tr>
					  ))}
					</tbody>
				  </table>
				</div>
			  </section>
			</div>
		  </div>
		)}

		{/* SAFEGUARDS TAB */}
		{activeTab === 'safeguards' && (
		  <div className="space-y-5">
			<div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
			  <h2 className="text-lg font-semibold text-slate-900 mb-2">Responsible AI Safeguards</h2>
			  <p className="text-sm text-slate-600 mb-6">The workflow includes consent checks and human review. This page is not a fairness audit or compliance certification.</p>

			  <div className="space-y-4">
				{[
				  { title: 'Human-in-the-Loop Approval', detail: 'No customer message is dispatched without advisor or campaign manager review.' },
				  { title: 'Strict Consent & DND Enforcement', detail: 'Opt-out or no-consent customers are suppressed from recommendations and cannot be sent simulated outreach.' },
				  { title: 'No Protected Demographics', detail: 'The current scoring workflow does not intentionally use protected demographic attributes such as race, religion, or gender.' },
				  { title: 'Governance event log', detail: 'Model runs, approvals, suppressions, and simulated dispatches are logged. Unsaved local draft edits are not persisted to the audit trail.' },
				  { title: 'Risk-driver visibility', detail: 'Risk drivers are shown when available from the scoring response; production use requires validating feature provenance and explanation stability.' },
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
				  <p className="font-semibold text-amber-900">Data and validation status</p>
				  <p className="mt-2 text-sm text-amber-800">Sample records and generated outcomes can demonstrate the workflow, but do not validate real-world retention. Before operational use, connect dealer data, retrain and validate the model, and verify treatment/control outcomes.</p>
				</div>
			  </div>
			</div>

			<section className="rounded-xl border border-amber-200 bg-white p-6 shadow-sm">
			  <div className="flex flex-wrap items-start justify-between gap-3">
				<div>
				  <h2 className="text-lg font-semibold text-slate-900">Pilot readiness: current blockers</h2>
				  <p className="mt-1 text-xs leading-5 text-slate-600">
					Capability-based status from this application and current data counts; this is not a deployment certification.
				  </p>
				</div>
				<span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-800">
				  Not ready for live deployment
				</span>
			  </div>
			  <div className="mt-5 grid gap-3 md:grid-cols-2">
				{pilotGates.map((gate) => (
				  <article key={gate.area} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
					<div className="flex flex-wrap items-center justify-between gap-2">
					  <h3 className="text-sm font-semibold text-slate-900">{gate.area}</h3>
					  <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
						{gate.status}
					  </span>
					</div>
					<p className="mt-2 text-xs leading-5 text-slate-600">{gate.detail}</p>
				  </article>
				))}
			  </div>
			</section>
		  </div>
		)}
	  </div>
	</div>
  );
}
