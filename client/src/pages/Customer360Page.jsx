import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Car,
  Phone,
  Mail,
  MapPin,
  ShieldAlert,
  ShieldOff,
  Wrench,
  Calendar,
  Activity,
  History,
  Info,
  AlertCircle,
  RefreshCw,
  UserCheck,
  Zap,
  Clock,
} from 'lucide-react';
import customerService from '../services/customerService';
import interventionService from '../services/interventionService';
import { useToast } from '../context/ToastContext';
import RiskBadge from '../components/RiskBadge';
import InterventionCard from '../components/InterventionCard';
import OutreachEditor from '../components/OutreachEditor';
import DecisionWorkflow from '../components/DecisionWorkflow';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';
import { COLORS_MAP, DEMO_SCENARIOS, INTERVENTION_LABELS, UPLIFT_SEGMENTS } from '../utils/constants';
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
  formatRiskBand,
  normalizeScorePercent,
} from '../utils/formatters';

function maskPhone(phone) {
  if (!phone) return '—';
  const str = String(phone);
  if (str.includes('*')) return str;
  if (str.length < 6) return str;
  return `${str.slice(0, 4)}****${str.slice(-3)}`;
}

function maskEmail(email) {
  if (!email) return '—';
  const str = String(email);
  if (str.includes('*')) return str;
  const [local, domain] = str.split('@');
  if (!domain) return str;
  return `${local.slice(0, 2)}***@${domain}`;
}

function RiskGauge({ score = 0, band = 'Low' }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const strokeColor =
    band === 'High' ? '#ef4444' : band === 'Medium' ? '#f59e0b' : '#22c55e';
  const radius = 52;
  const circumference = Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 140 82" className="w-40 h-24">
        <path
          d="M 18 70 A 52 52 0 0 1 122 70"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 18 70 A 52 52 0 0 1 122 70"
          fill="none"
          stroke={strokeColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
        <text
          x="70"
          y="62"
          textAnchor="middle"
          className="fill-slate-900 font-bold text-xl"
          style={{ fontSize: '20px', fontWeight: 700 }}
        >
          {clamped.toFixed(0)}%
        </text>
      </svg>
    </div>
  );
}

