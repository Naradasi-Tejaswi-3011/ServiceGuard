import React from 'react';
import { useAuth } from '../hooks/useAuth';

const ROLE_PERMISSIONS = [
  {
    role: 'advisor',
    title: 'Service Advisor',
    permissions: [
      'Find customers and review vehicle, service, risk, and recommendation details.',
      'Prepare an outreach draft for review.',
      'Cannot approve, suppress, record simulated outreach, create campaigns, or change settings.',
    ],
  },
  {
    role: 'service_manager',
    title: 'Service Manager',
    permissions: [
      'Prioritize customers and review individual profiles.',
      'Approve or suppress outreach and record simulated outcomes.',
      'Create and run simulated campaigns, run the risk model, and change supported offer-cost and consent settings.',
      'Cannot manage users, change the model threshold, or reset sample data.',
    ],
  },
  {
    role: 'analyst',
    title: 'Retention Analyst',
    permissions: [
      'Review recovery reporting, model performance, and data quality; run the risk model.',
      'Read dataset status, audit history, and the data dictionary.',
      'Cannot access customer profiles, create campaigns, or change operational settings.',
    ],
  },
  {
    role: 'admin',
    title: 'Dealer Principal / Admin',
    permissions: [
      'Access all operational, campaign, analytics, model, and governance pages.',
      'Approve or suppress outreach and record simulated outcomes.',
      'Manage users and roles, supported settings, and model threshold.',
      'Manage sample data outside production.',
    ],
  },
];

export default function RolePermissionsGuide() {
  const { role } = useAuth();

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="role-permissions-title">
      <div className="mb-4">
        <h2 id="role-permissions-title" className="text-sm font-bold text-slate-900">
          Who can do what?
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Your current role is highlighted. ServiceGuard recommends; authorized people decide.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {ROLE_PERMISSIONS.map((item) => {
          const isCurrentRole = role === item.role;
          return (
            <article
              key={item.role}
              className={`rounded-lg border p-4 ${
                isCurrentRole
                  ? 'border-blue-300 bg-blue-50/70 ring-1 ring-blue-200'
                  : 'border-slate-200 bg-slate-50'
              }`}
              aria-current={isCurrentRole ? 'true' : undefined}
            >
              <h3 className="text-xs font-bold text-slate-900">
                {item.title}
                {isCurrentRole && <span className="ml-1.5 font-medium text-blue-700">(Your role)</span>}
              </h3>
              <ul className="mt-2 space-y-2 text-[11px] leading-5 text-slate-600">
                {item.permissions.map((permission) => (
                  <li key={permission}>{permission}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
      <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
        Outreach and recovery outcomes are simulated. No customer messages are sent.
      </p>
    </section>
  );
}
