import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  ArrowRight,
  BadgeIndianRupee,
  CheckCircle2,
  ClipboardCheck,
  FlaskConical,
  Info,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { formatCurrency, formatNumber } from '../utils/formatters';

const CUSTOMER = {
  name: 'Priya Sharma',
  vehicle: 'Maruti Swift VXi',
  dealership: 'Apex Motors · Hyderabad',
  risk: 78,
  forecastRevenue: 18400,
  revenueAtRisk: 14352,
  reasons: ['2 reminders ignored', 'No upcoming booking', 'Convenience seeker'],
};

const ACTIONS = [
  { name: 'Standard reminder', cost: 50, uplift: 4, channel: 'SMS' },
  { name: 'Service discount', cost: 1200, uplift: 12, channel: 'WhatsApp' },
  { name: 'Pickup & delivery', cost: 600, uplift: 22, channel: 'WhatsApp' },
  { name: 'Advisor call', cost: 900, uplift: 15, channel: 'Phone Call' },
  { name: 'Courtesy vehicle', cost: 2500, uplift: 18, channel: 'Phone Call' },
];

const PREFERENCE_ACTIONS = {
  'Convenience seeker': 'Pickup & delivery',
  'Price-sensitive': 'Service discount',
  Premium: 'Courtesy vehicle',
  'Low engagement': 'Standard reminder',
};

const DEFAULT_COHORT = {
  audienceSize: 150,
  controlPercentage: 20,
  controlRate: 10,
  treatmentRate: 20,
  revenuePerService: 8000,
  offerCostPerContact: 45,
  attributionWindowDays: 14,
};

function getNetValue(action, expectedRevenueAtRisk) {
  return Math.round((action.uplift / 100) * expectedRevenueAtRisk - action.cost);
}

function formatInputNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function PitchDemoPage() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const [demoMode, setDemoMode] = useState('customer');
  const [selectedAction, setSelectedAction] = useState('Pickup & delivery');
  const [decisionInputs, setDecisionInputs] = useState({
    risk: CUSTOMER.risk,
    forecastRevenue: CUSTOMER.forecastRevenue,
    upcomingBooking: false,
    customerPreference: 'Convenience seeker',
    preferredChannel: 'WhatsApp',
    marketingConsent: true,
    optOut: false,
    preferenceFitPoints: 5,
    channelFitPoints: 2,
  });
  const [actionSettings, setActionSettings] = useState(
    Object.fromEntries(ACTIONS.map((action) => [action.name, { cost: action.cost, uplift: action.uplift }]))
  );
  const [cohort, setCohort] = useState(DEFAULT_COHORT);
  const [simulation, setSimulation] = useState(null);
  const [dealerAudiences, setDealerAudiences] = useState([
    { name: 'Hyderabad (illustrative)', customers: 500 },
    { name: 'Warangal (illustrative)', customers: 350 },
    { name: 'Vijayawada (illustrative)', customers: 250 },
  ]);
  const [dealerGroup, setDealerGroup] = useState({
    controlPercentage: 20,
    controlRate: 10,
    treatmentRate: 20,
    revenuePerService: 8000,
    averageRevenueExposure: 12000,
    offerCostPerContact: 45,
  });

  const rankedActions = useMemo(
    () => {
      const expectedRevenueAtRisk = decisionInputs.forecastRevenue * decisionInputs.risk / 100;
      return ACTIONS.map((action) => {
        const settings = actionSettings[action.name] || action;
        const preferenceMatch = PREFERENCE_ACTIONS[decisionInputs.customerPreference] === action.name;
        const channelMatch = action.channel === decisionInputs.preferredChannel;
        const baseUplift = Number(settings.uplift ?? action.uplift);
        const preferenceFitBonus = preferenceMatch ? decisionInputs.preferenceFitPoints : 0;
        const channelFitBonus = channelMatch ? decisionInputs.channelFitPoints : 0;
        const effectiveAction = {
          ...action,
          ...settings,
          baseUplift,
          preferenceMatch,
          channelMatch,
          preferenceFitBonus,
          channelFitBonus,
          uplift: Math.min(100, baseUplift + preferenceFitBonus + channelFitBonus),
        };
        return {
          ...effectiveAction,
          netValue: getNetValue(effectiveAction, expectedRevenueAtRisk),
        };
      }).sort((a, b) => b.netValue - a.netValue);
    },
    [
      actionSettings,
      decisionInputs.channelFitPoints,
      decisionInputs.customerPreference,
      decisionInputs.forecastRevenue,
      decisionInputs.preferredChannel,
      decisionInputs.preferenceFitPoints,
      decisionInputs.risk,
    ]
  );
  const chosenAction = rankedActions.find((action) => action.name === selectedAction) || rankedActions[0];
  const bestAction = rankedActions[0];
  const illustrativeRiskBand = decisionInputs.risk >= 70
    ? 'HIGH RISK'
    : decisionInputs.risk >= 40
      ? 'MEDIUM RISK'
      : 'LOW RISK';
  const decisionSuppressed =
    decisionInputs.upcomingBooking ||
    !decisionInputs.marketingConsent ||
    decisionInputs.optOut;
  const expectedRevenueAtRisk = decisionInputs.forecastRevenue * decisionInputs.risk / 100;
  const decisionAlternative = rankedActions.find((action) => action.name !== bestAction.name);
  const costThreshold = decisionAlternative
    ? decisionAlternative.cost +
      ((bestAction.uplift - decisionAlternative.uplift) / 100) * expectedRevenueAtRisk
    : null;
  const riskSwitch = decisionInputs.forecastRevenue > 0
    ? rankedActions
        .filter((action) => action.name !== bestAction.name)
        .map((action) => ({
          action,
          threshold:
            ((bestAction.cost - action.cost) * 10000) /
            (decisionInputs.forecastRevenue * (bestAction.uplift - action.uplift)),
        }))
        .filter((item) => Number.isFinite(item.threshold) && item.threshold > 0 && item.threshold < decisionInputs.risk)
        .sort((a, b) => b.threshold - a.threshold)[0] || null
    : null;

  const dealerResults = useMemo(() => {
    const controlShare = Math.min(50, dealerGroup.controlPercentage || 0) / 100;
    const stores = dealerAudiences.map(({ name, customers: rawCustomers }) => {
      const customers = Math.max(0, Math.round(rawCustomers || 0));
      const treatmentCustomers = Math.round(customers * (1 - controlShare));
      const controlCustomers = customers - treatmentCustomers;
      const incrementalCompletions = Math.round(
        treatmentCustomers * (dealerGroup.treatmentRate - dealerGroup.controlRate) / 100
      );
      return {
        name,
        customers,
        treatmentCustomers,
        controlCustomers,
        incrementalCompletions,
        campaignCost: treatmentCustomers * dealerGroup.offerCostPerContact,
        incrementalRevenue: incrementalCompletions * dealerGroup.revenuePerService,
        revenueExposure: customers * dealerGroup.averageRevenueExposure,
      };
    });
    return {
      stores,
      totals: stores.reduce(
        (total, store) => ({
          eligibleCustomers: total.eligibleCustomers + store.customers,
          incrementalCompletions: total.incrementalCompletions + store.incrementalCompletions,
          campaignCost: total.campaignCost + store.campaignCost,
          incrementalRevenue: total.incrementalRevenue + store.incrementalRevenue,
          revenueExposure: total.revenueExposure + store.revenueExposure,
        }),
        {
          eligibleCustomers: 0,
          incrementalCompletions: 0,
          campaignCost: 0,
          incrementalRevenue: 0,
          revenueExposure: 0,
        }
      ),
    };
  }, [dealerAudiences, dealerGroup]);

  const updateCohort = (key, value) => {
    setCohort((current) => ({ ...current, [key]: formatInputNumber(value) }));
    setSimulation(null);
  };

  const updateDecisionInput = (key, value) => {
    const parsed = Number(value);
    const max =
      key === 'risk'
        ? 100
        : key === 'preferenceFitPoints' || key === 'channelFitPoints'
          ? 20
          : 10000000;
    setDecisionInputs((current) => ({
      ...current,
      [key]: ['upcomingBooking', 'marketingConsent', 'optOut'].includes(key)
        ? Boolean(value)
        : ['customerPreference', 'preferredChannel'].includes(key)
          ? value
          : Math.max(0, Math.min(max, Number.isFinite(parsed) ? parsed : 0)),
    }));
  };

  const updateActionSetting = (key, value) => {
    const parsed = Number(value);
    const max = key === 'cost' ? 1000000 : 100;
    setActionSettings((current) => ({
      ...current,
      [selectedAction]: {
        ...current[selectedAction],
        [key]: Math.max(0, Math.min(max, Number.isFinite(parsed) ? parsed : 0)),
      },
    }));
  };

  const updateDealerGroup = (key, value) => {
    const parsed = Number(value);
    const maximum = key === 'controlPercentage'
      ? 50
      : key === 'controlRate' || key === 'treatmentRate'
        ? 100
        : 10000000;
    setDealerGroup((current) => ({
      ...current,
      [key]: Math.max(0, Math.min(maximum, Number.isFinite(parsed) ? parsed : 0)),
    }));
  };

  const updateDealerAudience = (index, value) => {
    const parsed = Number(value);
    setDealerAudiences((current) =>
      current.map((store, storeIndex) =>
        storeIndex === index
          ? {
              ...store,
              customers: Math.max(0, Math.min(10000, Number.isFinite(parsed) ? parsed : 0)),
            }
          : store
      )
    );
  };

  const runSimulation = () => {
    const customers = Math.max(1, Math.min(10000, Math.round(cohort.audienceSize || 1)));
    const controlPercentage = Math.max(0, Math.min(50, cohort.controlPercentage || 0));
    const controlCustomers = Math.round(customers * controlPercentage / 100);
    const treatmentCustomers = customers - controlCustomers;
    const controlRate = Math.max(0, Math.min(100, cohort.controlRate || 0));
    const treatmentRate = Math.max(0, Math.min(100, cohort.treatmentRate || 0));
    const revenuePerService = Math.max(0, cohort.revenuePerService || 0);
    const offerCostPerContact = Math.max(0, cohort.offerCostPerContact || 0);
    const controlCompletions = Math.round(controlCustomers * controlRate / 100);
    const treatmentCompletions = Math.round(treatmentCustomers * treatmentRate / 100);
    const expectedControlCompletionsInTreatment =
      Math.round(treatmentCustomers * controlRate / 100);
    const incrementalCompletions =
      treatmentCompletions - expectedControlCompletionsInTreatment;

    setSimulation({
      customers,
      controlPercentage,
      controlCustomers,
      treatmentCustomers,
      controlRate,
      treatmentRate,
      revenuePerService,
      offerCostPerContact,
      attributionWindowDays: Math.max(1, Math.min(90, Math.round(cohort.attributionWindowDays || 14))),
      controlCompletions,
      treatmentCompletions,
      incrementalCompletions,
      incrementalRevenue: incrementalCompletions * revenuePerService,
      campaignCost: treatmentCustomers * offerCostPerContact,
    });
  };

  const resetSimulation = () => {
    setCohort(DEFAULT_COHORT);
    setSimulation(null);
  };

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-[#0f172a] px-6 py-8 text-white shadow-sm sm:px-9 sm:py-10">
        <div className="absolute -right-10 -top-20 h-72 w-72 rounded-full bg-blue-500/15 blur-3xl" />
        <div className="relative max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-300/25 bg-blue-400/10 px-3 py-1 text-xs font-semibold text-blue-200">
            <Play className="h-3.5 w-3.5" />
            RETENTION SCENARIO PLANNER
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            From missed service to a measurable recovery decision.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
            Most tools tell a dealership who might leave. ServiceGuard helps decide who to save,
            which action to try, and how to measure the result against a control group.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white/10 px-3 py-1.5">Example scenario</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">Assumptions shown</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">No message is dispatched</span>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Decision scenario modes">
        {[
          { id: 'customer', label: 'Customer decision' },
          { id: 'campaign', label: 'Campaign ROI' },
          { id: 'dealer-group', label: 'Dealer group · 12 months' },
        ].map((mode) => (
          <button
            key={mode.id}
            type="button"
            role="tab"
            aria-selected={demoMode === mode.id}
            onClick={() => setDemoMode(mode.id)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
              demoMode === mode.id
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {mode.label}
          </button>
        ))}
      </div>

      {demoMode === 'customer' && (
      <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                01 · Spot the risk
              </p>
              <h2 className="mt-2 text-lg font-bold text-slate-900">A customer, not just a score</h2>
            </div>
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${
              decisionInputs.risk >= 70
                ? 'border-red-200 bg-red-50 text-red-700'
                : decisionInputs.risk >= 40
                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}>
              {illustrativeRiskBand}
            </span>
          </div>

          <div className="mt-5 rounded-xl bg-slate-50 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">{CUSTOMER.name}</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {CUSTOMER.vehicle} <span className="px-1 text-slate-300">·</span>{' '}
                  {CUSTOMER.dealership}
                </p>
              </div>
              <div className="min-w-[100px] rounded-xl border border-red-100 bg-white px-4 py-3 text-center">
                <p className="text-3xl font-bold tabular-nums text-red-600">{decisionInputs.risk}%</p>
                <p className="text-[11px] font-medium text-slate-500">illustrative risk</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {CUSTOMER.reasons.map((reason) => (
                <span
                  key={reason}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
                >
                  {reason}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-slate-700" title="Operational triage score; not a calibrated business probability.">Illustrative defection risk (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                value={decisionInputs.risk}
                onChange={(event) => updateDecisionInput('risk', event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700" title="Revenue at risk is this forecast multiplied by the illustrative risk score.">Forecast 12-month service revenue (₹)</span>
              <input
                type="number"
                min="0"
                value={decisionInputs.forecastRevenue}
                onChange={(event) => updateDecisionInput('forecastRevenue', event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Customer preference</span>
              <select
                value={decisionInputs.customerPreference}
                onChange={(event) => updateDecisionInput('customerPreference', event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {Object.keys(PREFERENCE_ACTIONS).map((preference) => (
                  <option key={preference} value={preference}>{preference}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Preferred contact channel</span>
              <select
                value={decisionInputs.preferredChannel}
                onChange={(event) => updateDecisionInput('preferredChannel', event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {['WhatsApp', 'SMS', 'Phone Call'].map((channel) => (
                  <option key={channel} value={channel}>{channel}</option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-slate-700">
                Preference-fit lift assumption: +{decisionInputs.preferenceFitPoints} pp
              </span>
              <input
                type="range"
                min="0"
                max="20"
                value={decisionInputs.preferenceFitPoints}
                onChange={(event) => updateDecisionInput('preferenceFitPoints', event.target.value)}
                className="mt-2 w-full accent-blue-600"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-slate-700">
                Preferred-channel fit assumption: +{decisionInputs.channelFitPoints} pp
              </span>
              <input
                type="range"
                min="0"
                max="10"
                value={decisionInputs.channelFitPoints}
                onChange={(event) => updateDecisionInput('channelFitPoints', event.target.value)}
                className="mt-2 w-full accent-blue-600"
              />
            </label>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              { key: 'upcomingBooking', label: 'Customer has a future service booking' },
              { key: 'marketingConsent', label: 'Explicit marketing consent is available' },
              { key: 'optOut', label: 'Customer has opted out' },
            ].map((check) => (
              <label key={check.key} className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={decisionInputs[check.key]}
                  onChange={(event) => updateDecisionInput(check.key, event.target.checked)}
                  className="mt-0.5 accent-blue-600"
                />
                {check.label}
              </label>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <p className="text-xs font-medium text-amber-900">12-month service forecast</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {formatCurrency(decisionInputs.forecastRevenue)}
              </p>
              <p className="mt-1 text-xs text-slate-600">Estimated future service value</p>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
              <p className="text-xs font-medium text-red-900" title="Probability-weighted exposure, not confirmed loss.">Expected revenue at risk</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {formatCurrency(expectedRevenueAtRisk)}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {decisionInputs.risk}% × {formatCurrency(decisionInputs.forecastRevenue)}
              </p>
            </div>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-slate-500">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            Probability-weighted exposure—not confirmed loss. The customer and values shown here
            are an illustrative pitch scenario.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            02 · Choose what to try
          </p>
          <h2 className="mt-2 text-lg font-bold text-slate-900">Rank actions by value after cost</h2>
          <p className="mt-1 text-sm text-slate-600">
            Select an action to see how its assumed uplift changes the value estimate.
          </p>

          <div className="mt-4 space-y-2">
            {rankedActions.map((action, index) => {
              const isSelected = selectedAction === action.name;
              return (
                <button
                  key={action.name}
                  type="button"
                  onClick={() => setSelectedAction(action.name)}
                  aria-pressed={isSelected}
                  className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-400 bg-blue-50 ring-2 ring-blue-100'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        index === 0 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-900">
                        {action.name}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {formatCurrency(action.cost)} cost · +{action.uplift} pp assumed lift
                        {action.preferenceMatch && ` · segment fit +${action.preferenceFitBonus} pp`}
                        {action.channelMatch && ` · channel fit +${action.channelFitBonus} pp`}
                      </span>
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-bold tabular-nums text-emerald-700">
                      {formatCurrency(action.netValue)}
                    </span>
                    {index === 0 && (
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                        Best estimate
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Selected action cost (₹)</span>
              <input
                type="number"
                min="0"
                value={chosenAction.cost}
                onChange={(event) => updateActionSetting('cost', event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Assumed incremental lift (pp)</span>
              <input
                type="number"
                min="0"
                max="100"
                value={chosenAction.baseUplift}
                onChange={(event) => updateActionSetting('uplift', event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="mt-4 rounded-xl bg-slate-900 p-4 text-white">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-200">
              <Lightbulb className="h-4 w-4" />
              {decisionSuppressed
                ? `Decision: suppress outreach — ${
                    decisionInputs.upcomingBooking
                      ? 'a future booking exists'
                      : !decisionInputs.marketingConsent
                        ? 'explicit marketing consent is unavailable'
                        : 'the customer opted out'
                  }`
                : `${bestAction.name} is the highest-value illustrative action`}
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-200">
              ({bestAction.uplift}% assumed recovery × {formatCurrency(expectedRevenueAtRisk)} expected revenue at risk) −{' '}
              {formatCurrency(bestAction.cost)} cost ={' '}
              <strong className="text-white">{formatCurrency(bestAction.netValue)}</strong>{' '}
              illustrative value after cost.
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-300">
              {bestAction.preferenceMatch
                ? `The ${decisionInputs.customerPreference.toLowerCase()} preference adds an assumed ${bestAction.preferenceFitBonus} pp fit adjustment.`
                : `No preference-fit adjustment applies to ${bestAction.name} for this customer segment.`}
              {' '}{bestAction.channelMatch
                ? `${bestAction.channel} also matches the recorded channel, adding an assumed ${bestAction.channelFitBonus} pp.`
                : `${bestAction.channel} does not match the recorded ${decisionInputs.preferredChannel} preference.`}
              {' '}Both fit adjustments are editable scenario assumptions.
            </p>
          </div>
          {decisionAlternative && !decisionSuppressed && (
            <p className="mt-3 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs leading-5 text-blue-900">
              What changes the decision? If {bestAction.name} cost rises above about{' '}
              {formatCurrency(Math.max(0, costThreshold))}, {decisionAlternative.name} becomes the higher-value option,
              with the current risk, revenue, lift, and alternative cost unchanged.
            </p>
          )}
          {riskSwitch && !decisionSuppressed && (
            <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-700">
              At current offer costs and lift assumptions, if risk falls below about {riskSwitch.threshold.toFixed(1)}%,
              {` ${riskSwitch.action.name}`} outranks {bestAction.name}.
            </p>
          )}
          <p className="mt-3 text-xs leading-5 text-slate-500">
            Uplift, preference-fit adjustment, and cost are assumptions for this scenario—not measured pilot results. A risk
            score alone does not establish that an offer will change behavior. A suppressed customer is not eligible for simulated win-back outreach.
          </p>
        </div>
      </section>
      )}

      {demoMode === 'campaign' && (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              03 · Measure the difference
            </p>
            <h2 className="mt-2 text-lg font-bold text-slate-900">
              What would a controlled pilot need to prove?
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Compare service completion in a treatment group with a control group. Change the
              assumptions below, then run the what-if calculation.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
            <FlaskConical className="h-3.5 w-3.5" />
            Hypothetical—not measured
          </span>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { key: 'audienceSize', label: 'Eligible audience size', min: 1, max: 10000, suffix: 'people' },
              { key: 'controlPercentage', label: 'Holdout control share', min: 0, max: 50, suffix: '%' },
              { key: 'controlRate', label: 'Control completion rate', min: 0, max: 100, suffix: '%' },
              { key: 'treatmentRate', label: 'Treatment completion rate', min: 0, max: 100, suffix: '%' },
              { key: 'revenuePerService', label: 'Average service revenue', min: 0, max: 10000000, suffix: '₹ / service' },
              { key: 'offerCostPerContact', label: 'Cost per treatment contact', min: 0, max: 1000000, suffix: '₹ / person' },
              { key: 'attributionWindowDays', label: 'Booking attribution window', min: 1, max: 90, suffix: 'days' },
            ].map((field) => (
              <label key={field.key} className="block">
                <span className="text-xs font-medium text-slate-700">{field.label}</span>
                <span className="mt-1 flex items-center rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-blue-200">
                  <input
                    type="number"
                    min={field.min}
                    max={field.max}
                    value={cohort[field.key]}
                    onChange={(event) => updateCohort(field.key, event.target.value)}
                    className="min-w-0 flex-1 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none"
                  />
                  <span className="pr-3 text-xs text-slate-400">{field.suffix}</span>
                </span>
              </label>
            ))}
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={runSimulation}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Play className="h-4 w-4" />
                Run illustrative what-if
              </button>
              <button
                type="button"
                onClick={resetSimulation}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          <div aria-live="polite" className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
            {simulation ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Scenario result
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {simulation.customers} eligible customers · {simulation.treatmentCustomers} treatment / {simulation.controlCustomers} control
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Assumed booking attribution window: {simulation.attributionWindowDays} days
                    </p>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <p className="text-xs text-slate-500">Control completions</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                      {simulation.controlCompletions}
                    </p>
                    <p className="text-xs text-slate-500">{simulation.controlRate}% assumed · {simulation.controlPercentage}% cohort</p>
                  </div>
                  <div className="rounded-lg border border-blue-200 bg-white p-3">
                    <p className="text-xs text-slate-500">Treatment completions</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-blue-700">
                      {simulation.treatmentCompletions}
                    </p>
                    <p className="text-xs text-slate-500">{simulation.treatmentRate}% assumed · {100 - simulation.controlPercentage}% cohort</p>
                  </div>
                </div>
                <div className="mt-3 rounded-lg bg-emerald-50 p-4">
                  <p className="text-sm font-semibold text-emerald-900">
                    {simulation.incrementalCompletions >= 0 ? '+' : ''}
                    {simulation.incrementalCompletions} illustrative incremental completions
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-800">
                    {formatCurrency(simulation.incrementalRevenue)}
                  </p>
                  <p className="text-xs text-emerald-800/80">
                    Simulated incremental gross service revenue before offer and operating costs
                  </p>
                  <p className="mt-3 border-t border-emerald-200 pt-2 text-xs text-emerald-900">
                    Estimated treatment contact spend: {formatCurrency(simulation.campaignCost)} · net simulated value after this spend:{' '}
                    <strong>{formatCurrency(simulation.incrementalRevenue - simulation.campaignCost)}</strong>
                  </p>
                </div>
              </>
            ) : (
              <div className="flex h-full min-h-48 flex-col items-center justify-center text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-blue-600 shadow-sm">
                  <BadgeIndianRupee className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">Your pilot scenario is ready</p>
                <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
                  Default assumptions: 150 eligible people, 20% control, 10% vs 20% completion,
                  ₹8,000 per service, and ₹45 per treatment contact.
                </p>
              </div>
            )}
          </div>
        </div>
        <p className="mt-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs leading-5 text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          This calculator shows arithmetic under user-entered assumptions. It does not predict
          outcomes, randomize customers, or demonstrate causal uplift. Only a properly designed
          dealer pilot can establish incremental impact. The attribution window is scenario metadata; no event-time matching is performed.
        </p>
        <p className="mt-2 text-[11px] leading-5 text-slate-500">
          Scenario math: incremental completions = treatment completions − expected treatment completions at the control rate; incremental gross service revenue = incremental completions × average service ticket; net simulated value = incremental gross revenue − estimated contact/offer cost.
        </p>
      </section>
      )}

      {demoMode === 'dealer-group' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                03 · Scale the scenario
              </p>
              <h2 className="mt-2 text-lg font-bold text-slate-900">Three-store, 12-month simulator</h2>
              <p className="mt-1 text-sm text-slate-600">
                Compare assumed completion rates across a hypothetical dealer group. Values are arithmetic scenarios, not forecasts.
              </p>
            </div>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
              Simulated · 12 months
            </span>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {dealerAudiences.map((store, index) => (
              <label key={store.name} className="block">
                <span className="text-xs font-medium text-slate-700">{store.name} · high-risk cohort</span>
                <span className="mt-1 flex items-center rounded-lg border border-slate-300 bg-white">
                  <input
                    type="number"
                    min="0"
                    max="10000"
                    value={store.customers}
                    onChange={(event) => updateDealerAudience(index, event.target.value)}
                    className="min-w-0 flex-1 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none"
                  />
                  <span className="pr-3 text-[10px] text-slate-400">customers</span>
                </span>
              </label>
            ))}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { key: 'controlPercentage', label: 'Holdout control share', min: 0, max: 50, suffix: '%' },
              { key: 'controlRate', label: 'Control completion rate', min: 0, max: 100, suffix: '%' },
              { key: 'treatmentRate', label: 'Treatment completion rate', min: 0, max: 100, suffix: '%' },
              { key: 'averageRevenueExposure', label: 'Average revenue exposure / customer', min: 0, max: 10000000, suffix: '₹' },
              { key: 'revenuePerService', label: 'Service revenue / completion', min: 0, max: 10000000, suffix: '₹' },
              { key: 'offerCostPerContact', label: 'Contact + offer cost', min: 0, max: 1000000, suffix: '₹ / person' },
            ].map((field) => (
              <label key={field.key} className="block">
                <span className="text-xs font-medium text-slate-700">{field.label}</span>
                <span className="mt-1 flex items-center rounded-lg border border-slate-300 bg-white">
                  <input
                    type="number"
                    min={field.min}
                    max={field.max}
                    value={dealerGroup[field.key]}
                    onChange={(event) => updateDealerGroup(field.key, event.target.value)}
                    className="min-w-0 flex-1 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none"
                  />
                  <span className="pr-3 text-[10px] text-slate-400">{field.suffix}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-[700px] w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Hypothetical store</th>
                  <th className="px-3 py-2 text-right">Eligible customers</th>
                  <th className="px-3 py-2 text-right">Revenue exposure</th>
                  <th className="px-3 py-2 text-right">Treatment / control</th>
                  <th className="px-3 py-2 text-right">Incremental completions</th>
                  <th className="px-3 py-2 text-right">Incremental gross service revenue</th>
                  <th className="px-3 py-2 text-right">Modeled spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dealerResults.stores.map((store) => (
                  <tr key={store.name}>
                    <td className="px-3 py-2 font-semibold text-slate-800">{store.name}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatNumber(store.customers)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(store.revenueExposure)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatNumber(store.treatmentCustomers)} / {formatNumber(store.controlCustomers)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatNumber(store.incrementalCompletions)}</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-emerald-700">{formatCurrency(store.incrementalRevenue)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-700">{formatCurrency(store.campaignCost)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-200 bg-slate-50 font-bold text-slate-900">
                <tr>
                  <td className="px-3 py-2">Group total</td>
                  <td className="px-3 py-2 text-right">{formatNumber(dealerResults.totals.eligibleCustomers)}</td>
                  <td className="px-3 py-2 text-right">{formatCurrency(dealerResults.totals.revenueExposure)}</td>
                  <td className="px-3 py-2 text-right">3 stores</td>
                  <td className="px-3 py-2 text-right">{formatNumber(dealerResults.totals.incrementalCompletions)}</td>
                  <td className="px-3 py-2 text-right">{formatCurrency(dealerResults.totals.incrementalRevenue)}</td>
                  <td className="px-3 py-2 text-right">{formatCurrency(dealerResults.totals.campaignCost)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
            Incremental completions = treatment customers × (assumed treatment rate − control rate). Store counts are editable scenario inputs; rates, average exposure, service value, and costs are assumptions. No real store performance is represented.
          </p>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Responsible by design</h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Consent and opt-outs should gate outreach. An advisor reviews the offer and message.
            Customer identity and sensitive personal traits are not the basis for these illustrative
            action estimates.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">Pilot before production</h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Start with anonymized dealer history, compare treatment and control outcomes, validate
            the risk model, and connect real appointment and service-completion systems only after
            the pilot proves value.
          </p>
        </div>
      </section>

      <details className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <summary className="cursor-pointer text-sm font-bold text-slate-900">
          Suggested 90-second presentation flow
        </summary>
        <ol className="mt-4 space-y-3 text-xs leading-5 text-slate-700">
          <li><strong>Overview:</strong> “Dealerships need to know whose service revenue is exposed and what action to review—not only who may leave.”</li>
          <li><strong>Retention Command Center:</strong> “ServiceGuard prioritizes customers using risk and probability-weighted revenue exposure.”</li>
          <li><strong>Customer 360:</strong> “The action comparison explains costs, assumptions, customer fit, and consent eligibility.”</li>
          <li><strong>Decision:</strong> “A manager reviews the recommendation; consent, opt-outs, bookings, and suppression rules gate simulated outreach.”</li>
          <li><strong>Campaign Studio:</strong> “Preflight shows eligible audience and exclusions; launch randomly allocates treatment and holdout, while outcome and attribution reporting remain simulated.”</li>
          <li><strong>Recovery Dashboard:</strong> “The funnel reports simulated responses, bookings, completions, and attributed gross service revenue.”</li>
          <li><strong>Model transparency:</strong> “The model predicts missed service returns from history, separates chronological holdout metrics from calibration diagnostics, and documents the estimated due-date assumptions.”</li>
          <li><strong>Close:</strong> “ServiceGuard helps dealerships decide which retention action to review and measure simulated outcomes; a controlled pilot is needed to validate incremental impact.”</li>
        </ol>
      </details>

      <section className="flex flex-col gap-4 rounded-2xl bg-blue-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {role === 'analyst' ? 'Ready to review model and data details?' : 'Ready to review a customer record?'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {role === 'analyst'
                ? 'Open model and data transparency to review available records and model limitations.'
                : 'Open the customer queue to review the records available to your dealership.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate(role === 'analyst' ? '/model' : '/retention')}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          {role === 'analyst' ? 'Open Model & Data' : 'Open Retention Workspace'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}
