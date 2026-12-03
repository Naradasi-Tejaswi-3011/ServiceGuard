import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Zap,
  Clock,
  Play,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  CalendarClock,
  Gauge,
  MessageSquare,
  PhoneCall,
  Eye,
} from 'lucide-react';
import momentService from '../services/momentService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import RiskBadge from '../components/RiskBadge';
import { formatCompactCurrency, formatCurrency, formatNumber } from '../utils/formatters';

const MOMENT_PAGE_SIZE = 10;

const WINDOW_CONFIG = [
  {
    key: 'Early Watch',
    subtitle: 'More than 14 days to estimated due date',
    badgeClass: 'bg-slate-50 text-slate-700 border-slate-200',
    cardClass: 'border-slate-200 bg-slate-50/60',
    activeRing: 'ring-2 ring-slate-500',
  },
  {
    key: 'Pre-Due Sweet Spot',
    subtitle: 'Due in 0–14 days · Review before estimated due',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    cardClass: 'border-blue-200 bg-blue-50/60',
    activeRing: 'ring-2 ring-blue-500',
  },
  {
    key: 'Due Now',
    subtitle: '1–14 days overdue · Review pending service',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    cardClass: 'border-amber-200 bg-amber-50/60',
    activeRing: 'ring-2 ring-amber-500',
  },
  {
    key: 'Win-Back Window',
    subtitle: '15–45 days overdue · Follow-up review',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    cardClass: 'border-orange-200 bg-orange-50/60',
    activeRing: 'ring-2 ring-orange-500',
  },
  {
    key: 'Critical Lapse',
    subtitle: '>45 days overdue · Verify history and review',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    cardClass: 'border-red-200 bg-red-50/60',
    activeRing: 'ring-2 ring-red-500',
  },
];

const SIM_EVENTS = [
  {
    type: 'NO_SHOW',
    label: 'Appointment No-Show',
    desc: 'Add a recent no-show to this scenario',
  },
  {
    type: 'ODOMETER_DUE',
    label: 'Odometer Service Alert',
    desc: 'Simulate crossing the service interval',
  },
  {
    type: 'WARRANTY_EXPIRING',
    label: 'Warranty Expiry',
    desc: 'Simulate warranty expiry in 12 days',
  },
  {
    type: 'REMINDER_IGNORED',
    label: 'Ignored Reminders',
    desc: 'Add two ignored reminders to this scenario',
  },
];

function getWindowBadgeClass(win) {
  return (
    WINDOW_CONFIG.find((w) => w.key === win)?.badgeClass ||
    'bg-slate-100 text-slate-700 border-slate-200'
  );
}

function formatDueText(daysUntilDue) {
  if (daysUntilDue === null || daysUntilDue === undefined) return '—';
  if (daysUntilDue > 0) return `Due in ${daysUntilDue}d`;
  if (daysUntilDue === 0) return 'Due today';
  return `${Math.abs(daysUntilDue)}d overdue`;
}

