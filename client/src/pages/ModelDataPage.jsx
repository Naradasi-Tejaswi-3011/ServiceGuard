import React, { useCallback, useEffect, useState } from 'react';
import {
  Cpu,
  Database,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  Play,
  RefreshCw,
  AlertCircle,
  FileText,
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
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { formatDate, formatNumber, formatPercent } from '../utils/formatters';

function formatMetricRatio(val) {
  const num = Number(val || 0);
  if (num > 1) return `${num.toFixed(1)}%`;
  return formatPercent(num * 100);
}

export default function ModelDataPage() {
  const { showSuccess, showError } = useToast();

  const [latest, setLatest] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [features, setFeatures] = useState([]);
  const [modelAnalytics, setModelAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);

  const loadModelTransparency = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [latestRes, perfRes, featRes, analyticsRes] = await Promise.all([
        modelService.getLatest().catch(() => null),
        modelService.getPerformance().catch(() => null),
        modelService.getFeatureImportance().catch(() => []),
        analyticsService.getModel().catch(() => null),
      ]);

      setLatest(latestRes);
      setPerformance(perfRes || latestRes?.metrics || analyticsRes?.performance || {});
      const featList = Array.isArray(featRes)
        ? featRes
        : featRes?.features || featRes?.featureImportance || analyticsRes?.featureImportance || [];
      setFeatures(featList.slice(0, 10));
      setModelAnalytics(analyticsRes || {});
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
      await modelService.runModel();
      showSuccess('Risk model re-scored successfully across all active vehicles.');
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

  const datasetOverview =
    modelAnalytics?.datasetOverview || latest?.datasetOverview || latest?.dataset || {};
  const metrics = performance?.metrics || performance || latest?.metrics || {};
  const confusion =
    performance?.confusionMatrix ||
    metrics?.confusionMatrix ||
    modelAnalytics?.confusionMatrix || {
      tp: 0,
      fp: 0,
      fn: 0,
      tn: 0,
    };

  const riskDistRaw =
    modelAnalytics?.riskDistribution ||
    latest?.riskDistribution ||
    performance?.riskDistribution ||
    [];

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

  const qualityChecks =
    modelAnalytics?.dataQualityChecks ||
    latest?.dataQualityChecks ||
    performance?.dataQualityChecks ||
    [];

  const assumptions =
    modelAnalytics?.assumptions || [
      'Defection risk uses fixed, authored feature weights and thresholds; this prototype does not train or retrain a model on dealership data.',
      'Displayed performance metrics compare scores with proxy labels derived from synthetic customer status, service history, and appointments—not independently observed ground truth.',
      'Revenue at Risk is forecast annual service revenue × defection probability: a probability-weighted estimate, not confirmed loss.',
      'Offer uplift and costs are assumptions. Outreach and recovery outcomes are simulated; no external messaging or dealer systems are connected.',
    ];

  const safeguards = [
    {
      title: 'Human-in-the-Loop Approval',
      detail: 'No customer message is dispatched without advisor or campaign manager review.',
    },
    {
      title: 'Strict Consent & DND Enforcement',
      detail: 'Opt-out or no-consent customers are suppressed from recommendations and cannot be sent simulated outreach.',
    },
    {
      title: 'No Protected Demographics',
      detail: 'The prototype does not intentionally use protected demographic attributes such as race, religion, or gender.',
    },
    {
      title: 'Full Governance Audit Log',
      detail: 'Every model execution, draft edit, approval, suppression, and simulated dispatch is timestamped.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Model & Data Transparency</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Inspect synthetic dataset coverage, fixed-weight risk scoring, proxy-label demonstration
            metrics, and responsible-use safeguards.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadModelTransparency}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-gray-300 hover:bg-gray-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleRunModel}
            disabled={running}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#3b82f6] hover:bg-blue-700 disabled:opacity-60 shadow-sm"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{running ? 'Running Model...' : 'Run Risk Model'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadModelTransparency}
            className="px-3 py-1 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* 1. Dataset Overview */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex items-center gap-2 mb-4">
          <Database className="w-4 h-4 text-[#3b82f6]" />
          <h2 className="text-sm font-semibold text-slate-900">Dataset Overview</h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          {[
            {
              label: 'Customers',
              val: formatNumber(datasetOverview.customers ?? datasetOverview.customerCount ?? 0),
            },
            {
              label: 'Vehicles',
              val: formatNumber(datasetOverview.vehicles ?? datasetOverview.vehicleCount ?? 0),
            },
            {
              label: 'Service Orders',
              val: formatNumber(
                datasetOverview.serviceOrders ?? datasetOverview.serviceOrderCount ?? 0
              ),
            },
            {
              label: 'Appointments',
              val: formatNumber(
                datasetOverview.appointments ?? datasetOverview.appointmentCount ?? 0
              ),
            },
            {
              label: 'Date Coverage',
              val:
                datasetOverview.dateRange ||
                (datasetOverview.startDate && datasetOverview.endDate
                  ? `${formatDate(datasetOverview.startDate)} – ${formatDate(datasetOverview.endDate)}`
                  : 'Last 24 Months'),
            },
            {
              label: 'Dealerships',
              val: Array.isArray(datasetOverview.dealerships)
                ? `${datasetOverview.dealerships.length} Stores`
                : formatNumber(datasetOverview.dealershipCount ?? 3),
            },
          ].map((item) => (
            <div key={item.label} className="rounded-lg bg-gray-50 border border-gray-200 p-3">
              <p className="text-slate-500 text-[11px]">{item.label}</p>
              <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">{item.val}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 2 & 3. Model Performance Card + Confusion Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#3b82f6]" />
              <h2 className="text-sm font-semibold text-slate-900">
                Demonstration Metrics (Proxy Labels)
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              Last Run: {formatDate(latest?.runAt || latest?.createdAt, true)}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              {
                label: 'ROC-AUC',
                value: Number(metrics.rocAuc ?? metrics.auc ?? 0).toFixed(2),
                highlight: true,
              },
              { label: 'Precision', value: formatMetricRatio(metrics.precision) },
              { label: 'Recall', value: formatMetricRatio(metrics.recall) },
              { label: 'F1 Score', value: formatMetricRatio(metrics.f1 ?? metrics.f1Score) },
              { label: 'Accuracy', value: formatMetricRatio(metrics.accuracy) },
            ].map((m) => (
              <div
                key={m.label}
                className={`rounded-xl border p-3 ${
                  m.highlight
                    ? 'bg-blue-50/70 border-blue-200'
                    : 'bg-gray-50 border-gray-200'
                }`}
              >
                <p className="text-[11px] font-medium text-slate-500">{m.label}</p>
                <p
                  className={`mt-1 text-lg font-bold tabular-nums ${
                    m.highlight ? 'text-[#3b82f6]' : 'text-slate-900'
                  }`}
                >
                  {m.value}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Confusion Matrix */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-1">Confusion Matrix vs. Proxy Labels</h2>
          <p className="text-xs text-slate-500 mb-3">
            Risk scores compared with heuristic labels derived from synthetic records—not verified customer outcomes.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs text-center">
              <thead>
                <tr>
                  <th className="p-2 text-left text-slate-400 font-medium">Proxy Label \ Predicted</th>
                  <th className="p-2 bg-gray-50 border border-gray-200 font-semibold text-slate-700">
                    Predicted Defected
                  </th>
                  <th className="p-2 bg-gray-50 border border-gray-200 font-semibold text-slate-700">
                    Predicted Retained
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="p-2.5 text-left font-semibold text-slate-700 bg-gray-50 border border-gray-200">
                    Proxy Defected
                  </td>
                  <td className="p-3 border border-gray-200 bg-green-50/70">
                    <span className="block text-base font-bold text-green-700 tabular-nums">
                      {formatNumber(confusion.tp ?? confusion.truePositive ?? 0)}
                    </span>
                    <span className="text-[10px] font-medium text-green-800">True Positive</span>
                  </td>
                  <td className="p-3 border border-gray-200 bg-red-50/50">
                    <span className="block text-base font-bold text-red-600 tabular-nums">
                      {formatNumber(confusion.fn ?? confusion.falseNegative ?? 0)}
                    </span>
                    <span className="text-[10px] font-medium text-red-700">False Negative</span>
                  </td>
                </tr>
                <tr>
                  <td className="p-2.5 text-left font-semibold text-slate-700 bg-gray-50 border border-gray-200">
                    Proxy Retained
                  </td>
                  <td className="p-3 border border-gray-200 bg-amber-50/50">
                    <span className="block text-base font-bold text-amber-700 tabular-nums">
                      {formatNumber(confusion.fp ?? confusion.falsePositive ?? 0)}
                    </span>
                    <span className="text-[10px] font-medium text-amber-800">False Positive</span>
                  </td>
                  <td className="p-3 border border-gray-200 bg-green-50/70">
                    <span className="block text-base font-bold text-green-700 tabular-nums">
                      {formatNumber(confusion.tn ?? confusion.trueNegative ?? 0)}
                    </span>
                    <span className="text-[10px] font-medium text-green-800">True Negative</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4 & 5. Feature Importance + Risk Score Distribution Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Horizontal BarChart: Top 10 Features */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Top 10 Defection Feature Importance
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Authored rule weights show scoring influence; they are not learned feature importance.
          </p>

          {features.length === 0 ? (
            <EmptyState
              title="No feature importance records"
              description="Run the risk model to compute feature importance weights."
            />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={features.map((f) => ({
                    name: f.feature || f.label || f.name,
                    importance: Number(
                      ((f.importance ?? f.weight ?? 0) <= 1
                        ? (f.importance ?? f.weight ?? 0) * 100
                        : f.importance ?? f.weight ?? 0
                      ).toFixed(1)
                    ),
                  }))}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 40, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={150}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip formatter={(val) => [`${val}%`, 'Weight']} />
                  <Bar dataKey="importance" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Risk Score Distribution BarChart */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-slate-900">Risk Score Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">
            Vehicle customer counts across Low, Medium, and High risk bands
          </p>

          {riskDistData.every((d) => d.count === 0) ? (
            <EmptyState
              title="No risk distribution computed"
              description="Run the scoring model to view cohort distribution."
            />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={riskDistData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="band" tick={{ fontSize: 12, fill: '#334155' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip formatter={(val) => [formatNumber(val), 'Customers']} />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={48}>
                    {riskDistData.map((entry) => {
                      const b = String(entry.band).toLowerCase();
                      const fill = b.includes('high')
                        ? '#ef4444'
                        : b.includes('med')
                        ? '#f59e0b'
                        : '#22c55e';
                      return <Cell key={entry.band} fill={fill} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* 6. Data Quality Checks + 7 & 8. Assumptions & Ethical Safeguards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Data Quality Checks</h2>

          {qualityChecks.length === 0 ? (
            <p className="text-xs text-slate-500">
              No quality check run recorded yet. Run the risk model or seed data in Settings.
            </p>
          ) : (
            <div className="space-y-2.5">
              {qualityChecks.map((check, idx) => {
                const st = String(check.status || 'pass').toLowerCase();
                const isPass = st === 'pass' || st === 'passed' || st === 'ok';
                const isWarn = st === 'warning' || st === 'warn';
                return (
                  <div
                    key={check.name || idx}
                    className="p-3 rounded-lg border border-gray-200 bg-gray-50 flex items-start justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{check.name || check.check}</p>
                      <p className="mt-0.5 text-slate-600">{check.detail || check.message}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${
                        isPass
                          ? 'bg-green-50 text-green-700 border-green-200'
                          : isWarn
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {isPass ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : isWarn ? (
                        <AlertTriangle className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      {isPass ? 'Pass' : isWarn ? 'Warning' : 'Fail'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-3">
              <FileText className="w-4 h-4 text-[#3b82f6]" />
              <h2 className="text-sm font-semibold text-slate-900">Model Assumptions</h2>
            </div>
            <ul className="space-y-2 text-xs text-slate-700">
              {assumptions.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[#3b82f6] font-bold">•</span>
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="w-4 h-4 text-green-600" />
              <h2 className="text-sm font-semibold text-slate-900">Ethical AI Safeguards</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {safeguards.map((item) => (
                <div key={item.title} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 9. Required Disclaimer */}
      <div className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-xs text-slate-700 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 text-slate-500 shrink-0" />
        <span>
          <strong>Synthetic Data Disclaimer:</strong> The prototype uses synthetic data modeled
          around real automotive DMS entities. All predictive metrics, feature weights, and
          validation scores are simulated for demonstration.
        </span>
      </div>
    </div>
  );
}
