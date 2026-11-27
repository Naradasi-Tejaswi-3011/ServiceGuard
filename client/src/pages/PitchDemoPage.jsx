import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
import { formatCurrency } from '../utils/formatters';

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
  { name: 'Standard reminder', cost: 50, uplift: 4 },
  { name: 'Service discount', cost: 1200, uplift: 12 },
  { name: 'Pickup & delivery', cost: 600, uplift: 22 },
  { name: 'Advisor call', cost: 900, uplift: 15 },
];

const DEFAULT_COHORT = {
  customersPerGroup: 150,
  controlRate: 10,
  treatmentRate: 20,
  revenuePerService: 8000,
};

function getNetValue(action) {
  return Math.round((action.uplift / 100) * CUSTOMER.forecastRevenue - action.cost);
}

function formatInputNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function PitchDemoPage() {
  const navigate = useNavigate();
  const [selectedAction, setSelectedAction] = useState('Pickup & delivery');
  const [cohort, setCohort] = useState(DEFAULT_COHORT);
  const [simulation, setSimulation] = useState(null);

  const rankedActions = useMemo(
    () => [...ACTIONS].sort((a, b) => getNetValue(b) - getNetValue(a)),
    []
  );
  const chosenAction = ACTIONS.find((action) => action.name === selectedAction) || ACTIONS[0];
  const bestAction = rankedActions[0];

  const updateCohort = (key, value) => {
    setCohort((current) => ({ ...current, [key]: formatInputNumber(value) }));
    setSimulation(null);
  };

  const runSimulation = () => {
    const customers = Math.max(1, Math.min(10000, Math.round(cohort.customersPerGroup || 1)));
    const controlRate = Math.max(0, Math.min(100, cohort.controlRate || 0));
    const treatmentRate = Math.max(0, Math.min(100, cohort.treatmentRate || 0));
    const revenuePerService = Math.max(0, cohort.revenuePerService || 0);
    const controlCompletions = Math.round(customers * controlRate / 100);
    const treatmentCompletions = Math.round(customers * treatmentRate / 100);
    const incrementalCompletions = treatmentCompletions - controlCompletions;

    setSimulation({
      customers,
      controlRate,
      treatmentRate,
      revenuePerService,
      controlCompletions,
      treatmentCompletions,
      incrementalCompletions,
      incrementalRevenue: incrementalCompletions * revenuePerService,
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
            JUDGE WALKTHROUGH · ABOUT 3 MINUTES
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            From missed service to a measurable recovery decision.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
            Most tools tell a dealership who might leave. ServiceGuard helps decide who to save,
            which action to try, and how to measure the result against a control group.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white/10 px-3 py-1.5">Synthetic demo data</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">Assumptions shown</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">No real messages sent</span>
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                01 · Spot the risk
              </p>
              <h2 className="mt-2 text-lg font-bold text-slate-900">A customer, not just a score</h2>
            </div>
            <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
              HIGH RISK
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
                <p className="text-3xl font-bold tabular-nums text-red-600">{CUSTOMER.risk}%</p>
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
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <p className="text-xs font-medium text-amber-900">12-month service forecast</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {formatCurrency(CUSTOMER.forecastRevenue)}
              </p>
              <p className="mt-1 text-xs text-slate-600">Estimated future service value</p>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
              <p className="text-xs font-medium text-red-900">Expected revenue at risk</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {formatCurrency(CUSTOMER.revenueAtRisk)}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {CUSTOMER.risk}% × {formatCurrency(CUSTOMER.forecastRevenue)}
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
                      </span>
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-bold tabular-nums text-emerald-700">
                      {formatCurrency(getNetValue(action))}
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

          <div className="mt-4 rounded-xl bg-slate-900 p-4 text-white">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-200">
              <Lightbulb className="h-4 w-4" />
              {chosenAction.name} {chosenAction.name === bestAction.name ? 'is the top-ranked action' : 'selected'}
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-200">
              ({chosenAction.uplift}% × {formatCurrency(CUSTOMER.forecastRevenue)}) −{' '}
              {formatCurrency(chosenAction.cost)} cost ={' '}
              <strong className="text-white">{formatCurrency(getNetValue(chosenAction))}</strong>{' '}
              estimated value after cost.
            </p>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            Uplift and cost are assumptions for this scenario—not measured pilot results. A risk
            score alone does not establish that an offer will change behavior.
          </p>
        </div>
      </section>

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
              { key: 'customersPerGroup', label: 'Customers per group', min: 1, max: 10000, suffix: 'people' },
              { key: 'controlRate', label: 'Control completion rate', min: 0, max: 100, suffix: '%' },
              { key: 'treatmentRate', label: 'Treatment completion rate', min: 0, max: 100, suffix: '%' },
              { key: 'revenuePerService', label: 'Average service revenue', min: 0, max: 10000000, suffix: '₹ / service' },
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
                      {simulation.customers} customers in each group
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
                    <p className="text-xs text-slate-500">{simulation.controlRate}% assumed</p>
                  </div>
                  <div className="rounded-lg border border-blue-200 bg-white p-3">
                    <p className="text-xs text-slate-500">Treatment completions</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-blue-700">
                      {simulation.treatmentCompletions}
                    </p>
                    <p className="text-xs text-slate-500">{simulation.treatmentRate}% assumed</p>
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
                    Gross service revenue before offer and operating costs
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
                  Default assumptions match the pitch example: 150 per group, 10% vs 20% completion,
                  and ₹8,000 per completed service.
                </p>
              </div>
            )}
          </div>
        </div>
        <p className="mt-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs leading-5 text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          This calculator shows arithmetic under user-entered assumptions. It does not predict
          outcomes, randomize customers, or demonstrate causal uplift. Only a properly designed
          dealer pilot can establish incremental impact.
        </p>
      </section>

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

      <section className="flex flex-col gap-4 rounded-2xl bg-blue-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Want to explore the live prototype?</h2>
            <p className="mt-1 text-sm text-slate-600">
              Open the customer queue and inspect the broader synthetic-data workflow.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/retention')}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Open retention workspace
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}
