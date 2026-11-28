import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Database,
  RefreshCw,
  Trash2,
  Sliders,
  ShieldCheck,
  History,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Save,
  AlertCircle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import settingsService from '../services/settingsService';
import customerService from '../services/customerService';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import {
  DATASET_SIZES,
  DEMO_SCENARIOS,
  INTERVENTION_TYPES,
} from '../utils/constants';
import { formatDate, formatNumber } from '../utils/formatters';

const FALLBACK_DICTIONARY = [
  {
    collection: 'Customers',
    description: 'Vehicle owners, masked contact channels, consent flags, and computed risk scores.',
    fields: [
      { name: 'name', type: 'String', description: 'Customer full name' },
      { name: 'dealership', type: 'String', description: 'Assigned franchise store' },
      { name: 'riskScore', type: 'Number (0-100)', description: 'Predicted defection probability' },
      { name: 'riskBand', type: 'High | Medium | Low', description: 'Operational urgency tier' },
      { name: 'revenueAtRisk', type: 'Number (INR)', description: 'Forecast spend × defection probability' },
      { name: 'consent', type: 'Boolean', description: 'Proactive marketing opt-in status' },
    ],
  },
  {
    collection: 'Vehicles',
    description: 'VIN/registration, OEM make/model, model year, odometer mileage, and warranty status.',
    fields: [
      { name: 'make / model', type: 'String', description: 'Manufacturer & vehicle line' },
      { name: 'mileage', type: 'Number (km)', description: 'Latest DMS odometer reading' },
      { name: 'warrantyStatus', type: 'String', description: 'Active vs Expired warranty state' },
    ],
  },
  {
    collection: 'ServiceOrders',
    description: 'Historical DMS Repair Orders (ROs) including labor/parts revenue and CSI scores.',
    fields: [
      { name: 'serviceDate', type: 'Date', description: 'RO close date' },
      { name: 'serviceType', type: 'String', description: 'Periodic, Running Repair, Bodyshop, etc.' },
      { name: 'revenue', type: 'Number (INR)', description: 'Total RO billing in INR' },
      { name: 'satisfaction', type: 'Number (1-5)', description: 'Post-service customer rating' },
    ],
  },
  {
    collection: 'Interventions',
    description: 'Ranked next-best retention offers, uplift probability, advisor approval, and send logs.',
    fields: [
      { name: 'interventionType', type: 'String', description: 'Offer / outreach category' },
      { name: 'expectedValue', type: 'Number (INR)', description: 'Incremental expected recovery minus cost' },
      { name: 'status', type: 'String', description: 'Pending Review, Approved, Sent, Booked, Suppressed' },
    ],
  },
  {
    collection: 'AuditLogs',
    description: 'Immutable trail of model runs, data seeds, outreach approvals, and suppressions.',
    fields: [
      { name: 'actor', type: 'String', description: 'User email or system job' },
      { name: 'action', type: 'String', description: 'Action identifier' },
      { name: 'entity', type: 'String', description: 'Target resource type/ID' },
      { name: 'timestamp', type: 'Date', description: 'UTC event timestamp' },
    ],
  },
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const { showSuccess, showError, showWarning } = useToast();

  const [status, setStatus] = useState(null);
  const [dictionary, setDictionary] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Data management controls
  const [datasetSize, setDatasetSize] = useState('medium');
  const [seedDialogOpen, setSeedDialogOpen] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [mutatingData, setMutatingData] = useState(false);

  // Configuration state
  const [offerCosts, setOfferCosts] = useState(() =>
    INTERVENTION_TYPES.reduce((acc, item) => {
      acc[item.value] = item.defaultCost;
      return acc;
    }, {})
  );
  const [consentRules, setConsentRules] = useState({
    enforceOptIn: true,
    respectDndRegistry: true,
    requireHumanApproval: true,
  });
  const [savingConfig, setSavingConfig] = useState(false);

  // Scenario lookup state
  const [scenarioLoading, setScenarioLoading] = useState('');

  // Audit log sort & dictionary collapse
  const [auditSortField, setAuditSortField] = useState('timestamp');
  const [auditSortOrder, setAuditSortOrder] = useState('desc');
  const [openCollections, setOpenCollections] = useState({ Customers: true });

  const loadSettingsPage = useCallback(async () => {
    setLoading(true);
    setError(null);
    setStatus(null);
    try {
      const [settingsRes, statusRes, dictRes, logsRes] = await Promise.all([
        settingsService.getSettings().catch(() => null),
        settingsService.getStatus(),
        settingsService.getDictionary().catch(() => null),
        settingsService.getAuditLogs({ limit: 50 }).catch(() => []),
      ]);

      if (settingsRes?.offerCosts) {
        setOfferCosts((prev) => ({ ...prev, ...settingsRes.offerCosts }));
      }
      if (settingsRes?.consentRules) {
        setConsentRules((prev) => ({ ...prev, ...settingsRes.consentRules }));
      }

      setStatus(statusRes || {});

      const dictList = Array.isArray(dictRes)
        ? dictRes
        : dictRes?.collections || dictRes?.dictionary || FALLBACK_DICTIONARY;
      setDictionary(dictList.length > 0 ? dictList : FALLBACK_DICTIONARY);

      const logsList = Array.isArray(logsRes) ? logsRes : logsRes?.logs || logsRes?.items || [];
      setAuditLogs(logsList.slice(0, 50));
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettingsPage();
  }, [loadSettingsPage]);

  const handleSeedData = async () => {
    setMutatingData(true);
    try {
      await settingsService.seedData({ size: datasetSize });
      showSuccess(`Synthetic demo dataset (${datasetSize}) generated and its demonstration model trained.`);
      setSeedDialogOpen(false);
      await loadSettingsPage();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to regenerate data');
    } finally {
      setMutatingData(false);
    }
  };

  const handleResetDatabase = async () => {
    setMutatingData(true);
    try {
      await settingsService.resetData();
      showSuccess('Synthetic dealership collections cleared.');
      setResetDialogOpen(false);
      await loadSettingsPage();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to reset database');
    } finally {
      setMutatingData(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await settingsService.updateSettings({
        offerCosts,
        consentRules,
      });
      showSuccess('Offer cost overrides and consent governance rules saved.');
      await loadSettingsPage();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to save configuration');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleViewScenario = async (scenario) => {
    setScenarioLoading(scenario.key);
    try {
      const res = await customerService.getCustomers({ search: scenario.name }, 1, 1);
      const match = (res?.items || res?.customers || [])[0];
      const matchId = match?._id || match?.id;
      if (matchId) {
        navigate(`/customers/${matchId}`);
      } else {
        showWarning(
          `Scenario customer "${scenario.name}" not found. Click "Regenerate Data" above to seed demo scenarios.`
        );
      }
    } catch (err) {
      showError(err?.message || 'Unable to fetch scenario profile');
    } finally {
      setScenarioLoading('');
    }
  };

  const handleSortAudit = (field) => {
    if (auditSortField === field) {
      setAuditSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setAuditSortField(field);
      setAuditSortOrder('desc');
    }
  };

  const renderSortIcon = (field) => {
    if (auditSortField !== field) return <ArrowUpDown className="w-3 h-3 text-slate-400" />;
    return auditSortOrder === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#3b82f6]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#3b82f6]" />
    );
  };

  const sortedAuditLogs = useMemo(() => {
    const copy = [...auditLogs];
    const dir = auditSortOrder === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      const getVal = (log) => {
        switch (auditSortField) {
          case 'actor':
            return (log.actorName || log.actor || log.user?.email || '').toLowerCase();
          case 'action':
            return (log.action || '').toLowerCase();
          case 'entity':
            return (log.entity || log.entityType || '').toLowerCase();
          default:
            return new Date(log.createdAt || log.timestamp || 0).getTime();
        }
      };
      const av = getVal(a);
      const bv = getVal(b);
      if (typeof av === 'string') return av.localeCompare(bv) * dir;
      return (av - bv) * dir;
    });
    return copy;
  }, [auditLogs, auditSortField, auditSortOrder]);

  const toggleCollection = (name) => {
    setOpenCollections((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Settings, Governance & Data Admin</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Manage synthetic dealership seeding, offer economics, consent rules, demo scenarios,
            and audit logs.
          </p>
        </div>

        <button
          type="button"
          onClick={loadSettingsPage}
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
            onClick={loadSettingsPage}
            className="px-3 py-1 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* 1. Data Management Section */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#3b82f6]" />
            <h2 className="text-sm font-semibold text-slate-900">
              Synthetic Dealership Data Management
            </h2>
          </div>

          <div className="inline-flex items-center gap-2 text-xs">
            <span className="text-slate-500">Data Freshness:</span>
            <span className={`px-2.5 py-0.5 rounded-full font-semibold border ${status?.isSeeded ? 'bg-green-50 text-green-700 border-green-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
              {status?.latestModelRun?.runDate
                ? `Model run ${formatDate(status.latestModelRun.runDate, true)}`
                : status?.isSeeded ? 'Data seeded · model not run' : 'No data seeded'}
            </span>
          </div>
        </div>

        {/* Counts Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          {[
            { label: 'Customers', val: status?.collections?.customers },
            { label: 'Vehicles', val: status?.collections?.vehicles },
            { label: 'Service Orders', val: status?.collections?.serviceOrders },
            { label: 'Interventions', val: status?.collections?.interventions },
            { label: 'Campaigns', val: status?.collections?.campaigns },
          ].map((c) => (
            <div key={c.label} className="rounded-lg bg-gray-50 border border-gray-200 p-3">
              <p className="text-slate-500 text-[11px]">{c.label}</p>
              <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                {c.val === undefined ? '—' : formatNumber(c.val)}
              </p>
            </div>
          ))}
        </div>

        <p className="text-xs text-slate-600">
          Current records — production: {status ? formatNumber(status.dataOriginCounts?.production ?? 0) : '—'}, synthetic: {status ? formatNumber(status.dataOriginCounts?.synthetic ?? 0) : '—'}, unknown origin: {status ? formatNumber(status.dataOriginCounts?.unknown ?? 0) : '—'}. Regenerating replaces the existing demo dataset; it does not create real dealership data.
        </p>

        {/* Size Selector + Actions */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-2">
          <div className="flex-1 max-w-md">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Synthetic Cohort Size
            </label>
            <select
              value={datasetSize}
              onChange={(e) => setDatasetSize(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
            >
              {DATASET_SIZES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSeedDialogOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#3b82f6] hover:bg-blue-700 shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Regenerate Data</span>
            </button>

            <button
              type="button"
              onClick={() => setResetDialogOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Database</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Demo Scenarios Section */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-slate-900">Featured Prototype Scenarios</h2>
          <p className="text-xs text-slate-500">
            Jump directly to curated Customer 360 decision profiles demonstrating ServiceGuard
            logic.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DEMO_SCENARIOS.map((sc) => (
            <div
              key={sc.key}
              className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{sc.name}</h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      sc.riskBand === 'High'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {sc.riskBand} Risk
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#3b82f6] mt-0.5">{sc.title}</p>
                <p className="text-[11px] text-slate-500 mt-1">{sc.vehicle}</p>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{sc.summary}</p>
              </div>

              <div className="pt-3 border-t border-gray-200 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 truncate">{sc.recommendedOffer}</span>
                <button
                  type="button"
                  onClick={() => handleViewScenario(sc)}
                  disabled={scenarioLoading === sc.key}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#0f172a] hover:bg-slate-800 shrink-0"
                >
                  <span>{scenarioLoading === sc.key ? 'Opening...' : 'View Scenario'}</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Configuration Section */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#3b82f6]" />
            <h2 className="text-sm font-semibold text-slate-900">
              Offer Cost Overrides & Consent Governance
            </h2>
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#3b82f6] hover:bg-blue-700 disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingConfig ? 'Saving...' : 'Save Configuration'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Offer cost overrides */}
          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Intervention Unit Cost Overrides (₹)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {INTERVENTION_TYPES.map((item) => (
                <div
                  key={item.value}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-gray-200 bg-gray-50"
                >
                  <label className="text-xs font-medium text-slate-800 truncate">
                    {item.label}
                  </label>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-xs text-slate-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={offerCosts[item.value] ?? item.defaultCost}
                      onChange={(e) =>
                        setOfferCosts((prev) => ({
                          ...prev,
                          [item.value]: Number(e.target.value),
                        }))
                      }
                      className="w-20 px-2 py-1 text-xs rounded border border-gray-300 bg-white text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Consent rules toggles */}
          <div className="lg:col-span-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-green-600" />
              Consent & Outreach Guardrails
            </h3>

            <div className="space-y-2.5">
              {[
                {
                  key: 'enforceOptIn',
                  label: 'Enforce Customer Opt-In Consent',
                  desc: 'Block outbound WhatsApp/SMS/Email if customer consent flag is false.',
                },
                {
                  key: 'respectDndRegistry',
                  label: 'Respect TRAI DND / Suppression List',
                  desc: 'Automatically filter suppressed customers from batch campaigns.',
                },
                {
                  key: 'requireHumanApproval',
                  label: 'Require Human Advisor Approval',
                  desc: 'Queue AI-recommended messages for advisor review prior to send.',
                },
              ].map((rule) => (
                <label
                  key={rule.key}
                  className="flex items-start justify-between gap-3 p-3 rounded-lg border border-gray-200 bg-gray-50 cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{rule.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{rule.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(consentRules[rule.key])}
                    onChange={(e) =>
                      setConsentRules((prev) => ({ ...prev, [rule.key]: e.target.checked }))
                    }
                    className="mt-0.5 rounded border-gray-300 text-[#3b82f6] focus:ring-[#3b82f6]"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      </form>

      {/* 4. Audit Log Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              System Audit Log (Last 50 Actions)
            </h2>
          </div>
          <span className="text-xs text-slate-500">{sortedAuditLogs.length} entries</span>
        </div>

        {loading && auditLogs.length === 0 ? (
          <LoadingSpinner message="Loading audit log..." />
        ) : sortedAuditLogs.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={History}
              title="No audit events recorded"
              description="System actions such as data seeding, model runs, and outreach approvals will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-gray-50 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  {[
                    { key: 'actor', label: 'Actor' },
                    { key: 'action', label: 'Action' },
                    { key: 'entity', label: 'Entity' },
                    { key: 'timestamp', label: 'Timestamp' },
                  ].map((col) => (
                    <th
                      key={col.key}
                      onClick={() => handleSortAudit(col.key)}
                      className="py-3 px-4 cursor-pointer select-none hover:bg-gray-100 whitespace-nowrap"
                    >
                      <div className="inline-flex items-center gap-1">
                        <span>{col.label}</span>
                        {renderSortIcon(col.key)}
                      </div>
                    </th>
                  ))}
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sortedAuditLogs.map((log, idx) => (
                  <tr key={log._id || idx} className="hover:bg-gray-50">
                    <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {log.actorName || log.actor || log.user?.email || 'System'}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#3b82f6] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                      {log.entity || log.entityType || '—'}{' '}
                      {log.entityId ? `(${String(log.entityId).slice(-6)})` : ''}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                      {formatDate(log.createdAt || log.timestamp, true)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {log.details || log.notes || log.reason || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 5. Data Dictionary (Collapsible per Collection) */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex items-center gap-2 mb-4">
          <BookOpen className="w-4 h-4 text-[#3b82f6]" />
          <h2 className="text-sm font-semibold text-slate-900">DMS & AI Data Dictionary</h2>
        </div>

        <div className="space-y-2.5">
          {dictionary.map((col) => {
            const name = col.collection || col.name;
            const isOpen = Boolean(openCollections[name]);
            const fields = col.fields || col.schema || [];
            return (
              <div key={name} className="border border-gray-200 rounded-lg overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleCollection(name)}
                  className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100 flex items-center justify-between text-left transition-colors"
                >
                  <div>
                    <span className="text-xs font-bold text-slate-900">{name}</span>
                    {col.description && (
                      <span className="ml-2 text-xs text-slate-500">— {col.description}</span>
                    )}
                  </div>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="overflow-x-auto bg-white">
                    <table className="w-full text-left text-xs border-t border-gray-200">
                      <thead className="bg-gray-50/70 text-[11px] uppercase text-slate-500 border-b border-gray-100">
                        <tr>
                          <th className="py-2 px-4">Field</th>
                          <th className="py-2 px-4">Type</th>
                          <th className="py-2 px-4">Description</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {fields.map((f, fIdx) => (
                          <tr key={f.name || fIdx}>
                            <td className="py-2 px-4 font-mono font-medium text-slate-800">
                              {f.name || f.field}
                            </td>
                            <td className="py-2 px-4 text-[#3b82f6] font-medium">{f.type}</td>
                            <td className="py-2 px-4 text-slate-600">{f.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Confirm Dialogs */}
      <ConfirmDialog
        isOpen={seedDialogOpen}
        title="Regenerate Synthetic Dealership Dataset"
        message={`This will replace existing synthetic records with a fresh "${datasetSize}" dealership cohort and re-run risk scoring.`}
        details={[
          'Replaces existing Customers, Vehicles, ServiceOrders, and Appointments',
          'Replaces existing Interventions, Campaigns, and ModelRuns',
          'Preserves current user accounts; demo login accounts are created only if none exist',
          'Creates Priya Sharma, Rahul Verma, and Anita Rao scenario profiles',
        ]}
        variant="info"
        confirmLabel="Regenerate & Score"
        loading={mutatingData}
        onConfirm={handleSeedData}
        onCancel={() => setSeedDialogOpen(false)}
      />

      <ConfirmDialog
        isOpen={resetDialogOpen}
        title="Reset Synthetic Database"
        message="This destructive action will wipe all synthetic dealership customers, service history, campaigns, and model runs while preserving user accounts."
        details={[
          'All Customers, Vehicles, and Service Orders will be permanently deleted',
          'All Interventions and Campaign analytics will be cleared',
        ]}
        variant="danger"
        confirmLabel="Yes, Reset Database"
        loading={mutatingData}
        onConfirm={handleResetDatabase}
        onCancel={() => setResetDialogOpen(false)}
      />
    </div>
  );
}
