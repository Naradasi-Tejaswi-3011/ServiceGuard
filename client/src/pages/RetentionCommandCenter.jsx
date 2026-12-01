import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Download,
  RefreshCw,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Eye,
  Send,
  X,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Filter,
} from 'lucide-react';
import customerService from '../services/customerService';
import interventionService from '../services/interventionService';
import { useToast } from '../context/ToastContext';
import DefectionRadar from '../components/DefectionRadar';
import RiskBadge from '../components/RiskBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import OutreachEditor from '../components/OutreachEditor';
import DecisionWorkflow from '../components/DecisionWorkflow';
import { useAuth } from '../hooks/useAuth';
import {
  COLORS_MAP,
  CUSTOMER_SEGMENTS,
  DEALERSHIPS,
  INTERVENTION_LABELS,
  RISK_BANDS,
} from '../utils/constants';
import {
  formatCurrency,
  formatNumber,
  formatPercent,
  normalizeScorePercent,
  truncate,
} from '../utils/formatters';

function getCustomerId(row) {
  return row?._id || row?.id || row?.customerId;
}

function getCustomerName(customer) {
  return (
    customer?.name ||
    [customer?.firstName, customer?.lastName].filter(Boolean).join(' ') ||
    'Customer'
  );
}

function getVehicleLabel(row) {
  const v = row?.vehicle || row?.primaryVehicle;
  if (!v) return row?.vehicleName || '—';
  if (typeof v === 'string') return v;
  return [v.year, v.make, v.model, v.variant].filter(Boolean).join(' ') || '—';
}

function getRiskPercent(row) {
  const raw =
    row?.riskScore ??
    row?.defectionScore ??
    row?.defectionProbability ??
    row?.risk?.score ??
    row?.risk?.probability ??
    0;
  return normalizeScorePercent(raw);
}

function getRiskBand(row) {
  return row?.riskBand || row?.risk?.band || (getRiskPercent(row) >= 70 ? 'High' : getRiskPercent(row) >= 40 ? 'Medium' : 'Low');
}

function getRecommendedActionLabel(row) {
  const rec = row?.recommendedIntervention || row?.topIntervention || row?.bestAction;
  const raw =
    rec?.label ||
    rec?.title ||
    INTERVENTION_LABELS[rec?.interventionType || rec?.type] ||
    row?.recommendedAction ||
    rec?.type;
  return raw || 'Pending Analysis';
}

function getExpectedValue(row) {
  const rec = row?.recommendedIntervention || row?.topIntervention || row?.bestAction;
  return row?.expectedValue ?? rec?.expectedValue ?? rec?.expectedNetValue ?? 0;
}

function getStatus(row) {
  if (row?.suppressed || row?.consent === false) return 'Suppressed';
  return (
    row?.interventionStatus ||
    row?.recommendedIntervention?.status ||
    row?.status ||
    'Pending Review'
  );
}

