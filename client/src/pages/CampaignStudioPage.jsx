import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Megaphone,
  Send,
  Users,
  IndianRupee,
  TrendingUp,
  CalendarCheck,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  AlertCircle,
  RefreshCw,
  BarChart3,
  X,
} from 'lucide-react';
import campaignService from '../services/campaignService';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import {
  CAMPAIGN_TYPES,
  CHANNELS,
  COLORS_MAP,
  CUSTOMER_SEGMENTS,
  DEALERSHIPS,
  OFFER_TYPES,
  RISK_BANDS,
} from '../utils/constants';
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
} from '../utils/formatters';

const SIMULATION_TARGET_LIMIT = 150;

function buildDefaultTemplate(offerType, campaignType) {
  return `Hi {{customerName}}, your {{vehicleModel}} is due for service (${campaignType}). As a valued owner, enjoy ${offerType} when you book with {{dealership}} before {{expiryDate}}. Reply YES to reserve a priority bay.`;
}

function getCampaignMetrics(campaign) {
  const metrics = campaign.metrics || campaign;
  const sent = Number(
    metrics.sent ?? metrics.sentCount ?? metrics.targetCount ?? metrics.totalSent ?? metrics.totalTargeted ?? 0
  );
  const recovered = Number(metrics.revenueRecovered ?? metrics.recoveredRevenue ?? 0);
  const totalCost = Number(metrics.totalCost ?? 0);

  return {
    sent,
    deliveryRate: Number(
      metrics.deliveryRate ?? (sent > 0 ? (Number(metrics.delivered || 0) / sent) * 100 : 0)
    ),
    responseRate: Number(
      metrics.responseRate ?? (sent > 0 ? (Number(metrics.responseCount || 0) / sent) * 100 : 0)
    ),
    bookingRate: Number(
      metrics.bookingRate ?? (sent > 0 ? (Number(metrics.booked || 0) / sent) * 100 : 0)
    ),
    recovered,
    roi: Number(metrics.roi ?? (totalCost > 0 ? recovered / totalCost : 0)),
  };
}

