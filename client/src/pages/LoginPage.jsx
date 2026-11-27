import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ArrowRight,
  UserCheck,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { DEMO_USERS } from '../utils/constants';
import ResponsibleAIBadge from '../components/ResponsibleAIBadge';

function getRoleRedirect(role, fallbackFrom) {
  if (fallbackFrom && fallbackFrom !== '/login') return fallbackFrom;
  const normalized = String(role || '').toLowerCase();
  if (normalized.includes('advisor')) return '/retention';
  if (normalized.includes('analyst')) return '/model';
  if (normalized.includes('director')) return '/retention';
  return '/';
}

export default function LoginPage() {
  const { login, isAuthenticated, role } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [selectedDemoEmail, setSelectedDemoEmail] = useState('');

  const fromPath = location.state?.from?.pathname;

  useEffect(() => {
    if (isAuthenticated) {
      navigate(getRoleRedirect(role, fromPath), { replace: true });
    }
  }, [isAuthenticated, role, fromPath, navigate]);

  const handleSelectDemo = (demoUser) => {
    setEmail(demoUser.email);
    setPassword(demoUser.password);
    setSelectedDemoEmail(demoUser.email);
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!email.trim() || !password) {
      setFormError('Please enter both email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await login(email.trim(), password);
      const userRole = result?.user?.role;
      showSuccess(`Welcome back, ${result?.user?.name || 'User'}`);
      navigate(getRoleRedirect(userRole, fromPath), { replace: true });
    } catch (err) {
      const msg = err?.message || 'Unable to sign in. Check your credentials.';
      setFormError(msg);
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-gray-50">
      {/* Left Brand & Executive Value Panel */}
      <div className="lg:w-[46%] bg-[#0f172a] text-white p-8 sm:p-12 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#3b82f6] flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white">ServiceGuard</span>
              <span className="ml-2 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 text-blue-400 border border-slate-700">
                Dealership AI
              </span>
            </div>
          </div>

          <div className="mt-10 max-w-lg">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">
              Fixed-Ops Retention & Revenue Recovery
            </p>
            <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              Stop Silent Service Defection Before Margin Walks Out the Bay.
            </h1>
            <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
              ServiceGuard scores vehicle-level defection risk across your DMS, quantifies
              probability-weighted service revenue at risk in INR, and recommends uplift-tested
              interventions with human-in-the-loop advisor approval.
            </p>
          </div>

          {/* Key Industry Stats */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-xl">
            <div className="rounded-xl bg-slate-800/70 border border-slate-700 p-4">
              <p className="text-2xl font-bold text-white tabular-nums">~70%</p>
              <p className="mt-1 text-xs font-medium text-slate-300">
                Post-warranty service visits lost to external garages
              </p>
              <p className="mt-2 text-[10px] text-slate-400">Cox Automotive Study</p>
            </div>

            <div className="rounded-xl bg-slate-800/70 border border-slate-700 p-4">
              <p className="text-2xl font-bold text-blue-400 tabular-nums">~48%</p>
              <p className="mt-1 text-xs font-medium text-slate-300">
                Dealership gross profit driven by Service & Parts
              </p>
              <p className="mt-2 text-[10px] text-slate-400">NADA Financial Profile</p>
            </div>

            <div className="rounded-xl bg-slate-800/70 border border-slate-700 p-4">
              <p className="text-2xl font-bold text-green-400 tabular-nums">2.3x</p>
              <p className="mt-1 text-xs font-medium text-slate-300">
                Repurchase likelihood for retained service owners
              </p>
              <p className="mt-2 text-[10px] text-slate-400">Cox Automotive</p>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <span>Human-in-the-loop • Consent-aware • Audit-ready</span>
          <span>MERN Prototype v1.0</span>
        </div>
      </div>

      {/* Right Authentication Form & Demo Credentials */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900">Sign in to ServiceGuard</h2>
              <p className="mt-1 text-xs text-slate-500">
                Access your dealership retention workspace with role-based permissions.
              </p>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@serviceguard.in"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#3b82f6] focus:border-transparent"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#3b82f6] focus:border-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#3b82f6] hover:bg-blue-700 disabled:opacity-60 shadow-sm transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Click-to-fill Demo Credentials Card */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#3b82f6]" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Demo Accounts (Click to Fill)
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">4 Roles</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_USERS.map((demo) => {
                const isSelected = selectedDemoEmail === demo.email;
                return (
                  <button
                    key={demo.email}
                    type="button"
                    onClick={() => handleSelectDemo(demo)}
                    className={`text-left p-2.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-blue-50 border-[#3b82f6]'
                        : 'bg-gray-50 border-gray-200 hover:border-blue-300 hover:bg-blue-50/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {demo.roleLabel}
                      </span>
                      <span className="text-[10px] font-medium text-[#3b82f6]">Fill</span>
                    </div>
                    <p className="text-[11px] text-slate-600 truncate mt-0.5">{demo.email}</p>
                    <p className="text-[10px] text-slate-400 truncate">{demo.dealership}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-center">
            <ResponsibleAIBadge />
          </div>
        </div>
      </div>
    </div>
  );
}
