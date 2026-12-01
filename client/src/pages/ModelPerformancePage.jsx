import React, { useCallback, useEffect, useState } from 'react';
import {
  Cpu,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Play,
  RefreshCw,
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
  ScatterChart,
  Scatter,
} from 'recharts';
import modelService from '../services/modelService';
import analyticsService from '../services/analyticsService';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatDate, formatNumber, formatPercent } from '../utils/formatters';

/**
 * ModelPerformancePage - Analyst dashboard for model accuracy & feature importance
 * Focus: How well does our risk model predict at-risk customers?
 */
export default function ModelPerformancePage() {
  const { showSuccess, showError } = useToast();

  const [latest, setLatest] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [features, setFeatures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);

  const loadModelPerformance = useCallback(async () => {
	setLoading(true);
	setError(null);
	try {
	  const [latestRes, perfRes, featRes] = await Promise.all([
		modelService.getLatest().catch(() => null),
		modelService.getPerformance().catch(() => null),
		modelService.getFeatureImportance().catch(() => []),
	  ]);

	  setLatest(latestRes);
	  setPerformance(perfRes || latestRes?.metrics || {});
	  const featList = Array.isArray(featRes)
		? featRes
		: featRes?.features || featRes?.featureImportance || [];
	  setFeatures(featList.slice(0, 10));
	} catch (err) {
	  setError(err?.response?.data?.message || err?.message || 'Failed to load model performance');
	} finally {
	  setLoading(false);
	}
  }, []);

  useEffect(() => {
	loadModelPerformance();
  }, [loadModelPerformance]);

  const handleRunModel = async () => {
	setRunning(true);
	try {
	  await modelService.runModel();
	  showSuccess('Risk model re-scored successfully. Check performance metrics below.');
	  await loadModelPerformance();
	} catch (err) {
	  showError(err?.response?.data?.message || err?.message || 'Failed to run model');
	} finally {
	  setRunning(false);
	}
  };

  if (loading && !latest) {
	return <LoadingSpinner message="Loading model performance metrics..." fullHeight />;
  }

  const metrics = performance?.metrics || performance || latest?.metrics || {};
  const rawConfusion = performance?.confusionMatrix || metrics?.confusionMatrix || latest?.confusionMatrix || {};
  const confusion = {
	tp: Number(rawConfusion.tp ?? rawConfusion.truePositive ?? 0),
	fp: Number(rawConfusion.fp ?? rawConfusion.falsePositive ?? 0),
	fn: Number(rawConfusion.fn ?? rawConfusion.falseNegative ?? 0),
	tn: Number(rawConfusion.tn ?? rawConfusion.trueNegative ?? 0),
  };
  const totalPredictions = confusion.tp + confusion.fp + confusion.fn + confusion.tn;
  const accuracy = Number(metrics.accuracy ?? (totalPredictions > 0 ? (confusion.tp + confusion.tn) / totalPredictions : 0));
  const precision = Number(metrics.precision ?? (confusion.tp + confusion.fp > 0 ? confusion.tp / (confusion.tp + confusion.fp) : 0));
  const recall = Number(metrics.recall ?? (confusion.tp + confusion.fn > 0 ? confusion.tp / (confusion.tp + confusion.fn) : 0));
  const f1 = Number(metrics.f1Score ?? (precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0));

  // Prepare feature importance chart data
  const chartFeatures = features
	.map((f) => ({
	  name: f.name || f.feature || 'Feature',
	  importance: Number(f.importance ?? f.weight ?? 0),
	  description: f.description || f.label || '',
	}))
	.sort((a, b) => b.importance - a.importance)
	.slice(0, 8);

  return (
	<div className="space-y-6">
	  {/* Header with Actions */}
	  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200 shadow-sm p-6">
		<div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
		  <div>
			<h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
			  <Cpu className="w-6 h-6 text-blue-600" />
			  Model Performance
			</h1>
			<p className="mt-2 text-sm text-slate-600">
			  Evaluate risk prediction accuracy, feature importance, and model reliability
			</p>
		  </div>
		  <div className="flex items-center gap-2">
			<button
			  type="button"
			  onClick={loadModelPerformance}
			  disabled={loading}
			  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-slate-700 bg-white border border-gray-300 hover:bg-gray-50 transition"
			>
			  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
			  <span>Refresh</span>
			</button>

			<button
			  type="button"
			  onClick={handleRunModel}
			  disabled={running}
			  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 transition shadow-sm"
			>
			  <Play className="w-4 h-4" />
			  <span>{running ? 'Running...' : 'Run Model'}</span>
			</button>
		  </div>
		</div>
	  </div>

	  {error && (
		<div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-3">
		  <div className="flex items-center gap-2 text-sm text-red-700">
			<AlertCircle className="w-5 h-5 flex-shrink-0" />
			<span>{error}</span>
		  </div>
		  <button
			type="button"
			onClick={loadModelPerformance}
			className="px-3 py-1 rounded-lg text-sm font-semibold bg-white border border-red-200 text-red-700 hover:bg-red-50"
		  >
			Retry
		  </button>
		</div>
	  )}

	  {/* Model Info */}
	  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
		<h2 className="text-sm font-semibold text-slate-900 mb-4">Risk Model Info</h2>
		<div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
		  <div>
			<p className="text-slate-500 text-xs mb-1">Model Version</p>
			<p className="font-semibold text-slate-900">{latest?.modelVersion || 'No model trained'}</p>
		  </div>
		  <div>
			<p className="text-slate-500 text-xs mb-1">Type</p>
			<p className="font-semibold text-slate-900">{latest?.modelType || '—'}</p>
		  </div>
		  <div>
			<p className="text-slate-500 text-xs mb-1">Last Updated</p>
			<p className="font-semibold text-slate-900">{latest?.runDate ? formatDate(latest.runDate, true) : '—'}</p>
		  </div>
		  <div>
			<p className="text-slate-500 text-xs mb-1">Features Used</p>
			<p className="font-semibold text-slate-900">{latest ? `${features.length} variables` : '—'}</p>
		  </div>
		  <div>
			<p className="text-slate-500 text-xs mb-1">Training Source</p>
			<p className="font-semibold capitalize text-slate-900">{latest?.dataSource || '—'}</p>
		  </div>
		</div>
		{latest && <p className="mt-4 text-xs text-slate-600">Fit: {formatNumber(latest.trainingRecords)} records · Holdout: {formatNumber(latest.testRecords)} records · {latest.labelDefinition}</p>}
	  </div>

	  {/* Accuracy Metrics Grid */}
	  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
		{[
		  {
			label: 'Accuracy',
			value: latest ? formatPercent(accuracy * 100) : '—',
			desc: 'Correct predictions',
			color: 'bg-blue-50',
			icon: '🎯',
		  },
		  {
			label: 'Precision',
			value: latest ? formatPercent(precision * 100) : '—',
			desc: 'When we predict "at-risk", how often correct?',
			color: 'bg-green-50',
			icon: '✓',
		  },
		  {
			label: 'Recall',
			value: latest ? formatPercent(recall * 100) : '—',
			desc: 'What % of truly at-risk we catch',
			color: 'bg-amber-50',
			icon: '🔍',
		  },
		  {
			label: 'F1 Score',
			value: latest ? formatPercent(f1 * 100) : '—',
			desc: 'Balance of precision & recall',
			color: 'bg-purple-50',
			icon: '⚖️',
		  },
		].map((metric, idx) => (
		  <div
			key={idx}
			className={`${metric.color} rounded-xl border border-gray-200 p-5 relative overflow-hidden`}
		  >
			<div className="absolute -top-2 -right-2 text-4xl opacity-20">{metric.icon}</div>
			<p className="text-xs text-slate-600 font-medium uppercase tracking-wide">{metric.label}</p>
			<p className="text-2xl font-bold text-slate-900 my-2">{metric.value}</p>
			<p className="text-xs text-slate-600">{metric.desc}</p>
		  </div>
		))}
	  </div>

	  {/* Confusion Matrix */}
	  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
		<div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
		  <h2 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2">
			<CheckCircle2 className="w-4 h-4 text-blue-600" />
			Confusion Matrix
		  </h2>
		  <div className="text-xs space-y-3">
			<div className="grid grid-cols-2 gap-3">
			  <div className="bg-green-50 border border-green-200 rounded-lg p-3">
				<p className="text-green-700 font-semibold">							{latest ? formatNumber(confusion.tp) : '—'}</p>
				<p className="text-green-600 text-[11px]">True Positives</p>
				<p className="text-[10px] text-green-600 mt-1">Predicted and labeled missed return</p>
			  </div>
			  <div className="bg-red-50 border border-red-200 rounded-lg p-3">
				<p className="text-red-700 font-semibold">							{latest ? formatNumber(confusion.fp) : '—'}</p>
				<p className="text-red-600 text-[11px]">False Positives</p>
				<p className="text-[10px] text-red-600 mt-1">Predicted missed return but customer returned</p>
			  </div>
			  <div className="bg-red-50 border border-red-200 rounded-lg p-3">
				<p className="text-red-700 font-semibold">							{latest ? formatNumber(confusion.fn) : '—'}</p>
				<p className="text-red-600 text-[11px]">False Negatives</p>
				<p className="text-[10px] text-red-600 mt-1">Missed return but predicted low risk</p>
			  </div>
			  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
				<p className="text-blue-700 font-semibold">							{latest ? formatNumber(confusion.tn) : '—'}</p>
				<p className="text-blue-600 text-[11px]">True Negatives</p>
				<p className="text-[10px] text-blue-600 mt-1">Predicted and labeled returned</p>
			  </div>
			</div>
		  </div>
		</div>

		{/* Model Interpretation */}
		<div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
		  <h2 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2">
			<AlertCircle className="w-4 h-4 text-amber-600" />
			What This Means
		  </h2>
		  <div className="space-y-3 text-sm text-slate-700">
			<div className="bg-green-50 border border-green-200 rounded-lg p-3">
			  <p className="font-semibold text-green-900 mb-1">Holdout precision ({latest ? formatPercent(precision * 100) : '—'})</p>
			  <p className="text-xs text-green-800">Share of predicted missed returns that matched observed service history in the holdout</p>
			</div>
			<div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
			  <p className="font-semibold text-amber-900 mb-1">🔍 Holdout recall ({latest ? formatPercent(recall * 100) : '—'})</p>
			  <p className="text-xs text-amber-800">Share of missed-return outcomes detected in the later-period holdout</p>
			</div>
			<div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
			  <p className="font-semibold text-blue-900 mb-1">💡 Recommendation</p>
			  <p className="text-xs text-blue-800">
				{latest?.dataSource === 'production'
				  ? 'Review these holdout results with dealership owners before any pilot; they do not prove intervention effectiveness.'
				  : 'Demo/synthetic metrics are not evidence of real-world performance. Use labeled dealership outcomes before a pilot.'}
			  </p>
			</div>
		  </div>
		</div>
	  </div>

	  {/* Feature Importance */}
	  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
		<h2 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2">
		  <TrendingUp className="w-4 h-4 text-blue-600" />
		  Top Features Driving Risk Predictions
		</h2>
		<p className="text-xs text-slate-600 mb-5">
		  These factors have the most influence on our risk scoring. Higher weight = more important.
		</p>

		{chartFeatures.length > 0 ? (
		  <>
			<ResponsiveContainer width="100%" height={300}>
			  <BarChart data={chartFeatures}>
				<CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
				<XAxis
				  dataKey="name"
				  tick={{ fontSize: 12 }}
				  angle={-45}
				  textAnchor="end"
				  height={80}
				/>
				<YAxis tick={{ fontSize: 12 }} />
				<Tooltip
				  contentStyle={{
					backgroundColor: '#1e293b',
					border: 'none',
					borderRadius: '0.5rem',
					color: '#fff',
				  }}
				  formatter={(value) => Number(value).toFixed(3)}
				/>
				<Bar dataKey="importance" fill="#3b82f6" radius={[8, 8, 0, 0]}>
				  {chartFeatures.map((entry, index) => (
					<Cell
					  key={`cell-${index}`}
					  fill={['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'][index % 5]}
					/>
				  ))}
				</Bar>
			  </BarChart>
			</ResponsiveContainer>

			{/* Feature Descriptions */}
			<div className="mt-6 space-y-2">
			  {chartFeatures.map((feature, idx) => (
				<div key={idx} className="flex items-start gap-3 text-sm">
				  <div className="mt-0.5 w-2 h-2 rounded-full bg-blue-600 flex-shrink-0" />
				  <div className="flex-1">
					<p className="font-semibold text-slate-900">{feature.name}</p>
					<p className="text-xs text-slate-600">{feature.description}</p>
				  </div>
				  <p className="font-mono text-xs font-semibold text-slate-500">
					{Number(feature.importance).toFixed(3)}
				  </p>
				</div>
			  ))}
			</div>
		  </>
		) : (
		  <div className="text-center py-8 text-slate-500">
			<p>Feature importance data not available</p>
		  </div>
		)}
	  </div>

	  {/* Info Box */}
	  <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
		<p className="text-sm font-semibold text-blue-900 mb-2">📊 Technical Note</p>
		<p className="text-xs text-blue-800">
		  This is an L2-regularized logistic-regression model fitted by gradient descent. It predicts whether a customer has no completed return from an anchor visit through 90 days after an estimated due date; evaluation uses a later chronological holdout. Due dates use observed prior service gaps or a 180-day fallback. Data source: {latest?.dataSource || 'none'}. Synthetic or unverified records do not demonstrate real-world accuracy; a validated dealership pilot is still required.
		</p>
	  </div>
	</div>
  );
}
