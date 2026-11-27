import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  ShieldAlert,
  AlertOctagon,
  IndianRupee,
  Sparkles,
  TrendingUp,
  Clock,
  ArrowRight,
  Megaphone,
  AlertCircle,
  RefreshCw,
  BookOpen,
  Presentation,
  Cpu,
} from 'lucide-react';
import analyticsService from '../services/analyticsService';
import useApi from '../hooks/useApi';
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

  const {
    data: overview,
    loading,
    error,
    refetch,
  } = useApi(() => analyticsService.getOverview(), []);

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
            Fixed-weight defection scoring, estimated revenue exposure, and ranked recovery actions
            on synthetic dealership data.
          </p>
        </div>

        {/* 5. Quick-action buttons */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/retention?riskBand=High')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#3b82f6] hover:bg-blue-700 shadow-sm transition-colors"
          >
            <span>Start with At-Risk Customers</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/campaigns')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-gray-300 hover:bg-gray-50 transition-colors"
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Explore Campaign Studio</span>
          </button>
        </div>
      </div>

      <section className="rounded-xl border border-blue-200 bg-blue-50/70 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Start here: explore the retention workflow</h2>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              Follow a sample customer from risk review to a recommended action, then inspect the
              campaign and recovery reporting.
            </p>
          </div>
          <span className="w-fit rounded-full border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-800">
            About 3 minutes
          </span>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {[
            {
              step: '1',
              title: 'Find a customer to review',
              detail: 'Filter the queue to high-risk customers and open a profile.',
              action: 'Open customer queue',
              path: '/retention?riskBand=High',
            },
            {
              step: '2',
              title: 'Understand the decision',
              detail: 'Review risk drivers, revenue exposure, and the draft offer in Customer 360.',
              action: 'What to inspect',
              path: '/retention?riskBand=High',
            },
            {
              step: '3',
              title: 'Explore measurement',
              detail: 'See how a campaign is configured and where simulated outcomes are reported.',
              action: 'Open campaigns',
              path: '/campaigns',
            },
          ].map((item) => (
            <button
              key={item.step}
              type="button"
              onClick={() => navigate(item.path)}
              className="rounded-xl border border-blue-100 bg-white p-4 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                {item.step}
              </span>
              <span className="mt-3 block text-sm font-semibold text-slate-900">{item.title}</span>
              <span className="mt-1 block min-h-10 text-xs leading-5 text-slate-600">{item.detail}</span>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                {item.action}
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-blue-100 pt-3">
          <p className="text-[11px] leading-5 text-slate-600">
            Optional: the pitch calculator at <span className="font-semibold">/demo</span> uses a
            separate fixed example; its figures will not match customer records below.
          </p>
          <button
            type="button"
            onClick={() => navigate('/demo')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50"
          >
            <Presentation className="h-3.5 w-3.5" />
            Open optional pitch calculator
          </button>
        </div>
      </section>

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
              title="Proxy-label ROC-AUC"
              value={Number(formattedRocAuc) > 0 ? formattedRocAuc : '—'}
              subtitle="Demonstration metric · not pilot validation"
              icon={Cpu}
              color="blue"
            />
            <KpiCard
              title="Data Freshness"
              value={dataFreshness ? formatDate(dataFreshness) : 'Not Seeded'}
              subtitle={dataFreshness ? 'Latest synthetic-data model run' : 'Seed data in Settings'}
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
