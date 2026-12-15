import { useState, useRef, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { reportsApi, accountsApi, peopleApi } from '../api/client';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import QueryError from '../components/QueryError';
import PrintPreviewModal from '../components/PrintPreviewModal';
import { useTheme } from '../contexts/ThemeContext';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from 'recharts';
import {
  BarChart3, Landmark, UserCheck, ShieldAlert, ArrowUpRight, ArrowDownRight, Calendar,
  TrendingUp, TrendingDown, Wallet, CreditCard, Users, AlertTriangle, CheckCircle2, Clock,
  RefreshCw, Hash, Target, Layers, BarChart as BarChartIcon, FileText, Table2,
  GitCompareArrows, Download, Printer, Zap,
} from 'lucide-react';
import type { Account, Person } from '../types';
import { formatDateDMY } from '../utils/format';

const toNum = (v: any): number => (typeof v === 'number' ? v : parseFloat(v) || 0);

const formatCurrency = (amount: number) =>
  `৳${amount.toLocaleString('en-BD', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

// Categorical palette in fixed order, validated for colour-vision deficiency.
const COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

type ReportTab = 'position' | 'income' | 'expense' | 'comparison' | 'account' | 'person' | 'loan';

export default function ReportsPage() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const [activeTab, setActiveTab] = useState<ReportTab>('position');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [selectedPersonId, setSelectedPersonId] = useState('');
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const dateParams = { ...(dateFrom && { from: dateFrom }), ...(dateTo && { to: dateTo }) };

  // Income report
  const { data: incomeReport, isLoading: incomeLoading, isError: incomeError, refetch: refetchIncome } = useQuery({
    queryKey: ['reports', 'income', dateParams],
    queryFn: () => reportsApi.income(dateParams).then((r) => r.data.data),
    enabled: activeTab === 'income',
  });

  // Expense report
  const { data: expenseReport, isLoading: expenseLoading, isError: expenseError, refetch: refetchExpense } = useQuery({
    queryKey: ['reports', 'expense', dateParams],
    queryFn: () => reportsApi.expense(dateParams).then((r) => r.data.data),
    enabled: activeTab === 'expense',
  });

  // Financial position
  const { data: position, isLoading: positionLoading, isError: positionError, refetch: refetchPosition } = useQuery({
    queryKey: ['reports', 'position'],
    queryFn: () => reportsApi.financialPosition().then((r) => r.data.data),
    enabled: activeTab === 'position',
  });

  // Account statement
  const accountDateParams = { account_id: selectedAccountId, ...dateParams };
  const { data: accountStatement, isLoading: accountLoading, isError: accountError, refetch: refetchAccount } = useQuery({
    queryKey: ['reports', 'account', selectedAccountId, dateParams],
    queryFn: () => reportsApi.accountStatement(accountDateParams).then((r) => r.data.data),
    enabled: activeTab === 'account' && !!selectedAccountId,
  });

  // Person statement
  const personDateParams = { person_id: selectedPersonId, ...dateParams };
  const { data: personStatement, isLoading: personLoading, isError: personError, refetch: refetchPerson } = useQuery({
    queryKey: ['reports', 'person', selectedPersonId, dateParams],
    queryFn: () => reportsApi.personStatement(personDateParams).then((r) => r.data.data),
    enabled: activeTab === 'person' && !!selectedPersonId,
  });

  // Comparison report — fetch both income & expense in parallel
  const { data: compIncome, isLoading: compIncomeLoading } = useQuery({
    queryKey: ['reports', 'income', 'comparison', dateParams],
    queryFn: () => reportsApi.income(dateParams).then((r) => r.data.data),
    enabled: activeTab === 'comparison',
  });
  const { data: compExpense, isLoading: compExpenseLoading } = useQuery({
    queryKey: ['reports', 'expense', 'comparison', dateParams],
    queryFn: () => reportsApi.expense(dateParams).then((r) => r.data.data),
    enabled: activeTab === 'comparison',
  });

  // Loan report
  const { data: loanReport, isLoading: loanLoading, isError: loanError, refetch: refetchLoan } = useQuery({
    queryKey: ['reports', 'loan'],
    queryFn: () => reportsApi.loanReport().then((r) => r.data.data),
    enabled: activeTab === 'loan',
  });

  // Reference data
  const { data: accounts } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => accountsApi.list().then((r) => r.data.data),
  });

  const { data: people } = useQuery({
    queryKey: ['people'],
    queryFn: () => peopleApi.list().then((r) => r.data.data),
  });

  const tabs: { key: ReportTab; label: string; icon: typeof BarChart3 }[] = [
    { key: 'position', label: 'Financial Position', icon: Landmark },
    { key: 'income', label: 'Income Report', icon: TrendingUp },
    { key: 'expense', label: 'Expense Report', icon: TrendingDown },
    { key: 'comparison', label: 'Income vs Expense', icon: GitCompareArrows },
    { key: 'account', label: 'Account Statement', icon: BarChart3 },
    { key: 'person', label: 'Person Statement', icon: UserCheck },
    { key: 'loan', label: 'Loan Portfolio', icon: ShieldAlert },
  ];

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl text-xs space-y-1">
          <p className="font-bold text-slate-900 dark:text-slate-100 mb-1">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={`item-${index}`} className="flex items-center gap-2" style={{ color: entry.color }}>
              <span className="w-2 h-2 rounded-full inline-block" style={{ background: entry.color }} />
              <span className="font-semibold">{formatCurrency(entry.value)}</span>
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight truncate">
            <span className="sm:hidden">Financial Reports</span>
            <span className="hidden sm:inline">Financial Intelligence &amp; Reports</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block truncate">
            Executive financial statements, category breakdowns, and account ledgers.
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 sm:hidden truncate">
            Statements, breakdowns &amp; ledgers
          </p>
        </div>
        <button
          onClick={() => setShowPrintPreview(true)}
          className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-brand-500 hover:text-brand-600 dark:hover:text-brand-400 transition-all shadow-xs cursor-pointer flex-shrink-0"
        >
          <Printer size={14} className="text-brand-500" />
          <span className="sm:hidden">Print / PDF</span>
          <span className="hidden sm:inline">Print / PDF Preview</span>
        </button>
      </div>

      {/* Pill Navigation Bar (Single swipeable row on mobile, wrap on sm+) */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-slate-200/60 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar scrollbar-none sm:flex-wrap">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
              activeTab === key
                ? 'bg-white dark:bg-slate-800 text-brand-600 dark:text-brand-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Icon size={14} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Date Filter Bar */}
      {['income', 'expense', 'comparison', 'person', 'account'].includes(activeTab) && (
        <div className="card p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
          <div className="flex items-center justify-between sm:justify-start gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <Calendar size={14} />
              <span>Date Range:</span>
            </span>

            {/* Print / Export Button on mobile header */}
            <button
              onClick={() => setShowPrintPreview(true)}
              className="sm:hidden flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:border-brand-400 transition-all cursor-pointer"
              title="Open Print & PDF Export Preview"
            >
              <Printer size={11} />
              <span>Preview</span>
            </button>
          </div>

          {/* Quick Date Presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scrollbar-none flex-nowrap sm:flex-wrap pb-0.5 sm:pb-0">
            {([
              { label: 'This Month', getRange: () => {
                const now = new Date(); return { from: `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`, to: `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(new Date(now.getFullYear(), now.getMonth()+1, 0).getDate()).padStart(2,'0')}` };
              }},
              { label: 'Last Month', getRange: () => {
                const d = new Date(); d.setMonth(d.getMonth()-1); return { from: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`, to: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(new Date(d.getFullYear(), d.getMonth()+1, 0).getDate()).padStart(2,'0')}` };
              }},
              { label: 'This Quarter', getRange: () => {
                const now = new Date(); const q = Math.floor(now.getMonth()/3); const start = q*3; return { from: `${now.getFullYear()}-${String(start+1).padStart(2,'0')}-01`, to: `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(new Date(now.getFullYear(), now.getMonth()+1, 0).getDate()).padStart(2,'0')}` };
              }},
              { label: 'This Year', getRange: () => {
                const now = new Date(); return { from: `${now.getFullYear()}-01-01`, to: `${now.getFullYear()}-12-31` };
              }},
            ]).map(({ label, getRange }) => {
              const range = getRange();
              const isActive = dateFrom === range.from && dateTo === range.to;
              return (
                <button
                  key={label}
                  onClick={() => { setDateFrom(range.from); setDateTo(range.to); }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all border whitespace-nowrap flex-shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-brand-600 dark:bg-brand-500 text-white border-brand-600 dark:border-brand-500'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-500'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" />

          {/* Date Range Inputs */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-1.5">
              <label className="text-xs font-medium text-slate-500">From:</label>
              <input
                type="date"
                className="input py-1 px-2.5 text-xs w-full sm:w-auto"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <label className="text-xs font-medium text-slate-500">To:</label>
              <input
                type="date"
                className="input py-1 px-2.5 text-xs w-full sm:w-auto"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
          </div>

          {(dateFrom || dateTo) && (
            <button
              onClick={() => { setDateFrom(''); setDateTo(''); }}
              className="text-xs text-rose-500 hover:text-rose-700 font-semibold transition-colors cursor-pointer"
            >
              Clear Filter
            </button>
          )}

          {/* Desktop Print / Export Button */}
          <button
            onClick={() => setShowPrintPreview(true)}
            className="hidden sm:flex ml-auto items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-500 transition-all cursor-pointer"
            title="Open Print & PDF Export Preview"
          >
            <Printer size={12} />
            <span>Print Preview</span>
          </button>
        </div>
      )}

      {/* Print Stylesheet */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #report-print-area, #report-print-area * { visibility: visible !important; }
          #report-print-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 20px !important;
            background: #ffffff !important;
            color: #0f172a !important;
          }
          .no-print { display: none !important; }
          .card {
            border: 1px solid #e2e8f0 !important;
            box-shadow: none !important;
            background: #ffffff !important;
            break-inside: avoid;
          }
        }
      `}</style>

      {/* ─── Printable Content Container ─── */}
      <div id="report-print-area" className="space-y-6">
        {/* Printable Header - only visible when printing */}
        <div className="hidden print:block mb-6 border-b border-slate-300 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">FinanceTracker</h1>
              <p className="text-sm font-semibold text-slate-700 mt-1">
                {tabs.find((t) => t.key === activeTab)?.label || 'Financial Report'}
              </p>
            </div>
            <div className="text-right text-xs text-slate-500">
              <p>Generated on: {new Date().toLocaleDateString('en-BD', { dateStyle: 'medium' })}</p>
              {(dateFrom || dateTo) && (
                <p className="mt-0.5">
                  Period: {dateFrom ? formatDateDMY(dateFrom) : 'Beginning'} — {dateTo ? formatDateDMY(dateTo) : 'Present'}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ─── FINANCIAL POSITION ─── */}
        {activeTab === 'position' && (
          <div>
            {positionLoading ? (
              <LoadingSpinner message="Calculating financial position..." />
            ) : positionError ? (
              <QueryError title="Failed to load position" onRetry={() => refetchPosition()} />
            ) : (
              position && (
                <div className="space-y-5">
                  {/* 4 Overview Stat Cards (2x2 on Mobile, 4 Cols on Desktop) */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                  <div className="stat-card p-3 sm:p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 sm:gap-2.5 mb-1.5 sm:mb-2">
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                          <Wallet size={15} className="text-slate-600 dark:text-slate-400" />
                        </div>
                        <span className="text-[10px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">Cash in Accounts</span>
                      </div>
                      <p className="text-base sm:text-2xl font-extrabold text-slate-900 dark:text-white truncate">{formatCurrency(position.totalCash)}</p>
                    </div>
                    <span className="text-[10px] sm:text-[10px] text-slate-400 mt-1 truncate">Liquid balances across accounts</span>
                  </div>

                  <div className="stat-card p-3 sm:p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 sm:gap-2.5 mb-1.5 sm:mb-2">
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-emerald-100/60 dark:bg-emerald-950/40 flex items-center justify-center flex-shrink-0">
                          <ArrowUpRight size={15} className="text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <span className="text-[10px] sm:text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider truncate">Receivables</span>
                      </div>
                      <p className="text-base sm:text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 truncate">+{formatCurrency(position.totalReceivable)}</p>
                    </div>
                    <span className="text-[10px] sm:text-[10px] text-slate-400 mt-1 truncate">Owed to you by others</span>
                  </div>

                  <div className="stat-card p-3 sm:p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 sm:gap-2.5 mb-1.5 sm:mb-2">
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-rose-100/60 dark:bg-rose-950/40 flex items-center justify-center flex-shrink-0">
                          <ArrowDownRight size={15} className="text-rose-600 dark:text-rose-400" />
                        </div>
                        <span className="text-[10px] sm:text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider truncate">Payables</span>
                      </div>
                      <p className="text-base sm:text-2xl font-extrabold text-rose-600 dark:text-rose-400 truncate">-{formatCurrency(position.totalPayable)}</p>
                    </div>
                    <span className="text-[10px] sm:text-[10px] text-slate-400 mt-1 truncate">Owed by you to others</span>
                  </div>

                  <div className="stat-card p-3 sm:p-5 flex flex-col justify-between border-brand-300/50 dark:border-brand-800/50">
                    <div>
                      <div className="flex items-center gap-2 sm:gap-2.5 mb-1.5 sm:mb-2">
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-brand-100/60 dark:bg-brand-950/40 flex items-center justify-center flex-shrink-0">
                          <TrendingUp size={15} className="text-brand-600 dark:text-brand-400" />
                        </div>
                        <span className="text-[10px] sm:text-[10px] font-bold text-brand-600 dark:text-brand-400 uppercase tracking-wider truncate">Net Wealth</span>
                      </div>
                      <p className={`text-base sm:text-2xl font-extrabold truncate ${position.netPosition >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'}`}>
                        {formatCurrency(position.netPosition)}
                      </p>
                    </div>
                    <span className="text-[10px] sm:text-[10px] text-slate-400 mt-1 truncate">Cash + Rec − Pay</span>
                  </div>
                </div>

                {/* Loan Commitments Block */}
                <div className="card p-3.5 sm:p-5">
                  <div className="pb-2.5 sm:pb-3 border-b border-slate-100 dark:border-slate-800 mb-3 sm:mb-4">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      Active Loan Commitments
                    </h3>
                    <p className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">
                      Overview of funds currently tied up in formal loan agreements.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4">
                    <div className="flex items-center gap-3 p-3 sm:p-4 rounded-xl bg-brand-50/40 dark:bg-brand-950/20 border border-brand-200/50 dark:border-brand-900/40">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-brand-100 dark:bg-brand-950/60 flex items-center justify-center flex-shrink-0">
                        <ArrowUpRight size={17} className="text-brand-600 dark:text-brand-400" />
                      </div>
                      <div>
                        <p className="text-[10px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Active Lent</p>
                        <p className="text-base sm:text-lg font-extrabold text-brand-600 dark:text-brand-400">{formatCurrency(position.loanSummary.totalLent)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 sm:p-4 rounded-xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-900/40">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center flex-shrink-0">
                        <ArrowDownRight size={17} className="text-amber-600 dark:text-amber-400" />
                      </div>
                      <div>
                        <p className="text-[10px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Active Borrowed</p>
                        <p className="text-base sm:text-lg font-extrabold text-amber-600 dark:text-amber-400">{formatCurrency(position.loanSummary.totalBorrowed)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* ─── INCOME REPORT ─── */}
      {activeTab === 'income' && (
        <div id="report-print-area">
          {incomeLoading ? (
            <LoadingSpinner message="Aggregating income data..." />
          ) : incomeError ? (
            <QueryError title="Failed to load income report" onRetry={() => refetchIncome()} />
          ) : (
            incomeReport && (
              <div className="space-y-5">
                {/* Hero Stat */}
                <div className="card p-5 bg-gradient-to-br from-emerald-50/80 to-teal-50/40 dark:from-emerald-950/30 dark:to-teal-950/20 border-emerald-200/70 dark:border-emerald-900/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center flex-shrink-0">
                      <TrendingUp size={20} className="text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Total Income Earned</p>
                      <p className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">{formatCurrency(incomeReport.total)}</p>
                    </div>
                  </div>
                  {(dateFrom || dateTo) && (
                    <p className="text-[11px] text-emerald-700/70 dark:text-emerald-400/60 mt-2">
                      Period: {dateFrom && `From ${formatDateDMY(dateFrom)}`}{dateFrom && dateTo && ' — '}{dateTo && `To ${formatDateDMY(dateTo)}`}
                    </p>
                  )}
                </div>

                {/* Key Stats Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/40 flex items-center justify-center flex-shrink-0">
                        <Hash size={14} className="text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Transactions</span>
                    </div>
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">{incomeReport.count ?? incomeReport.byCategory?.length ?? 0}</p>
                    <span className="text-[10px] text-slate-400 mt-0.5">Total records</span>
                  </div>

                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-brand-100 dark:bg-brand-950/40 flex items-center justify-center flex-shrink-0">
                        <Target size={14} className="text-brand-600 dark:text-brand-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Categories</span>
                    </div>
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">{incomeReport.byCategory?.length || 0}</p>
                    <span className="text-[10px] text-slate-400 mt-0.5">Active sources</span>
                  </div>

                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/40 flex items-center justify-center flex-shrink-0">
                        <Layers size={14} className="text-amber-600 dark:text-amber-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Months</span>
                    </div>
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">{incomeReport.byMonth?.length || 0}</p>
                    <span className="text-[10px] text-slate-400 mt-0.5">Active months</span>
                  </div>

                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/40 flex items-center justify-center flex-shrink-0">
                        <BarChartIcon size={14} className="text-rose-600 dark:text-rose-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Top Source</span>
                    </div>
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white truncate">{incomeReport.byCategory?.[0]?.category_name || '—'}</p>
                    <span className="text-[10px] text-slate-400 mt-0.5">Highest earning</span>
                  </div>
                </div>

                {/* Monthly Trend Chart */}
                {incomeReport.byMonth?.length > 0 && (
                  <div className="card p-5">
                    <div className="pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Monthly Income Trend</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">Income trajectory across {incomeReport.byMonth.length} months</p>
                    </div>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={incomeReport.byMonth} barCategoryGap="20%">
                          <XAxis dataKey="month" tick={{ fontSize: 10, fill: isDark ? '#9e9ea6' : '#6f6f7a' }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: isDark ? '#9e9ea6' : '#6f6f7a' }} axisLine={false} tickLine={false} tickFormatter={(v) => `৳${(v/1000).toFixed(0)}k`} />
                          <Tooltip content={<CustomTooltip />} />
                          <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={40} fill="#10b981">
                            {incomeReport.byMonth.map((_: any, i: number) => (
                              <Cell key={i} fill={i === incomeReport.byMonth.length - 1 ? '#059669' : '#10b981'} fillOpacity={0.7 + (i / incomeReport.byMonth.length) * 0.3} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    {/* Monthly Summary Table */}
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              <th className="pb-2 pr-4">Month</th>
                              <th className="pb-2 pr-4 text-right">Income</th>
                              <th className="pb-2 pr-4 text-right">% of Total</th>
                              <th className="pb-2 text-right">Avg/Month</th>
                            </tr>
                          </thead>
                          <tbody className="text-xs divide-y divide-slate-50 dark:divide-slate-800/50">
                            {incomeReport.byMonth.map((m: any, i: number) => {
                              const pct = incomeReport.total > 0 ? (toNum(m.total) / incomeReport.total) * 100 : 0;
                              const avg = incomeReport.byMonth.length > 0 ? incomeReport.total / incomeReport.byMonth.length : 0;
                              return (
                                <tr key={i} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/30 transition-colors">
                                  <td className="py-1.5 pr-4 font-semibold text-slate-700 dark:text-slate-300">{m.month}</td>
                                  <td className="py-1.5 pr-4 text-right font-bold font-mono text-emerald-600 dark:text-emerald-400">{formatCurrency(toNum(m.total))}</td>
                                  <td className="py-1.5 pr-4 text-right">
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400">{pct.toFixed(1)}%</span>
                                  </td>
                                  <td className="py-1.5 text-right font-mono text-slate-500 dark:text-slate-400">{formatCurrency(avg)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* Category Chart & Breakdown */}
                {incomeReport.byCategory?.length > 0 ? (
                  <div className="card p-5 space-y-5">
                    <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Income by Category</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">{incomeReport.byCategory.length} categories contributing to total revenue</p>
                    </div>

                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={incomeReport.byCategory} barCategoryGap="30%">
                          <XAxis dataKey="category_name" tick={{ fontSize: 11, fill: isDark ? '#9e9ea6' : '#6f6f7a' }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: isDark ? '#9e9ea6' : '#6f6f7a' }} axisLine={false} tickLine={false} tickFormatter={(v) => `৳${(v/1000).toFixed(0)}k`} />
                          <Tooltip content={<CustomTooltip />} />
                          <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={48}>
                            {incomeReport.byCategory.map((_: any, i: number) => (
                              <Cell key={i} fill={COLORS[i % COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Category Summary Table */}
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              <th className="pb-2 pr-4">#</th>
                              <th className="pb-2 pr-4">Category</th>
                              <th className="pb-2 pr-4 text-right">Amount</th>
                              <th className="pb-2 pr-4 text-right">% of Total</th>
                              <th className="pb-2 text-right">Share</th>
                            </tr>
                          </thead>
                          <tbody className="text-xs divide-y divide-slate-50 dark:divide-slate-800/50">
                            {incomeReport.byCategory.map((cat: any, i: number) => {
                              const pct = incomeReport.total > 0 ? (toNum(cat.total) / incomeReport.total) * 100 : 0;
                              return (
                                <tr key={i} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/30 transition-colors">
                                  <td className="py-2 pr-4 text-slate-400 font-mono text-[10px]">{i + 1}</td>
                                  <td className="py-2 pr-4">
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                                      <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">{cat.category_name}</span>
                                    </div>
                                  </td>
                                  <td className="py-2 pr-4 text-right font-bold font-mono text-emerald-600 dark:text-emerald-400">{formatCurrency(toNum(cat.total))}</td>
                                  <td className="py-2 pr-4 text-right">
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400">{pct.toFixed(1)}%</span>
                                  </td>
                                  <td className="py-2 text-right">
                                    <div className="inline-flex items-center gap-2">
                                      <div className="w-16 h-1.5 rounded-full bg-slate-200/60 dark:bg-slate-800 overflow-hidden">
                                        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: COLORS[i % COLORS.length] }} />
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="card p-8 text-center">
                    <p className="text-sm text-slate-400">No income records found for this period.</p>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}

      {/* ─── EXPENSE REPORT ─── */}
      {activeTab === 'expense' && (
        <div id="report-print-area">
          {expenseLoading ? (
            <LoadingSpinner message="Aggregating expense metrics..." />
          ) : expenseError ? (
            <QueryError title="Failed to load expense report" onRetry={() => refetchExpense()} />
          ) : (
            expenseReport && (
              <div className="space-y-5">
                {/* Hero Stat */}
                <div className="card p-5 bg-gradient-to-br from-rose-50/80 to-pink-50/40 dark:from-rose-950/30 dark:to-pink-950/20 border-rose-200/70 dark:border-rose-900/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 flex items-center justify-center flex-shrink-0">
                      <TrendingDown size={20} className="text-rose-600 dark:text-rose-400" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider">Total Outgoing Expenses</p>
                      <p className="text-3xl font-extrabold text-rose-600 dark:text-rose-400">{formatCurrency(expenseReport.total)}</p>
                    </div>
                  </div>
                  {(dateFrom || dateTo) && (
                    <p className="text-[11px] text-rose-700/70 dark:text-rose-400/60 mt-2">
                      Period: {dateFrom && `From ${formatDateDMY(dateFrom)}`}{dateFrom && dateTo && ' — '}{dateTo && `To ${formatDateDMY(dateTo)}`}
                    </p>
                  )}
                </div>

                {/* Key Stats Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/40 flex items-center justify-center flex-shrink-0">
                        <Hash size={14} className="text-rose-600 dark:text-rose-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Transactions</span>
                    </div>
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">{expenseReport.count ?? expenseReport.byCategory?.length ?? 0}</p>
                    <span className="text-[10px] text-slate-400 mt-0.5">Total records</span>
                  </div>

                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-brand-100 dark:bg-brand-950/40 flex items-center justify-center flex-shrink-0">
                        <Target size={14} className="text-brand-600 dark:text-brand-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Categories</span>
                    </div>
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">{expenseReport.byCategory?.length || 0}</p>
                    <span className="text-[10px] text-slate-400 mt-0.5">Expense types</span>
                  </div>

                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/40 flex items-center justify-center flex-shrink-0">
                        <Layers size={14} className="text-amber-600 dark:text-amber-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Months</span>
                    </div>
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">{expenseReport.byMonth?.length || 0}</p>
                    <span className="text-[10px] text-slate-400 mt-0.5">Active months</span>
                  </div>

                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/40 flex items-center justify-center flex-shrink-0">
                        <BarChartIcon size={14} className="text-rose-600 dark:text-rose-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Top Category</span>
                    </div>
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white truncate">{expenseReport.byCategory?.[0]?.category_name || '—'}</p>
                    <span className="text-[10px] text-slate-400 mt-0.5">Highest spending</span>
                  </div>
                </div>

                {/* Monthly Trend Chart */}
                {expenseReport.byMonth?.length > 0 && (
                  <div className="card p-5">
                    <div className="pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Monthly Expense Trend</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">Expense trajectory across {expenseReport.byMonth.length} months</p>
                    </div>
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={expenseReport.byMonth} barCategoryGap="20%">
                          <XAxis dataKey="month" tick={{ fontSize: 10, fill: isDark ? '#9e9ea6' : '#6f6f7a' }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: isDark ? '#9e9ea6' : '#6f6f7a' }} axisLine={false} tickLine={false} tickFormatter={(v) => `৳${(v/1000).toFixed(0)}k`} />
                          <Tooltip content={<CustomTooltip />} />
                          <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={40} fill="#f43f5e">
                            {expenseReport.byMonth.map((_: any, i: number) => (
                              <Cell key={i} fill={i === expenseReport.byMonth.length - 1 ? '#e11d48' : '#f43f5e'} fillOpacity={0.7 + (i / expenseReport.byMonth.length) * 0.3} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    {/* Monthly Summary Table */}
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              <th className="pb-2 pr-4">Month</th>
                              <th className="pb-2 pr-4 text-right">Expense</th>
                              <th className="pb-2 pr-4 text-right">% of Total</th>
                              <th className="pb-2 text-right">Avg/Month</th>
                            </tr>
                          </thead>
                          <tbody className="text-xs divide-y divide-slate-50 dark:divide-slate-800/50">
                            {expenseReport.byMonth.map((m: any, i: number) => {
                              const pct = expenseReport.total > 0 ? (toNum(m.total) / expenseReport.total) * 100 : 0;
                              const avg = expenseReport.byMonth.length > 0 ? expenseReport.total / expenseReport.byMonth.length : 0;
                              return (
                                <tr key={i} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/30 transition-colors">
                                  <td className="py-1.5 pr-4 font-semibold text-slate-700 dark:text-slate-300">{m.month}</td>
                                  <td className="py-1.5 pr-4 text-right font-bold font-mono text-rose-600 dark:text-rose-400">{formatCurrency(toNum(m.total))}</td>
                                  <td className="py-1.5 pr-4 text-right">
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400">{pct.toFixed(1)}%</span>
                                  </td>
                                  <td className="py-1.5 text-right font-mono text-slate-500 dark:text-slate-400">{formatCurrency(avg)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* Expense by Account */}
                {expenseReport.byAccount?.length > 0 && (
                  <div className="card p-5">
                    <div className="pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Expense by Account</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">Which accounts funded these expenses</p>
                    </div>
                    <div className="space-y-3">
                      {expenseReport.byAccount.map((acc: any, i: number) => {
                        const pct = expenseReport.total > 0 ? (toNum(acc.total) / expenseReport.total) * 100 : 0;
                        return (
                          <div key={i} className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                              <CreditCard size={14} className="text-slate-500 dark:text-slate-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">{acc.account_name}</span>
                                <span className="text-xs font-bold font-mono text-rose-600 dark:text-rose-400 ml-2">{formatCurrency(toNum(acc.total))}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-200/60 dark:bg-slate-800 overflow-hidden">
                                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: COLORS[i % COLORS.length] }} />
                              </div>
                              <span className="text-[10px] text-slate-400 font-semibold mt-0.5 block text-right">{pct.toFixed(1)}% of total</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Donut Chart & Category Breakdown */}
                {expenseReport.byCategory?.length > 0 ? (
                  <div className="card p-5 space-y-5">
                    <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Expenses by Category Share</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">{expenseReport.byCategory.length} categories with expense activity</p>
                    </div>

                    <div className="flex flex-col lg:flex-row gap-6 items-center">
                      <div className="h-60 w-full max-w-[260px] flex-shrink-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={expenseReport.byCategory}
                              dataKey="total"
                              nameKey="category_name"
                              cx="50%"
                              cy="50%"
                              innerRadius={60}
                              outerRadius={90}
                              paddingAngle={3}
                            >
                              {expenseReport.byCategory.map((_: any, i: number) => (
                                <Cell key={i} fill={COLORS[i % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip content={<CustomTooltip />} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Category Summary Table */}
                      <div className="flex-1 w-full overflow-x-auto">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              <th className="pb-2 pr-3">#</th>
                              <th className="pb-2 pr-3">Category</th>
                              <th className="pb-2 pr-3 text-right">Amount</th>
                              <th className="pb-2 pr-3 text-right">% of Total</th>
                              <th className="pb-2 text-right">Share</th>
                            </tr>
                          </thead>
                          <tbody className="text-xs divide-y divide-slate-50 dark:divide-slate-800/50">
                            {expenseReport.byCategory.map((cat: any, i: number) => {
                              const pct = expenseReport.total > 0 ? (toNum(cat.total) / expenseReport.total) * 100 : 0;
                              return (
                                <tr key={i} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/30 transition-colors">
                                  <td className="py-2 pr-3 text-slate-400 font-mono text-[10px]">{i + 1}</td>
                                  <td className="py-2 pr-3">
                                    <div className="flex items-center gap-2">
                                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                                      <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">{cat.category_name}</span>
                                    </div>
                                  </td>
                                  <td className="py-2 pr-3 text-right font-bold font-mono text-rose-600 dark:text-rose-400">{formatCurrency(toNum(cat.total))}</td>
                                  <td className="py-2 pr-3 text-right">
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400">{pct.toFixed(1)}%</span>
                                  </td>
                                  <td className="py-2 text-right">
                                    <div className="inline-flex items-center gap-2">
                                      <div className="w-16 h-1.5 rounded-full bg-slate-200/60 dark:bg-slate-800 overflow-hidden">
                                        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: COLORS[i % COLORS.length] }} />
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="card p-8 text-center">
                    <p className="text-sm text-slate-400">No expense records found for this period.</p>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}

      {/* ─── INCOME VS EXPENSE COMPARISON ─── */}
      {activeTab === 'comparison' && (
        <div>
          {compIncomeLoading || compExpenseLoading ? (
            <LoadingSpinner message="Building comparison report..." />
          ) : (
            compIncome && compExpense && (
              <div className="space-y-5">
                {/* Hero Comparison Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="card p-5 bg-gradient-to-br from-emerald-50/80 to-teal-50/40 dark:from-emerald-950/30 dark:to-teal-950/20 border-emerald-200/70 dark:border-emerald-900/50">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center flex-shrink-0">
                        <TrendingUp size={20} className="text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Total Income</p>
                        <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{formatCurrency(compIncome.total)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="card p-5 bg-gradient-to-br from-rose-50/80 to-pink-50/40 dark:from-rose-950/30 dark:to-pink-950/20 border-rose-200/70 dark:border-rose-900/50">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 flex items-center justify-center flex-shrink-0">
                        <TrendingDown size={20} className="text-rose-600 dark:text-rose-400" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider">Total Expense</p>
                        <p className="text-2xl font-extrabold text-rose-600 dark:text-rose-400">{formatCurrency(compExpense.total)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="card p-5 bg-gradient-to-br from-brand-50/80 to-indigo-50/40 dark:from-brand-950/30 dark:to-indigo-950/20 border-brand-200/70 dark:border-brand-900/50">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-950/60 flex items-center justify-center flex-shrink-0">
                        <Zap size={20} className="text-brand-600 dark:text-brand-400" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-brand-700 dark:text-brand-400 uppercase tracking-wider">Net Surplus</p>
                        <p className={`text-2xl font-extrabold ${(compIncome.total - compExpense.total) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {(compIncome.total - compExpense.total) >= 0 ? '+' : ''}{formatCurrency(compIncome.total - compExpense.total)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Insights Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/40 flex items-center justify-center flex-shrink-0">
                        <Hash size={14} className="text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Income Txns</span>
                    </div>
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">{compIncome.count ?? 0}</p>
                  </div>
                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/40 flex items-center justify-center flex-shrink-0">
                        <Hash size={14} className="text-rose-600 dark:text-rose-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Expense Txns</span>
                    </div>
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">{compExpense.count ?? 0}</p>
                  </div>
                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-brand-100 dark:bg-brand-950/40 flex items-center justify-center flex-shrink-0">
                        <Target size={14} className="text-brand-600 dark:text-brand-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Savings Rate</span>
                    </div>
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {compIncome.total > 0 ? (((compIncome.total - compExpense.total) / compIncome.total) * 100).toFixed(1) : 0}%
                    </p>
                  </div>
                  <div className="stat-card">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/40 flex items-center justify-center flex-shrink-0">
                        <Layers size={14} className="text-amber-600 dark:text-amber-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Avg Monthly Net</span>
                    </div>
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {formatCurrency(
                        (compIncome.byMonth?.length || 1) > 0
                          ? (compIncome.total - compExpense.total) / (compIncome.byMonth?.length || 1)
                          : 0
                      )}
                    </p>
                  </div>
                </div>

                {/* Monthly Comparison Chart */}
                {(() => {
                  // Merge income & expense by month
                  const monthMap = new Map<string, { month: string; income: number; expense: number }>();
                  (compIncome.byMonth || []).forEach((m: any) => {
                    monthMap.set(m.month, { month: m.month, income: toNum(m.total), expense: 0 });
                  });
                  (compExpense.byMonth || []).forEach((m: any) => {
                    const existing = monthMap.get(m.month);
                    if (existing) existing.expense = toNum(m.total);
                    else monthMap.set(m.month, { month: m.month, income: 0, expense: toNum(m.total) });
                  });
                  const monthlyData = Array.from(monthMap.values()).sort((a, b) => a.month.localeCompare(b.month));
                  if (monthlyData.length === 0) return null;
                  return (
                    <div className="card p-5">
                      <div className="pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Monthly Income vs Expense</h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">Side-by-side monthly comparison across {monthlyData.length} months</p>
                      </div>
                      <div className="h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={monthlyData} barCategoryGap="25%">
                            <XAxis dataKey="month" tick={{ fontSize: 10, fill: isDark ? '#9e9ea6' : '#6f6f7a' }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fontSize: 10, fill: isDark ? '#9e9ea6' : '#6f6f7a' }} axisLine={false} tickLine={false} tickFormatter={(v) => `৳${(v/1000).toFixed(0)}k`} />
                            <Tooltip content={<CustomTooltip />} />
                            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                            <Bar dataKey="income" name="Income" radius={[4, 4, 0, 0]} maxBarSize={24} fill={isDark ? '#00a888' : '#00b894'} />
                            <Bar dataKey="expense" name="Expense" radius={[4, 4, 0, 0]} maxBarSize={24} fill={isDark ? '#e76624' : '#f47230'} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Monthly Comparison Table */}
                      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left">
                            <thead>
                              <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                <th className="pb-2 pr-4">Month</th>
                                <th className="pb-2 pr-4 text-right">Income</th>
                                <th className="pb-2 pr-4 text-right">Expense</th>
                                <th className="pb-2 pr-4 text-right">Net</th>
                                <th className="pb-2 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="text-xs divide-y divide-slate-50 dark:divide-slate-800/50">
                              {monthlyData.map((m, i) => {
                                const net = m.income - m.expense;
                                return (
                                  <tr key={i} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/30 transition-colors">
                                    <td className="py-1.5 pr-4 font-semibold text-slate-700 dark:text-slate-300">{m.month}</td>
                                    <td className="py-1.5 pr-4 text-right font-bold font-mono text-emerald-600 dark:text-emerald-400">{formatCurrency(m.income)}</td>
                                    <td className="py-1.5 pr-4 text-right font-bold font-mono text-rose-600 dark:text-rose-400">{formatCurrency(m.expense)}</td>
                                    <td className={`py-1.5 pr-4 text-right font-extrabold font-mono ${net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                      {net >= 0 ? '+' : ''}{formatCurrency(net)}
                                    </td>
                                    <td className="py-1.5 text-right">
                                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${net >= 0 ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400'}`}>
                                        {net >= 0 ? 'Surplus' : 'Deficit'}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Category Comparison */}
                {(() => {
                  const incomeByCat = compIncome.byCategory || [];
                  const expenseByCat = compExpense.byCategory || [];
                  const allCats = new Map<string, { income: number; expense: number }>();
                  incomeByCat.forEach((c: any) => { allCats.set(c.category_name, { income: toNum(c.total), expense: allCats.get(c.category_name)?.expense || 0 }); });
                  expenseByCat.forEach((c: any) => { allCats.set(c.category_name, { income: allCats.get(c.category_name)?.income || 0, expense: toNum(c.total) }); });
                  const rows = Array.from(allCats.entries())
                    .map(([name, v]) => ({ name, ...v, net: v.income - v.expense }))
                    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
                  if (rows.length === 0) return null;
                  return (
                    <div className="card p-5">
                      <div className="pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Category Comparison</h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">Income and expense across {rows.length} categories</p>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                              <th className="pb-2 pr-4">#</th>
                              <th className="pb-2 pr-4">Category</th>
                              <th className="pb-2 pr-4 text-right">Income</th>
                              <th className="pb-2 pr-4 text-right">Expense</th>
                              <th className="pb-2 text-right">Net</th>
                            </tr>
                          </thead>
                          <tbody className="text-xs divide-y divide-slate-50 dark:divide-slate-800/50">
                            {rows.map((r, i) => (
                              <tr key={i} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/30 transition-colors">
                                <td className="py-2 pr-4 text-slate-400 font-mono text-[10px]">{i + 1}</td>
                                <td className="py-2 pr-4 font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[180px]">{r.name}</td>
                                <td className="py-2 pr-4 text-right font-bold font-mono">
                                  {r.income > 0 ? <span className="text-emerald-600 dark:text-emerald-400">{formatCurrency(r.income)}</span> : <span className="text-slate-300 dark:text-slate-700">—</span>}
                                </td>
                                <td className="py-2 pr-4 text-right font-bold font-mono">
                                  {r.expense > 0 ? <span className="text-rose-600 dark:text-rose-400">{formatCurrency(r.expense)}</span> : <span className="text-slate-300 dark:text-slate-700">—</span>}
                                </td>
                                <td className="py-2 text-right">
                                  <span className={`font-extrabold font-mono ${r.net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                    {r.net >= 0 ? '+' : ''}{formatCurrency(r.net)}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}

                {/* Expense by Account */}
                {compExpense.byAccount?.length > 0 && (
                  <div className="card p-5">
                    <div className="pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Expense by Account</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">Which accounts funded expenses in this period</p>
                    </div>
                    <div className="space-y-3">
                      {compExpense.byAccount.map((acc: any, i: number) => {
                        const pct = compExpense.total > 0 ? (toNum(acc.total) / compExpense.total) * 100 : 0;
                        return (
                          <div key={i} className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                              <CreditCard size={14} className="text-slate-500 dark:text-slate-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">{acc.account_name}</span>
                                <span className="text-xs font-bold font-mono text-rose-600 dark:text-rose-400 ml-2">{formatCurrency(toNum(acc.total))}</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-200/60 dark:bg-slate-800 overflow-hidden">
                                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: COLORS[i % COLORS.length] }} />
                              </div>
                              <span className="text-[10px] text-slate-400 font-semibold mt-0.5 block text-right">{pct.toFixed(1)}% of total expense</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}

      {/* ─── ACCOUNT STATEMENT ─── */}
      {activeTab === 'account' && (
        <div className="space-y-4">
          <div className="card p-4 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 flex-shrink-0">
              <CreditCard size={15} />
              <span>Select Account:</span>
            </div>
            <select
              className="input flex-1 max-w-sm text-xs font-semibold"
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
            >
              <option value="">Choose an account...</option>
              {accounts?.map((a: Account) => (
                <option key={a.account_id} value={a.account_id}>{a.account_name}</option>
              ))}
            </select>
          </div>

          {!selectedAccountId ? (
            <EmptyState
              icon={<CreditCard size={28} className="text-brand-500" />}
              title="Select an Account to Generate Statement"
              description="Choose any account from the dropdown above to view its debit/credit ledger, running balance progression, and statement history."
            />
          ) : accountLoading ? (
            <LoadingSpinner message="Generating account ledger statement..." />
          ) : accountError ? (
            <QueryError title="Failed to load statement" onRetry={() => refetchAccount()} />
          ) : accountStatement ? (
            <div className="space-y-4">
              {/* Statement Header Card */}
              <div className="card p-4 sm:p-5">
                <div className="mb-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Ledger Statement</p>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                    {accountStatement.account?.account_name || accountStatement.account?.name}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5 capitalize">
                    {accountStatement.account?.account_type} account · {(dateFrom || dateTo) ? 'Period opening balance' : 'Opening balance'}: {formatCurrency(accountStatement.openingBalance)}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-center p-2 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/20">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Debit</span>
                    <span className="text-xs sm:text-sm font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
                      {formatCurrency(accountStatement.transactions?.reduce((s: number, t: any) => s + toNum(t.debit), 0) || 0)}
                    </span>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-rose-50/60 dark:bg-rose-950/20">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Credit</span>
                    <span className="text-xs sm:text-sm font-extrabold text-rose-600 dark:text-rose-400 font-mono">
                      {formatCurrency(accountStatement.transactions?.reduce((s: number, t: any) => s + toNum(t.credit), 0) || 0)}
                    </span>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-slate-100/60 dark:bg-slate-800/40">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Closing Bal.</span>
                    <span className={`text-xs sm:text-sm font-black font-mono ${accountStatement.closingBalance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {formatCurrency(Math.abs(accountStatement.closingBalance))} {accountStatement.closingBalance >= 0 ? 'Dr' : 'Cr'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Transactions Ledger Table */}
              <div className="card p-0 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                      Account Transactions ({accountStatement.transactions?.length || 0})
                    </h3>
                    <p className="text-[11px] text-slate-400">Detailed debits and credits ledger for the selected period</p>
                  </div>
                  <span className="badge badge-brand text-[10px] font-mono">
                    {accountStatement.transactions?.length || 0} entries
                  </span>
                </div>

                <div className="overflow-x-auto -mx-0">
                  <table className="w-full min-w-[560px] text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/40">
                        <th className="p-3">Date</th>
                        <th className="p-3">Particulars / Description</th>
                        <th className="p-3">Type</th>
                        <th className="p-3 text-right">Debit (+)</th>
                        <th className="p-3 text-right">Credit (-)</th>
                        <th className="p-3 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {/* Period Opening Balance Row */}
                      <tr className="bg-slate-50/30 dark:bg-slate-900/20 italic text-slate-400 font-medium">
                        <td className="p-3">—</td>
                        <td className="p-3 font-semibold text-slate-600 dark:text-slate-300" colSpan={4}>
                          Opening Balance B/F
                        </td>
                        <td className="p-3 text-right font-bold font-mono text-slate-600 dark:text-slate-300">
                          {formatCurrency(Math.abs(accountStatement.openingBalance))} {accountStatement.openingBalance >= 0 ? 'Dr' : 'Cr'}
                        </td>
                      </tr>

                      {accountStatement.transactions?.map((tx: any, idx: number) => {
                        const debit = toNum(tx.debit);
                        const credit = toNum(tx.credit);
                        const bal = toNum(tx.balance ?? tx.running_balance);
                        return (
                          <tr key={tx.id || idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors">
                            <td className="p-3 text-slate-400 whitespace-nowrap font-mono text-[11px]">
                              {formatDateDMY(tx.transaction_date)}
                            </td>
                            <td className="p-3">
                              <p className="font-semibold text-slate-900 dark:text-slate-100">{tx.description || tx.transaction_type?.replace(/_/g, ' ')}</p>
                              {tx.reference && (
                                <p className="text-[10px] text-slate-400 font-mono">Ref: {tx.reference}</p>
                              )}
                            </td>
                            <td className="p-3">
                              <span className="badge badge-neutral text-[10px]">
                                {tx.transaction_type?.replace(/_/g, ' ')}
                              </span>
                            </td>
                            <td className="p-3 text-right font-bold font-mono">
                              {debit > 0 ? (
                                <span className="text-emerald-600 dark:text-emerald-400">{formatCurrency(debit)}</span>
                              ) : (
                                <span className="text-slate-300 dark:text-slate-700">—</span>
                              )}
                            </td>
                            <td className="p-3 text-right font-bold font-mono">
                              {credit > 0 ? (
                                <span className="text-rose-600 dark:text-rose-400">{formatCurrency(credit)}</span>
                              ) : (
                                <span className="text-slate-300 dark:text-slate-700">—</span>
                              )}
                            </td>
                            <td className="p-3 text-right font-extrabold font-mono text-slate-900 dark:text-slate-100">
                              {formatCurrency(Math.abs(bal))} {bal >= 0 ? 'Dr' : 'Cr'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-t-2 border-slate-200 dark:border-slate-700 font-bold">
                        <td className="p-3" colSpan={3}>
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Closing Balance</span>
                        </td>
                        <td className="p-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(accountStatement.transactions?.reduce((s: number, t: any) => s + toNum(t.debit), 0) || 0)}
                        </td>
                        <td className="p-3 text-right font-mono text-rose-600 dark:text-rose-400">
                          {formatCurrency(accountStatement.transactions?.reduce((s: number, t: any) => s + toNum(t.credit), 0) || 0)}
                        </td>
                        <td className="p-3 text-right font-mono text-slate-900 dark:text-white">
                          {formatCurrency(accountStatement.account?.current_balance || 0)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* ─── PERSON STATEMENT ─── */}
      {activeTab === 'person' && (
        <div className="space-y-4">
          <div className="card p-4 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 flex-shrink-0">
              <Users size={15} />
              <span>Select Contact:</span>
            </div>
            <select
              className="input flex-1 max-w-sm text-xs font-semibold"
              value={selectedPersonId}
              onChange={(e) => setSelectedPersonId(e.target.value)}
            >
              <option value="">Choose a person...</option>
              {people?.map((p: Person) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          {!selectedPersonId ? (
            <EmptyState
              icon={<Users size={28} className="text-brand-500" />}
              title="Select a Contact to Generate Ledger"
              description="Choose a counterparty or contact above to review their complete borrowing, lending, receivables, payables, and settlement history."
            />
          ) : personLoading ? (
            <LoadingSpinner message="Retrieving contact ledger..." />
          ) : personError ? (
            <QueryError title="Failed to load person ledger" onRetry={() => refetchPerson()} />
          ) : (
            personStatement && (
              <div className="space-y-4">
                {/* Header Summary */}
                <div className="card p-4 sm:p-5">
                  <div className="mb-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Counterparty Ledger</p>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                      {personStatement.person?.name}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {(dateFrom || dateTo) ? `Period opening balance: ${formatCurrency(personStatement.openingBalance || 0)}` : 'All transactions involving this contact'}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-center p-2 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/20">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">You gave them</span>
                      <span className="text-xs sm:text-sm font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
                        {formatCurrency(personStatement.transactions?.reduce((s: number, t: any) => s + toNum(t.debit), 0) || 0)}
                      </span>
                      <span className="text-[10px] text-slate-400">Lent + repaid to them</span>
                    </div>
                    <div className="text-center p-2 rounded-lg bg-rose-50/60 dark:bg-rose-950/20">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">They gave you</span>
                      <span className="text-xs sm:text-sm font-extrabold text-rose-600 dark:text-rose-400 font-mono">
                        {formatCurrency(personStatement.transactions?.reduce((s: number, t: any) => s + toNum(t.credit), 0) || 0)}
                      </span>
                      <span className="text-[10px] text-slate-400">Borrowed + repaid by them</span>
                    </div>
                    <div className="text-center p-2 rounded-lg bg-slate-100/60 dark:bg-slate-800/40">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Net Position</span>
                      {(() => {
                        const theyOweYou = toNum(personStatement.balance?.amount_they_owe_you);
                        const youOweThem = toNum(personStatement.balance?.amount_you_owe_them);
                        if (theyOweYou > 0) {
                          return (
                            <>
                              <span className="text-xs sm:text-sm font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(theyOweYou)}
                              </span>
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block">they owe you</span>
                            </>
                          );
                        } else if (youOweThem > 0) {
                          return (
                            <>
                              <span className="text-xs sm:text-sm font-extrabold font-mono text-rose-600 dark:text-rose-400">
                                {formatCurrency(youOweThem)}
                              </span>
                              <span className="text-[10px] text-rose-600 dark:text-rose-400 block">you owe them</span>
                            </>
                          );
                        } else {
                          return <span className="text-xs sm:text-sm font-extrabold font-mono text-slate-500">Settled</span>;
                        }
                      })()}
                    </div>
                  </div>
                </div>

                {/* Ledger Table */}
                <div className="card p-0 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left border-collapse">
                        <thead>
                          <tr className="text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-900/40 border-b border-slate-100 dark:border-slate-800">
                            <th className="p-3 w-[100px]">Date</th>
                            <th className="p-3">Particulars</th>
                            <th className="p-3 w-[130px]">Type</th>
                            <th className="p-3 w-[120px] text-right" title="Money you lent OR repaid to them">You Gave (৳)</th>
                            <th className="p-3 w-[120px] text-right" title="Money they gave you (borrowed) OR they repaid you">They Gave (৳)</th>
                            <th className="p-3 w-[140px] text-right">Net Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                          {(() => {
                            const ob = personStatement.openingBalance || 0;
                            const isDr = ob >= 0;
                            return (
                              <tr className="bg-slate-50/80 dark:bg-slate-900/50">
                                <td className="p-3 text-slate-500 whitespace-nowrap font-medium">
                                  {dateFrom ? formatDateDMY(dateFrom) : '—'}
                                </td>
                                <td className="p-3">
                                  <div className="font-bold text-slate-500 dark:text-slate-400 italic">
                                    Opening Balance b/d
                                  </div>
                                </td>
                                <td className="p-3"><span className="badge badge-neutral text-[10px]">OB</span></td>
                                <td className="p-3 text-right font-bold font-mono">
                                  {ob > 0 ? (
                                    <span className="text-emerald-600 dark:text-emerald-400">{formatCurrency(ob)}</span>
                                  ) : (
                                    <span className="text-slate-300 dark:text-slate-700">—</span>
                                  )}
                                </td>
                                <td className="p-3 text-right font-bold font-mono">
                                  {ob < 0 ? (
                                    <span className="text-rose-600 dark:text-rose-400">{formatCurrency(Math.abs(ob))}</span>
                                  ) : (
                                    <span className="text-slate-300 dark:text-slate-700">—</span>
                                  )}
                                </td>
                                <td className="p-3 text-right font-extrabold font-mono">
                                  <span className={isDr ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                                    {formatCurrency(Math.abs(ob))} {isDr ? 'Dr' : 'Cr'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })()}
                          {personStatement.transactions.map((tx: any) => {
                            const debit = toNum(tx.debit);
                            const credit = toNum(tx.credit);
                            const bal = toNum(tx.running_balance);
                            const isDr = bal >= 0;
                            return (
                              <tr key={tx.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors">
                                <td className="p-3 text-slate-500 whitespace-nowrap font-medium">
                                  {formatDateDMY(tx.transaction_date)}
                                </td>
                                <td className="p-3">
                                  <div className="font-bold text-slate-900 dark:text-slate-100 max-w-[240px] truncate">
                                    {tx.description || tx.transaction_type.replace(/_/g, ' ').toLowerCase()}
                                  </div>
                                  {tx.account_name && (
                                    <div className="text-[10px] text-slate-400 mt-0.5">via {tx.account_name}</div>
                                  )}
                                </td>
                                <td className="p-3">
                                  <span className={`badge text-[10px] ${
                                    tx.transaction_type === 'LEND' ? 'badge-warning' :
                                    tx.transaction_type === 'BORROW' ? 'badge-brand' :
                                    tx.transaction_type === 'LEND_REPAYMENT' ? 'badge-success' :
                                    tx.transaction_type === 'BORROW_REPAYMENT' ? 'badge-danger' :
                                    'badge-neutral'
                                  }`}>
                                    {tx.transaction_type.replace(/_/g, ' ')}
                                  </span>
                                </td>
                                <td className="p-3 text-right font-bold font-mono">
                                  {debit > 0 ? (
                                    <span className="text-emerald-600 dark:text-emerald-400">{formatCurrency(debit)}</span>
                                  ) : (
                                    <span className="text-slate-300 dark:text-slate-700">—</span>
                                  )}
                                </td>
                                <td className="p-3 text-right font-bold font-mono">
                                  {credit > 0 ? (
                                    <span className="text-rose-600 dark:text-rose-400">{formatCurrency(credit)}</span>
                                  ) : (
                                    <span className="text-slate-300 dark:text-slate-700">—</span>
                                  )}
                                </td>
                                <td className="p-3 text-right font-extrabold font-mono">
                                  {bal === 0 ? (
                                    <span className="text-slate-400">Settled</span>
                                  ) : (
                                    <>
                                      <span className={isDr ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                                        {formatCurrency(Math.abs(bal))}
                                      </span>
                                      <span className={`text-[10px] ml-1 ${isDr ? 'text-emerald-500' : 'text-rose-500'}`}>
                                        {isDr ? 'they owe' : 'you owe'}
                                      </span>
                                    </>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-t-2 border-slate-200 dark:border-slate-700">
                            <td className="p-3" colSpan={3}>
                              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Totals</span>
                            </td>
                            <td className="p-3 text-right font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(personStatement.transactions.reduce((s: number, t: any) => s + toNum(t.debit), 0))}
                            </td>
                            <td className="p-3 text-right font-extrabold font-mono text-rose-600 dark:text-rose-400">
                              {formatCurrency(personStatement.transactions.reduce((s: number, t: any) => s + toNum(t.credit), 0))}
                            </td>
                            <td className="p-3 text-right">
                              {(() => {
                                const theyOweYou = toNum(personStatement.balance?.amount_they_owe_you);
                                const youOweThem = toNum(personStatement.balance?.amount_you_owe_them);
                                if (theyOweYou > 0) {
                                  return (
                                    <span className="font-extrabold font-mono text-sm text-emerald-600 dark:text-emerald-400">
                                      {formatCurrency(theyOweYou)} they owe
                                    </span>
                                  );
                                } else if (youOweThem > 0) {
                                  return (
                                    <span className="font-extrabold font-mono text-sm text-rose-600 dark:text-rose-400">
                                      {formatCurrency(youOweThem)} you owe
                                    </span>
                                  );
                                } else {
                                  return <span className="font-extrabold font-mono text-sm text-slate-500">All Settled</span>;
                                }
                              })()}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                {/* Loans with this person */}
                {personStatement.loans && personStatement.loans.length > 0 && (
                  <div className="card p-0 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 dark:border-slate-800">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Loan Agreements with {personStatement.person?.name}
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[520px] text-left border-collapse">
                        <thead>
                          <tr className="text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-900/40 border-b border-slate-100 dark:border-slate-800">
                            <th className="p-3">Direction</th>
                            <th className="p-3">Principal</th>
                            <th className="p-3">Interest</th>
                            <th className="p-3">Repaid</th>
                            <th className="p-3">Remaining</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Start Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                          {personStatement.loans.map((loan: any) => (
                            <tr key={loan.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors">
                              <td className="p-3">
                                <span className={`badge text-[10px] ${loan.direction === 'LENT' ? 'badge-warning' : 'badge-brand'}`}>
                                  {loan.direction === 'LENT' ? 'Lent' : 'Borrowed'}
                                </span>
                              </td>
                              <td className="p-3 font-bold text-slate-900 dark:text-slate-100">{formatCurrency(toNum(loan.principal_amount))}</td>
                              <td className="p-3 text-slate-500">{formatCurrency(toNum(loan.interest_amount))}</td>
                              <td className="p-3 font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(toNum(loan.total_repaid))}</td>
                              <td className="p-3 font-bold text-amber-600 dark:text-amber-400">{formatCurrency(toNum(loan.remaining_amount))}</td>
                              <td className="p-3">
                                <span className={`badge text-[10px] ${
                                  loan.status === 'ACTIVE' ? 'badge-warning' :
                                  loan.status === 'PAID' ? 'badge-success' :
                                  loan.status === 'OVERDUE' ? 'badge-danger' :
                                  'badge-neutral'
                                }`}>
                                  {loan.status}
                                </span>
                              </td>
                              <td className="p-3 text-slate-500">{formatDateDMY(loan.start_date)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}

      {/* ─── LOAN PORTFOLIO ─── */}
      {activeTab === 'loan' && (
        <div className="space-y-5">
          {loanLoading ? (
            <LoadingSpinner message="Calculating loan portfolio..." />
          ) : loanError ? (
            <QueryError title="Failed to load loan report" onRetry={() => refetchLoan()} />
          ) : (
            loanReport && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="stat-card">
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-8 h-8 rounded-xl bg-brand-100/60 dark:bg-brand-950/40 flex items-center justify-center flex-shrink-0">
                      <Clock size={16} className="text-brand-600 dark:text-brand-400" />
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Loans</span>
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{loanReport.summary?.active_count || 0}</p>
                  <span className="text-[10px] text-slate-400 mt-1">Ongoing agreements</span>
                </div>

                <div className="stat-card">
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-8 h-8 rounded-xl bg-amber-100/60 dark:bg-amber-950/40 flex items-center justify-center flex-shrink-0">
                      <Wallet size={16} className="text-amber-600 dark:text-amber-400" />
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Principal</span>
                  </div>
                  <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">{formatCurrency(loanReport.summary?.total_active_principal || 0)}</p>
                  <span className="text-[10px] text-slate-400 mt-1">Outstanding principal</span>
                </div>

                <div className="stat-card">
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-100/60 dark:bg-emerald-950/40 flex items-center justify-center flex-shrink-0">
                      <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Repaid</span>
                  </div>
                  <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{formatCurrency(loanReport.summary?.total_active_repaid || 0)}</p>
                  <span className="text-[10px] text-slate-400 mt-1">Repayments collected/made</span>
                </div>

                <div className="stat-card">
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-8 h-8 rounded-xl bg-rose-100/60 dark:bg-rose-950/40 flex items-center justify-center flex-shrink-0">
                      <AlertTriangle size={16} className="text-rose-600 dark:text-rose-400" />
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Overdue</span>
                  </div>
                  <p className="text-2xl font-extrabold text-rose-600 dark:text-rose-400">{loanReport.summary?.overdue_count || 0}</p>
                  <span className="text-[10px] text-slate-400 mt-1">Agreements past due date</span>
                </div>
              </div>
            )
          )}
        </div>
      )}
      </div>

      {/* #14: Print Preview Modal */}
      <PrintPreviewModal
        isOpen={showPrintPreview}
        onClose={() => setShowPrintPreview(false)}
        reportTitle={tabs.find((t) => t.key === activeTab)?.label || 'Financial Report'}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateFromChange={(val) => setDateFrom(val)}
        onDateToChange={(val) => setDateTo(val)}
        showDateControls={['income', 'expense', 'comparison', 'person', 'account'].includes(activeTab)}
      >
        {activeTab === 'position' && position && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <p className="text-slate-500 font-medium">Liquid Cash</p>
                <p className="text-base font-bold text-slate-900 font-mono mt-0.5">{formatCurrency(position.totalCash)}</p>
              </div>
              <div>
                <p className="text-emerald-700 font-medium">Receivables</p>
                <p className="text-base font-bold text-emerald-700 font-mono mt-0.5">+{formatCurrency(position.totalReceivable)}</p>
              </div>
              <div>
                <p className="text-rose-700 font-medium">Payables</p>
                <p className="text-base font-bold text-rose-700 font-mono mt-0.5">-{formatCurrency(position.totalPayable)}</p>
              </div>
              <div>
                <p className="text-brand-700 font-medium">Net Position</p>
                <p className="text-base font-bold text-brand-700 font-mono mt-0.5">{formatCurrency(position.netPosition)}</p>
              </div>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Account Balances</h4>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2">Account Name</th>
                    <th className="py-2">Type</th>
                    <th className="py-2 text-right">Current Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accounts?.map((acc: Account) => (
                    <tr key={acc.account_id}>
                      <td className="py-2 font-medium text-slate-900">{acc.account_name}</td>
                      <td className="py-2 text-slate-500 capitalize">{acc.account_type.toLowerCase()}</td>
                      <td className="py-2 text-right font-mono font-bold text-slate-900">{formatCurrency(acc.current_balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'income' && incomeReport && (
          <div className="space-y-6">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
              <div>
                <p className="text-xs text-emerald-700 font-medium">Total Income In Period</p>
                <p className="text-2xl font-black text-emerald-700 font-mono mt-0.5">{formatCurrency(toNum(incomeReport.total))}</p>
              </div>
              <span className="text-xs text-emerald-700 font-semibold bg-emerald-100/80 px-2.5 py-1 rounded-md">
                {incomeReport.categories?.length || 0} Categories
              </span>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Category Breakdown</h4>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2">Category</th>
                    <th className="py-2 text-right">Amount</th>
                    <th className="py-2 text-right">Percentage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {incomeReport.categories?.map((cat: any) => (
                    <tr key={cat.category_id || cat.name}>
                      <td className="py-2 font-medium text-slate-900">{cat.name}</td>
                      <td className="py-2 text-right font-mono font-bold text-slate-900">{formatCurrency(toNum(cat.total))}</td>
                      <td className="py-2 text-right text-slate-500">{cat.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'expense' && expenseReport && (
          <div className="space-y-6">
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex justify-between items-center">
              <div>
                <p className="text-xs text-rose-700 font-medium">Total Expenses In Period</p>
                <p className="text-2xl font-black text-rose-700 font-mono mt-0.5">{formatCurrency(toNum(expenseReport.total))}</p>
              </div>
              <span className="text-xs text-rose-700 font-semibold bg-rose-100/80 px-2.5 py-1 rounded-md">
                {expenseReport.categories?.length || 0} Categories
              </span>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Category Breakdown</h4>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2">Category</th>
                    <th className="py-2 text-right">Amount</th>
                    <th className="py-2 text-right">Percentage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenseReport.categories?.map((cat: any) => (
                    <tr key={cat.category_id || cat.name}>
                      <td className="py-2 font-medium text-slate-900">{cat.name}</td>
                      <td className="py-2 text-right font-mono font-bold text-slate-900">{formatCurrency(toNum(cat.total))}</td>
                      <td className="py-2 text-right text-slate-500">{cat.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'comparison' && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <p className="text-emerald-700 font-medium">Total Inflows</p>
                <p className="text-base font-bold text-emerald-700 font-mono mt-0.5">{formatCurrency(toNum(compIncome?.total))}</p>
              </div>
              <div>
                <p className="text-rose-700 font-medium">Total Outflows</p>
                <p className="text-base font-bold text-rose-700 font-mono mt-0.5">{formatCurrency(toNum(compExpense?.total))}</p>
              </div>
              <div>
                <p className="text-slate-700 font-medium">Net Savings</p>
                <p className="text-base font-bold text-brand-700 font-mono mt-0.5">
                  {formatCurrency(toNum(compIncome?.total) - toNum(compExpense?.total))}
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'account' && (
          <div>
            {!selectedAccountId || !accountStatement ? (
              <p className="text-xs text-slate-500 italic py-6 text-center">
                Select an account from the filters above to generate its official statement preview.
              </p>
            ) : (
              <div className="space-y-6">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs">
                  <div>
                    <p className="text-slate-500">Account Name</p>
                    <p className="text-base font-bold text-slate-900 mt-0.5">{accountStatement.account?.account_name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-500">Ending Balance</p>
                    <p className="text-base font-bold text-brand-600 font-mono mt-0.5">
                      {formatCurrency(toNum(accountStatement.account?.current_balance))}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'person' && (
          <div>
            {!selectedPersonId || !personStatement ? (
              <p className="text-xs text-slate-500 italic py-6 text-center">
                Select a contact from the filters above to generate their personal ledger statement preview.
              </p>
            ) : (
              <div className="space-y-6">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs">
                  <div>
                    <p className="text-slate-500">Counterparty Name</p>
                    <p className="text-base font-bold text-slate-900 mt-0.5">{personStatement.person?.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-500">Net Position</p>
                    <p className="text-base font-bold text-brand-600 font-mono mt-0.5">
                      {formatCurrency(toNum(personStatement.summary?.net_position))}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'loan' && loanReport && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <p className="text-emerald-700 font-medium">Total Lent Out</p>
                <p className="text-base font-bold text-emerald-700 font-mono mt-0.5">{formatCurrency(loanReport.summary?.total_lent || 0)}</p>
              </div>
              <div>
                <p className="text-rose-700 font-medium">Total Borrowed</p>
                <p className="text-base font-bold text-rose-700 font-mono mt-0.5">{formatCurrency(loanReport.summary?.total_borrowed || 0)}</p>
              </div>
              <div>
                <p className="text-amber-700 font-medium">Overdue Agreements</p>
                <p className="text-base font-bold text-amber-700 font-mono mt-0.5">{loanReport.summary?.overdue_count || 0}</p>
              </div>
            </div>
          </div>
        )}
      </PrintPreviewModal>
    </div>
  );
}
