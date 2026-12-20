import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { authApi } from '../api/client';
import toast from 'react-hot-toast';
import ThemeToggle from '../components/ThemeToggle';
import {Mail, Lock, User, Eye, EyeOff, ArrowRight, ArrowLeft} from 'lucide-react';
import AuthShowcase from '../components/AuthShowcase';
import BrandMark from '../components/BrandMark';
import LegalLinks from '../components/LegalLinks';

type Step = 'register' | 'verify';

export default function RegisterPage() {
  const { register, checkAuth } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('register');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const cooldownTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) {
        clearInterval(cooldownTimerRef.current);
      }
    };
  }, []);

  const startCooldown = () => {
    if (cooldownTimerRef.current) {
      clearInterval(cooldownTimerRef.current);
    }
    setResendCooldown(60);
    cooldownTimerRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          if (cooldownTimerRef.current) {
            clearInterval(cooldownTimerRef.current);
            cooldownTimerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !email || !password || !confirmPassword) {
      toast.error('Please fill in all fields');
      return;
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await register(fullName, email, password, confirmPassword);
      toast.success('Account created! Check your email for a verification code.');
      setStep('verify');
      startCooldown();
    } catch (error: any) {
      const msg = error.response?.data?.error?.message || 'Registration failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationCode || verificationCode.length !== 6) {
      toast.error('Please enter the 6-digit verification code');
      return;
    }
    setLoading(true);
    try {
      await authApi.verifyEmail({ email, code: verificationCode });
      await checkAuth();
      toast.success('Email verified! Welcome to Balqen.');
      navigate('/');
    } catch (error: any) {
      const msg = error.response?.data?.error?.message || 'Verification failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    try {
      await authApi.resendVerification({ email });
      toast.success('A new verification code has been sent to your email.');
      startCooldown();
    } catch (error: any) {
      toast.error('Failed to resend code');
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex bg-canvas text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <AuthShowcase
        title="Start a ledger you'll actually keep."
        subtitle="Set up your accounts in a minute, then log entries in one tap."
        points={['Smart shortcuts learned from your habits', 'Track who owes you, and who you owe', 'Export-ready CSV and PDF reports']}
      />

      {/* Right Column Form */}
      <div className="flex-1 flex flex-col justify-between p-5 sm:p-8 lg:p-8 xl:p-10 max-w-lg mx-auto w-full overflow-y-auto">
        <div className="flex items-center justify-between shrink-0">
          <div className="lg:hidden">
            <BrandMark size="sm" />
          </div>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>

        <div className="my-auto py-2 sm:py-4">
          <div className="mb-4">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {step === 'register' ? 'Create your account' : 'Verify your email'}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-0.5">
              {step === 'register'
                ? 'Get started with your free financial tracking dashboard.'
                : `We sent a 6-digit verification code to ${email}`}
            </p>
          </div>

          {/* Stepper Progress */}
          <div className="flex items-center gap-2 mb-4 p-1.5 rounded-xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80">
            <div className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded-lg text-xs font-bold transition-all ${
              step === 'register'
                ? 'bg-white dark:bg-slate-800 text-brand-600 dark:text-brand-400 shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}>
              <span className="w-4 h-4 rounded-full bg-brand-500 text-white flex items-center justify-center text-[10px]">1</span>
              <span>Account Setup</span>
            </div>
            <div className={`flex-1 flex items-center justify-center gap-1.5 py-1 rounded-lg text-xs font-bold transition-all ${
              step === 'verify'
                ? 'bg-white dark:bg-slate-800 text-brand-600 dark:text-brand-400 shadow-sm'
                : 'text-slate-400 dark:text-slate-500'
            }`}>
              <span className="w-4 h-4 rounded-full bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center text-[10px]">2</span>
              <span>Email Verification</span>
            </div>
          </div>

          {step === 'register' ? (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label className="label mb-1 text-xs">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    className="input pl-9 py-2 text-sm"
                    placeholder="John Doe"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <label className="label mb-1 text-xs">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="email"
                    className="input pl-9 py-2 text-sm"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label mb-1 text-xs">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="input pl-9 pr-9 py-2 text-sm"
                    placeholder="Min. 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Must contain uppercase, lowercase, and a number.</p>
              </div>

              <div>
                <label className="label mb-1 text-xs">Confirm Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="password"
                    className="input pl-9 py-2 text-sm"
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary w-full py-2.5 text-sm font-semibold shadow-md shadow-brand-500/20 mt-1"
                disabled={loading}
              >
                {loading ? 'Creating Account...' : 'Continue to Verification'}
              </button>

              <p className="text-[11px] leading-relaxed text-center text-slate-500 dark:text-slate-400">
                By creating an account you agree to the{' '}
                <Link to="/terms" className="font-semibold text-slate-700 dark:text-slate-200 underline underline-offset-2">Terms</Link>{' '}
                and{' '}
                <Link to="/privacy" className="font-semibold text-slate-700 dark:text-slate-200 underline underline-offset-2">Privacy Policy</Link>.
              </p>
            </form>
          ) : (
            <form onSubmit={handleVerify} className="space-y-3">
              <div className="p-3 rounded-xl bg-brand-50/50 dark:bg-brand-950/30 border border-brand-200/60 dark:border-brand-900/60 text-xs text-brand-900 dark:text-brand-200">
                <p className="font-semibold">Verification Code Sent!</p>
                <p className="mt-0.5">Enter the 6-digit passcode delivered to <strong>{email}</strong>.</p>
              </div>

              <div>
                <label className="label mb-1 text-xs">6-Digit Code</label>
                <input
                  type="text"
                  className="input text-center text-xl tracking-[0.5em] font-mono font-bold py-2.5"
                  placeholder="000000"
                  maxLength={6}
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                  required
                  autoFocus
                />
              </div>

              <button
                type="submit"
                className="btn-primary w-full py-2.5 text-sm font-semibold shadow-md shadow-brand-500/20"
                disabled={loading}
              >
                {loading ? 'Verifying...' : 'Complete Registration'}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendCooldown > 0}
                  className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline disabled:opacity-50 disabled:no-underline"
                >
                  {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Didn't get code? Resend"}
                </button>
              </div>
            </form>
          )}

          <div className="mt-5 text-center pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Already have an account?{' '}
              <Link to="/login" className="font-bold text-brand-600 dark:text-brand-400 hover:underline">
                Sign In
              </Link>
            </p>
          </div>
        </div>

        <LegalLinks className="pb-1" />
      </div>
    </div>
  );
}
