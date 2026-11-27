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
} from 'lucide-react';
import customerService from '../services/customerService';
import interventionService from '../services/interventionService';
import { useToast } from '../context/ToastContext';
import RiskBadge from '../components/RiskBadge';
import InterventionCard from '../components/InterventionCard';
import OutreachEditor from '../components/OutreachEditor';
import ConfirmDialog from '../components/ConfirmDialog';
import LoadingSpinner from '../components/LoadingSpinner';
import { COLORS_MAP, DEMO_SCENARIOS, UPLIFT_SEGMENTS } from '../utils/constants';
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

  const [profile, setProfile] = useState(null);
  const [riskDetails, setRiskDetails] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [selectedIntervention, setSelectedIntervention] = useState(null);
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
      const [custData, riskData, recsData, outreachData] = await Promise.all([
        customerService.getCustomer360(id),
        customerService.getRisk(id).catch(() => null),
        customerService.getRecommendations(id).catch(() => null),
        customerService.getOutreachPreview(id).catch(() => null),
      ]);

      const customer = custData?.customer || custData || {};
      setProfile({ ...custData, customer });
      setRiskDetails(riskData || custData?.risk || customer?.risk || {});

      const recList = Array.isArray(recsData)
        ? recsData
        : recsData?.recommendations ||
          recsData?.interventions ||
          custData?.recommendations ||
          custData?.interventions ||
          [];
      setRecommendations(recList);
      setSelectedIntervention(recList[0] || null);

      const msgs = outreachData?.messages || outreachData || custData?.outreachPreview || {};
      const vehicleObj = customer?.vehicle || custData?.vehicle || {};
      const vehicleName =
        [vehicleObj.year, vehicleObj.make, vehicleObj.model].filter(Boolean).join(' ') ||
        'your vehicle';

      setOutreachMessages({
        whatsapp:
          msgs.whatsapp ||
          `Hello ${customer.name || 'Customer'}, our service desk at ${
            customer.dealership || 'ServiceGuard Partner'
          } has prepared a tailored retention care benefit for your ${vehicleName}. Let us schedule a priority bay slot for you.`,
        sms:
          msgs.sms ||
          `ServiceGuard: Exclusive service offer ready for your ${vehicleName} at ${
            customer.dealership || 'our dealership'
          }. Reply YES to book.`,
        email:
          typeof msgs.email === 'object' && msgs.email !== null
            ? {
                subject: msgs.email.subject || `Service Care Offer for Your ${vehicleName}`,
                body:
                  msgs.email.body ||
                  `Dear ${customer.name || 'Valued Customer'},\n\nYour ${vehicleName} is approaching a key maintenance milestone. Schedule at your convenience to preserve OEM warranty standards and vehicle health.\n\nRegards,\n${
                    customer.dealership || 'Dealership Service Team'
                  }`,
              }
            : {
                subject: `Service Care Offer for Your ${vehicleName}`,
                body:
                  msgs.email ||
                  `Dear ${customer.name || 'Valued Customer'},\n\nYour ${vehicleName} is approaching a key maintenance milestone. Schedule at your convenience to preserve OEM warranty standards.\n\nRegards,\n${
                    customer.dealership || 'Dealership Service Team'
                  }`,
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
      const res = await customerService.getCustomers({ search: scenario.name }, 1, 1);
      const match = (res?.items || res?.customers || [])[0];
      const matchId = match?._id || match?.id;
      if (matchId) {
        navigate(`/customers/${matchId}`);
      } else {
        showWarning(`Scenario "${scenario.name}" not found in database. Seed data in Settings.`);
      }
    } catch (err) {
      showError(err?.message || 'Unable to locate demo scenario customer');
    } finally {
      setScenarioLoading('');
    }
  };

  const handleSelectIntervention = async (intervention) => {
    setSelectedIntervention(intervention);
    try {
      const preview = await customerService.getOutreachPreview(id, {
        interventionId: intervention._id || intervention.id,
        interventionType: intervention.interventionType || intervention.type,
      });
      const msgs = preview?.messages || preview;
      if (msgs?.whatsapp || msgs?.sms || msgs?.email) {
        setOutreachMessages((prev) => ({
          whatsapp: msgs.whatsapp || prev.whatsapp,
          sms: msgs.sms || prev.sms,
          email:
            typeof msgs.email === 'object'
              ? msgs.email
              : { subject: prev.email?.subject || 'Service Benefit', body: msgs.email || prev.email?.body },
        }));
      }
    } catch {
      // Keep current draft if dynamic preview endpoint isn't parameterized
    }
  };

  const handleApproveOutreach = async (channel, messages) => {
    setActionLoading(true);
    try {
      let targetId = selectedIntervention?._id || selectedIntervention?.id;
      if (!targetId) {
        const gen = await interventionService.generateRecommendations({ customerId: id });
        const list = Array.isArray(gen) ? gen : gen?.recommendations || [];
        targetId = list[0]?._id || list[0]?.id || gen?._id || gen?.id;
      }
      if (targetId) {
        await interventionService.approve(targetId, { channel, message: messages[channel] });
      }
      showSuccess('Intervention approved and logged to audit trail.');
      await loadCustomer360();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to approve intervention');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendOutreach = async (channel, messages) => {
    setActionLoading(true);
    try {
      let targetId = selectedIntervention?._id || selectedIntervention?.id;
      if (!targetId) {
        const gen = await interventionService.generateRecommendations({ customerId: id });
        const list = Array.isArray(gen) ? gen : gen?.recommendations || [];
        targetId = list[0]?._id || list[0]?.id || gen?._id || gen?.id;
      }
      if (targetId) {
        await interventionService.approve(targetId, { channel, message: messages[channel] }).catch(() => {});
        await interventionService.send(targetId, { channel, message: messages[channel] });
      }
      showSuccess(`Simulated ${channel.toUpperCase()} outreach sent.`);
      await loadCustomer360();
    } catch (err) {
      showError(err?.response?.data?.message || err?.message || 'Failed to send outreach');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSuppressCustomer = async () => {
    setActionLoading(true);
    try {
      await customerService.suppress(id, {
        reason: 'Manual advisor suppression via Customer 360',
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
  const vehicle = profile.vehicle || customer.vehicle || {};
  const serviceOrders = (profile.serviceOrders || profile.serviceHistory || customer.serviceHistory || []).slice(0, 10);
  const appointments = (profile.appointments || profile.appointmentHistory || customer.appointments || []).slice(0, 10);
  const auditLogs = (profile.auditLogs || profile.auditTrail || []).slice(0, 10);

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
  const riskDrivers = (
    riskDetails?.topDrivers ||
    riskDetails?.drivers ||
    riskDetails?.factors ||
    customer.riskDrivers ||
    []
  ).slice(0, 5);

  const forecastAnnual =
    customer.forecastAnnualSpend ??
    customer.annualServiceValue ??
    profile.revenueAtRisk?.forecastAnnual ??
    customer.expectedAnnualRevenue ??
    0;
  const defectionProbPct = normalizeScorePercent(
    profile.revenueAtRisk?.defectionProbability ??
      customer.defectionProbability ??
      riskScorePct
  );
  const expectedAtRisk =
    profile.revenueAtRisk?.expectedAtRisk ??
    customer.revenueAtRisk ??
    customer.expectedRevenueAtRisk ??
    Math.round((forecastAnnual * defectionProbPct) / 100);

  const upliftKey = customer.upliftSegment || customer.segment || 'Persuadables';
  const upliftMeta =
    UPLIFT_SEGMENTS.find((u) => u.key.toLowerCase() === String(upliftKey).toLowerCase()) ||
    UPLIFT_SEGMENTS[0];

  const isSuppressed = Boolean(customer.suppressed || customer.consent === false);

  return (
    <div className="space-y-5">
      {/* 1 & 10. Top Navigation Bar + Quick Demo Scenario Links */}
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
            Demo Scenarios:
          </span>
          {DEMO_SCENARIOS.map((sc) => (
            <button
              key={sc.key}
              type="button"
              onClick={() => handleOpenScenario(sc)}
              disabled={scenarioLoading === sc.key}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                customer.name === sc.name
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
              {customer.name || 'Customer Profile'}
            </h1>
            <RiskBadge band={riskBand} />
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
              {customer.segment || 'Retention Cohort'}
            </span>
            {isSuppressed && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                <ShieldOff className="w-3 h-3" />
                Suppressed / Opt-Out
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              {maskPhone(customer.phone)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              {maskEmail(customer.email)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {customer.dealership || 'Primary Dealership'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {!isSuppressed && (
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
                <p className="mt-0.5 font-semibold text-slate-800">{vehicle.year || '—'}</p>
              </div>
              <div>
                <p className="text-slate-500">Odometer Mileage</p>
                <p className="mt-0.5 font-semibold text-slate-800 tabular-nums">
                  {vehicle.mileage ? `${formatNumber(vehicle.mileage)} km` : '—'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Warranty Status</p>
                <p
                  className={`mt-0.5 font-semibold ${
                    String(vehicle.warrantyStatus || '').toLowerCase().includes('expir')
                      ? 'text-red-600'
                      : 'text-green-600'
                  }`}
                >
                  {vehicle.warrantyStatus || 'Unknown'}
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
              Top 5 Risk Drivers
            </p>
            {riskDrivers.length === 0 ? (
              <p className="text-xs text-slate-500">Driver attribution unavailable.</p>
            ) : (
              riskDrivers.map((driver, idx) => {
                const label =
                  driver.feature || driver.label || driver.factor || driver.name || `Driver ${idx + 1}`;
                const impact = Math.min(
                  100,
                  Math.max(8, Math.round(Number(driver.impact ?? driver.weight ?? driver.contribution ?? 20)))
                );
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 truncate pr-2">{label}</span>
                      <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                        +{impact}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          riskBand === 'High'
                            ? 'bg-red-500'
                            : riskBand === 'Medium'
                            ? 'bg-amber-500'
                            : 'bg-green-500'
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
              Disclaimer: Uplift classification is estimated from synthetic treatment-control modeling.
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
                    selected={
                      (selectedIntervention?._id || selectedIntervention?.id) ===
                      (rec._id || rec.id)
                    }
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
            onApprove={handleApproveOutreach}
            onSend={handleSendOutreach}
            loading={actionLoading}
            customerName={customer.name}
            consentStatus={!isSuppressed}
            status={selectedIntervention?.status || (isSuppressed ? 'Suppressed' : 'Pending Review')}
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
        message={`Are you sure you want to suppress ${customer.name}? All automated and advisor retention campaigns for this customer will be blocked to honor consent preferences.`}
        variant="danger"
        confirmLabel="Confirm Suppression"
        loading={actionLoading}
        onConfirm={handleSuppressCustomer}
        onCancel={() => setSuppressOpen(false)}
      />
    </div>
  );
}
