import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../api/client';
import EmptyState from '../components/EmptyState';
import QueryError from '../components/QueryError';
import VoucherModal, { VoucherReportData } from '../components/VoucherModal';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowUpRight,
  ArrowDownRight,
  ArrowDownLeft,
  ArrowLeftRight,
  PlusCircle,
  Plus,
  ChevronRight,
  CreditCard,
  Users,
  Zap,
  Sparkles,
  Building2,
  Banknote,
  Smartphone,
  FileText,
  Calendar,
  BarChart3,
  HandCoins,
  Receipt,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { formatDateDMY, formatCurrency, formatTxType } from '../utils/format';
import QuickTransactionModal, { QUICK_PRESETS, QuickPreset } from '../components/QuickTransactionModal';
import CreatePresetModal from '../components/CreatePresetModal';
import { detectSmartSuggestions } from '../utils/smartSuggestions';
import type { Transaction, DashboardSummary } from '../types';

// Categorical fallback for categories without a user-chosen color. Fixed
// order (never cycled by rank) — validated for colour-vision deficiency.
const CATEGORY_FALLBACK = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

// Income vs expense chart fills. The emerald/rose pair failed the CVD check
// (deutan ΔE 5.6); aqua/orange passes in both themes.
const FLOW_COLORS = {
  light: { income: '#00b894', expense: '#f47230', grid: '#ececE8', tick: '#6f6f7a', cursor: 'rgba(17,17,20,0.04)' },
  dark: { income: '#00a888', expense: '#e76624', grid: '#26262c', tick: '#9e9ea6', cursor: 'rgba(255,255,255,0.04)' },
};

const toNum = (v: any): number => (typeof v === 'number' ? v : parseFloat(v) || 0);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

const getTransactionEffect = (tx: Transaction): string => {
  const type = tx.transaction_type;
  if (['INCOME', 'LEND_REPAYMENT', 'BORROW'].includes(type)) return '+';
  if (['EXPENSE', 'LEND', 'BORROW_REPAYMENT'].includes(type)) return '-';
  if (type === 'TRANSFER') return '↔';
  return '±';
};

const getTransactionBadge = (tx: Transaction) => {
  const effect = getTransactionEffect(tx);
  if (effect === '+') return 'badge-success';
  if (effect === '-') return 'badge-danger';
  return 'badge-neutral';
};

const shortDate = (d: string) => new Date(d).toLocaleDateString('en-BD', { month: 'short', day: 'numeric' });

/** Month-over-month change chip. `goodWhenUp` flips the tone for spending. */
function DeltaChip({ current, previous, goodWhenUp }: { current: number; previous: number; goodWhenUp: boolean }) {
  if (previous <= 0) {
    return <span className="text-[11px] font-medium text-slate-400">No data last month</span>;
  }
  const pct = ((current - previous) / previous) * 100;
  const up = pct >= 0;
  const good = up === goodWhenUp;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-full ${
        good
          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
          : 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400'
      }`}
    >
      <Icon size={12} strokeWidth={2.5} />
      {Math.abs(pct).toFixed(0)}%
      <span className="sr-only">{up ? 'up' : 'down'} vs last month</span>
    </span>
  );
}

function KpiTile({
  label,
  value,
  icon: Icon,
  iconClass,
  valueClass = '',
  footer,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  iconClass: string;
  valueClass?: string;
  footer: React.ReactNode;
}) {
  return (
    <div className="stat-card p-4 sm:p-5 gap-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">{label}</span>
        <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${iconClass}`}>
          <Icon size={15} strokeWidth={2.3} />
        </span>
      </div>
      <p className={`figure text-xl sm:text-[26px] leading-none truncate ${valueClass}`}>{value}</p>
      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 min-h-[20px]">
        {footer}
      </div>
    </div>
  );
}

