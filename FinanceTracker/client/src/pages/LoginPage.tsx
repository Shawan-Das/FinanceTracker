import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { authApi } from '../api/client';
import toast from 'react-hot-toast';
import ThemeToggle from '../components/ThemeToggle';
import { Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';
import AuthShowcase from '../components/AuthShowcase';
import BrandMark from '../components/BrandMark';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [lockoutTimer, setLockoutTimer] = useState(0);
  const [emailNotVerified, setEmailNotVerified] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Lockout countdown timer
  useEffect(() => {
    if (lockoutTimer <= 0) return;
    const timer = setInterval(() => {
      setLockoutTimer((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setAttemptsRemaining(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutTimer > 0]);

  const formatLockoutTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Please fill in all fields');
      return;
    }
    setEmailNotVerified(false);
    setLoading(true);
    try {
      await login(email, password);
      toast.success('Welcome back!');
      navigate('/');
    } catch (error: any) {
      const data = error.response?.data;
      const errCode = data?.error?.code;
      const errMsg = data?.error?.message || 'Login failed';

      if (errCode === 'ACCOUNT_LOCKED') {
        const seconds = data.error.remainingSeconds || data.error.lockDurationMinutes * 60 || 600;
        setLockoutTimer(seconds);
        setAttemptsRemaining(0);
        toast.error(errMsg);
      } else if (errCode === 'INVALID_CREDENTIALS') {
        const remaining = data.error?.attemptsRemaining;
        if (remaining !== undefined) {
          setAttemptsRemaining(remaining);
        }
        toast.error(errMsg);
      } else if (errCode === 'EMAIL_NOT_VERIFIED') {
        setEmailNotVerified(true);
        toast.error(errMsg + ' Check your inbox or resend the code.');
      } else {
        toast.error(errMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0 || !email) return;
    setResendLoading(true);
    try {
      await authApi.resendVerification({ email });
      toast.success('Verification code sent! Check your inbox.');
      setResendCooldown(60);
    } catch {
      toast.error('Failed to resend verification code');
    } finally {
      setResendLoading(false);
    }
  };

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown > 0]);

  return (
    <div className="min-h-screen flex bg-canvas text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <AuthShowcase
        title="Every taka, accounted for."
        subtitle="Balances, spending, loans and the people you lend to — in one calm ledger."
        points={['Cash, bank and mobile wallets in one place', 'Loans with due dates and repayments', 'Reports and printable vouchers']}
      />

      {/* Right Column - Login Form */}
      <div className="flex-1 flex flex-col justify-between p-6 sm:p-12 lg:p-16 max-w-xl mx-auto w-full">
        {/* Top Header Row with Theme Toggle */}
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <BrandMark size="sm" />
          </div>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>

        {/* Form Container */}
        <div className="my-auto py-8">
          <div className="mb-8">
            <h2 className="text-[28px] sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Welcome back
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-1">
              Sign in to pick up where you left off.
            </p>
          </div>

          {/* Lockout Warning Banner */}
          {lockoutTimer > 0 && (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-4 mb-6 animate-in fade-in duration-200">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-900/60 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                  <Lock size={18} />
                </div>
                <div>
                  <p className="text-xs font-bold text-rose-900 dark:text-rose-200">Account Temporarily Locked</p>
                  <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                    Too many failed attempts. Try again in{' '}
                    <span className="font-mono font-bold text-rose-900 dark:text-rose-100">
                      {formatLockoutTime(lockoutTimer)}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Remaining Attempts Banner */}
          {attemptsRemaining !== null && attemptsRemaining > 0 && attemptsRemaining <= 3 && lockoutTimer <= 0 && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-4 mb-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <AlertCircle size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  <strong>{attemptsRemaining}</strong> attempt{attemptsRemaining !== 1 ? 's' : ''} remaining before account lockout.
                </span>
              </div>
            </div>
          )}

          {/* Email Not Verified Banner */}
          {emailNotVerified && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-4 mb-6">
              <div className="flex items-start gap-3">
                <Mail size={18} className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                <div className="flex-1">
                  <p className="text-xs font-bold text-amber-900 dark:text-amber-200">Email Verification Required</p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                    Please verify your email before logging in. Check your inbox for the code.
                  </p>
                  <div className="mt-2.5 flex items-center gap-3">
                    <button
                      onClick={handleResendVerification}
                      disabled={resendCooldown > 0 || resendLoading}
                      className="text-xs font-semibold text-amber-900 dark:text-amber-200 hover:underline disabled:no-underline disabled:opacity-50"
                    >
                      {resendCooldown > 0
                        ? `Resend in ${resendCooldown}s`
                        : resendLoading
                        ? 'Sending...'
                        : 'Resend code'}
                    </button>
                    <span className="text-amber-400">·</span>
                    <Link to="/register" className="text-xs font-semibold text-amber-900 dark:text-amber-200 hover:underline">
                      Register again
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="email"
                  className="input pl-10"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                  disabled={lockoutTimer > 0}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="label mb-0">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input pl-10 pr-10"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={lockoutTimer > 0}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-ink w-full py-3 text-sm"
              disabled={loading || lockoutTimer > 0}
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
                  <span>Signing in…</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <span>Sign in</span>
                  <ArrowRight size={16} />
                </div>
              )}
            </button>
          </form>

          {/* Registration Footer Prompt */}
          <div className="mt-8 text-center pt-6 border-t border-line">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Don't have an account yet?{' '}
              <Link to="/register" className="font-bold text-brand-600 dark:text-brand-400 hover:underline">
                Create an account
              </Link>
            </p>
          </div>
        </div>

        <div className="text-center text-[11px] text-slate-400 dark:text-slate-600">
          Too many failed attempts lock sign-in for a few minutes.
        </div>
      </div>
    </div>
  );
}