export default function RetentionCommandCenter() {
  const navigate = useNavigate();
  const { role, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showSuccess, showError, showInfo } = useToast();
  const canApproveOutreach = role === 'admin' || role === 'service_manager';
  const canChooseDealership = role === 'admin';
  const assignedDealership = DEALERSHIPS.find(
    (dealership) => dealership.id === user?.dealershipId
  );

  // Filter state
  const [filters, setFilters] = useState({
    dealership: searchParams.get('dealership') || '',
    riskBand: searchParams.get('riskBand') || '',
    segment: searchParams.get('segment') || '',
    search: searchParams.get('search') || '',
    minRevenueAtRisk: searchParams.get('minRevenueAtRisk') || '',
    maxRevenueAtRisk: searchParams.get('maxRevenueAtRisk') || '',
  });
  const [searchInput, setSearchInput] = useState(filters.search);
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [limit, setLimit] = useState(20);

  // Sorting state
  const [sortField, setSortField] = useState('revenueAtRisk');
  const [sortOrder, setSortOrder] = useState('desc');

  // Data state
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [radarData, setRadarData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState([]);

  // Outreach Modal state
  const [modalCustomer, setModalCustomer] = useState(null);
  const [modalIntervention, setModalIntervention] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [sendingOutreach, setSendingOutreach] = useState(false);
  const [activeInterventionId, setActiveInterventionId] = useState(null);
  const [outreachChannel, setOutreachChannel] = useState('whatsapp');
  const [outreachMessages, setOutreachMessages] = useState({
    whatsapp: '',
    sms: '',
    email: { subject: '', body: '' },
  });

  // Debounce search text
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => {
        if (prev.search === searchInput) return prev;
        return { ...prev, search: searchInput };
      });
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRadarData(null);
    try {
      const result = await customerService.getCustomers(
        {
          ...filters,
          sortBy: sortField,
          sortOrder,
        },
        page,
        limit
      );
      const list = result?.items || result?.customers || [];
      setCustomers(list);
      setPagination(
        result?.pagination || {
          total: list.length,
          page,
          limit,
          totalPages: 1,
        }
      );

      setRadarData(result?.summary || null);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load at-risk customers');
    } finally {
      setLoading(false);
    }
  }, [filters, page, limit, sortField, sortOrder]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  // Client-side sorting backup so clicking column headers always produces visible deterministic sorting
  const sortedCustomers = useMemo(() => {
    const copy = [...customers];
    const dir = sortOrder === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      let aVal;
      let bVal;
      switch (sortField) {
        case 'name':
          aVal = (a.name || '').toLowerCase();
          bVal = (b.name || '').toLowerCase();
          return aVal.localeCompare(bVal) * dir;
        case 'vehicle':
          aVal = getVehicleLabel(a).toLowerCase();
          bVal = getVehicleLabel(b).toLowerCase();
          return aVal.localeCompare(bVal) * dir;
        case 'dealership':
          aVal = (a.dealership || '').toLowerCase();
          bVal = (b.dealership || '').toLowerCase();
          return aVal.localeCompare(bVal) * dir;
        case 'riskScore':
          aVal = getRiskPercent(a);
          bVal = getRiskPercent(b);
          return (aVal - bVal) * dir;
        case 'riskBand': {
          const order = { High: 3, Medium: 2, Low: 1 };
          aVal = order[getRiskBand(a)] || 0;
          bVal = order[getRiskBand(b)] || 0;
          return (aVal - bVal) * dir;
        }
        case 'revenueAtRisk':
          aVal = Number(a.revenueAtRisk ?? a.expectedRevenueAtRisk ?? 0);
          bVal = Number(b.revenueAtRisk ?? b.expectedRevenueAtRisk ?? 0);
          return (aVal - bVal) * dir;
        case 'recommendedAction':
          aVal = getRecommendedActionLabel(a).toLowerCase();
          bVal = getRecommendedActionLabel(b).toLowerCase();
          return aVal.localeCompare(bVal) * dir;
        case 'expectedValue':
          aVal = Number(getExpectedValue(a));
          bVal = Number(getExpectedValue(b));
          return (aVal - bVal) * dir;
        case 'status':
          aVal = getStatus(a).toLowerCase();
          bVal = getStatus(b).toLowerCase();
          return aVal.localeCompare(bVal) * dir;
        default:
          return 0;
      }
    });
    return copy;
  }, [customers, sortField, sortOrder]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const renderSortIcon = (field) => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 text-slate-400" />;
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#3b82f6]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#3b82f6]" />
    );
  };

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (value) nextParams.set(key, value);
    else nextParams.delete(key);
    setSearchParams(nextParams, { replace: true });
  };

  const clearFilters = () => {
    setSearchInput('');
    setFilters({
      dealership: '',
      riskBand: '',
      segment: '',
      search: '',
      minRevenueAtRisk: '',
      maxRevenueAtRisk: '',
    });
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === sortedCustomers.length && sortedCustomers.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(sortedCustomers.map((c) => getCustomerId(c)).filter(Boolean));
    }
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportCSV = async (idsOnly = false) => {
    setExporting(true);
    try {
      if (idsOnly && selectedIds.length > 0) {
        const selectedRows = sortedCustomers.filter((c) => selectedIds.includes(getCustomerId(c)));
        const headers = [
          'Customer Name',
          'Vehicle',
          'Dealership',
          'Risk %',
          'Risk Band',
          'Revenue at Risk (INR)',
          'Recommended Action',
          'Expected Value (INR)',
          'Status',
        ];
        const csvLines = [
          headers.join(','),
          ...selectedRows.map((row) =>
            [
              `"${getCustomerName(row).replace(/"/g, '""')}"`,
              `"${getVehicleLabel(row).replace(/"/g, '""')}"`,
              `"${(row.dealership || '').replace(/"/g, '""')}"`,
              getRiskPercent(row),
              getRiskBand(row),
              Number(row.revenueAtRisk ?? row.expectedRevenueAtRisk ?? 0),
              `"${getRecommendedActionLabel(row).replace(/"/g, '""')}"`,
              Number(getExpectedValue(row)),
              getStatus(row),
            ].join(',')
          ),
        ];
        const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `serviceguard-selected-${selectedIds.length}.csv`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        showSuccess(`Exported ${selectedIds.length} selected customer records.`);
      } else {
        await customerService.exportCSV(filters);
        showSuccess('Retention cohort CSV downloaded.');
      }
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'CSV export failed');
    } finally {
      setExporting(false);
    }
  };

  const openOutreachModal = async (row) => {
    const id = getCustomerId(row);
    setModalCustomer(row);
    setModalIntervention(row?.recommendedIntervention || null);
    setModalLoading(true);
    setActiveInterventionId(
      row?.recommendedIntervention?._id ||
        row?.recommendedIntervention?.id ||
        row?.interventionId ||
        null
    );

    try {
      const [preview, recs] = await Promise.all([
        customerService.getOutreachPreview(id).catch(() => null),
        customerService.getRecommendations(id).catch(() => null),
      ]);

      const saved = recs?.savedInterventions || recs?.interventions || [];
      const ranked = Array.isArray(recs)
        ? recs
        : recs?.rankedInterventions || recs?.recommendations || [];
      const recList = (ranked.length ? ranked : saved).map((recommendation) => {
        const existing = saved.find(
          (item) => item.interventionType === recommendation.interventionType
        );
        return existing ? { ...recommendation, ...existing } : recommendation;
      });
      const topRec =
        saved.find((item) =>
          ['Approved', 'Pending Approval'].includes(item.decisionStatus)
        ) ||
        saved[0] ||
        row?.recommendedIntervention ||
        recList[0];
      if (topRec?._id || topRec?.id) {
        setActiveInterventionId(topRec._id || topRec.id);
      }
      setModalIntervention(topRec || null);
      const savedChannel = String(
        topRec?.outreachDraft?.channel || topRec?.channel || ''
      ).toLowerCase();
      setOutreachChannel(['whatsapp', 'sms', 'email'].includes(savedChannel) ? savedChannel : 'whatsapp');

      const messages = preview?.messages || preview || {};
      const savedMessages = topRec?.outreachDraft?.messages || {};
      const vehicleName = getVehicleLabel(row);
      const actionLabel = getRecommendedActionLabel(row);

      setOutreachMessages({
        whatsapp:
          savedMessages.whatsapp ||
          messages.whatsapp ||
          `Hi ${getCustomerName(row)}, your ${vehicleName} is due for periodic maintenance at ${
            row.dealership || 'our dealership'
          }. We've reserved ${actionLabel} for your convenience. Reply YES to confirm a slot.`,
        sms:
          savedMessages.sms ||
          messages.sms ||
          `ServiceGuard Alert: Your ${vehicleName} is due for service. Enjoy ${actionLabel} at ${
            row.dealership || 'Service Center'
          }. Book your bay today.`,
        email:
          {
            subject:
              savedMessages.email?.subject ||
              (typeof messages.email === 'object' && messages.email !== null
                ? messages.email.subject
                : '') ||
              `Priority Service Benefit for Your ${vehicleName}`,
            body:
              savedMessages.email?.body ||
              (typeof messages.email === 'object' && messages.email !== null
                ? messages.email.body
                : messages.email) ||
              `Dear ${getCustomerName(row)},\n\nWe noticed your ${vehicleName} is ready for its next scheduled inspection. To ensure uninterrupted factory-grade care, we are offering ${actionLabel}.\n\nWarm regards,\n${
                row.dealership || 'Service Team'
              }`,
          },
      });
    } finally {
      setModalLoading(false);
    }
  };

  const handleEditOutreach = (channel, value) => {
    setOutreachMessages((prev) => ({ ...prev, [channel]: value }));
  };

  const handleApproveOutreach = async (channel, allMessages) => {
    if (!modalCustomer) return;
    if (!canApproveOutreach) {
      showError('Advisor role is prepare-only. A Service Manager or Admin must approve outreach.');
      return;
    }
    setSendingOutreach(true);
    try {
      let targetId = activeInterventionId;
      if (!targetId) {
        const generated = await interventionService.generateRecommendations({
          customerId: getCustomerId(modalCustomer),
        });
        const list = Array.isArray(generated)
          ? generated
          : generated?.recommendations || generated?.interventions || [];
        targetId = list[0]?._id || list[0]?.id || generated?._id || generated?.id;
        setActiveInterventionId(targetId);
      }

      if (targetId) {
        const response = await interventionService.approve(targetId, {
          channel,
          messages: allMessages,
          reason: 'Reviewed in Retention workspace',
        });
        setModalIntervention(response?.data || response);
      } else {
        throw new Error('Could not create or locate an intervention for approval.');
      }
      showSuccess(`Outreach draft approved for ${getCustomerName(modalCustomer)}`);
      await fetchCustomers();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to approve outreach');
    } finally {
      setSendingOutreach(false);
    }
  };

  const handleSaveOutreachDraft = async (channel, allMessages) => {
    if (!modalCustomer) return;
    if (role !== 'advisor') {
      showError('Only an Advisor can submit a draft for review.');
      return;
    }
    setSendingOutreach(true);
    try {
      let targetId = activeInterventionId;
      if (!targetId) {
        const generated = await interventionService.generateRecommendations({
          customerId: getCustomerId(modalCustomer),
        });
        const list = Array.isArray(generated)
          ? generated
          : generated?.recommendations || generated?.interventions || generated?.items || [];
        targetId = list[0]?._id || list[0]?.id || generated?._id || generated?.id;
      }

      if (!targetId) {
        throw new Error('Could not create or locate an intervention for this draft.');
      }
      setActiveInterventionId(targetId);
      const response = await interventionService.saveDraft(targetId, {
        channel,
        messages: allMessages,
        reason: 'Advisor submitted draft from Retention workspace',
      });
      setModalIntervention(response?.data || response);
      showSuccess(`Draft saved for ${getCustomerName(modalCustomer)} and queued for review.`);
      await fetchCustomers();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to save outreach draft');
    } finally {
      setSendingOutreach(false);
    }
  };

  const handleSendOutreach = async (channel, allMessages) => {
    if (!modalCustomer) return;
    if (!canApproveOutreach) {
      showError('Advisor role is prepare-only. A Service Manager or Admin must record simulated outreach.');
      return;
    }
    setSendingOutreach(true);
    try {
      let targetId = activeInterventionId;
      if (!targetId) {
        const generated = await interventionService.generateRecommendations({
          customerId: getCustomerId(modalCustomer),
        });
        const list = Array.isArray(generated)
          ? generated
          : generated?.recommendations || generated?.interventions || [];
        targetId = list[0]?._id || list[0]?.id || generated?._id || generated?.id;
        setActiveInterventionId(targetId);
      }

      if (targetId) {
        await interventionService.send(targetId, {
          channel,
          message: allMessages[channel],
        });
      } else {
        throw new Error('Could not locate an approved intervention to simulate.');
      }
      showSuccess(`Simulated ${channel.toUpperCase()} outreach outcome recorded for ${getCustomerName(modalCustomer)}`);
      setModalCustomer(null);
      await fetchCustomers();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to send outreach');
    } finally {
      setSendingOutreach(false);
    }
  };

  const handleQuadrantFilter = (quadrantKey) => {
    if (quadrantKey === 'Recovered') {
      showInfo('Showing all customers; sort by Status or visit Recovery Dashboard for recovered cohorts.');
      return;
    }
    updateFilter('riskBand', filters.riskBand === quadrantKey ? '' : quadrantKey);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Retention Command Center</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Prioritize customers by expected service revenue at risk, review best-fit actions, and
            track simulated recovery outcomes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchCustomers()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-gray-300 hover:bg-gray-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => handleExportCSV(false)}
            disabled={exporting || customers.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#0f172a] hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      <DecisionWorkflow activeStep={1} />

      {/* Defection Radar */}
      <DefectionRadar data={radarData} onSelectQuadrant={handleQuadrantFilter} />

      {/* Filters Panel */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Filter className="w-3.5 h-3.5" />
            <span>Cohort Filters</span>
          </div>
          {(filters.dealership ||
            filters.riskBand ||
            filters.segment ||
            filters.search ||
            filters.minRevenueAtRisk ||
            filters.maxRevenueAtRisk) && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#3b82f6] hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              Reset all filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {/* Search */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search customer, vehicle, or ID..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#3b82f6] focus:border-transparent"
            />
          </div>

          {/* Dealership */}
          {canChooseDealership ? (
            <select
              value={filters.dealership}
              onChange={(e) => updateFilter('dealership', e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
            >
              <option value="">All Dealerships</option>
              {DEALERSHIPS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center rounded-lg border border-gray-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              {assignedDealership?.name || 'No dealership assigned'}
            </div>
          )}

          {/* Risk Band */}
          <select
            value={filters.riskBand}
            onChange={(e) => updateFilter('riskBand', e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
          >
            <option value="">All Risk Bands</option>
            {RISK_BANDS.map((band) => (
              <option key={band} value={band}>
                {band} Risk
              </option>
            ))}
          </select>

          {/* Segment */}
          <select
            value={filters.segment}
            onChange={(e) => updateFilter('segment', e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
          >
            <option value="">All Segments</option>
            {CUSTOMER_SEGMENTS.map((seg) => (
              <option key={seg} value={seg}>
                {seg}
              </option>
            ))}
          </select>

          {/* Revenue at Risk Range */}
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min="0"
              placeholder="Min ₹"
              value={filters.minRevenueAtRisk}
              onChange={(e) => updateFilter('minRevenueAtRisk', e.target.value)}
              className="w-1/2 px-2.5 py-2 text-xs rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
            />
            <input
              type="number"
              min="0"
              placeholder="Max ₹"
              value={filters.maxRevenueAtRisk}
              onChange={(e) => updateFilter('maxRevenueAtRisk', e.target.value)}
              className="w-1/2 px-2.5 py-2 text-xs rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
            />
          </div>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-blue-900">
            {selectedIds.length} customer{selectedIds.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleExportCSV(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#3b82f6] text-white hover:bg-blue-700"
            >
              <Download className="w-3.5 h-3.5" />
              Bulk Export CSV
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-gray-300 hover:bg-gray-50"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchCustomers}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Data Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSpinner message="Fetching retention command queue..." />
        ) : sortedCustomers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={Object.values(filters).some(Boolean) ? 'No customers match these filters' : 'No customers to review yet'}
              description={
                Object.values(filters).some(Boolean)
                  ? 'Clear filters to see the full customer queue, or change your search.'
                  : 'Customer records are not available for this dealership. Ask your platform administrator to check the data connection.'
              }
              actionLabel={Object.values(filters).some(Boolean) ? 'Clear filters' : undefined}
              onAction={Object.values(filters).some(Boolean) ? clearFilters : undefined}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-3 w-9">
                      <input
                        type="checkbox"
                        checked={
                          sortedCustomers.length > 0 &&
                          selectedIds.length === sortedCustomers.length
                        }
                        onChange={toggleSelectAll}
                        aria-label="Select all customers on page"
                        className="rounded border-gray-300 text-[#3b82f6] focus:ring-[#3b82f6]"
                      />
                    </th>
                    {[
                      { key: 'name', label: 'Customer' },
                      { key: 'vehicle', label: 'Vehicle' },
                      { key: 'dealership', label: 'Dealership' },
                      { key: 'riskScore', label: 'Risk %' },
                      { key: 'riskBand', label: 'Risk Band' },
                      { key: 'revenueAtRisk', label: 'Revenue at Risk' },
                      { key: 'recommendedAction', label: 'Recommended Action' },
                      { key: 'expectedValue', label: 'Expected Value' },
                      { key: 'status', label: 'Status' },
                    ].map((col) => (
                      <th
                        key={col.key}
                        onClick={() => handleSort(col.key)}
                        className="py-3 px-3 cursor-pointer select-none hover:bg-gray-100 whitespace-nowrap"
                      >
                        <div className="inline-flex items-center gap-1">
                          <span>{col.label}</span>
                          {renderSortIcon(col.key)}
                        </div>
                      </th>
                    ))}
                    <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {sortedCustomers.map((row) => {
                    const id = getCustomerId(row);
                    const riskPct = getRiskPercent(row);
                    const band = getRiskBand(row);
                    const status = getStatus(row);
                    const statusStyle =
                      COLORS_MAP.status[status] ||
                      'bg-slate-100 text-slate-700 border-slate-200';
                    const checked = selectedIds.includes(id);

                    return (
                      <tr
                        key={id}
                        onClick={() => navigate(`/customers/${id}`)}
                        className={`cursor-pointer transition-colors ${
                          checked ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td
                          className="py-2.5 px-3"
                          onClick={(e) => {
                            e.stopPropagation();
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectRow(id)}
                            aria-label={`Select ${getCustomerName(row)}`}
                            className="rounded border-gray-300 text-[#3b82f6] focus:ring-[#3b82f6]"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 whitespace-nowrap">
                            {getCustomerName(row)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.segment || row.upliftSegment || 'Standard'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                          {truncate(getVehicleLabel(row), 28)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {truncate(row.dealership || '—', 24)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatPercent(riskPct)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <RiskBadge band={band} />
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatCurrency(row.revenueAtRisk ?? row.expectedRevenueAtRisk ?? 0)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                          {truncate(getRecommendedActionLabel(row), 26)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-green-600 tabular-nums whitespace-nowrap">
                          {formatCurrency(getExpectedValue(row))}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusStyle}`}
                          >
                            {status}
                          </span>
                        </td>
                        <td
                          className="py-2.5 px-3 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => navigate(`/customers/${id}`)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-700 bg-white border border-gray-300 hover:bg-gray-50"
                              title="Open Customer 360"
                            >
                              <Eye className="w-3 h-3" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openOutreachModal(row)}
                              disabled={status === 'Suppressed'}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-white bg-[#3b82f6] hover:bg-blue-700 disabled:opacity-40"
                              title={canApproveOutreach ? 'Review outreach draft' : 'Prepare an outreach draft'}
                            >
                              <Send className="w-3 h-3" />
                              <span>{canApproveOutreach ? 'Review' : 'Prepare'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-3 border-t border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <div className="flex items-center gap-3">
                <span>
                  Showing page{' '}
                  <strong className="text-slate-900">{pagination.page || page}</strong> of{' '}
                  <strong className="text-slate-900">{pagination.totalPages || 1}</strong> (
                  {formatNumber(pagination.total ?? sortedCustomers.length)} total customers)
                </span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="px-2 py-1 rounded border border-gray-300 bg-white text-xs"
                >
                  {[10, 20, 50, 100].map((size) => (
                    <option key={size} value={size}>
                      {size} / page
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={(pagination.page || page) <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-300 text-slate-700 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={(pagination.page || page) >= (pagination.totalPages || 1)}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-300 text-slate-700 hover:bg-gray-100 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Outreach Modal */}
      {modalCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-2xl w-full bg-white rounded-xl shadow-xl overflow-hidden border border-gray-200">
            <div className="px-5 py-3.5 bg-[#0f172a] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">
                  {canApproveOutreach ? 'Review Retention Outreach' : 'Prepare Outreach Draft'}
                </h3>
                <p className="text-xs text-slate-300">
                  {getCustomerName(modalCustomer)} • {getVehicleLabel(modalCustomer)} •{' '}
                  {formatPercent(getRiskPercent(modalCustomer))} Risk
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalCustomer(null)}
                className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800"
                aria-label="Close outreach modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4">
              {modalLoading ? (
                <LoadingSpinner message="Generating personalized outreach preview..." />
              ) : (
                <OutreachEditor
                  message={outreachMessages}
                  onEdit={handleEditOutreach}
                  onSaveDraft={handleSaveOutreachDraft}
                  onApprove={handleApproveOutreach}
                  onSend={handleSendOutreach}
                  loading={sendingOutreach}
                  customerName={getCustomerName(modalCustomer)}
                  consentStatus={
                    (modalCustomer.marketingConsent ?? modalCustomer.consent) === true &&
                    modalCustomer.optOut === false &&
                    modalCustomer.manualSuppression !== true &&
                    modalCustomer.suppressed !== true &&
                    modalCustomer.upliftSegment !== 'Negative-response risk'
                  }
                  status={modalIntervention?.decisionStatus || getStatus(modalCustomer)}
                  canApprove={canApproveOutreach}
                  canSaveDraft={role === 'advisor'}
                  canSimulate={canApproveOutreach}
                  activeChannel={outreachChannel}
                  onChannelChange={setOutreachChannel}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
