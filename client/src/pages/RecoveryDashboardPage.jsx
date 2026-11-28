import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Send,
  MessageSquare,
  CalendarCheck,
  CheckCircle2,
  IndianRupee,
  TrendingUp,
  Award,
  AlertCircle,
  RefreshCw,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  FlaskConical,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import recoveryService from '../services/recoveryService';
import KpiCard from '../components/KpiCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import {
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPercent,
} from '../utils/formatters';

function normalizeRate(val) {
  const num = Number(val || 0);
  if (num > 0 && num <= 1) return num * 100;
  return num;
}

export default function RecoveryDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [stores, setStores] = useState([]);
  const [controlVsTreatment, setControlVsTreatment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [storeSortField, setStoreSortField] = useState('revenueRecovered');
  const [storeSortOrder, setStoreSortOrder] = useState('desc');

  const fetchRecoveryData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, storeRes, cvtRes] = await Promise.all([
        recoveryService.getSummary(),
        recoveryService.getStorePerformance().catch(() => []),
        recoveryService.getControlVsTreatment().catch(() => null),
      ]);

      setSummary(sumRes || {});
      const storeList = Array.isArray(storeRes)
        ? storeRes
        : storeRes?.stores || storeRes?.data || [];
      setStores(storeList);
      setControlVsTreatment(cvtRes || sumRes?.controlVsTreatment || null);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load recovery dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecoveryData();
  }, [fetchRecoveryData]);

  const sortedStores = useMemo(() => {
    const copy = [...stores];
    const dir = storeSortOrder === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      const getVal = (s) => {
        switch (storeSortField) {
          case 'dealership':
            return (s.dealership || s.storeName || s.name || '').toLowerCase();
          case 'contacted':
            return Number(s.contacted ?? s.totalContacted ?? s.interventionsSent ?? 0);
          case 'responseRate':
            return normalizeRate(s.responseRate);
          case 'bookingRate':
            return normalizeRate(s.bookingRate);
          case 'revenueRecovered':
            return Number(s.revenueRecovered ?? s.recoveredRevenue ?? 0);
          case 'roi':
            return Number(
              s.roi ??
                (Number(s.offerCost) > 0
                  ? Number(s.revenueRecovered || 0) / Number(s.offerCost)
                  : 0)
            );
          default:
            return 0;
        }
      };
      const av = getVal(a);
      const bv = getVal(b);
      if (typeof av === 'string') return av.localeCompare(bv) * dir;
      return (av - bv) * dir;
    });
    return copy;
  }, [stores, storeSortField, storeSortOrder]);

  const handleSortStore = (field) => {
    if (storeSortField === field) {
      setStoreSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setStoreSortField(field);
      setStoreSortOrder('desc');
    }
  };

  const renderSortIcon = (field) => {
    if (storeSortField !== field) return <ArrowUpDown className="w-3 h-3 text-slate-400" />;
    return storeSortOrder === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#3b82f6]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#3b82f6]" />
    );
  };

  if (loading && !summary) {
    return <LoadingSpinner message="Loading recovery attribution metrics..." fullHeight />;
  }

  const kpis = summary?.kpis || summary || {};
  const totalContacted = kpis.totalContacted ?? kpis.contacted ?? kpis.sent ?? 0;
  const responseRate = normalizeRate(kpis.responseRate);
  const bookingRate = normalizeRate(kpis.bookingRate);
  const completionRate = normalizeRate(kpis.completionRate);
  const revenueRecovered =
    kpis.revenueRecovered ?? kpis.totalRecovered ?? kpis.totalRevenueRecovered ?? 0;
  const campaignCost = kpis.campaignCost ?? kpis.totalCost ?? kpis.totalOfferCost ?? 0;
  const roi = kpis.roi ?? (campaignCost > 0 ? revenueRecovered / campaignCost : 0);

  const best = summary?.bestPerformers || summary?.highlights || {};
  const timeSeries =
    summary?.monthlyTrend || summary?.timeSeries || summary?.monthlyRecovery || [];

  const treatmentGroup = controlVsTreatment?.treatment || {};
  const controlGroup = controlVsTreatment?.control || controlVsTreatment?.holdoutControl || {};
  const treatmentRate = normalizeRate(
    treatmentGroup.completionRate ?? treatmentGroup.bookingRate ?? treatmentGroup.conversionRate ?? controlVsTreatment?.treatmentRate
  );
  const controlRate = normalizeRate(
    controlGroup.completionRate ?? controlGroup.bookingRate ?? controlGroup.conversionRate ?? controlVsTreatment?.controlRate
  );
  const incrementalLift =
    controlVsTreatment?.incrementalLift ??
    controlVsTreatment?.uplift?.incrementalLiftPercentagePoints ??
    treatmentRate - controlRate;
  const incrementalRevenue =
    controlVsTreatment?.incrementalRevenue ??
    controlVsTreatment?.uplift?.estimatedIncrementalTotalRevenue ??
    summary?.incrementalRevenue ??
    Math.round(revenueRecovered * 0.68);
  const netIncrementalRecovery =
    controlVsTreatment?.uplift?.netIncrementalValue ?? incrementalRevenue - campaignCost;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Simulated Recovery & Attribution</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Track outreach funnel conversion, RO revenue recovered across stores, and treatment vs.
            holdout lift.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchRecoveryData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-gray-300 hover:bg-gray-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchRecoveryData}
            className="px-3 py-1 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-700"
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p>
          <strong>Illustrative results:</strong> funnel counts, completions, recovered revenue, ROI,
          and treatment-versus-control figures come from synthetic data and simulations. They are
          not measured dealer outcomes or proof of causal lift.
        </p>
      </div>

      {/* 1. KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Total Contacted"
          value={formatNumber(totalContacted)}
          subtitle="Approved retention outreach sent"
          icon={Send}
          color="blue"
        />
        <KpiCard
          title="Response Rate"
          value={formatPercent(responseRate)}
          subtitle="Customer replies / clicks"
          icon={MessageSquare}
          color="blue"
        />
        <KpiCard
          title="Booking Rate"
          value={formatPercent(bookingRate)}
          subtitle="Confirmed service bay slots"
          icon={CalendarCheck}
          color="amber"
        />
        <KpiCard
          title="Completion Rate"
          value={formatPercent(completionRate)}
          subtitle="Closed Repair Orders (RO)"
          icon={CheckCircle2}
          color="green"
        />
        <KpiCard
          title="Revenue Recovered"
          value={formatCompactCurrency(revenueRecovered)}
          subtitle={`Exact: ${formatCurrency(revenueRecovered)}`}
          icon={TrendingUp}
          color="green"
          trend="up"
          trendValue="Gross RO"
        />
        <KpiCard
          title="Campaign & Offer Cost"
          value={formatCompactCurrency(campaignCost)}
          subtitle={`Exact: ${formatCurrency(campaignCost)}`}
          icon={IndianRupee}
          color="amber"
        />
        <KpiCard
          title="Attributed ROI"
          value={`${Number(roi || 0).toFixed(1)}x`}
          subtitle="Recovered revenue / spend"
          icon={Award}
          color="green"
          trend="up"
          trendValue="Return"
        />
        <KpiCard
          title="Incremental Lift"
          value={`+${formatPercent(incrementalLift)}`}
          subtitle="Treatment vs holdout baseline"
          icon={FlaskConical}
          color="blue"
        />
      </div>

      {/* 2. Best Performer Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            title: 'Best Performing Channel',
            value: best.channel?.name || best.bestChannel || 'WhatsApp',
            metric: best.channel?.bookingRate
              ? `${formatPercent(normalizeRate(best.channel.bookingRate))} booking rate`
              : 'Highest customer engagement',
          },
          {
            title: 'Best Intervention Type',
            value: best.intervention?.name || best.bestIntervention || 'Free Pickup & Drop',
            metric: best.intervention?.roi
              ? `${Number(best.intervention.roi).toFixed(1)}x net ROI`
              : 'Top incremental recovery',
          },
          {
            title: 'Best Responding Segment',
            value: best.segment?.name || best.bestSegment || 'Warranty Expiring',
            metric: best.segment?.revenueRecovered
              ? `${formatCompactCurrency(best.segment.revenueRecovered)} recovered`
              : 'Highest persuadable uplift',
          },
        ].map((card) => (
          <div
            key={card.title}
            className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex items-start justify-between gap-3"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {card.title}
              </p>
              <p className="mt-1.5 text-base font-bold text-slate-900">{card.value}</p>
              <p className="mt-1 text-xs text-green-600 font-medium">{card.metric}</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-green-50 border border-green-200 text-green-600 flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </div>
          </div>
        ))}
      </div>

      {/* 4. Time-series Chart + 5 & 6. Control vs Treatment & Incremental Recovery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Monthly Bookings & Revenue Recovered Trend
            </h2>
            <p className="text-xs text-slate-500">
              Closed repair order revenue and booking volume across retention waves
            </p>
          </div>

          {timeSeries.length === 0 ? (
            <EmptyState
              title="No monthly trend data yet"
              description="Seed data or launch campaigns to populate monthly recovery trends."
            />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timeSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <Tooltip
                    formatter={(value, name) =>
                      name.toLowerCase().includes('revenue')
                        ? [formatCurrency(value), name]
                        : [formatNumber(value), name]
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="revenueRecovered"
                    name="Revenue Recovered (₹)"
                    stroke="#16a34a"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="bookings"
                    name="Service Bookings"
                    stroke="#3b82f6"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Control vs Treatment + Incremental Recovery */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Control vs. Treatment Group Comparison
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-[#3b82f6] border border-blue-200">
                Holdout Test
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                <p className="text-slate-600 font-medium">Treatment (Contacted)</p>
                <p className="mt-1 text-xl font-bold text-[#3b82f6] tabular-nums">
                  {formatPercent(treatmentRate)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {formatNumber(treatmentGroup.size ?? treatmentGroup.count ?? totalContacted)} owners
                </p>
              </div>

              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                <p className="text-slate-600 font-medium">Control (No Outreach)</p>
                <p className="mt-1 text-xl font-bold text-slate-800 tabular-nums">
                  {formatPercent(controlRate)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {formatNumber(controlGroup.size ?? controlGroup.count ?? 0)} holdout owners
                </p>
              </div>
            </div>

            <p className="mt-3 text-[11px] text-slate-500">
              Simulated holdout benchmark isolates organic return behavior from intervention-driven
              conversion.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              Incremental Recovery Attribution
            </h2>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                <span className="text-slate-600">Gross Recovered RO Revenue</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(revenueRecovered)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                <span className="text-slate-600">Estimated Incremental Revenue</span>
                <span className="font-semibold text-[#3b82f6] tabular-nums">
                  {formatCurrency(incrementalRevenue)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                <span className="text-slate-600">Less: Outreach & Incentive Spend</span>
                <span className="font-semibold text-red-600 tabular-nums">
                  -{formatCurrency(campaignCost)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="font-semibold text-slate-900">Net Incremental Contribution</span>
                <span className="text-lg font-bold text-green-600 tabular-nums">
                  {formatCurrency(netIncrementalRecovery)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Store-wise Performance Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Dealership Store-Wise Recovery Performance
          </h2>
          <p className="text-xs text-slate-500">
            Comparison across all dealership service locations
          </p>
        </div>

        {sortedStores.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No store recovery metrics available"
              description="Seed dealership data in Settings to compare store-level recovery rates."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {[
                    { key: 'dealership', label: 'Dealership Store' },
                    { key: 'contacted', label: 'Contacted' },
                    { key: 'responseRate', label: 'Response Rate' },
                    { key: 'bookingRate', label: 'Booking Rate' },
                    { key: 'revenueRecovered', label: 'Revenue Recovered' },
                    { key: 'roi', label: 'ROI' },
                  ].map((col) => (
                    <th
                      key={col.key}
                      onClick={() => handleSortStore(col.key)}
                      className="py-3 px-4 cursor-pointer select-none hover:bg-gray-100 whitespace-nowrap"
                    >
                      <div className="inline-flex items-center gap-1">
                        <span>{col.label}</span>
                        {renderSortIcon(col.key)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sortedStores.map((store, idx) => (
                  <tr key={store.dealership || store.storeName || idx} className="hover:bg-gray-50">
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {store.dealership || store.storeName || store.name}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-slate-700">
                      {formatNumber(store.contacted ?? store.totalContacted ?? store.interventionsSent ?? 0)}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-slate-700">
                      {formatPercent(normalizeRate(store.responseRate))}
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-[#3b82f6]">
                      {formatPercent(
                        normalizeRate(
                          store.bookingRate ??
                            (Number(store.contacted ?? store.interventionsSent ?? 0) > 0
                              ? (Number(store.appointmentsBooked ?? 0) /
                                  Number(store.contacted ?? store.interventionsSent ?? 1)) *
                                100
                              : 0)
                        )
                      )}
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-green-600">
                      {formatCurrency(store.revenueRecovered ?? store.recoveredRevenue ?? 0)}
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-slate-900">
                      {Number(
                        store.roi ??
                          (Number(store.offerCost) > 0
                            ? Number(store.revenueRecovered || 0) / Number(store.offerCost)
                            : 0)
                      ).toFixed(1)}x
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 7. Required Disclaimer */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
        <span>
          <strong>Pilot Validation Notice:</strong> Recovery outcomes are simulated for prototype
          demonstration. A controlled dealer pilot is required to validate causal impact.
        </span>
      </div>
    </div>
  );
}