export default function CampaignStudioPage() {
  const { showSuccess, showError } = useToast();

  // Form state
  const [form, setForm] = useState({
    name: 'Q4 Post-Warranty Win-Back Drive',
    type: CAMPAIGN_TYPES[0],
    channel: 'WhatsApp',
    offerType: OFFER_TYPES[0],
    targetDealership: '',
    targetRiskBand: 'High',
    targetSegment: '',
    sendDate: new Date().toISOString().slice(0, 10),
    costPerContact: 45,
    messageTemplate: buildDefaultTemplate(OFFER_TYPES[0], CAMPAIGN_TYPES[0]),
  });
  const [messageEdited, setMessageEdited] = useState(false);

  // Reach estimation from live cohort count
  const [audiencePreview, setAudiencePreview] = useState({
    totalInScope: 0,
    eligible: 0,
    selectedForSimulation: 0,
    targetLimit: SIMULATION_TARGET_LIMIT,
    consentExcluded: 0,
    optOutExcluded: 0,
  });
  const [estimatingReach, setEstimatingReach] = useState(false);
  const [audiencePreviewError, setAudiencePreviewError] = useState(null);
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);

  // Campaigns list & sorting
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortField, setSortField] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  // Launch confirmation
  const [launchConfirmOpen, setLaunchConfirmOpen] = useState(false);
  const [launching, setLaunching] = useState(false);

  // Selected campaign breakdown
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [breakdown, setBreakdown] = useState(null);
  const [responses, setResponses] = useState([]);
  const [breakdownLoading, setBreakdownLoading] = useState(false);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await campaignService.getCampaigns();
      const list = Array.isArray(res) ? res : res?.campaigns || res?.items || [];
      setCampaigns(list);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load campaigns');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  // Estimate target reach from live customers endpoint when target filters change
  useEffect(() => {
    let cancelled = false;
    async function estimateAudience() {
      setEstimatingReach(true);
      try {
        const res = await campaignService.previewAudience({
          dealershipId: form.targetDealership || 'ALL',
          targetRiskBand: form.targetRiskBand || 'ALL',
          targetSegment: form.targetSegment || 'ALL',
          limit: SIMULATION_TARGET_LIMIT,
        });
        if (!cancelled) {
          setAudiencePreview({
            totalInScope: Number(res?.data?.totalInScope ?? res?.totalInScope ?? 0),
            eligible: Number(res?.data?.eligible ?? res?.eligible ?? 0),
            selectedForSimulation: Number(
              res?.data?.selectedForSimulation ?? res?.selectedForSimulation ?? 0
            ),
            targetLimit: Number(res?.data?.targetLimit ?? res?.targetLimit ?? SIMULATION_TARGET_LIMIT),
            consentExcluded: Number(res?.data?.consentExcluded ?? res?.consentExcluded ?? 0),
            optOutExcluded: Number(res?.data?.optOutExcluded ?? res?.optOutExcluded ?? 0),
          });
          setAudiencePreviewError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setAudiencePreviewError(
            err?.response?.data?.message || err?.message || 'Unable to load audience preview.'
          );
        }
      } finally {
        if (!cancelled) {
          setEstimatingReach(false);
        }
      }
    }
    estimateAudience();
    return () => {
      cancelled = true;
    };
  }, [form.targetDealership, form.targetRiskBand, form.targetSegment, previewRefreshKey]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (!messageEdited && (field === 'offerType' || field === 'type')) {
        next.messageTemplate = buildDefaultTemplate(
          field === 'offerType' ? value : prev.offerType,
          field === 'type' ? value : prev.type
        );
      }
      return next;
    });
  };

  // Projected economics
  const projections = useMemo(() => {
    const reach = Number(audiencePreview.selectedForSimulation) || 0;
    const unitCost = Number(form.costPerContact) || 0;
    const baseConversion =
      form.targetRiskBand === 'High'
        ? 0.22
        : form.targetRiskBand === 'Medium'
        ? 0.28
        : form.targetRiskBand === 'Low'
        ? 0.14
        : 0.23;
    const channelMultiplier = form.channel === 'WhatsApp' ? 1.15 : form.channel === 'Phone Call' ? 1.25 : 1.0;
    const expectedBookings = Math.round(reach * baseConversion * channelMultiplier);
    const avgRoTicket = 9800;
    const expectedRevenueRecovery = expectedBookings * avgRoTicket;
    const offerUnitRedemptionCost = form.offerType.includes('15%')
      ? 1100
      : form.offerType.includes('Voucher')
      ? 1500
      : 450;
    const estimatedCost = reach * unitCost + expectedBookings * offerUnitRedemptionCost;

    return {
      reach,
      estimatedCost,
      expectedBookings,
      expectedRevenueRecovery,
    };
  }, [audiencePreview.selectedForSimulation, form.costPerContact, form.targetRiskBand, form.channel, form.offerType]);

  const handleLaunch = async () => {
    if (!form.name.trim()) {
      showError('Please provide a campaign name.');
      setLaunchConfirmOpen(false);
      return;
    }
    if (audiencePreviewError) {
      showError('Refresh the audience preview before launching.');
      setLaunchConfirmOpen(false);
      return;
    }
    if (audiencePreview.selectedForSimulation === 0) {
      showError('No eligible customers match these filters. Adjust the dealership, risk band, or segment before launching.');
      setLaunchConfirmOpen(false);
      return;
    }

    setLaunching(true);
    try {
      const created = await campaignService.createCampaign({
        name: form.name.trim(),
        campaignType: form.type,
        channel: form.channel,
        offerType: form.offerType,
        dealershipId: form.targetDealership || 'ALL',
        targetRiskBand: form.targetRiskBand || 'ALL',
        targetSegment: form.targetSegment || 'ALL',
        sendDate: form.sendDate,
        costPerContact: Number(form.costPerContact) || 0,
        messageTemplate: form.messageTemplate,
        estimatedReach: projections.reach,
        estimatedCost: projections.estimatedCost,
      });

      const createdId = created?._id || created?.id || created?.campaign?._id || created?.campaign?.id;
      if (createdId) {
        await campaignService.launchCampaign(createdId, { limit: SIMULATION_TARGET_LIMIT });
      } else {
        throw new Error('Campaign was created but the server did not return its identifier.');
      }

      showSuccess(`Campaign "${form.name}" simulation completed. No messages were sent.`);
      setLaunchConfirmOpen(false);
      await loadCampaigns();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to launch campaign');
    } finally {
      setLaunching(false);
    }
  };

  const handleSelectCampaign = async (campaign) => {
    const id = campaign?._id || campaign?.id;
    setSelectedCampaign(campaign);
    setBreakdownLoading(true);
    try {
      const [perf, resp] = await Promise.all([
        campaignService.getPerformance(id).catch(() => null),
        campaignService.getResponses(id).catch(() => null),
      ]);
      setBreakdown(perf || campaign);
      const respList = Array.isArray(resp) ? resp : resp?.responses || resp?.items || [];
      setResponses(respList);
    } finally {
      setBreakdownLoading(false);
    }
  };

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

  const sortedCampaigns = useMemo(() => {
    const copy = [...campaigns];
    const dir = sortOrder === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      const getVal = (c) => {
        const metrics = getCampaignMetrics(c);
        switch (sortField) {
          case 'name':
            return (c.name || '').toLowerCase();
          case 'sent':
            return metrics.sent;
          case 'deliveryRate':
            return metrics.deliveryRate;
          case 'responseRate':
            return metrics.responseRate;
          case 'bookingRate':
            return metrics.bookingRate;
          case 'revenueRecovered':
            return metrics.recovered;
          case 'roi':
            return metrics.roi;
          default:
            return new Date(c.createdAt || c.sendDate || 0).getTime();
        }
      };
      const av = getVal(a);
      const bv = getVal(b);
      if (typeof av === 'string') return av.localeCompare(bv) * dir;
      return (av - bv) * dir;
    });
    return copy;
  }, [campaigns, sortField, sortOrder]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Campaign Studio</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Configure targeted omnichannel retention drives, preview projected ROI, and track
            closed-loop service bookings.
          </p>
        </div>

        <button
          type="button"
          onClick={loadCampaigns}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-gray-300 hover:bg-gray-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Campaigns</span>
        </button>
      </div>

      {/* Builder Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Panel: Configuration Form */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
            <Megaphone className="w-4 h-4 text-[#3b82f6]" />
            <h2 className="text-sm font-semibold text-slate-900">1. Campaign Configuration</h2>
          </div>

          <div className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Campaign Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                placeholder="e.g., Monsoon Battery & Brake Retention Drive"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Campaign Type</label>
                <select
                  value={form.type}
                  onChange={(e) => handleFieldChange('type', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                >
                  {CAMPAIGN_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Primary Channel</label>
                <select
                  value={form.channel}
                  onChange={(e) => handleFieldChange('channel', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                >
                  {CHANNELS.map((ch) => (
                    <option key={ch.value} value={ch.value}>
                      {ch.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Offer Incentive</label>
              <select
                value={form.offerType}
                onChange={(e) => handleFieldChange('offerType', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
              >
                {OFFER_TYPES.map((offer) => (
                  <option key={offer} value={offer}>
                    {offer}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Dealership</label>
                <select
                  value={form.targetDealership}
                  onChange={(e) => handleFieldChange('targetDealership', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                >
                  <option value="">All Dealerships</option>
                  {DEALERSHIPS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Risk Band</label>
                <select
                  value={form.targetRiskBand}
                  onChange={(e) => handleFieldChange('targetRiskBand', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                >
                  <option value="">All Risk Bands</option>
                  {RISK_BANDS.map((band) => (
                    <option key={band} value={band}>
                      {band} Risk
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Segment</label>
                <select
                  value={form.targetSegment}
                  onChange={(e) => handleFieldChange('targetSegment', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                >
                  <option value="">All Segments</option>
                  {CUSTOMER_SEGMENTS.map((seg) => (
                    <option key={seg} value={seg}>
                      {seg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Send Date</label>
                <input
                  type="date"
                  value={form.sendDate}
                  onChange={(e) => handleFieldChange('sendDate', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Cost per Contact (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.costPerContact}
                  onChange={(e) => handleFieldChange('costPerContact', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Campaign Preview & Launch */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#3b82f6]" />
                <h2 className="text-sm font-semibold text-slate-900">
                  2. Reach & Recovery Projection
                </h2>
              </div>
              <span className="text-[11px] text-slate-500">
                {estimatingReach ? 'Calculating audience...' : 'Consent-filtered cohort'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Eligible for Outreach</span>
                  <Users className="w-3.5 h-3.5 text-[#3b82f6]" />
                </div>
                <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                  {formatNumber(projections.reach)}
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Estimated Total Cost</span>
                  <IndianRupee className="w-3.5 h-3.5 text-slate-600" />
                </div>
                <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(projections.estimatedCost)}
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Expected Bookings</span>
                  <CalendarCheck className="w-3.5 h-3.5 text-blue-600" />
                </div>
                <p className="mt-1.5 text-xl font-bold text-[#3b82f6] tabular-nums">
                  {formatNumber(projections.expectedBookings)}
                </p>
              </div>

              <div className="rounded-xl border border-green-200 bg-green-50/70 p-3.5">
                <div className="flex items-center justify-between text-xs text-green-800">
                  <span>Expected Revenue Recovery</span>
                  <TrendingUp className="w-3.5 h-3.5 text-green-600" />
                </div>
                <p className="mt-1.5 text-xl font-bold text-green-700 tabular-nums">
                  {formatCompactCurrency(projections.expectedRevenueRecovery)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:grid-cols-4">
              <div>
                <p className="text-slate-500">In-scope customers</p>
                <p className="mt-0.5 font-bold text-slate-900 tabular-nums">
                  {formatNumber(audiencePreview.totalInScope)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Eligible & consented</p>
                <p className="mt-0.5 font-bold text-green-700 tabular-nums">
                  {formatNumber(audiencePreview.eligible)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Selected for simulation</p>
                <p className="mt-0.5 font-bold text-blue-700 tabular-nums">
                  {formatNumber(audiencePreview.selectedForSimulation)}
                  <span className="ml-1 text-[10px] font-normal text-slate-500">
                    (up to {formatNumber(audiencePreview.targetLimit)})
                  </span>
                </p>
              </div>
              <div>
                <p className="text-slate-500">Excluded from outreach</p>
                <p className="mt-0.5 font-bold text-amber-700 tabular-nums">
                  {formatNumber(audiencePreview.consentExcluded + audiencePreview.optOutExcluded)}
                </p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Exclusions: {formatNumber(audiencePreview.consentExcluded)} without recorded marketing consent;{' '}
              {formatNumber(audiencePreview.optOutExcluded)} opted out or missing opt-out status. Exclusion groups are non-overlapping.
            </p>
            <p className="text-[11px] text-slate-500">
              Filters: {form.targetDealership ? DEALERSHIPS.find((d) => d.id === form.targetDealership)?.name : 'All dealerships'}
              {' • '} {form.targetRiskBand || 'All risk bands'}
              {' • '} {form.targetSegment || 'All segments'}
            </p>
            <p className="text-[11px] text-slate-500">
              Projected bookings and revenue are illustrative estimates based on fixed demo assumptions, not measured campaign results.
            </p>
            {audiencePreview.eligible === 0 && !estimatingReach && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                No eligible customers match these filters. Change the target filters before launching.
              </div>
            )}
            {audiencePreviewError && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
                <span>{audiencePreviewError}</span>
                <button
                  type="button"
                  onClick={() => setPreviewRefreshKey((key) => key + 1)}
                  className="shrink-0 font-semibold underline"
                >
                  Retry
                </button>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  Editable Message Template ({form.channel.toUpperCase()})
                </label>
                <span className="text-[11px] text-slate-400">
                  Variables: {'{{customerName}}'}, {'{{vehicleModel}}'}, {'{{dealership}}'}
                </span>
              </div>
              <textarea
                rows={4}
                value={form.messageTemplate}
                onChange={(e) => {
                  setMessageEdited(true);
                  handleFieldChange('messageTemplate', e.target.value);
                }}
                className="w-full px-3 py-2 text-xs text-slate-800 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#3b82f6] leading-relaxed"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500">
              Demo only: running this campaign creates simulated sends and outcomes. No messages are delivered.
            </p>
            <button
              type="button"
              onClick={() => setLaunchConfirmOpen(true)}
              disabled={estimatingReach || Boolean(audiencePreviewError) || audiencePreview.selectedForSimulation === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#3b82f6] hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 shadow-sm shrink-0 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Run Campaign Simulation</span>
            </button>
          </div>
        </div>
      </div>

      {/* Campaign List Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Campaign Performance Ledger</h2>
            <p className="text-xs text-slate-500">
              Click any campaign row to inspect detailed response and booking attribution.
            </p>
          </div>
          <span className="text-xs text-slate-500">{campaigns.length} campaigns</span>
        </div>

        {error && (
          <div className="m-4 bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadCampaigns}
              className="px-3 py-1 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-700"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <LoadingSpinner message="Loading campaign ledger..." />
        ) : sortedCampaigns.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Megaphone}
              title="No campaigns launched yet"
              description="Use the Campaign Studio builder above to configure and launch your first retention campaign."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {[
                    { key: 'name', label: 'Campaign' },
                    { key: 'sent', label: 'Sent' },
                    { key: 'deliveryRate', label: 'Delivery Rate' },
                    { key: 'responseRate', label: 'Response Rate' },
                    { key: 'bookingRate', label: 'Booking Rate' },
                    { key: 'revenueRecovered', label: 'Revenue Recovered' },
                    { key: 'roi', label: 'ROI' },
                  ].map((col) => (
                    <th
                      key={col.key}
                      onClick={() => handleSort(col.key)}
                      className="py-3 px-4 cursor-pointer select-none hover:bg-gray-100 whitespace-nowrap"
                    >
                      <div className="inline-flex items-center gap-1">
                        <span>{col.label}</span>
                        {renderSortIcon(col.key)}
                      </div>
                    </th>
                  ))}
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sortedCampaigns.map((camp) => {
                  const id = camp._id || camp.id;
                  const { sent, deliveryRate, responseRate, bookingRate, recovered, roi } =
                    getCampaignMetrics(camp);
                  const status = camp.status || 'Active';
                  const statusStyle =
                    COLORS_MAP.status[status] || 'bg-blue-50 text-blue-700 border-blue-200';
                  const isSelected = (selectedCampaign?._id || selectedCampaign?.id) === id;

                  return (
                    <tr
                      key={id}
                      onClick={() => handleSelectCampaign(camp)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-50/50' : 'hover:bg-gray-50'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{camp.name}</p>
                        <p className="text-[11px] text-slate-500 capitalize">
                          {camp.campaignType || camp.type} • {camp.channel} • {formatDate(camp.sendDate || camp.createdAt)}
                        </p>
                      </td>
                      <td className="py-3 px-4 tabular-nums font-medium text-slate-800">
                        {formatNumber(sent)}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700">
                        {formatPercent(deliveryRate <= 1 && deliveryRate > 0 ? deliveryRate * 100 : deliveryRate)}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-700">
                        {formatPercent(responseRate <= 1 && responseRate > 0 ? responseRate * 100 : responseRate)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-semibold text-[#3b82f6]">
                        {formatPercent(bookingRate <= 1 && bookingRate > 0 ? bookingRate * 100 : bookingRate)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-semibold text-green-600">
                        {formatCurrency(recovered)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-semibold text-slate-900">
                        {Number(roi).toFixed(1)}x
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusStyle}`}
                        >
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Selected Campaign Full Breakdown Panel */}
      {selectedCampaign && (
        <div className="bg-white rounded-xl border border-blue-200 shadow-sm p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-200">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Campaign Breakdown: {selectedCampaign.name}
              </h3>
              <p className="text-xs text-slate-500">
                Offer: {selectedCampaign.offerType} • Channel:{' '}
                <span className="uppercase">{selectedCampaign.channel}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCampaign(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-gray-100"
              aria-label="Close breakdown"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {breakdownLoading ? (
            <LoadingSpinner message="Loading campaign performance breakdown..." />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  {
                    label: 'Delivered',
                    val: formatNumber(
                      breakdown?.delivered ?? breakdown?.metrics?.delivered ?? breakdown?.sent ?? 0
                    ),
                  },
                  {
                    label: 'Responses',
                    val: formatNumber(
                      breakdown?.responses ?? breakdown?.metrics?.responses ?? responses.length
                    ),
                  },
                  {
                    label: 'Bookings',
                    val: formatNumber(breakdown?.bookings ?? breakdown?.metrics?.bookings ?? 0),
                  },
                  {
                    label: 'Campaign Spend',
                    val: formatCurrency(breakdown?.cost ?? breakdown?.totalCost ?? breakdown?.estimatedCost ?? 0),
                  },
                  {
                    label: 'Recovered Revenue',
                    val: formatCurrency(
                      breakdown?.revenueRecovered ?? breakdown?.metrics?.revenueRecovered ?? 0
                    ),
                  },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-lg bg-gray-50 border border-gray-200 p-3">
                    <p className="text-[11px] text-slate-500">{stat.label}</p>
                    <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">{stat.val}</p>
                  </div>
                ))}
              </div>

              {responses.length > 0 && (
                <div className="overflow-x-auto border border-gray-200 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 border-b border-gray-200 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="py-2 px-3">Customer</th>
                        <th className="py-2 px-3">Channel</th>
                        <th className="py-2 px-3">Response</th>
                        <th className="py-2 px-3">Booked RO Value</th>
                        <th className="py-2 px-3">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {responses.slice(0, 10).map((resp, idx) => (
                        <tr key={resp._id || idx}>
                          <td className="py-2 px-3 font-medium text-slate-900">
                            {resp.customerName || resp.customer?.name || 'Customer'}
                          </td>
                          <td className="py-2 px-3 uppercase text-slate-600">{resp.channel || selectedCampaign.channel}</td>
                          <td className="py-2 px-3 text-slate-700">{resp.status || resp.outcome || 'Responded'}</td>
                          <td className="py-2 px-3 font-semibold text-green-600 tabular-nums">
                            {formatCurrency(resp.revenueRecovered ?? resp.roValue ?? 0)}
                          </td>
                          <td className="py-2 px-3 text-slate-500">
                            {formatDate(resp.respondedAt || resp.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={launchConfirmOpen}
        title="Run Retention Campaign Simulation"
        message={`Confirm simulating "${form.name}" for ${formatNumber(
          projections.reach
        )} customers via ${form.channel}? This is a simulation; no messages will be sent.`}
        details={[
          `Offer: ${form.offerType}`,
          `Target: ${DEALERSHIPS.find((d) => d.id === form.targetDealership)?.name || 'All dealerships'} • ${form.targetRiskBand || 'All risk bands'} • ${form.targetSegment || 'All segments'}`,
          `Audience: ${formatNumber(audiencePreview.selectedForSimulation)} selected from ${formatNumber(audiencePreview.eligible)} eligible customers (maximum ${formatNumber(audiencePreview.targetLimit)})`,
          `Excluded: ${formatNumber(audiencePreview.consentExcluded)} without recorded consent; ${formatNumber(audiencePreview.optOutExcluded)} opted out or missing opt-out status`,
          `Estimated Total Cost: ${formatCurrency(projections.estimatedCost)}`,
          `Projected Recovery: ${formatCompactCurrency(projections.expectedRevenueRecovery)}`,
        ]}
        confirmLabel="Run Simulation"
        loading={launching}
        onConfirm={handleLaunch}
        onCancel={() => setLaunchConfirmOpen(false)}
      />
    </div>
  );
}