/** Circular gauge for the health score. */
function ScoreRing({ score }: { score: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const dash = (score / 100) * c;
  return (
    <svg viewBox="0 0 128 128" className="w-32 h-32 -rotate-90" aria-hidden="true">
      <circle cx="64" cy="64" r={r} fill="none" strokeWidth="10" className="stroke-subtle" />
      <circle
        cx="64"
        cy="64"
        r={r}
        fill="none"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${c}`}
        className="stroke-brand-500 transition-[stroke-dasharray] duration-700"
      />
    </svg>
  );
}

function FactorBar({ label, value, fill }: { label: string; value: string; fill: number }) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="text-slate-500 dark:text-slate-400">{label}</span>
        <span className="font-semibold text-slate-900 dark:text-slate-100">{value}</span>
      </div>
      <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
        <div className="h-full rounded-full bg-slate-900 dark:bg-slate-200" style={{ width: `${Math.round(fill * 100)}%` }} />
      </div>
    </div>
  );
}

function CardHeader({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h3 className="section-title">{title}</h3>
        {sub && <p className="section-sub mt-0.5">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();
  const navigate = useNavigate();
  const isDark = resolvedTheme === 'dark';
  const flow = isDark ? FLOW_COLORS.dark : FLOW_COLORS.light;

  // Fast 1-Click Transaction Modal state
  const [quickPreset, setQuickPreset] = useState<QuickPreset | null>(null);
  const [isQuickOpen, setIsQuickOpen] = useState(false);
  const [isCreatePresetOpen, setIsCreatePresetOpen] = useState(false);
  const [presetTab, setPresetTab] = useState<'smart' | 'custom'>('smart');
  const [voucherReportData, setVoucherReportData] = useState<VoucherReportData | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  // Load custom user presets from localStorage
  const storageKey = `balqen_custom_presets_${user?.id || 'guest'}`;
  const [customPresets, setCustomPresets] = useState<QuickPreset[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleSaveCustomPreset = (newPreset: QuickPreset) => {
    const updated = [newPreset, ...customPresets];
    setCustomPresets(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteCustomPreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = customPresets.filter((p) => p.id !== id);
    setCustomPresets(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
    toast.success('Shortcut deleted');
  };

  // Queries — longer staleTime to reduce refetches on navigation
  const { data: summary, isLoading: summaryLoading, isError: summaryError, refetch: refetchSummary } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => dashboardApi.summary().then((r) => r.data.data),
    staleTime: 120_000,
  });

  const { data: recentTx, isLoading: recentLoading } = useQuery({
    queryKey: ['dashboard', 'recent'],
    queryFn: () => dashboardApi.recentTransactions().then((r) => r.data.data),
    staleTime: 60_000,
  });

  const { data: monthlyData, isError: monthlyError } = useQuery({
    queryKey: ['dashboard', 'monthly'],
    queryFn: () => dashboardApi.monthlyChart().then((r) => r.data.data),
    staleTime: 300_000,
  });

  const { data: categoryData, isError: categoryError } = useQuery({
    queryKey: ['dashboard', 'categories'],
    queryFn: () => dashboardApi.expenseByCategory().then((r) => r.data.data),
    staleTime: 300_000,
  });

  const { data: loanSummary, isError: loanError } = useQuery({
    queryKey: ['dashboard', 'loans'],
    queryFn: () => dashboardApi.loanSummary().then((r) => r.data.data),
    staleTime: 120_000,
  });

  const { data: peopleSummary, isError: peopleError } = useQuery({
    queryKey: ['dashboard', 'people'],
    queryFn: () => dashboardApi.peopleSummary().then((r) => r.data.data),
    staleTime: 120_000,
  });

  const formattedMonthlyData = useMemo(() => {
    if (!monthlyData || !Array.isArray(monthlyData)) return [];
    return monthlyData.map((m: any) => {
      let formattedMonth = m.month;
      if (m.month && m.month.length === 7) {
        const [year, month] = m.month.split('-');
        const date = new Date(parseInt(year), parseInt(month) - 1);
        formattedMonth = date.toLocaleDateString('en-US', { month: 'short' });
      }
      return {
        ...m,
        month: formattedMonth,
        rawMonth: m.month,
        income: toNum(m.income),
        expense: toNum(m.expense),
      };
    });
  }, [monthlyData]);

  const formattedCategoryData = useMemo(() => {
    if (!categoryData || !Array.isArray(categoryData) || categoryData.length === 0) return [];
    return categoryData
      .map((cat: any, i: number) => ({
        ...cat,
        category_name: cat.category_name || 'Uncategorized',
        total: toNum(cat.total),
        fill: cat.color || CATEGORY_FALLBACK[i % CATEGORY_FALLBACK.length],
      }))
      .filter((c: any) => c.total > 0);
  }, [categoryData]);

  const smartSuggestions = useMemo(() => detectSmartSuggestions(recentTx || []), [recentTx]);

  const handleOpenQuickPreset = (preset: QuickPreset) => {
    setQuickPreset(preset);
    setIsQuickOpen(true);
  };

  const handleOpenVoucher = (tx: Transaction) => {
    setVoucherReportData({
      id: tx.id,
      transaction_type: tx.transaction_type,
      transaction_date: tx.transaction_date,
      amount: tx.amount,
      description: tx.description,
      reference: tx.reference,
      account_name: tx.account_name,
      person_name: tx.person_name,
      category_name: tx.category_name,
      user_name: user?.full_name,
      user_email: user?.email,
    });
    setIsVoucherModalOpen(true);
  };

  if (summaryError) return <QueryError title="Failed to load financial dashboard" onRetry={() => refetchSummary()} />;

  if (summaryLoading) return <DashboardSkeleton />;

  const s = summary as DashboardSummary;

  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'Good morning' : currentHour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.full_name ? user.full_name.split(' ')[0] : 'there';

  // Balance breakdown by account type
  const sumType = (type: string) =>
    s?.accounts?.filter((a: any) => a.account_type === type).reduce((sum: number, a: any) => sum + toNum(a.current_balance), 0) || 0;
  const bankBalance = sumType('BANK');
  const cashBalance = sumType('CASH');
  const walletBalance = sumType('MOBILE_WALLET');
  const totalBalance = toNum(s.totalAccountBalance);
  const receivable = Math.max(0, toNum(s.totalReceivable));
  const payable = Math.max(0, toNum(s.totalPayable));

  // Period stats (the monthly endpoint returns up to 12 months, oldest first)
  const totalIncome = formattedMonthlyData.reduce((acc: number, m: any) => acc + m.income, 0);
  const totalExpense = formattedMonthlyData.reduce((acc: number, m: any) => acc + m.expense, 0);
  const avgMonthlyBurn = formattedMonthlyData.length > 0 ? totalExpense / formattedMonthlyData.length : 0;
  const runway = avgMonthlyBurn > 0 ? totalBalance / avgMonthlyBurn : null;

  const thisMonthKey = new Date().toISOString().slice(0, 7);
  const lastIdx = formattedMonthlyData.length - 1;
  const hasThisMonth = lastIdx >= 0 && formattedMonthlyData[lastIdx].rawMonth === thisMonthKey;
  const thisMonth = hasThisMonth ? formattedMonthlyData[lastIdx] : { income: 0, expense: 0 };
  const prevMonth = hasThisMonth
    ? formattedMonthlyData[lastIdx - 1] ?? { income: 0, expense: 0 }
    : formattedMonthlyData[lastIdx] ?? { income: 0, expense: 0 };
  const monthShort = (back: number) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - back);
    return d.toLocaleDateString('en-US', { month: 'short' });
  };
  const thisMonthName = monthShort(0);
  const prevMonthName = monthShort(1);

  // Financial health score (0–100): savings rate 40, runway 30, debt load 30.
  const savingsRate = totalIncome > 0 ? (totalIncome - totalExpense) / totalIncome : null;
  const debtBase = totalBalance + receivable;
  const debtLoad = debtBase > 0 ? payable / debtBase : payable > 0 ? 1 : 0;
  const hasHealthData = totalIncome > 0 || totalBalance > 0;
  const savingsFill = clamp01((savingsRate ?? 0) / 0.3);
  const runwayFill = runway === null ? (totalBalance > 0 ? 1 : 0) : clamp01(runway / 6);
  const debtFill = clamp01(1 - debtLoad);
  const healthScore = Math.round(savingsFill * 40 + runwayFill * 30 + debtFill * 30);
  const healthLabel =
    healthScore >= 75
      ? { text: 'Strong', cls: 'badge-success' }
      : healthScore >= 50
      ? { text: 'Steady', cls: 'badge-brand' }
      : healthScore >= 25
      ? { text: 'Needs attention', cls: 'badge-warning' }
      : { text: 'At risk', cls: 'badge-danger' };

  const categoryTotal = formattedCategoryData.reduce((acc: number, c: any) => acc + c.total, 0);
  const debtorCount = peopleSummary?.filter((p: any) => parseFloat(p.amount_they_owe_you) > 0).length || 0;
  const accountMax = Math.max(1, ...(s.accounts || []).map((a: any) => Math.abs(toNum(a.current_balance))));

  const FlowTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-surface border border-line px-3 py-2.5 rounded-2xl shadow-card-hover text-xs space-y-1.5 min-w-[150px]">
        <p className="font-semibold text-slate-900 dark:text-slate-100">{label}</p>
        {payload.map((entry: any) => (
          <p key={entry.dataKey} className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="flex-1">{entry.name}</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">{formatCurrency(entry.value)}</span>
          </p>
        ))}
      </div>
    );
  };

  const CategoryTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;
    const p = payload[0];
    return (
      <div className="bg-surface border border-line px-3 py-2 rounded-2xl shadow-card-hover text-xs flex items-center gap-2">
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.payload.fill }} />
        <span className="text-slate-600 dark:text-slate-300">{p.name}</span>
        <span className="font-semibold text-slate-900 dark:text-slate-100">{formatCurrency(p.value)}</span>
      </div>
    );
  };

  const hasLearnedSuggestions = smartSuggestions.length > 0;
  const activePresets =
    presetTab === 'custom' ? customPresets : hasLearnedSuggestions ? smartSuggestions : QUICK_PRESETS;

  const balanceSplit: { label: string; value: number; icon: LucideIcon }[] = [
    { label: 'Bank', value: bankBalance, icon: Building2 },
    { label: 'Cash', value: cashBalance, icon: Banknote },
    { label: 'Wallet', value: walletBalance, icon: Smartphone },
  ];

  return (
    <div className="space-y-4 lg:space-y-5 animate-in fade-in duration-200">
      {/* ─── 1. Hero balance + Financial health ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        <section className="ink-card lg:col-span-8 p-5 sm:p-7">
          <div className="absolute -top-24 -right-16 w-80 h-80 rounded-full bg-accent/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-32 left-1/4 w-80 h-80 rounded-full bg-brand-500/25 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col h-full gap-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-ink-muted">
                  {greeting}, <span className="text-white font-semibold">{firstName}</span>
                </p>
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.1em] text-ink-muted">Total balance</p>
                <p className="mt-1.5 text-[34px] sm:text-5xl font-extrabold tracking-tight leading-none text-white">
                  {formatCurrency(totalBalance)}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-slate-200">
                    Net worth <strong className="text-white">{formatCurrency(s.netPosition)}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-1 text-accent">
                    {runway === null ? 'No spending yet' : `${runway.toFixed(1)} mo runway`}
                  </span>
                </div>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1 text-[11px] font-semibold text-slate-300">
                <Sparkles size={12} className="text-accent" /> Live
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {balanceSplit.map(({ label, value, icon: Icon }) => (
                <div key={label} className="rounded-2xl bg-white/[0.06] border border-white/[0.06] p-2.5 sm:p-3.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                    <Icon size={13} /> {label}
                  </div>
                  <p className="mt-1.5 text-[13px] sm:text-base font-bold text-white truncate">{formatCurrency(value)}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button onClick={() => setIsQuickOpen(true)} className="btn-accent">
                <Plus size={16} strokeWidth={2.6} /> Add transaction
              </button>
              <button
                onClick={() => navigate('/loans')}
                className="btn bg-white/10 text-white hover:bg-white/15 focus-visible:ring-white/40"
                aria-label="Loans"
              >
                <CreditCard size={15} /> <span className="hidden sm:inline">Loans</span>
              </button>
              <button
                onClick={() => navigate('/reports')}
                className="btn bg-white/10 text-white hover:bg-white/15 focus-visible:ring-white/40"
                aria-label="Reports"
              >
                <BarChart3 size={15} /> <span className="hidden sm:inline">Reports</span>
              </button>
            </div>
          </div>
        </section>

        <section className="card lg:col-span-4 p-5 sm:p-6 flex flex-col">
          <CardHeader
            title="Financial health"
            sub="Savings, runway and debt — last 12 months"
            action={<ShieldCheck size={18} className="text-slate-400 shrink-0" />}
          />
          {hasHealthData ? (
            <>
              <div className="flex items-center gap-5">
                <div className="relative shrink-0">
                  <ScoreRing score={healthScore} />
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="figure text-3xl leading-none">{healthScore}</span>
                    <span className="text-[11px] text-slate-400 mt-1">of 100</span>
                  </div>
                </div>
                <div className="min-w-0">
                  <span className={healthLabel.cls}>{healthLabel.text}</span>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {healthScore >= 75
                      ? 'You save well and carry little debt. Keep it up.'
                      : healthScore >= 50
                      ? 'Solid footing. Raising your savings rate moves this fastest.'
                      : 'Spending or dues are outpacing income. Start with the weakest factor below.'}
                  </p>
                </div>
              </div>
              <div className="mt-5 space-y-3.5">
                <FactorBar
                  label="Savings rate"
                  value={savingsRate === null ? '—' : `${(savingsRate * 100).toFixed(0)}%`}
                  fill={savingsFill}
                />
                <FactorBar label="Cash runway" value={runway === null ? '—' : `${runway.toFixed(1)} mo`} fill={runwayFill} />
                <FactorBar label="Debt load" value={`${(debtLoad * 100).toFixed(0)}%`} fill={debtFill} />
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Not enough data yet</p>
              <p className="mt-1 text-xs text-slate-500 max-w-[220px]">
                Add an account and log some income to see your score.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* ─── 2. KPI tiles ─── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-5">
        <KpiTile
          label={`${thisMonthName} income`}
          value={formatCurrency(thisMonth.income)}
          icon={ArrowDownLeft}
          iconClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
          footer={
            <span className="flex items-center gap-1.5">
              <DeltaChip current={thisMonth.income} previous={prevMonth.income} goodWhenUp />
              {prevMonth.income > 0 && <span>vs {prevMonthName}</span>}
            </span>
          }
        />
        <KpiTile
          label={`${thisMonthName} spending`}
          value={formatCurrency(thisMonth.expense)}
          icon={ArrowUpRight}
          iconClass="bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400"
          footer={
            <span className="flex items-center gap-1.5">
              <DeltaChip current={thisMonth.expense} previous={prevMonth.expense} goodWhenUp={false} />
              {prevMonth.expense > 0 && <span>vs {prevMonthName}</span>}
            </span>
          }
        />
        <KpiTile
          label="Receivable"
          value={formatCurrency(receivable)}
          icon={HandCoins}
          iconClass="bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"
          valueClass="!text-emerald-600 dark:!text-emerald-400"
          footer={
            <>
              <span className="truncate">
                {debtorCount} {debtorCount === 1 ? 'person owes' : 'people owe'} you
              </span>
              <Link to="/people" className="link shrink-0">
                View
              </Link>
            </>
          }
        />
        <KpiTile
          label="Payable"
          value={formatCurrency(payable)}
          icon={Receipt}
          iconClass="bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400"
          valueClass="!text-rose-600 dark:!text-rose-400"
          footer={
            <>
              <span className="truncate">Outstanding dues</span>
              <Link to="/loans" className="link shrink-0">
                Settle
              </Link>
            </>
          }
        />
      </div>

      {/* ─── 3. Quick transactions ─── */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-full bg-accent text-accent-fg flex items-center justify-center shrink-0">
              <Zap size={16} className="fill-current" />
            </span>
            <div>
              <h2 className="section-title">Quick transactions</h2>
              <p className="section-sub">
                {presetTab === 'smart'
                  ? hasLearnedSuggestions
                    ? 'Patterns learned from your recent entries'
                    : 'Starter templates for common entries'
                  : 'Your saved one-tap shortcuts'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="segmented" role="tablist">
              <button
                role="tab"
                aria-selected={presetTab === 'smart'}
                onClick={() => setPresetTab('smart')}
                className="segmented-item"
              >
                <Sparkles size={13} className="text-brand-500" />
                <span>{hasLearnedSuggestions ? 'Suggested' : 'Starters'}</span>
              </button>
              <button
                role="tab"
                aria-selected={presetTab === 'custom'}
                onClick={() => setPresetTab('custom')}
                className="segmented-item"
              >
                <span>My shortcuts</span>
                {customPresets.length > 0 && (
                  <span className="px-1.5 py-px rounded-full text-[10px] bg-brand-100 dark:bg-brand-950 text-brand-700 dark:text-brand-300">
                    {customPresets.length}
                  </span>
                )}
              </button>
            </div>

            <button
              onClick={() => setIsCreatePresetOpen(true)}
              className="btn-secondary text-xs px-3 py-2 shrink-0"
              title="Create custom shortcut"
            >
              <PlusCircle size={14} />
              <span className="hidden md:inline">New shortcut</span>
            </button>
          </div>
        </div>

        {activePresets.length > 0 ? (
          <div className="flex sm:grid sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3 overflow-x-auto pb-1 sm:pb-0 scrollbar-none snap-x -mx-1 px-1">
            {activePresets.map((preset) => (
              <div
                key={preset.id}
                role="button"
                tabIndex={0}
                onClick={() => handleOpenQuickPreset(preset)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return; // ignore keys on the inner delete button
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenQuickPreset(preset);
                  }
                }}
                className="w-36 shrink-0 sm:w-auto snap-start p-3.5 rounded-2xl bg-subtle border border-line hover:border-line-strong hover:bg-surface hover:shadow-card-hover hover:-translate-y-0.5 active:translate-y-0 transition-all text-left flex flex-col justify-between gap-3 group cursor-pointer relative"
              >
                {presetTab === 'custom' && (
                  <button
                    onClick={(e) => handleDeleteCustomPreset(preset.id, e)}
                    className="absolute top-2 right-2 w-6 h-6 rounded-full bg-surface border border-line text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                    title="Delete shortcut"
                    aria-label={`Delete shortcut ${preset.title}`}
                  >
                    ×
                  </button>
                )}

                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-full bg-surface border border-line flex items-center justify-center text-lg group-hover:scale-105 transition-transform">
                    {preset.icon}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wide ${
                      preset.type === 'INCOME' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {preset.type === 'INCOME' ? 'Income' : 'Expense'}
                  </span>
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">{preset.title}</p>
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {formatCurrency(preset.defaultAmount)}
                    </span>
                    {(preset as any).frequency && (preset as any).frequency > 1 && (
                      <span className="text-[10px] font-bold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-500/10 px-1.5 py-px rounded-full">
                        {(preset as any).frequency}×
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 sm:p-8 text-center rounded-2xl border border-dashed border-line-strong bg-subtle">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No shortcuts yet</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">Save the entries you log often and add them in one tap.</p>
            <button onClick={() => setIsCreatePresetOpen(true)} className="btn-primary text-xs px-4 py-2">
              <PlusCircle size={14} /> Create your first shortcut
            </button>
          </div>
        )}
      </section>

      {/* ─── 4. Charts ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        <section className="card lg:col-span-8 p-5 sm:p-6 flex flex-col">
          <CardHeader
            title="Cash flow"
            sub="Monthly income and spending"
            action={
              <div className="flex items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: flow.income }} /> Income
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: flow.expense }} /> Spending
                </span>
              </div>
            }
          />

          {monthlyError ? (
            <p className="text-xs text-rose-500 py-12 text-center">Failed to load chart data</p>
          ) : formattedMonthlyData.length > 0 ? (
            <div className="h-60 sm:h-72 w-full -ml-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={formattedMonthlyData} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barGap={2}>
                  <CartesianGrid vertical={false} stroke={flow.grid} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: flow.tick }} axisLine={false} tickLine={false} dy={6} />
                  <YAxis
                    tick={{ fontSize: 11, fill: flow.tick }}
                    axisLine={false}
                    tickLine={false}
                    width={48}
                    tickFormatter={(v) => `৳${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <Tooltip content={<FlowTooltip />} cursor={{ fill: flow.cursor, radius: 8 } as any} />
                  <Bar dataKey="income" name="Income" fill={flow.income} radius={[4, 4, 0, 0]} maxBarSize={16} />
                  <Bar dataKey="expense" name="Spending" fill={flow.expense} radius={[4, 4, 0, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-16 text-center">No cash flow data yet.</p>
          )}

          <div className="mt-4 pt-4 border-t border-line grid grid-cols-3 gap-3">
            <div>
              <p className="text-[11px] text-slate-500">Total in</p>
              <p className="figure text-sm sm:text-base mt-0.5">{formatCurrency(totalIncome)}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Total out</p>
              <p className="figure text-sm sm:text-base mt-0.5">{formatCurrency(totalExpense)}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Net</p>
              <p
                className={`figure text-sm sm:text-base mt-0.5 ${
                  totalIncome - totalExpense >= 0 ? '!text-emerald-600 dark:!text-emerald-400' : '!text-rose-600 dark:!text-rose-400'
                }`}
              >
                {totalIncome - totalExpense >= 0 ? '+' : '−'}
                {formatCurrency(Math.abs(totalIncome - totalExpense))}
              </p>
            </div>
          </div>
        </section>

        <section className="card lg:col-span-4 p-5 sm:p-6 flex flex-col">
          <CardHeader title="Spending by category" sub="Where your money went" />

          {categoryError ? (
            <p className="text-xs text-rose-500 py-12 text-center">Failed to load categories</p>
          ) : formattedCategoryData.length > 0 ? (
            <>
              <div className="relative h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={formattedCategoryData}
                      dataKey="total"
                      nameKey="category_name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={80}
                      paddingAngle={2}
                      stroke="rgb(var(--surface))"
                      strokeWidth={2}
                    >
                      {formattedCategoryData.map((cat: any, i: number) => (
                        <Cell key={i} fill={cat.fill} />
                      ))}
                    </Pie>
                    <Tooltip content={<CategoryTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[11px] text-slate-500">Total</span>
                  <span className="figure text-base">{formatCurrency(categoryTotal)}</span>
                </div>
              </div>

              <ul className="mt-4 space-y-3">
                {formattedCategoryData.slice(0, 5).map((cat: any, i: number) => {
                  const pct = categoryTotal > 0 ? (cat.total / categoryTotal) * 100 : 0;
                  return (
                    <li key={i}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.fill }} />
                          <span className="text-slate-700 dark:text-slate-300 font-medium truncate">{cat.category_name}</span>
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="text-slate-400">{pct.toFixed(0)}%</span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{formatCurrency(cat.total)}</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1 rounded-full bg-subtle overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: cat.fill }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div className="flex-1 py-8 text-center flex flex-col items-center justify-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No spending recorded</p>
              <p className="text-xs text-slate-500 mt-1 mb-4">Log an expense to see your category split.</p>
              <button onClick={() => setIsQuickOpen(true)} className="btn-secondary text-xs px-3 py-1.5">
                <PlusCircle size={13} /> Record expense
              </button>
            </div>
          )}
        </section>
      </div>

      {/* ─── 5. Activity + Accounts ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        <section className="card lg:col-span-8 p-5 sm:p-6">
          <CardHeader
            title="Recent activity"
            sub="Your latest entries, with printable vouchers"
            action={
              <Link to="/transactions" className="link shrink-0">
                Full ledger <ChevronRight size={14} />
              </Link>
            }
          />

          {recentLoading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 rounded-2xl bg-subtle" />
              ))}
            </div>
          ) : recentTx && recentTx.length > 0 ? (
            <ul className="divide-y divide-line">
              {recentTx.map((tx: Transaction) => {
                const effect = getTransactionEffect(tx);
                const EffectIcon = effect === '+' ? ArrowDownLeft : effect === '-' ? ArrowUpRight : ArrowLeftRight;
                return (
                  <li key={tx.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span
                      className={`avatar w-10 h-10 ${
                        effect === '+'
                          ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                          : effect === '-'
                          ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
                          : 'bg-subtle text-slate-500 dark:text-slate-400'
                      }`}
                      aria-hidden="true"
                    >
                      <EffectIcon size={17} strokeWidth={2.2} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tx.description || formatTxType(tx.transaction_type)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {shortDate(tx.transaction_date)}
                        {tx.account_name && <> · {tx.account_name}</>}
                        {tx.category_name && <> · {tx.category_name}</>}
                      </p>
                    </div>
                    <span className={`hidden md:inline-flex ${getTransactionBadge(tx)}`}>{formatTxType(tx.transaction_type)}</span>
                    <span
                      className={`text-sm font-bold whitespace-nowrap text-right min-w-[88px] ${
                        effect === '+'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : effect === '-'
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {effect === '-' ? '−' : effect}
                      {formatCurrency(tx.amount)}
                    </span>
                    <button
                      onClick={() => handleOpenVoucher(tx)}
                      className="icon-btn w-8 h-8 shrink-0"
                      title="View voucher"
                      aria-label={`View voucher for ${tx.description || formatTxType(tx.transaction_type)}`}
                    >
                      <FileText size={15} />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              title="No transactions yet"
              description="Your income, spending and transfers will show up here once you log your first entry."
              action={
                <button onClick={() => setIsQuickOpen(true)} className="btn-primary text-xs px-4 py-2 mt-1">
                  <PlusCircle size={14} />
                  <span>Log first transaction</span>
                </button>
              }
            />
          )}
        </section>

        <section className="card lg:col-span-4 p-5 sm:p-6 flex flex-col">
          <CardHeader
            title="Accounts"
            sub={`${s.accounts?.length || 0} linked · cash, bank & wallets`}
            action={
              <Link to="/accounts" className="link shrink-0">
                Manage <ChevronRight size={14} />
              </Link>
            }
          />
          <ul className="space-y-1 flex-1">
            {s.accounts?.slice(0, 5).map((acc: any) => {
              const Icon = acc.account_type === 'BANK' ? Building2 : acc.account_type === 'CASH' ? Banknote : Smartphone;
              const bal = toNum(acc.current_balance);
              return (
                <li key={acc.account_id} className="list-row">
                  <span className="avatar w-9 h-9 bg-subtle border border-line text-slate-600 dark:text-slate-300">
                    <Icon size={16} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">{acc.account_name}</p>
                      <p className={`text-[13px] font-bold shrink-0 ${bal < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}`}>
                        {formatCurrency(bal)}
                      </p>
                    </div>
                    <div className="mt-1.5 h-1 rounded-full bg-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-500"
                        style={{ width: `${Math.max(2, (Math.abs(bal) / accountMax) * 100)}%` }}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
            {(!s.accounts || s.accounts.length === 0) && (
              <p className="text-xs text-slate-500 py-6 text-center">No accounts added yet.</p>
            )}
          </ul>
          <button onClick={() => navigate('/accounts')} className="btn-secondary w-full text-xs py-2 mt-4">
            <PlusCircle size={14} /> Add account
          </button>
        </section>
      </div>

      {/* ─── 6. People + Loans ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5">
        <section className="card p-5 sm:p-6 flex flex-col">
          <CardHeader
            title="People balances"
            sub="Who owes you, and who you owe"
            action={
              <Link to="/people" className="link shrink-0">
                View all <ChevronRight size={14} />
              </Link>
            }
          />
          <ul className="space-y-1 flex-1">
            {peopleError ? (
              <p className="text-xs text-rose-500 py-4 text-center">Error loading people</p>
            ) : (
              peopleSummary?.slice(0, 4).map((p: any) => {
                const owesYou = parseFloat(p.amount_they_owe_you) > 0;
                const youOwe = parseFloat(p.amount_you_owe_them) > 0;
                return (
                  <li key={p.person_id} className="list-row">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="avatar w-9 h-9 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300 text-sm">
                        {p.person_name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">{p.person_name}</p>
                        <p className="text-[11px] text-slate-500">
                          {owesYou && youOwe ? 'Both ways' : owesYou ? 'Owes you' : youOwe ? 'You owe' : 'Settled'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {owesYou && (
                        <p className="text-[13px] font-bold text-emerald-600 dark:text-emerald-400">
                          +{formatCurrency(p.amount_they_owe_you)}
                        </p>
                      )}
                      {youOwe && (
                        <p className="text-[13px] font-bold text-rose-600 dark:text-rose-400">
                          −{formatCurrency(p.amount_you_owe_them)}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })
            )}
            {!peopleError && (!peopleSummary || peopleSummary.length === 0) && (
              <p className="text-xs text-slate-500 py-6 text-center">No contacts added yet.</p>
            )}
          </ul>
          <button onClick={() => navigate('/people')} className="btn-secondary w-full text-xs py-2 mt-4">
            <Users size={14} /> Manage people & dues
          </button>
        </section>

        <section className="card p-5 sm:p-6 flex flex-col">
          <CardHeader
            title="Loans"
            sub="Open agreements, soonest due first"
            action={
              <Link to="/loans" className="link shrink-0">
                View loans <ChevronRight size={14} />
              </Link>
            }
          />
          <ul className="space-y-1 flex-1">
            {loanError ? (
              <p className="text-xs text-rose-500 py-4 text-center">Error loading loans</p>
            ) : (
              loanSummary?.slice(0, 4).map((loan: any) => {
                const due = loan.due_date ? new Date(loan.due_date) : null;
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const overdue = due !== null && due < today && loan.status !== 'SETTLED';
                return (
                  <li key={loan.id} className="list-row">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`avatar w-9 h-9 ${
                          loan.direction === 'LENT'
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                            : 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
                        }`}
                      >
                        {loan.direction === 'LENT' ? <ArrowUpRight size={16} /> : <ArrowDownLeft size={16} />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {loan.direction === 'LENT' ? 'Lent to' : 'Borrowed from'} {loan.person_name || 'contact'}
                        </p>
                        <p className={`text-[11px] flex items-center gap-1 ${overdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500'}`}>
                          <Calendar size={11} />
                          {due ? `${overdue ? 'Overdue · ' : 'Due '}${formatDateDMY(loan.due_date)}` : 'No due date'}
                        </p>
                      </div>
                    </div>
                    <p className="text-[13px] font-bold text-slate-900 dark:text-slate-100 shrink-0">
                      {formatCurrency(toNum(loan.remaining_amount))}
                    </p>
                  </li>
                );
              })
            )}
            {!loanError && (!loanSummary || loanSummary.length === 0) && (
              <p className="text-xs text-slate-500 py-6 text-center">No open loans.</p>
            )}
          </ul>
          <button onClick={() => navigate('/loans')} className="btn-secondary w-full text-xs py-2 mt-4">
            <CreditCard size={14} /> Record loan agreement
          </button>
        </section>
      </div>

      <QuickTransactionModal
        isOpen={isQuickOpen}
        onClose={() => {
          setIsQuickOpen(false);
          setQuickPreset(null);
        }}
        preset={quickPreset}
      />

      <CreatePresetModal
        isOpen={isCreatePresetOpen}
        onClose={() => setIsCreatePresetOpen(false)}
        onSavePreset={handleSaveCustomPreset}
      />

      <VoucherModal isOpen={isVoucherModalOpen} onClose={() => setIsVoucherModalOpen(false)} data={voucherReportData} />
    </div>
  );
}

/** Progressive skeleton that mirrors the final layout. */
function DashboardSkeleton() {
  const block = 'rounded-3xl bg-surface border border-line';
  const bar = 'rounded-full bg-subtle';
  return (
    <div className="space-y-4 lg:space-y-5 animate-pulse">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        <div className="lg:col-span-8 rounded-3xl bg-ink h-64 sm:h-72" />
        <div className={`lg:col-span-4 ${block} h-64 sm:h-72 p-6 space-y-4`}>
          <div className={`${bar} h-4 w-1/2`} />
          <div className="w-28 h-28 rounded-full bg-subtle" />
          <div className={`${bar} h-2 w-full`} />
          <div className={`${bar} h-2 w-full`} />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={`${block} p-5 space-y-3`}>
            <div className={`${bar} h-3 w-1/2`} />
            <div className={`${bar} h-7 w-3/4`} />
            <div className={`${bar} h-2.5 w-1/3`} />
          </div>
        ))}
      </div>
      <div className={`${block} p-6`}>
        <div className={`${bar} h-4 w-48 mb-4`} />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-subtle" />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        <div className={`lg:col-span-8 ${block} h-80`} />
        <div className={`lg:col-span-4 ${block} h-80`} />
      </div>
    </div>
  );
}
