import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const STEPS = [
  { title: 'Customer data', detail: 'Service history', to: '/retention' },
  { title: 'Defection risk', detail: 'Explainable score', to: '/retention' },
  { title: 'Revenue at risk', detail: 'Exposure estimate', to: '/retention' },
  { title: 'Best-fit action', detail: 'Value after cost', to: '/retention' },
  { title: 'Human review', detail: 'Consent and approval', to: '/retention' },
  { title: 'Outcome tracking', detail: 'Simulated recovery', to: '/recovery' },
];

export default function DecisionWorkflow({ activeStep = 0 }) {
  const { role } = useAuth();

  return (
    <nav
      aria-label="ServiceGuard decision workflow"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            How ServiceGuard works
          </p>
          <p className="mt-1 text-xs text-slate-500">
            From customer records to reviewed actions and outcome tracking.
          </p>
        </div>
        <span className="hidden items-center gap-1 text-[11px] font-medium text-amber-800 sm:inline-flex">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Human-controlled
        </span>
      </div>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {STEPS.map((step, index) => {
          const canNavigate = step.to !== '/recovery' || role !== 'advisor';
          const className = `group flex h-full min-h-[72px] items-start gap-2 rounded-lg border p-2.5 transition-colors ${
            canNavigate ? 'hover:border-blue-300 hover:bg-blue-50' : 'cursor-not-allowed opacity-70'
          } ${
            index === activeStep
              ? 'border-blue-300 bg-blue-50'
              : 'border-slate-200 bg-slate-50'
          }`;
          const content = (
            <>
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  index === activeStep
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200'
                }`}
              >
                {index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-slate-900">{step.title}</span>
                <span className="mt-0.5 block text-[10px] leading-4 text-slate-500">
                  {step.detail}
                </span>
              </span>
              {index < STEPS.length - 1 && (
                <ArrowRight
                  aria-hidden="true"
                  className="ml-auto mt-1 hidden h-3 w-3 shrink-0 text-slate-300 xl:block"
                />
              )}
            </>
          );
          return (
            <li key={step.title}>
              {canNavigate ? (
                <Link
                  to={step.to}
                  aria-current={index === activeStep ? 'step' : undefined}
                  className={className}
                >
                  {content}
                </Link>
              ) : (
                <div className={className} aria-disabled="true" title="Recovery dashboard access is restricted by role">
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
