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
  Gauge,
  Zap,
  IndianRupee,
  CheckCircle2,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { DEMO_USERS } from '../utils/constants';

function getRoleRedirect(_role, fallbackFrom) {
  if (fallbackFrom && fallbackFrom !== '/login') return fallbackFrom;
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
  const sampleAccounts = import.meta.env.DEV ? DEMO_USERS : [];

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
    <div className="sg-login min-h-screen flex flex-col lg:flex-row bg-[#f1f6ff]">
      {/* Left Automotive Fixed-Ops Cockpit Panel */}
      <div className="sg-login__brand relative lg:w-[50%] bg-[#070f20] text-white p-8 sm:p-12 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-blue-950 overflow-hidden">
        {/* Transparent Glowing Wireframe Automotive Background */}
        <img
          src="/automotive-bg.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-right opacity-60"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(7,15,32,0.92) 0%, rgba(9,19,38,0.72) 52%, rgba(9,19,38,0.38) 100%)',
          }}
        />

        <div className="relative space-y-8">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#2563eb] flex items-center justify-center shadow-lg shadow-blue-600/30">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold tracking-tight text-white">ServiceGuard</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30">
                    Fixed-Ops AI
                  </span>
                </div>
                <p className="text-[11px] text-blue-200/75">Retention & Win-Back Command Center</p>
              </div>
            </div>
          </div>

          {/* Value Proposition */}
          <div className="max-w-xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-200">
              <Wrench className="w-3.5 h-3.5 text-[#fb923c]" />
              Built for Automotive Dealership Service Bays
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              Turn Silent Service Defection Into Measurable Bay Recovery.
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Predict which vehicle owners will skip their next scheduled service, quantify revenue exposure, and trigger the highest-ROI win-back offer at the exact right moment.
            </p>
          </div>

          {/* Sleek Automotive Telemetry Preview Strip */}
          <div className="rounded-2xl bg-white/[0.06] border border-white/15 p-4 backdrop-blur-sm max-w-xl space-y-3">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-blue-200">
              <span>Live Decision Pipeline</span>
              <span className="text-[#fb923c]">4 Trigger Windows</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-[#0b162c]/85 border border-white/10 p-3">
                <Gauge className="w-4 h-4 text-blue-400 mb-1.5" />
                <div className="text-xs font-bold text-white">Risk Scoring</div>
                <div className="text-[11px] text-slate-400 mt-0.5">21 vehicle & visit signals</div>
              </div>
              <div className="rounded-xl bg-[#0b162c]/85 border border-white/10 p-3">
                <IndianRupee className="w-4 h-4 text-emerald-400 mb-1.5" />
                <div className="text-xs font-bold text-white">₹ At Risk</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Net value after offer cost</div>
              </div>
              <div className="rounded-xl bg-[#0b162c]/85 border border-orange-400/30 p-3">
                <Zap className="w-4 h-4 text-[#fb923c] mb-1.5" />
                <div className="text-xs font-bold text-white">Right Moment</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Pre-due & no-show triggers</div>
              </div>
              <div className="rounded-xl bg-[#0b162c]/85 border border-white/10 p-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 mb-1.5" />
                <div className="text-xs font-bold text-white">Approval Gate</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Consent & audit verified</div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative mt-8 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <span>Prototype simulation • Consent checks enforced • Full audit trail</span>
          <span className="text-blue-200/80 font-medium">Team Code Trinity</span>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="sg-login__auth flex-1 flex items-center justify-center p-6 sm:p-10 bg-[#f1f6ff]">
        <div className="w-full max-w-md space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-lg shadow-slate-900/5 p-6 sm:p-8 border-t-4 border-t-[#2563eb]">
            <div className="mb-6">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563eb]">
                Dealership Workspace
              </span>
              <h2 className="text-2xl font-bold text-[#0f1b33] mt-1">Sign in to ServiceGuard</h2>
              <p className="mt-1 text-xs text-slate-500">
                Access your fixed-ops retention dashboard with role-based permissions.
              </p>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700">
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
                    placeholder="manager@serviceguard.ai"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#2563eb] focus:border-transparent"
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
                    className="w-full pl-9 pr-10 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#2563eb] focus:border-transparent"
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
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-60 shadow-sm transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Enter Command Center</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          {sampleAccounts.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#2563eb]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Demo Role Accounts
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">1-click fill</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sampleAccounts.map((demo) => {
                  const isSelected = selectedDemoEmail === demo.email;
                  return (
                    <button
                      key={demo.email}
                      type="button"
                      onClick={() => handleSelectDemo(demo)}
                      className={`text-left p-2.5 rounded-xl border transition-all ${
                        isSelected
                          ? 'bg-blue-50 border-[#2563eb] ring-1 ring-blue-200'
                          : 'bg-slate-50/70 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {demo.roleLabel}
                        </span>
                        <span className="text-[10px] font-semibold text-[#2563eb]">Fill</span>
                      </div>
                      <p className="text-[11px] text-slate-600 truncate mt-0.5">{demo.email}</p>
                      <p className="text-[10px] text-slate-400 truncate">{demo.dealership}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
