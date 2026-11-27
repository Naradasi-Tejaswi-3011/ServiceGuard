import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  ShieldAlert,
  AlertOctagon,
  IndianRupee,
  Sparkles,
  TrendingUp,
  Cpu,
  Clock,
  Play,
  ArrowRight,
  Megaphone,
  AlertCircle,
  RefreshCw,
  BookOpen,
} from 'lucide-react';
import analyticsService from '../services/analyticsService';
import modelService from '../services/modelService';
import useApi from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import KpiCard from '../components/KpiCard';
import WorkflowDiagram from '../components/WorkflowDiagram';
import ResponsibleAIBadge from '../components/ResponsibleAIBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import { INDUSTRY_BENCHMARKS } from '../utils/constants';
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
} from '../utils/formatters';

export default function OverviewPage() {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();
  const [runningModel, setRunningModel] = useState(false);

  const {
    data: overview,
    loading,
    error,
    refetch,
  } = useApi(() => analyticsService.getOverview(), []);

  const handleRunModel = async () => {
    setRunningModel(true);
    try {
      await modelService.runModel();
      showSuccess('Risk scoring model executed successfully. KPIs updated.');
      await refetch();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to run risk scoring model');
    } finally {
      setRunningModel(false);
    }
  };

  const kpis = overview?.kpis || overview || {};
  const totalCustomers = kpis.totalCustomers ?? kpis.customerCount ?? 0;
  const atRiskCustomers =
    kpis.atRiskCustomers ?? kpis.atRiskCount ?? (kpis.highRiskCount || 0) + (kpis.mediumRiskCount || 0);
  const highRiskCount = kpis.highRiskCount ?? kpis.highRisk ?? 0;
  const totalRevenueAtRisk = kpis.totalRevenueAtRisk ?? kpis.revenueAtRisk ?? 0;
  const recommendedInterventions =
    kpis.recommendedInterventions ?? kpis.pendingInterventions ?? kpis.interventionsCount ?? 0;
  const revenueRecovered = kpis.revenueRecovered ?? kpis.recoveredRevenue ?? 0;
  const rawRocAuc = kpis.modelRocAuc ?? kpis.rocAuc ?? overview?.model?.rocAuc ?? 0;
  const formattedRocAuc = rawRocAuc > 1 ? (rawRocAuc / 100).toFixed(2) : Number(rawRocAuc || 0).toFixed(2);
  const dataFreshness = kpis.dataFreshness || kpis.lastUpdated || kpis.lastRunAt || null;

  return (
    <div className="space-y-6">
      {/* 1. Header with title, USP tagline, Responsible AI badge & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              ServiceGuard Executive Overview
            </h1>
            <ResponsibleAIBadge />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            AI-assisted service defection prediction, probability-weighted revenue exposure, and
            uplift-driven recovery for dealership fixed operations.
          </p>
        </div>

        {/* 5. Quick-action buttons */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRunModel}
            disabled={runningModel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#3b82f6] hover:bg-blue-700 disabled:opacity-60 shadow-sm transition-colors"
          >
            {runningModel ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>{runningModel ? 'Scoring...' : 'Run Risk Model'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/retention?riskBand=High')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-gray-300 hover:bg-gray-50 transition-colors"
          >
            <span>View At-Risk Customers</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/campaigns')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#0f172a] hover:bg-slate-800 transition-colors"
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>New Campaign</span>
          </button>
        </div>
      </div>

      {/* 2. Closed-loop workflow diagram */}
      <WorkflowDiagram />

      {/* Error banner */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Failed to load overview metrics: {error}</span>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-700 hover:bg-red-100"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* 3. KPI tiles row */}
      {loading && !overview ? (
        <LoadingSpinner message="Loading portfolio KPIs..." />
      ) : (
        <section aria-label="Portfolio KPIs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Prototype Portfolio Metrics (Simulated Dealership Cohort)
            </h2>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              title="Total Customers"
              value={formatNumber(totalCustomers)}
              subtitle="Active dealership ownership base"
              icon={Users}
              color="blue"
            />
            <KpiCard
              title="At-Risk Customers"
              value={formatNumber(atRiskCustomers)}
              subtitle={
                totalCustomers > 0
                  ? `${formatPercent((atRiskCustomers / totalCustomers) * 100)} of active base`
                  : 'High + Medium risk cohorts'
              }
              icon={ShieldAlert}
              color="amber"
            />
            <KpiCard
              title="High-Risk Count"
              value={formatNumber(highRiskCount)}
              subtitle="Defection score ≥ 70%"
              icon={AlertOctagon}
              color="red"
            />
            <KpiCard
              title="Total Revenue at Risk"
              value={formatCompactCurrency(totalRevenueAtRisk)}
              subtitle={`Exact: ${formatCurrency(totalRevenueAtRisk)}`}
              icon={IndianRupee}
              color="red"
            />
            <KpiCard
              title="Recommended Interventions"
              value={formatNumber(recommendedInterventions)}
              subtitle="Awaiting or approved in queue"
              icon={Sparkles}
              color="blue"
            />
            <KpiCard
              title="Revenue Recovered"
              value={formatCompactCurrency(revenueRecovered)}
              subtitle={`Simulated RO recovery (${formatCurrency(revenueRecovered)})`}
              icon={TrendingUp}
              color="green"
              trend="up"
              trendValue="Recovered"
            />
            <KpiCard
              title="Model ROC-AUC"
              value={Number(formattedRocAuc) > 0 ? formattedRocAuc : '—'}
              subtitle="Out-of-time validation discrimination"
              icon={Cpu}
              color="blue"
            />
            <KpiCard
              title="Data Freshness"
              value={dataFreshness ? formatDate(dataFreshness) : 'Not Seeded'}
              subtitle={dataFreshness ? 'Latest DMS sync / model run' : 'Seed data in Settings'}
              icon={Clock}
              color="green"
            />
          </div>
        </section>
      )}

      {/* 4. Industry Statistics Section */}
      <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#3b82f6]" />
            <h2 className="text-sm font-semibold text-slate-900">
              Published Automotive Aftermarket Benchmarks
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            External industry research validating fixed-ops retention economics
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {INDUSTRY_BENCHMARKS.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 flex flex-col justify-between"
            >
              <div>
                <p className="text-2xl font-bold text-[#0f172a] tabular-nums">{item.stat}</p>
                <p className="mt-1 text-xs font-semibold text-slate-900">{item.label}</p>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
              <p className="mt-3 pt-2 border-t border-gray-200 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Source: {item.source}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Required Disclaimer */}
      <div className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-xs text-slate-700 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 text-slate-500 shrink-0" />
        <span>
          <strong>Disclosure:</strong> Industry benchmark: real published statistics. Prototype
          metric: simulated from synthetic data.
        </span>
      </div>
    </div>
  );
}