export default function Customer360Page() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showSuccess, showError, showWarning } = useToast();
  const { role } = useAuth();
  const canPrepareDraft = role === 'advisor';

  const [profile, setProfile] = useState(null);
  const [riskDetails, setRiskDetails] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [selectedIntervention, setSelectedIntervention] = useState(null);
  const [outreachChannel, setOutreachChannel] = useState('whatsapp');
  const [outreachMessages, setOutreachMessages] = useState({
    whatsapp: '',
    sms: '',
    email: { subject: '', body: '' },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [suppressOpen, setSuppressOpen] = useState(false);
  const [scenarioLoading, setScenarioLoading] = useState('');

  const loadCustomer360 = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const custData = await customerService.getCustomer360(id);
      const riskData = custData?.riskAnalysis;
      const recsData = custData?.recommendationAnalysis;
      const outreachData = custData?.outreachPreview;

      const customer = custData?.customer || custData || {};
      setProfile({ ...custData, customer });
      setRiskDetails(riskData?.data || riskData || custData?.riskAnalysis || custData?.risk || {});

      const ranked = Array.isArray(recsData)
        ? recsData
        : recsData?.rankedInterventions ||
          custData?.recommendationAnalysis?.rankedInterventions ||
          recsData?.recommendations ||
          recsData?.interventions ||
          custData?.recommendations ||
          [];
      const saved = recsData?.savedInterventions || custData?.interventions || [];
      const recList = (ranked.length ? ranked : saved).map((recommendation) => {
        const existing = saved.find(
          (item) => item.interventionType === recommendation.interventionType
        );
        return existing
          ? {
              ...recommendation,
              ...existing,
              decisionStatus: existing.decisionStatus,
              status: existing.decisionStatus,
            }
          : recommendation;
      });
      const selectedForDisplay =
        recList.find((item) => item.decisionStatus === 'Approved') ||
        recList.find((item) => item.decisionStatus === 'Pending Approval') ||
        recList[0] ||
        null;
      const savedChannel = String(
        selectedForDisplay?.outreachDraft?.channel || selectedForDisplay?.channel || ''
      ).toLowerCase();
      setOutreachChannel(['whatsapp', 'sms', 'email'].includes(savedChannel) ? savedChannel : 'whatsapp');
      setRecommendations(recList);
      setSelectedIntervention((current) => {
        const currentId = current?._id || current?.id;
        const currentType = current?.interventionType || current?.type;
        const sameCurrent = recList.find((item) =>
          currentId
            ? (item._id || item.id) === currentId
            : currentType &&
              (item.interventionType || item.type) === currentType
        );
        return (
          sameCurrent ||
          recList.find((item) => item.decisionStatus === 'Approved') ||
          recList.find((item) => item.decisionStatus === 'Pending Approval') ||
          recList[0] ||
          null
        );
      });

      const msgs = outreachData?.messages || outreachData || custData?.outreachPreview || {};
      const vehicleObj = custData?.primaryVehicle || customer?.vehicle || custData?.vehicle || {};
      const vehicleName =
        [vehicleObj.modelYear || vehicleObj.year, vehicleObj.make, vehicleObj.model].filter(Boolean).join(' ') ||
        'your vehicle';
      const firstName = customer.firstName || customer.name || 'Customer';
      const dealershipName = custData?.dealership?.name || customer.dealership || 'ServiceGuard Partner';
      const savedMessages = selectedForDisplay?.outreachDraft?.messages || {};

      setOutreachMessages({
        whatsapp:
          savedMessages.whatsapp ||
          msgs.whatsapp ||
          `Hello ${firstName}, our service desk at ${dealershipName} has prepared a tailored retention care benefit for your ${vehicleName}. Let us schedule a priority bay slot for you.`,
        sms:
          savedMessages.sms ||
          msgs.sms ||
          `ServiceGuard: Exclusive service offer ready for your ${vehicleName} at ${dealershipName}. Reply YES to book.`,
        email:
          {
            subject:
              savedMessages.email?.subject ||
              (typeof msgs.email === 'object' && msgs.email !== null
                ? msgs.email.subject
                : '') ||
              `Service Care Offer for Your ${vehicleName}`,
            body:
              savedMessages.email?.body ||
              (typeof msgs.email === 'object' && msgs.email !== null
                ? msgs.email.body
                : msgs.email) ||
              `Dear ${firstName},\n\nYour ${vehicleName} is approaching a key maintenance milestone. Schedule at your convenience to preserve OEM warranty standards and vehicle health.\n\nRegards,\n${dealershipName}`,
          },
      });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load Customer 360');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCustomer360();
  }, [loadCustomer360]);

  const handleOpenScenario = async (scenario) => {
    setScenarioLoading(scenario.key);
    try {
      const res = await customerService.getCustomers({ search: scenario.customerId }, 1, 1);
      const match = (res?.items || res?.customers || [])[0];
      const matchId = match?._id || match?.id;
      if (matchId) {
        navigate(`/customers/${matchId}`);
      } else {
        showWarning(`Scenario "${scenario.name}" not found in database. Seed data in Settings.`);
      }
    } catch (err) {
      showError(err?.message || 'Unable to locate the selected customer scenario');
    } finally {
      setScenarioLoading('');
    }
  };

  const handleSelectIntervention = async (intervention) => {
    setSelectedIntervention(intervention);
    const savedChannel = String(
      intervention?.outreachDraft?.channel || intervention?.channel || ''
    ).toLowerCase();
    setOutreachChannel(['whatsapp', 'sms', 'email'].includes(savedChannel) ? savedChannel : 'whatsapp');
    try {
      const preview = await customerService.getOutreachPreview(id, {
        interventionId: intervention._id || intervention.id,
        interventionType: intervention.interventionType || intervention.type,
      });
      const msgs = preview?.messages || preview;
      const savedMessages = intervention?.outreachDraft?.messages || {};
      if (msgs?.whatsapp || msgs?.sms || msgs?.email) {
        setOutreachMessages((prev) => ({
          whatsapp: savedMessages.whatsapp || msgs.whatsapp || prev.whatsapp,
          sms: savedMessages.sms || msgs.sms || prev.sms,
          email:
            savedMessages.email ||
            (typeof msgs.email === 'object'
              ? msgs.email
              : { subject: prev.email?.subject || 'Service Benefit', body: msgs.email || prev.email?.body }),
        }));
      } else if (Object.keys(savedMessages).length) {
        setOutreachMessages((prev) => ({ ...prev, ...savedMessages }));
      }
    } catch (err) {
      showError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to refresh the selected action draft.'
      );
    }
  };

  const handleApproveOutreach = async (channel, messages) => {
    if (!canApprove) {
      showError('Advisor role is prepare-only. A Service Manager or Admin must approve outreach.');
      return false;
    }
    setActionLoading(true);
    try {
      let targetId = selectedIntervention?._id || selectedIntervention?.id;
      if (!targetId) {
        const gen = await interventionService.generateRecommendations({
          customerId: id,
          interventionType: selectedIntervention?.interventionType,
        });
        const list = Array.isArray(gen) ? gen : gen?.recommendations || gen?.items || [];
        const matching = list.find(
          (item) => item.interventionType === selectedIntervention?.interventionType
        );
        targetId = matching?._id || matching?.id;
      }
      if (!targetId) {
        throw new Error('Could not create or locate the selected intervention for approval.');
      }
      const response = await interventionService.approve(targetId, {
        channel,
        messages,
        reason: 'Reviewed in Customer 360',
      });
      const approved = response?.data || response;
      setSelectedIntervention((current) => ({
        ...current,
        ...approved,
        status: 'Approved',
        decisionStatus: 'Approved',
      }));
      showSuccess('Intervention approved and logged to audit trail.');
      await loadCustomer360();
      return true;
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to approve intervention');
      return false;
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveOutreachDraft = async (channel, messages) => {
    if (!canPrepareDraft) {
      showError('Only an Advisor can submit an outreach draft for review.');
      return false;
    }
    if (isOutreachBlocked) {
      showError('Consent, suppression, booking, or response-risk rules block this outreach draft.');
      return false;
    }

    setActionLoading(true);
    try {
      let targetId = selectedIntervention?._id || selectedIntervention?.id;
      if (!targetId) {
        const generated = await interventionService.generateRecommendations({
          customerId: id,
          interventionType: selectedIntervention?.interventionType,
        });
        const list = Array.isArray(generated)
          ? generated
          : generated?.recommendations || generated?.items || [];
        const matching = list.find(
          (item) => item.interventionType === selectedIntervention?.interventionType
        );
        targetId = matching?._id || matching?.id;
      }
      if (!targetId) {
        throw new Error('Could not create or locate an intervention for this draft.');
      }

      await interventionService.saveDraft(targetId, {
        channel,
        messages,
        reason: 'Advisor submitted draft from Customer 360',
      });
      showSuccess('Draft saved for Service Manager or Admin review.');
      await loadCustomer360();
      return true;
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to save outreach draft');
      return false;
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendOutreach = async (channel, messages) => {
    if (!canApprove) {
      showError('Advisor role is prepare-only. A Service Manager or Admin must record simulated outreach.');
      return false;
    }
    setActionLoading(true);
    try {
      const status = selectedIntervention?.decisionStatus || selectedIntervention?.status;
      const targetId = selectedIntervention?._id || selectedIntervention?.id;
      if (status !== 'Approved' || !targetId) {
        throw new Error('A Service Manager or Admin must approve this intervention before it can be simulated.');
      }
      if (
        marketingConsent !== true ||
        customer.optOut !== false ||
        customer.manualSuppression === true ||
        customer.suppressed ||
        upcomingBooking
      ) {
        throw new Error(
          upcomingBooking
            ? 'A future booking exists; win-back outreach is suppressed.'
            : customer.manualSuppression === true
              ? 'Manual suppression blocks this customer from outreach.'
              : 'Explicit marketing consent is required and the customer must not be opted out.'
        );
      }
      await interventionService.send(targetId, { channel, message: messages[channel] });
      showSuccess(`Simulated ${channel.toUpperCase()} outreach outcome recorded.`);
      await loadCustomer360();
      return true;
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to send outreach');
      return false;
    } finally {
      setActionLoading(false);
    }
  };

  const handleSuppressCustomer = async () => {
    if (!canApprove) {
      showError('Only a Service Manager or Admin can suppress customer outreach.');
      return;
    }
    setActionLoading(true);
    try {
      await customerService.suppress(id, {
        reason: 'Manual suppression via Customer 360',
      });
      showSuccess('Customer suppressed from proactive retention outreach.');
      setSuppressOpen(false);
      await loadCustomer360();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to suppress customer');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner message="Loading Customer 360 profile..." fullHeight />;
  }

  if (error || !profile) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/retention')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Retention Command Center
        </button>

        <div className="bg-red-50 border border-red-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-red-700">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error || 'Customer profile unavailable.'}</span>
          </div>
          <button
            type="button"
            onClick={loadCustomer360}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-700 hover:bg-red-100"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const customer = profile.customer || profile;
  const vehicle = profile.primaryVehicle || profile.vehicle || customer.vehicle || {};
  const displayName =
    [customer.firstName, customer.lastName].filter(Boolean).join(' ') ||
    customer.name ||
    'Customer Profile';
  const serviceOrders = (profile.serviceOrders || profile.serviceHistory || customer.serviceHistory || []).slice(0, 10);
  const appointments = (profile.appointments || profile.appointmentHistory || customer.appointments || []).slice(0, 10);
  const auditLogs = (profile.auditLogs || profile.auditTrail || []).slice(0, 10);
  const revenueAnalysis = profile.revenueAnalysis || profile.revenueAtRisk || {};
  const recommendationAnalysis = profile.recommendationAnalysis || {};

  const riskScorePct = normalizeScorePercent(
    riskDetails?.riskScore ??
      riskDetails?.score ??
      riskDetails?.defectionProbability ??
      customer.riskScore ??
      customer.defectionProbability ??
      0
  );
  const riskBand = formatRiskBand(
    riskDetails?.riskBand ||
      riskDetails?.band ||
      customer.riskBand ||
      (riskScorePct >= 70 ? 'High' : riskScorePct >= 40 ? 'Medium' : 'Low')
  );
  const warrantyExpired = vehicle.warrantyEndDate
    ? new Date(vehicle.warrantyEndDate).getTime() < Date.now()
    : String(vehicle.warrantyStatus || '').toLowerCase().includes('expir');
  const riskDrivers = (
    riskDetails?.topDrivers ||
    riskDetails?.drivers ||
    riskDetails?.factors ||
    customer.riskDrivers ||
    []
  ).slice(0, 5);

  const forecastAnnual =
    revenueAnalysis.forecastAnnual ??
    customer.forecastAnnualRevenue ??
    customer.forecastAnnualSpend ??
    customer.annualServiceValue ??
    customer.expectedAnnualRevenue ??
    0;
  const defectionProbPct = normalizeScorePercent(
    revenueAnalysis.defectionProbability ??
      customer.defectionProbability ??
      riskScorePct
  );
  const expectedAtRisk =
    revenueAnalysis.revenueAtRisk ??
    customer.revenueAtRisk ??
    customer.expectedRevenueAtRisk ??
    Math.round((forecastAnnual * defectionProbPct) / 100);
  const deferredWorkExposure = Number(
    revenueAnalysis.deferredWorkExposure ?? customer.deferredWorkExposure ?? 0
  );
  const totalExposureConsidered = Number(
    revenueAnalysis.totalExposureConsidered ?? expectedAtRisk + deferredWorkExposure
  );
  const upliftKey = customer.upliftSegment || customer.segment || 'Persuadables';
  const upliftMeta =
    UPLIFT_SEGMENTS.find((u) => u.key.toLowerCase() === String(upliftKey).toLowerCase()) ||
    UPLIFT_SEGMENTS[0];

  const marketingConsent = customer.marketingConsent ?? customer.consent;
  const isSuppressed = Boolean(
    customer.manualSuppression === true ||
    customer.suppressed ||
    customer.optOut !== false ||
    marketingConsent !== true
  );
  const upcomingBooking = appointments.some(
    (appointment) =>
      (appointment.appointmentStatus || appointment.status) === 'Booked' &&
      new Date(appointment.scheduledDate || appointment.appointmentDate || 0).getTime() >= Date.now()
  );
  const suppressionReasons =
    recommendationAnalysis.suppressionReasons || recommendationAnalysis.suppressedReasons || [];
  const negativeResponseRisk =
    (recommendationAnalysis.upliftSegment || customer.upliftSegment) === 'Negative-response risk';
  const canApprove = role === 'admin' || role === 'service_manager';
  const selectedStatus =
    selectedIntervention?.decisionStatus || selectedIntervention?.status || 'Pending Approval';
  const isCompleted =
    selectedIntervention?.outcomeStatus === 'Completed' ||
    selectedIntervention?.serviceCompleted === true;
  const isOutreachBlocked =
    isSuppressed ||
    upcomingBooking ||
    negativeResponseRisk ||
    selectedStatus === 'Suppressed' ||
    selectedStatus === 'Rejected';
  const preferredChannel = customer.preferredChannel;
  const selectedActionType =
    selectedIntervention?.interventionType || selectedIntervention?.type;
  const selectedIsHighestValue =
    recommendations.length > 0 &&
    (recommendations[0].interventionType || recommendations[0].type) === selectedActionType;
  const selectedLift = Number(selectedIntervention?.incrementalRecoveryProbability || 0);
  const selectedHasHighestLift =
    recommendations.length > 0 &&
    recommendations.every(
      (action) => Number(action.incrementalRecoveryProbability || 0) <= selectedLift
    );
  const actionReason =
    selectedIntervention?.recommendedReason ||
    selectedIntervention?.reason ||
    selectedIntervention?.rationale ||
    selectedIntervention?.explanation;
  const statusPresentation = isCompleted
    ? {
        label: 'COMPLETED — SIMULATED RECOVERY RECORDED',
        className: 'border-emerald-300 bg-emerald-50 text-emerald-800',
      }
    : selectedStatus === 'Sent'
      ? {
          label: 'SENT — SIMULATED OUTREACH COMPLETE',
          className: 'border-blue-300 bg-blue-50 text-blue-800',
        }
      : !selectedIntervention
        ? {
            label: 'NO RECOMMENDATION — REVIEW REQUIRED',
            className: 'border-slate-300 bg-slate-100 text-slate-800',
          }
      : isOutreachBlocked
        ? {
            label: `SUPPRESSED — ${
              upcomingBooking
                ? 'FUTURE BOOKING'
                : negativeResponseRisk
                  ? 'NEGATIVE-RESPONSE RISK'
                  : customer.manualSuppression === true
                      ? 'MANUAL SUPPRESSION'
                      : customer.optOut === true
                        ? 'OPT-OUT'
                        : customer.suppressed
                          ? 'MANUAL SUPPRESSION'
                          : marketingConsent !== true
                            ? 'CONSENT'
                            : selectedStatus === 'Rejected'
                              ? 'MANAGER REJECTED ACTION'
                              : 'ELIGIBILITY RULE'
            }`,
            className: 'border-red-300 bg-red-50 text-red-800',
          }
        : selectedStatus === 'Approved'
          ? {
              label: 'APPROVED — READY FOR SIMULATED OUTREACH',
              className: 'border-emerald-300 bg-emerald-50 text-emerald-800',
              }
            : {
                label: 'ELIGIBLE — AWAITING MANAGER APPROVAL',
                className: 'border-amber-300 bg-amber-50 text-amber-900',
              };

  return (
    <div className="space-y-5">
      {/* Top navigation and decision scenario shortcuts */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/retention')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-gray-300 hover:bg-gray-50 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Retention Command Center</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Decision scenarios:
          </span>
          {DEMO_SCENARIOS.map((sc) => (
            <button
              key={sc.key}
              type="button"
              onClick={() => handleOpenScenario(sc)}
              disabled={scenarioLoading === sc.key}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                displayName === sc.name
                  ? 'bg-[#0f172a] text-white border-[#0f172a]'
                  : 'bg-white text-slate-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {scenarioLoading === sc.key ? 'Loading...' : sc.name}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Customer Header */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {displayName}
            </h1>
            <RiskBadge band={riskBand} />
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
              {customer.customerSegment || customer.segment || 'Retention Cohort'}
            </span>
            {isOutreachBlocked && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                <ShieldOff className="w-3 h-3" />
                Outreach blocked
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              {maskPhone(customer.phoneMasked || customer.phone)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              {maskEmail(customer.emailMasked || customer.email)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {profile.dealership?.name || customer.dealership || 'Primary Dealership'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {canApprove && !isSuppressed && (
            <button
              type="button"
              onClick={() => setSuppressOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 transition-colors"
            >
              <ShieldOff className="w-3.5 h-3.5" />
              <span>Suppress Customer</span>
            </button>
          )}
        </div>
      </div>

      <DecisionWorkflow activeStep={4} />

      <section className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-sm text-blue-950">
        <h2 className="font-semibold">Human-in-the-loop controls</h2>
        <p className="mt-1 text-xs leading-5">
          ServiceGuard recommends; people decide.{' '}
          {canApprove
            ? 'Your role can approve, suppress, and record a simulated outcome after reviewing the eligibility checks.'
            : 'Advisor role: Prepare only. A Service Manager or Admin must approve or suppress the action and record any simulated outcome.'}
          {' '}Consent, opt-out, future-booking, and suppression checks apply before outreach. Every approval, suppression, and simulated outcome is recorded in the audit log. No real messages are sent.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Customer decision
            </p>
            <h2 className="mt-2 text-xl font-bold text-slate-900">
              {displayName}
              <span className="mt-1 block text-sm font-medium text-slate-600">
                {[vehicle.modelYear, vehicle.make, vehicle.model, vehicle.variant]
                  .filter(Boolean)
                  .join(' ') || 'Vehicle profile unavailable'}
                {' · '}
                {profile.dealership?.name || customer.dealership || customer.city || 'Dealership'}
              </span>
            </h2>
            <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
              <div>
                <p
                  className="text-xs font-medium text-slate-500"
                  title="Operational triage score for the chance that service is missed after becoming due; not yet calibrated to observed probabilities."
                >
                  Defection risk · operational score
                </p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">
                  {formatPercent(riskScorePct)}
                  <span className="ml-2 align-middle text-sm font-semibold text-slate-600">
                    {riskBand}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500" title="Probability-weighted service revenue exposure, not confirmed loss.">
                  Expected revenue at risk
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-red-700">
                  {formatCurrency(expectedAtRisk)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Recommended action</p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {selectedIntervention
                    ? INTERVENTION_LABELS[
                        selectedIntervention.interventionType || selectedIntervention.type
                      ] || selectedIntervention.interventionType || selectedIntervention.type
                    : 'No action recommendation'}
                </p>
                <p className="text-xs text-slate-500">
                  {formatCurrency(selectedIntervention?.expectedValueAfterCost || 0)} expected value after cost · assumption-based estimate
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-2 text-[11px] font-bold tracking-wide ${statusPresentation.className}`}
                role="status"
                aria-live="polite"
              >
                {statusPresentation.label}
              </span>
              <a
                href="#eligibility-checks"
                className="text-xs font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900"
              >
                Review eligibility checks
              </a>
            </div>
          </div>
          <div className="w-full rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950 lg:max-w-sm">
            <p className="font-semibold">Revenue at risk is probability-weighted exposure—not confirmed loss.</p>
            <p className="mt-1 text-xs">
              The score is for operational triage and is not yet a calibrated business probability.
              Forecast confidence: <strong>{revenueAnalysis.forecastConfidence || 'Low'}</strong>.
            </p>
            <p className="mt-1 text-xs text-amber-900">
              Basis: {revenueAnalysis.forecastConfidenceBasis || 'Vehicle-segment benchmark; history detail unavailable.'}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">12-month service forecast</p>
            <p className="mt-1 font-semibold tabular-nums text-slate-900">{formatCurrency(forecastAnnual)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Expected revenue at risk</p>
            <p className="mt-1 font-semibold tabular-nums text-slate-900">
              {formatPercent(defectionProbPct)} × {formatCurrency(forecastAnnual)} = {formatCurrency(expectedAtRisk)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Additional deferred-work exposure</p>
            <p className="mt-1 font-semibold tabular-nums text-slate-900">{formatCurrency(deferredWorkExposure)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Total exposure considered</p>
            <p className="mt-1 font-semibold tabular-nums text-slate-900">{formatCurrency(totalExposureConsidered)}</p>
          </div>
        </div>
        <div id="eligibility-checks" className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Marketing consent</p>
            <p className={`mt-1 text-sm font-semibold ${marketingConsent === true ? 'text-emerald-700' : 'text-red-700'}`}>
              {marketingConsent === true
                ? 'Passed'
                : marketingConsent === false
                  ? 'Blocked — no consent'
                  : 'Blocked — status unknown'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Opt-out status</p>
            <p className={`mt-1 text-sm font-semibold ${customer.optOut === false ? 'text-emerald-700' : 'text-red-700'}`}>
              {customer.optOut === false
                ? 'Passed — not opted out'
                : customer.optOut === true
                  ? 'Blocked — opted out'
                  : 'Blocked — status unknown'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Manual suppression</p>
            <p className={`mt-1 text-sm font-semibold ${customer.manualSuppression === true ? 'text-red-700' : 'text-slate-700'}`}>
              {customer.manualSuppression === true
                ? 'Blocked — manually suppressed'
                : 'No manual suppression recorded'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Future service booking</p>
            <p className={`mt-1 text-sm font-semibold ${upcomingBooking ? 'text-red-700' : 'text-emerald-700'}`}>
              {upcomingBooking ? 'Suppressed — booking exists' : 'Passed — no future booking'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Channel preference</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {preferredChannel
                ? `On file — ${preferredChannel}`
                : `Not recorded${selectedIntervention?.channel ? `; recommendation uses ${selectedIntervention.channel}` : ''}`}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Negative-response risk</p>
            <p className={`mt-1 text-sm font-semibold ${negativeResponseRisk ? 'text-red-700' : 'text-emerald-700'}`}>
              {negativeResponseRisk ? 'Suppressed — risk flag present' : 'Passed — no risk flag'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Manager approval</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {selectedStatus === 'Approved'
                ? 'Approved'
                : 'Service Manager or Admin approval required'}
            </p>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Risk model version: {riskDetails?.modelVersion || 'Current scoring'}. Missing channel preference is informational; consent and suppression checks remain blocking.
        </p>
        {negativeResponseRisk && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Recommendation suppressed: negative-response risk is flagged.
            {suppressionReasons.length > 0 ? ` ${suppressionReasons.join('; ')}` : ''}
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Decision comparison</p>
            <h2 className="mt-1 text-lg font-bold text-slate-900">Which action offers the best assumed value after cost?</h2>
            <p className="mt-1 text-xs text-slate-600">
              Compare the available recommendations before choosing an action. Values are assumption-based estimates, not measured campaign effects.
            </p>
          </div>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900">
            Assumed incremental recovery — not validated causal uplift
          </span>
        </div>
        {recommendations.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm text-slate-600">
            No action comparison is available yet. Generate recommendations to review costs and assumed value.
          </p>
        ) : (
          <>
            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-[900px] w-full text-left text-xs">
                <caption className="sr-only">Action cost, assumed lift, value, rationale, and recommendation status</caption>
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-3">Action</th>
                    <th className="px-3 py-3 text-right">Cost</th>
                    <th className="px-3 py-3 text-right" title="Planning assumption; not validated causal uplift.">Assumed incremental recovery</th>
                    <th className="px-3 py-3 text-right">Expected recoverable revenue</th>
                    <th className="px-3 py-3 text-right" title="Assumed incremental recovery probability × expected recoverable revenue − action cost.">Value after cost</th>
                    <th className="px-3 py-3">Fit reason</th>
                    <th className="px-3 py-3">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recommendations.slice(0, 5).map((action, index) => {
                    const type = action.interventionType || action.type;
                    const isSelected = type === selectedActionType;
                    return (
                      <tr
                        key={action._id || action.id || type}
                        className={isSelected ? 'bg-blue-50/70' : 'bg-white'}
                      >
                        <td className="px-3 py-3 font-semibold text-slate-900">
                          {INTERVENTION_LABELS[type] || type}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{formatCurrency(action.offerCost ?? action.cost ?? 0)}</td>
                        <td className="px-3 py-3 text-right font-medium tabular-nums text-blue-700">
                          +{formatPercent(Number(action.incrementalRecoveryProbability || 0) * 100)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{formatCurrency(action.expectedRecoverableRevenue || 0)}</td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-emerald-700">
                          {formatCurrency(action.expectedValueAfterCost || 0)}
                        </td>
                        <td className="max-w-xs px-3 py-3 leading-5 text-slate-600">
                          {action.recommendedReason || action.reason || action.rationale || 'No fit explanation was returned.'}
                        </td>
                        <td className="px-3 py-3">
                          {isSelected ? (
                            <span className="rounded-full bg-blue-100 px-2 py-1 font-bold uppercase tracking-wide text-blue-800">Selected</span>
                          ) : index === 0 ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-1 font-bold uppercase tracking-wide text-emerald-800">Recommended</span>
                          ) : (
                            <span className="text-slate-500">Alternative</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
              Assumed incremental recovery probabilities are planning assumptions, not validated causal uplift. Expected value after cost is an estimate based on those assumptions.
            </p>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-bold text-slate-900">Why this action wins</h3>
                <p className="mt-1 text-xs text-slate-600">
                  {INTERVENTION_LABELS[selectedActionType] || selectedActionType || 'No action selected'} is compared using its persisted recommendation rationale and estimated economics.
                </p>
                <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-700">
                  {actionReason && <li>• {actionReason}</li>}
                  {preferredChannel && selectedIntervention?.channel && (
                    <li>
                      • {selectedIntervention.channel === preferredChannel
                        ? `Uses the customer's preferred ${preferredChannel} channel.`
                        : `The suggested ${selectedIntervention.channel} channel differs from the recorded ${preferredChannel} preference.`}
                    </li>
                  )}
                  {selectedHasHighestLift && <li>• Has the highest assumed incremental recovery probability among the displayed actions.</li>}
                  {selectedIsHighestValue && <li>• Ranks first by expected value after cost in the generated recommendations.</li>}
                  {!selectedIsHighestValue && <li>• The selected action is an alternative; the generated ranking favors another action on expected value after cost.</li>}
                </ul>
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
                <h3 className="text-sm font-bold text-slate-900">What could change the decision?</h3>
                <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-700">
                  <li>• A future booking, missing consent, opt-out, or negative-response flag suppresses win-back outreach.</li>
                  <li>• Updated action costs, customer preference, or response assumptions should trigger a fresh recommendation review.</li>
                  <li>• Manager approval is required before simulated outreach, even when an action ranks first.</li>
                </ul>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Right-Moment & Trigger Intelligence */}
      {profile?.momentAnalysis && (
        <section className="bg-white rounded-xl border border-blue-200 shadow-sm p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Right-Moment & Trigger Intelligence</h2>
                <p className="text-xs text-slate-500">
                  Service countdown, active trigger signals, and optimal outreach send window
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/moments')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              <Clock className="w-3.5 h-3.5" />
              Open Trigger Moments
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Trigger Window
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {profile.momentAnalysis.triggerWindow}
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                {profile.momentAnalysis.daysUntilDue > 0
                  ? `Service due in ${profile.momentAnalysis.daysUntilDue} days`
                  : profile.momentAnalysis.daysUntilDue === 0
                    ? 'Service due today'
                    : `${Math.abs(profile.momentAnalysis.daysUntilDue)} days overdue`}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Urgency Score
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">
                  {profile.momentAnalysis.urgencyScore}/100
                </span>
                <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      profile.momentAnalysis.urgencyScore >= 75
                        ? 'bg-red-500'
                        : profile.momentAnalysis.urgencyScore >= 50
                          ? 'bg-amber-500'
                          : 'bg-blue-500'
                    }`}
                    style={{ width: `${profile.momentAnalysis.urgencyScore}%` }}
                  />
                </div>
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                {profile.momentAnalysis.kmUntilDue <= 0
                  ? `${Math.abs(profile.momentAnalysis.kmUntilDue).toLocaleString('en-IN')} km over interval`
                  : `${profile.momentAnalysis.kmUntilDue.toLocaleString('en-IN')} km to interval`}
              </div>
            </div>

            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                  Optimal Send Moment
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-600 text-white">
                  {profile.momentAnalysis.optimalTiming?.timingAction || 'Review'}
                </span>
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {profile.momentAnalysis.optimalTiming?.sendTimingLabel} ·{' '}
                {profile.momentAnalysis.optimalTiming?.recommendedChannel}
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                {profile.momentAnalysis.optimalTiming?.rationale}
              </div>
            </div>
          </div>

          {profile.momentAnalysis.activeTriggers?.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {profile.momentAnalysis.activeTriggers.map((trig) => (
                <span
                  key={trig.code}
                  title={trig.detail}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                    trig.severity === 'critical'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : trig.severity === 'high'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200'
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  {trig.label}
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3, 4, 5. Vehicle Card + Risk Score Panel + Revenue at Risk Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Vehicle Card */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <Car className="w-4 h-4 text-[#3b82f6]" />
            <h2 className="text-sm font-semibold text-slate-900">Vehicle Ownership Profile</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <p className="text-slate-500">Make / Model / Variant</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">
                {[vehicle.make, vehicle.model, vehicle.variant].filter(Boolean).join(' ') || '—'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gray-100">
              <div>
                <p className="text-slate-500">Model Year</p>
                <p className="mt-0.5 font-semibold text-slate-800">{vehicle.modelYear || vehicle.year || '—'}</p>
              </div>
              <div>
                <p className="text-slate-500">Odometer Mileage</p>
                <p className="mt-0.5 font-semibold text-slate-800 tabular-nums">
                  {vehicle.currentMileage || vehicle.mileage
                    ? `${formatNumber(vehicle.currentMileage || vehicle.mileage)} km`
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Warranty Status</p>
                <p
                  className={`mt-0.5 font-semibold ${
                    warrantyExpired
                      ? 'text-red-600'
                      : 'text-green-600'
                  }`}
                >
                  {vehicle.warrantyEndDate
                    ? new Date(vehicle.warrantyEndDate).getTime() < Date.now()
                      ? 'Expired'
                      : `Valid through ${formatDate(vehicle.warrantyEndDate)}`
                    : vehicle.warrantyStatus || 'Unknown'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Registration</p>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {vehicle.registrationNumber || vehicle.vin || '—'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Risk Score Panel */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-500" />
              <h2 className="text-sm font-semibold text-slate-900">Defection Risk & Top Drivers</h2>
            </div>
            <RiskBadge band={riskBand} showDot={false} />
          </div>

          <RiskGauge score={riskScorePct} band={riskBand} />

          <div className="mt-3 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Top 5 Model Contributions · not percentage points
            </p>
            {riskDrivers.length === 0 ? (
              <p className="text-xs text-slate-500">Driver attribution unavailable.</p>
            ) : (
              riskDrivers.map((driver, idx) => {
                const label =
                  driver.feature || driver.label || driver.factor || driver.name || `Driver ${idx + 1}`;
                const contribution = Number(driver.contribution ?? 0);
                const positive = contribution >= 0;
                const value = driver.value ?? '—';
                const impact = Math.min(100, Math.max(8, Math.round(Math.abs(contribution) * 100)));
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate pr-2 text-slate-700">{label}</span>
                      <span className={`shrink-0 font-semibold tabular-nums ${positive ? 'text-red-700' : 'text-emerald-700'}`}>
                        {positive ? '+' : ''}{contribution.toFixed(3)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                      <span>Observed value: {String(value)}</span>
                      <span>{positive ? 'Increases risk' : 'Protective signal'}</span>
                    </div>
                    <div className="w-full h-1.5 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className={`h-full rounded-full ${
                          positive
                            ? 'bg-red-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${impact}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Revenue at Risk Panel + Uplift Classification */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Activity className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-slate-900">Revenue at Risk Exposure</h2>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                <span className="text-slate-600">Forecast Annual Service Spend</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(forecastAnnual)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                <span className="text-slate-600">Defection Probability</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatPercent(defectionProbPct)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="font-semibold text-slate-800">Expected Revenue at Risk</span>
                <span className="text-xl font-bold text-red-600 tabular-nums">
                  {formatCurrency(expectedAtRisk)}
                </span>
              </div>
            </div>

            <div className="mt-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-center gap-2">
              <Info className="w-3.5 h-3.5 shrink-0 text-amber-600" />
              <span>Probability-weighted exposure, not confirmed loss</span>
            </div>
          </div>

          {/* 11. Uplift segment classification */}
          <div className="pt-3 border-t border-gray-100">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-[#3b82f6]" />
                Uplift Segment
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${upliftMeta.badgeClass}`}
              >
                {upliftMeta.label}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">{upliftMeta.description}</p>
            <p className="mt-1 text-[10px] text-slate-400">
              Recommendation hypothesis from current rules and available records; not validated causal uplift.
            </p>
          </div>
        </div>
      </div>

      {/* 8 & 9. Intervention Recommendations + Outreach Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-3">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Ranked Intervention Recommendations
            </h2>
            <p className="text-xs text-slate-500 mb-3">
              Select a next-best action to preview and customize customer messaging.
            </p>

            {recommendations.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center border border-dashed border-gray-200 rounded-lg">
                No ranked interventions generated yet for this customer.
              </p>
            ) : (
              <div className="space-y-3">
                {recommendations.map((rec, idx) => (
                  <InterventionCard
                    key={rec._id || rec.id || idx}
                    intervention={rec}
                    rank={idx + 1}
                    recommended={idx === 0}
                    selected={(selectedIntervention?._id || selectedIntervention?.id)
                      ? (selectedIntervention?._id || selectedIntervention?.id) ===
                        (rec._id || rec.id)
                      : selectedIntervention?.interventionType === rec.interventionType}
                    onSelect={handleSelectIntervention}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          <OutreachEditor
            message={outreachMessages}
            onEdit={(ch, val) => setOutreachMessages((prev) => ({ ...prev, [ch]: val }))}
            onSaveDraft={handleSaveOutreachDraft}
            onApprove={handleApproveOutreach}
            onSend={handleSendOutreach}
            loading={actionLoading}
            customerName={displayName}
            consentStatus={!isOutreachBlocked}
            status={selectedStatus}
            canApprove={canApprove}
            canSaveDraft={canPrepareDraft}
            canSimulate={canApprove}
            activeChannel={outreachChannel}
            onChannelChange={setOutreachChannel}
          />
        </div>
      </div>

      {/* 6 & 7. Service History + Appointment History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Service History */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#3b82f6]" />
              <h2 className="text-sm font-semibold text-slate-900">
                Service Order History (Last 10)
              </h2>
            </div>
            <span className="text-xs text-slate-400">{serviceOrders.length} orders</span>
          </div>

          {serviceOrders.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">No repair orders recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Service Type</th>
                    <th className="py-2.5 px-3 text-right">Revenue</th>
                    <th className="py-2.5 px-3 text-right">CSI / Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {serviceOrders.map((ro, idx) => (
                    <tr key={ro._id || ro.id || idx} className="hover:bg-gray-50">
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                        {formatDate(ro.serviceDate || ro.date || ro.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {ro.serviceType || ro.type || 'Periodic Maintenance'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-slate-800">
                        {formatCurrency(ro.revenue ?? ro.amount ?? ro.totalAmount ?? 0)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-slate-700">
                        {ro.satisfaction ?? ro.rating ?? ro.csiScore ?? '—'} / 5
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Appointment History */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#3b82f6]" />
              <h2 className="text-sm font-semibold text-slate-900">
                Appointment History (Last 10)
              </h2>
            </div>
            <span className="text-xs text-slate-400">{appointments.length} records</span>
          </div>

          {appointments.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">No appointment history available.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Type / Channel</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {appointments.map((appt, idx) => {
                    const st = appt.status || 'Scheduled';
                    const badgeClass =
                      COLORS_MAP.status[st] || 'bg-slate-100 text-slate-700 border-slate-200';
                    return (
                      <tr key={appt._id || appt.id || idx} className="hover:bg-gray-50">
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                          {formatDate(appt.appointmentDate || appt.scheduledDate || appt.date)}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {appt.serviceType || appt.type || 'Scheduled Service'}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border ${badgeClass}`}
                          >
                            {st}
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
      </div>

      {/* 12. Audit Trail */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-600" />
          <h2 className="text-sm font-semibold text-slate-900">
            Governance Audit Trail (Last 10 Actions)
          </h2>
        </div>

        {auditLogs.length === 0 ? (
          <p className="p-6 text-xs text-slate-500 text-center">
            No governance audit events recorded for this customer yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {auditLogs.map((log, idx) => (
                  <tr key={log._id || idx} className="hover:bg-gray-50">
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                      {formatDate(log.createdAt || log.timestamp, true)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {log.actorName || log.actor || log.user?.email || 'System'}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-[#3b82f6]">{log.action}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {log.details || log.notes || log.reason || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={suppressOpen}
        title="Suppress Customer from Retention Outreach"
        message={`Are you sure you want to suppress ${displayName}? All automated and advisor retention campaigns for this customer will be blocked to honor consent preferences.`}
        variant="danger"
        confirmLabel="Confirm Suppression"
        loading={actionLoading}
        onConfirm={handleSuppressCustomer}
        onCancel={() => setSuppressOpen(false)}
      />
    </div>
  );
}