export default function MomentEnginePage() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const { showSuccess, showError, showWarning } = useToast();
  const canSweep = role === 'service_manager' || role === 'admin';
  const canSimulate = role === 'service_manager' || role === 'admin' || role === 'advisor';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [windowFilter, setWindowFilter] = useState('all');
  const [queuePage, setQueuePage] = useState(1);
  const [enabledRules, setEnabledRules] = useState([]);
  const [sweepLoading, setSweepLoading] = useState(false);
  const [lastSweepResult, setLastSweepResult] = useState(null);

  // Live Event Simulator state
  const [simCustomerId, setSimCustomerId] = useState('');
  const [simEventType, setSimEventType] = useState('NO_SHOW');
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [previewChannel, setPreviewChannel] = useState('whatsapp');

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await momentService.getMomentsOverview({
        page: queuePage,
        limit: MOMENT_PAGE_SIZE,
        ...(windowFilter !== 'all' ? { window: windowFilter } : {}),
      });
      setData(res);
      if (res?.playbooks) {
        setEnabledRules((current) =>
          current.length === 0 ? res.playbooks.filter((r) => r.enabled).map((r) => r.id) : current
        );
      }
      if (res?.queue?.length > 0) {
        setSimCustomerId((current) => current || res.queue[0].customerId);
      }
    } catch (err) {
      showError(err?.response?.data?.message || 'Failed to load Trigger Moments.');
    } finally {
      setLoading(false);
    }
  }, [queuePage, showError, windowFilter]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const filteredQueue = data?.queue || [];

  const handleToggleRule = (ruleId) => {
    setEnabledRules((prev) =>
      prev.includes(ruleId) ? prev.filter((id) => id !== ruleId) : [...prev, ruleId]
    );
  };

  const handleRunSweep = async () => {
    if (enabledRules.length === 0) {
      showWarning('Enable at least one playbook rule before running a moment sweep.');
      return;
    }
    setSweepLoading(true);
    try {
      const res = await momentService.runPlaybookSweep(enabledRules, 10);
      setLastSweepResult(res);
      showSuccess(res.message || `Queued ${res.queuedCount} win-back drafts.`);
      fetchOverview();
    } catch (err) {
      showError(err?.response?.data?.message || 'Failed to run moment sweep.');
    } finally {
      setSweepLoading(false);
    }
  };

  const handleSimulateEvent = async (eventTypeOverride) => {
    const targetEvent = eventTypeOverride || simEventType;
    setSimEventType(targetEvent);
    if (!simCustomerId) {
      showWarning('Select a customer to simulate a live dealership event.');
      return;
    }
    setSimLoading(true);
    try {
      const res = await momentService.simulateEvent(simCustomerId, targetEvent);
      setSimResult(res);
    } catch (err) {
      showError(err?.response?.data?.message || 'Failed to simulate event.');
    } finally {
      setSimLoading(false);
    }
  };

  if (loading && !data) {
    return <LoadingSpinner message="Evaluating customer service windows and trigger moments..." />;
  }

  const windowsSummary = data?.summary?.windows || {};
  const playbooks = data?.playbooks || [];
  const referenceDate = data?.summary?.referenceDate
    ? new Date(data.summary.referenceDate)
    : null;
  const evaluatedAt = referenceDate && Number.isFinite(referenceDate.getTime())
    ? referenceDate.toLocaleString()
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold border border-blue-200 mb-2">
            <Zap className="w-3.5 h-3.5" />
            Right-Moment Win-Back Engine
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Service Windows & Trigger Queue</h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Uses service history to estimate due windows, combines existing risk and interaction signals, and queues suggested actions for human review. Dates use prior service spacing (180-day fallback); mileage flags use a generic 10,000 km interval. Guidance is rule-based, not an automated schedule.
          </p>
          {evaluatedAt && (
            <p className="text-xs text-slate-500 mt-2">Queue evaluated {evaluatedAt}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fetchOverview}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {canSweep && (
            <button
              type="button"
              onClick={handleRunSweep}
              disabled={sweepLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60"
            >
              <Play className="w-4 h-4" />
              {sweepLoading ? 'Running Sweep...' : 'Run Moment Sweep'}
            </button>
          )}
        </div>
      </div>

      {/* Sweep Results Banner */}
      {lastSweepResult && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {lastSweepResult.message}
            </div>
            <button
              type="button"
              onClick={() => setLastSweepResult(null)}
              className="text-xs font-semibold text-emerald-800 hover:underline"
            >
              Dismiss
            </button>
          </div>
          {lastSweepResult.queued?.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {lastSweepResult.queued.map((item) => (
                <button
                  key={item.interventionId}
                  type="button"
                  onClick={() => navigate(`/customers/${item.customerId}`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-emerald-200 text-xs font-medium text-slate-800 hover:border-blue-400"
                >
                  <span className="font-semibold">{item.customerName}</span>
                  <span className="text-slate-500">· {item.interventionType}</span>
                  <ArrowRight className="w-3 h-3 text-blue-600" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Trigger Window KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {WINDOW_CONFIG.map((cfg) => {
          const stats = windowsSummary[cfg.key] || { count: 0, revenueAtRisk: 0 };
          const isSelected = windowFilter === cfg.key;
          return (
            <button
              key={cfg.key}
              type="button"
              onClick={() => {
                setQueuePage(1);
                setWindowFilter(isSelected ? 'all' : cfg.key);
              }}
              className={`text-left rounded-2xl border p-5 transition-all hover:shadow-md ${cfg.cardClass} ${
                isSelected ? cfg.activeRing : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${cfg.badgeClass}`}>
                  {cfg.key}
                </span>
                <Clock className="w-4 h-4 text-slate-500" />
              </div>
              <div className="flex items-baseline justify-between mt-2">
                <div className="text-3xl font-bold text-slate-900">{formatNumber(stats.count)}</div>
                <div className="text-sm font-semibold text-slate-700">
                  {formatCompactCurrency(stats.revenueAtRisk)} at risk
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-1.5">{cfg.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Live Dealership Event Simulator + Automated Playbooks */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Live Event Simulator (7 cols) */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Sparkles className="w-4 h-4 text-blue-600" />
                Event Scenario Simulator
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Add a temporary event to a scenario and compare risk, trigger urgency, and suggested follow-up. No dealership records are changed.
              </p>
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-600">
              Scenario only
            </span>
          </div>

          {canSimulate && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Customer
                </label>
                <select
                  value={simCustomerId}
                  onChange={(e) => setSimCustomerId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {(data?.queue || []).map((c) => (
                    <option key={c.customerId} value={c.customerId}>
                      {c.name} · {c.vehicle ? `${c.vehicle.make} ${c.vehicle.model}` : 'Vehicle'} ({c.customerSegment}) — {Math.round((c.riskScore || 0) * 100)}% risk
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SIM_EVENTS.map((ev) => (
                  <button
                    key={ev.type}
                    type="button"
                    disabled={simLoading}
                    onClick={() => handleSimulateEvent(ev.type)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      simResult?.simulation?.eventType === ev.type
                        ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-100'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900">{ev.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-tight">{ev.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {simLoading && (
            <div className="py-6 text-center text-sm text-slate-500">
              Recalculating risk and rule-based follow-up guidance...
            </div>
          )}

          {simResult && !simLoading && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {simResult.simulation.eventLabel} — {simResult.customer.name}
                  </div>
                  <div className="text-xs text-slate-600">{simResult.simulation.eventDescription}</div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {simResult.simulation.after.modelSource === 'fixed_demo_weights'
                      ? 'Risk scoring: fallback demo weights (no trained model artifact found for this data source).'
                      : `Risk scoring: trained model artifact · ${simResult.simulation.after.modelSource} source · ${simResult.simulation.after.modelVersion}`}
                    {' '}Trigger timing is rule-based; this scenario sends no message.
                  </div>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-600 text-white">
                  {simResult.simulation.after.optimalTiming?.timingAction || 'Review'}
                </span>
              </div>

              {/* Before vs After */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Before Event
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-600">Risk Score</span>
                    <span className="text-sm font-bold text-slate-900">
                      {Math.round((simResult.simulation.before.riskScore || 0) * 100)}% ({simResult.simulation.before.riskBand})
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-sm text-slate-600">Urgency</span>
                    <span className="text-sm font-semibold text-slate-800">
                      {simResult.simulation.before.urgencyScore}/100
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-sm text-slate-600">Window</span>
                    <span className="text-xs font-medium text-slate-700">
                      {simResult.simulation.before.triggerWindow}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-white border-2 border-blue-200 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 mb-1.5">
                    After Event (Triggered)
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-600">Risk Score</span>
                    <span className="text-sm font-bold text-red-600">
                      {Math.round((simResult.simulation.after.riskScore || 0) * 100)}% ({simResult.simulation.after.riskBand})
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-sm text-slate-600">Urgency</span>
                    <span className="text-sm font-bold text-blue-700">
                      {simResult.simulation.after.urgencyScore}/100
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-sm text-slate-600">Best Offer</span>
                    <span className="text-xs font-bold text-emerald-700">
                      {simResult.simulation.after.topRecommendation?.interventionType || '—'} (+
                      {formatCurrency(simResult.simulation.after.topRecommendation?.expectedValueAfterCost || 0)})
                    </span>
                  </div>
                </div>
              </div>

              {/* Suggested Follow-Up & Outreach Preview */}
              <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <CalendarClock className="w-4 h-4 text-blue-600" />
                    Suggested review: {simResult.simulation.after.optimalTiming?.sendTimingLabel} · suggested channel: {' '}
                    {simResult.simulation.after.optimalTiming?.recommendedChannel}
                  </div>
                  <div className="flex items-center gap-1">
                    {['whatsapp', 'sms', 'advisorBrief'].map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setPreviewChannel(ch)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          previewChannel === ch
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {ch === 'advisorBrief' ? 'Call Script' : ch.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  {simResult.simulation.after.optimalTiming?.rationale}
                </p>
                {simResult.simulation.after.outreachPreview ? (
                  <pre className="whitespace-pre-wrap text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-700 font-sans max-h-36 overflow-y-auto">
                    {simResult.simulation.after.outreachPreview[previewChannel] ||
                      simResult.simulation.after.outreachPreview.whatsapp}
                  </pre>
                ) : (
                  <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                    Outreach suppressed due to consent/opt-out settings.
                  </div>
                )}
              </div>
              {/* Active Trigger Badges + Open 360 */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(simResult.simulation.after.activeTriggers || []).map((trig) => (
                    <span
                      key={trig.code}
                      title={trig.detail}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                    >
                      <Zap className="w-3 h-3" />
                      {trig.label}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/customers/${simResult.customer.customerId}`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                >
                  Open Customer 360°
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Automated Trigger Playbooks (5 cols) */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Automated Trigger Playbooks
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Consent-gated rules evaluated during Moment Sweep.
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-600">
              {enabledRules.length}/{playbooks.length} active
            </span>
          </div>

          <div className="space-y-3">
            {playbooks.map((rule) => {
              const active = enabledRules.includes(rule.id);
              return (
                <div
                  key={rule.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    active ? 'border-blue-200 bg-blue-50/40' : 'border-slate-200 bg-slate-50/60 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{rule.name}</div>
                      <p className="text-xs text-slate-600 mt-0.5">{rule.description}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${getWindowBadgeClass(rule.windowTarget)}`}>
                          {rule.windowTarget}
                        </span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                          Offer: {rule.recommendedOffer}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleRule(rule.id)}
                      aria-pressed={active}
                      className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-blue-600 text-white hover:bg-blue-700'
                          : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      {active ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Priority Moment Queue */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Priority Moment Queue ({formatNumber(data?.pagination?.total ?? filteredQueue.length)})
            </h2>
            <p className="text-xs text-slate-500">
              Ranked by rule-based urgency, then revenue-at-risk · {windowFilter === 'all' ? 'All trigger windows' : `Filtered: ${windowFilter}`}
            </p>
          </div>
          {windowFilter !== 'all' && (
            <button
              type="button"
              onClick={() => {
                setQueuePage(1);
                setWindowFilter('all');
              }}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Clear Window Filter
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 text-left">Customer & Vehicle</th>
                <th className="px-4 py-3 text-left">Due Countdown</th>
                <th className="px-4 py-3 text-left">Trigger Window</th>
                <th className="px-4 py-3 text-left">Urgency</th>
                <th className="px-4 py-3 text-left">Risk & Exposure</th>
                <th className="px-4 py-3 text-left">Suggested Review & Offer</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredQueue.map((row) => (
                <tr key={row.customerId} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-900">{row.name}</div>
                    <div className="text-xs text-slate-500">
                      {row.vehicle ? `${row.vehicle.modelYear} ${row.vehicle.make} ${row.vehicle.model}` : 'Vehicle'} · {row.customerSegment}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-800">{formatDueText(row.daysUntilDue)}</div>
                    <div className="text-xs text-slate-500">
                      {row.kmUntilDue <= 0
                        ? `${Math.abs(row.kmUntilDue).toLocaleString('en-IN')} km over`
                        : `${row.kmUntilDue.toLocaleString('en-IN')} km left`}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getWindowBadgeClass(row.triggerWindow)}`}>
                      {row.triggerWindow}
                    </span>
                    {row.activeTriggers?.length > 0 && (
                      <div className="text-[11px] text-slate-500 mt-1">
                        {row.activeTriggers[0].label}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            row.urgencyScore >= 75
                              ? 'bg-red-500'
                              : row.urgencyScore >= 50
                                ? 'bg-amber-500'
                                : 'bg-blue-500'
                          }`}
                          style={{ width: `${row.urgencyScore}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-slate-800">{row.urgencyScore}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <RiskBadge band={row.riskBand} />
                      <span className="text-xs font-bold text-slate-800 tabular-nums">
                        {Math.round((row.riskScore || 0) * 100)}%
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-700 mt-1">
                      {formatCurrency(row.revenueAtRisk || 0)} at risk
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="text-xs font-bold text-slate-900">
                      {row.topRecommendation?.interventionType || '—'}
                    </div>
                    <div className="text-xs text-blue-700 font-medium mt-0.5">
                      {row.optimalTiming?.sendTimingLabel} · suggested channel: {row.optimalTiming?.recommendedChannel}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => navigate(`/customers/${row.customerId}`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      360°
                    </button>
                  </td>
                </tr>
              ))}
              {filteredQueue.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-sm text-slate-500">
                    No customers currently in this trigger window.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3">
          <p className="text-xs text-slate-500">
            {data?.pagination?.total
              ? `Page ${data.pagination.page} of ${data.pagination.totalPages} · ${formatNumber(data.pagination.total)} customers`
              : 'No customers in this view'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQueuePage((page) => Math.max(1, page - 1))}
              disabled={loading || (data?.pagination?.page || 1) <= 1}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setQueuePage((page) => Math.min(data?.pagination?.totalPages || 1, page + 1))}
              disabled={loading || (data?.pagination?.page || 1) >= (data?.pagination?.totalPages || 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
