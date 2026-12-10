import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { loansApi, peopleApi, accountsApi } from '../api/client';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import QueryError from '../components/QueryError';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import VoucherModal, { VoucherReportData } from '../components/VoucherModal';
import LoanDetailsModal from '../components/loans/LoanDetailsModal';
import LoanCreateModal from '../components/loans/LoanCreateModal';
import LoanRepayModal from '../components/loans/LoanRepayModal';
import LoanAddFundsModal from '../components/loans/LoanAddFundsModal';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import toast from 'react-hot-toast';
import {
  Plus,
  AlertTriangle,
  CheckCircle2,
  Wrench,
  FileText,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  Zap,
  PenLine,
  CircleDollarSign,
  Clock,
  Search,
  SlidersHorizontal,
  Wallet,
  Scale,
  Percent,
  Eye,
  X,
  CreditCard,
} from 'lucide-react';
import type { Loan, Person, Account } from '../types';
import { formatDateDMY } from '../utils/format';

const toNum = (v: any): number => (typeof v === 'number' ? v : parseFloat(v) || 0);

const formatCurrency = (amount: number) =>
  `৳${amount.toLocaleString('en-BD', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

function getInitials(name: string | null | undefined): string {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getDueDateStatus(dueDateStr: string | null | undefined): { label: string; isOverdue: boolean; isSoon: boolean } | null {
  if (!dueDateStr) return null;
  const target = new Date(dueDateStr);
  if (isNaN(target.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);

  const diffTime = target.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const days = Math.abs(diffDays);
    return {
      label: `${days}d overdue`,
      isOverdue: true,
      isSoon: false,
    };
  } else if (diffDays === 0) {
    return {
      label: 'Due today',
      isOverdue: false,
      isSoon: true,
    };
  } else if (diffDays <= 7) {
    return {
      label: `Due in ${diffDays}d`,
      isOverdue: false,
      isSoon: true,
    };
  } else {
    return {
      label: `Due in ${diffDays}d`,
      isOverdue: false,
      isSoon: false,
    };
  }
}

type LoanTab = 'active' | 'lent' | 'borrowed' | 'overdue' | 'settled';

export default function LoansPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  // Filters & State
  const [activeTab, setActiveTab] = useState<LoanTab>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'remaining' | 'due_date' | 'start_date' | 'progress'>('remaining');

  // Modals state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showRepayForm, setShowRepayForm] = useState(false);
  const [showAddFundsForm, setShowAddFundsForm] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
  const [detailsLoan, setDetailsLoan] = useState<Loan | null>(null);
  const [deletingLoanId, setDeletingLoanId] = useState<string | null>(null);
  const [voucherReportData, setVoucherReportData] = useState<VoucherReportData | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  // Fix orphaned loans
  const [showFixForm, setShowFixForm] = useState(false);
  const [fixAccountId, setFixAccountId] = useState('');

  // Data fetching — staleTime avoids refetches when navigating back to this page
  const { data: loans, isLoading, isError: loansError, refetch: refetchLoans } = useQuery({
    queryKey: ['loans'],
    queryFn: () => loansApi.list().then((r) => r.data.data),
    staleTime: 120_000, // 2 min — loan data is relatively stable
  });

  const { data: people } = useQuery({
    queryKey: ['people'],
    queryFn: () => peopleApi.list().then((r) => r.data.data),
    staleTime: 120_000,
  });

  const { data: accounts } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => accountsApi.list().then((r) => r.data.data),
    staleTime: 120_000,
  });

  const { data: orphanedData, refetch: refetchOrphaned } = useQuery({
    queryKey: ['loans', 'orphaned'],
    queryFn: () => loansApi.orphaned().then((r) => r.data.data),
    staleTime: 120_000,
  });

  // Mutations
  const fixOrphanedMutation = useMutation({
    mutationFn: (data: { account_id: string }) => loansApi.fixOrphaned(data),
    onSuccess: (response) => {
      const fixedCount = response.data.data.fixed_count;
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      refetchOrphaned();
      toast.success(`Fixed ${fixedCount} loan(s) — missing transactions created!`);
      setShowFixForm(false);
      setFixAccountId('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => loansApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Loan agreement deleted successfully!');
      setDeletingLoanId(null);
      if (detailsLoan) setDetailsLoan(null);
    },
  });

  const handleOpenVoucher = (loan: Loan) => {
    setVoucherReportData({
      id: loan.id,
      transaction_type: loan.direction === 'LENT' ? 'LEND' : 'BORROW',
      transaction_date: loan.start_date,
      amount: loan.principal_amount,
      description:
        loan.description ||
        (loan.direction === 'LENT'
          ? `Loan lent to ${loan.person_name || 'Unknown'}`
          : `Loan borrowed from ${loan.person_name || 'Unknown'}`),
      reference: null,
      account_name: null,
      person_name: loan.person_name,
      category_name: `Loan (${loan.status})`,
      user_name: user?.full_name,
      user_email: user?.email,
    });
    setIsVoucherModalOpen(true);
  };

  const openAddFunds = (loan: Loan) => {
    setSelectedLoan(loan);
    setShowAddFundsForm(true);
  };

  const openRepay = (loan: Loan) => {
    setSelectedLoan(loan);
    setShowRepayForm(true);
  };

  // Executive Metrics Calculations
  const metrics = useMemo(() => {
    if (!loans) {
      return {
        totalLentPrincipal: 0,
        totalLentRepaid: 0,
        outstandingLent: 0,
        lentRecoveryRate: 0,
        totalBorrowedPrincipal: 0,
        totalBorrowedRepaid: 0,
        outstandingBorrowed: 0,
        borrowedPayRate: 0,
        netPosition: 0,
        activeCount: 0,
        overdueCount: 0,
        settledCount: 0,
      };
    }

    const lentList = loans.filter((l: Loan) => l.direction === 'LENT');
    const borrowedList = loans.filter((l: Loan) => l.direction === 'BORROWED');

    const totalLentPrincipal = lentList.reduce(
      (s: number, l: Loan) => s + toNum(l.principal_amount) + toNum(l.interest_amount),
      0
    );
    const totalLentRepaid = lentList.reduce((s: number, l: Loan) => s + toNum(l.total_repaid), 0);
    const outstandingLent = lentList
      .filter((l: Loan) => l.status !== 'PAID')
      .reduce((s: number, l: Loan) => s + toNum(l.remaining_amount), 0);
    const lentRecoveryRate = totalLentPrincipal > 0 ? (totalLentRepaid / totalLentPrincipal) * 100 : 0;

    const totalBorrowedPrincipal = borrowedList.reduce(
      (s: number, l: Loan) => s + toNum(l.principal_amount) + toNum(l.interest_amount),
      0
    );
    const totalBorrowedRepaid = borrowedList.reduce((s: number, l: Loan) => s + toNum(l.total_repaid), 0);
    const outstandingBorrowed = borrowedList
      .filter((l: Loan) => l.status !== 'PAID')
      .reduce((s: number, l: Loan) => s + toNum(l.remaining_amount), 0);
    const borrowedPayRate =
      totalBorrowedPrincipal > 0 ? (totalBorrowedRepaid / totalBorrowedPrincipal) * 100 : 0;

    const netPosition = outstandingLent - outstandingBorrowed;
    const activeCount = loans.filter((l: Loan) => l.status === 'ACTIVE' || l.status === 'OVERDUE').length;
    const overdueCount = loans.filter(
      (l: Loan) =>
        l.status === 'OVERDUE' ||
        (l.status === 'ACTIVE' && l.due_date && new Date(l.due_date).getTime() < new Date().setHours(0, 0, 0, 0))
    ).length;
    const settledCount = loans.filter((l: Loan) => l.status === 'PAID').length;

    return {
      totalLentPrincipal,
      totalLentRepaid,
      outstandingLent,
      lentRecoveryRate,
      totalBorrowedPrincipal,
      totalBorrowedRepaid,
      outstandingBorrowed,
      borrowedPayRate,
      netPosition,
      activeCount,
      overdueCount,
      settledCount,
    };
  }, [loans]);

  // Tab Filtering & Sorting
  const filteredLoans = useMemo(() => {
    if (!loans) return [];

    let list = loans.filter((l: Loan) => {
      // Tab filter
      if (activeTab === 'active') {
        if (l.status === 'PAID') return false;
      } else if (activeTab === 'lent') {
        if (l.direction !== 'LENT' || l.status === 'PAID') return false;
      } else if (activeTab === 'borrowed') {
        if (l.direction !== 'BORROWED' || l.status === 'PAID') return false;
      } else if (activeTab === 'overdue') {
        const isOverdue =
          l.status === 'OVERDUE' ||
          (l.status === 'ACTIVE' && l.due_date && new Date(l.due_date).getTime() < new Date().setHours(0, 0, 0, 0));
        if (!isOverdue || l.status === 'PAID') return false;
      } else if (activeTab === 'settled') {
        if (l.status !== 'PAID') return false;
      }

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = (l.person_name || '').toLowerCase();
        const desc = (l.description || '').toLowerCase();
        const amt = String(l.principal_amount);
        const rem = String(l.remaining_amount);
        if (!name.includes(q) && !desc.includes(q) && !amt.includes(q) && !rem.includes(q)) {
          return false;
        }
      }

      return true;
    });

    // Sorting
    list = [...list].sort((a: Loan, b: Loan) => {
      if (sortBy === 'remaining') {
        return toNum(b.remaining_amount) - toNum(a.remaining_amount);
      }
      if (sortBy === 'due_date') {
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
      }
      if (sortBy === 'start_date') {
        return new Date(b.start_date).getTime() - new Date(a.start_date).getTime();
      }
      if (sortBy === 'progress') {
        const aTot = toNum(a.principal_amount) + toNum(a.interest_amount);
        const bTot = toNum(b.principal_amount) + toNum(b.interest_amount);
        const aProg = aTot > 0 ? toNum(a.total_repaid) / aTot : 0;
        const bProg = bTot > 0 ? toNum(b.total_repaid) / bTot : 0;
        return bProg - aProg;
      }
      return 0;
    });

    return list;
  }, [loans, activeTab, searchQuery, sortBy]);

  if (isLoading) return <LoadingSpinner message="Loading loan portfolio & amortization schedules..." />;
  if (loansError) return <QueryError title="Failed to load loans" onRetry={() => refetchLoans()} />;

  return (
    <div className="space-y-6">
      {/* ─── Header & Actions ─── */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight truncate">
            <span className="sm:hidden">Loans &amp; Debts</span>
            <span className="hidden sm:inline">Loan Portfolio &amp; Debt Tracking</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
            Track money lent out, borrowed liabilities, running balances, and repayment schedules.
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate sm:hidden">
            Track receivables, debts &amp; repayments
          </p>
        </div>

        <button
          onClick={() => setShowCreateForm(true)}
          className="btn-primary text-xs font-semibold px-3 sm:px-4 py-2 sm:py-2.5 shadow-md shadow-brand-500/20 flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
        >
          <Plus size={15} />
          <span className="sm:hidden">New Loan</span>
          <span className="hidden sm:inline">New Loan Agreement</span>
        </button>
      </div>

      {/* ─── Executive KPI Stat Cards (2x2 on Mobile, 4 Cols on Desktop) ─── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* Total Receivables (Lent Out) */}
        <div className="stat-card p-3 sm:p-5 relative overflow-hidden group flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-emerald-100/70 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold flex-shrink-0">
                  <ArrowUpRight size={15} className="sm:hidden" />
                  <ArrowUpRight size={18} className="hidden sm:block" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider block truncate">
                    <span className="sm:hidden">Money Lent</span>
                    <span className="hidden sm:inline">Money Lent (Receivables)</span>
                  </span>
                  <span className="text-[10px] sm:text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 block truncate">
                    {metrics.lentRecoveryRate.toFixed(0)}% recovered
                  </span>
                </div>
              </div>
            </div>
            <p className="text-base sm:text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400 tracking-tight truncate">
              {formatCurrency(metrics.outstandingLent)}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 sm:mt-2 pt-1.5 sm:pt-2 border-t border-slate-100 dark:border-slate-800/80 gap-0.5 sm:gap-1">
            <span className="truncate">Given: {formatCurrency(metrics.totalLentPrincipal)}</span>
            <span className="truncate text-emerald-600 dark:text-emerald-400 font-medium">Repaid: {formatCurrency(metrics.totalLentRepaid)}</span>
          </div>
        </div>

        {/* Total Payables (Borrowed In) */}
        <div className="stat-card p-3 sm:p-5 relative overflow-hidden group flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-rose-100/70 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold flex-shrink-0">
                  <ArrowDownRight size={15} className="sm:hidden" />
                  <ArrowDownRight size={18} className="hidden sm:block" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider block truncate">
                    <span className="sm:hidden">Borrowed</span>
                    <span className="hidden sm:inline">Money Borrowed (Payables)</span>
                  </span>
                  <span className="text-[10px] sm:text-[10px] font-semibold text-rose-600 dark:text-rose-400 block truncate">
                    {metrics.borrowedPayRate.toFixed(0)}% settled
                  </span>
                </div>
              </div>
            </div>
            <p className="text-base sm:text-2xl font-extrabold font-mono text-rose-600 dark:text-rose-400 tracking-tight truncate">
              {formatCurrency(metrics.outstandingBorrowed)}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 sm:mt-2 pt-1.5 sm:pt-2 border-t border-slate-100 dark:border-slate-800/80 gap-0.5 sm:gap-1">
            <span className="truncate">Taken: {formatCurrency(metrics.totalBorrowedPrincipal)}</span>
            <span className="truncate text-rose-600 dark:text-rose-400 font-medium">Repaid: {formatCurrency(metrics.totalBorrowedRepaid)}</span>
          </div>
        </div>

        {/* Net Credit Position */}
        <div className="stat-card p-3 sm:p-5 relative overflow-hidden group flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div
                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center font-bold flex-shrink-0 ${
                    metrics.netPosition >= 0
                      ? 'bg-brand-100/70 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400'
                      : 'bg-amber-100/70 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <Scale size={15} className="sm:hidden" />
                  <Scale size={18} className="hidden sm:block" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider block truncate">
                    <span className="sm:hidden">Net Position</span>
                    <span className="hidden sm:inline">Net Lending Position</span>
                  </span>
                  <span
                    className={`text-[10px] sm:text-[10px] font-semibold block truncate ${
                      metrics.netPosition >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {metrics.netPosition >= 0 ? 'Surplus (Creditor)' : 'Deficit (Debtor)'}
                  </span>
                </div>
              </div>
            </div>
            <p
              className={`text-base sm:text-2xl font-extrabold font-mono tracking-tight truncate ${
                metrics.netPosition >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {metrics.netPosition >= 0 ? '+' : ''}
              {formatCurrency(metrics.netPosition)}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 sm:mt-2 pt-1.5 sm:pt-2 border-t border-slate-100 dark:border-slate-800/80 gap-0.5 sm:gap-1">
            <span className="truncate">Lent − Borrowed</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
              {metrics.netPosition >= 0 ? 'Net Creditor' : 'Net Debtor'}
            </span>
          </div>
        </div>

        {/* Portfolio Status & Health */}
        <div className="stat-card p-3 sm:p-5 relative overflow-hidden group flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div
                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center font-bold flex-shrink-0 ${
                    metrics.overdueCount > 0
                      ? 'bg-rose-100/80 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 animate-pulse'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {metrics.overdueCount > 0 ? (
                    <>
                      <AlertTriangle size={15} className="sm:hidden" />
                      <AlertTriangle size={18} className="hidden sm:block" />
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} className="sm:hidden" />
                      <CheckCircle2 size={18} className="hidden sm:block" />
                    </>
                  )}
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider block truncate">
                    Portfolio Health
                  </span>
                  <span className="text-[10px] sm:text-[10px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
                    {metrics.activeCount} Ongoing · {metrics.settledCount} Paid
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-baseline gap-1.5 sm:gap-2">
              <p className="text-base sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                {metrics.activeCount}
              </p>
              <span className="text-[11px] sm:text-xs text-slate-400 font-medium">active</span>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-[10px] sm:text-[11px] mt-1.5 sm:mt-2 pt-1.5 sm:pt-2 border-t border-slate-100 dark:border-slate-800/80 gap-0.5 sm:gap-1">
            {metrics.overdueCount > 0 ? (
              <span className="font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1 truncate">
                <AlertTriangle size={11} /> {metrics.overdueCount} Overdue
              </span>
            ) : (
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 truncate">
                <CheckCircle2 size={11} /> On schedule
              </span>
            )}
            <span className="text-slate-400 font-mono text-[10px] truncate">{metrics.settledCount} paid</span>
          </div>
        </div>
      </div>

      {/* ─── Legacy Loan Synchronization Notice ─── */}
      {orphanedData && orphanedData.count > 0 && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 shadow-sm animate-in fade-in">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center flex-shrink-0">
              <Wrench size={16} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                {orphanedData.count} Legacy Loan Agreement(s) Require Ledger Sync
              </h3>
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-1 leading-relaxed">
                These loans were recorded prior to automatic cash flow synchronizing. Map them to a funding account so
                they accurately reflect in your ledger and account balances.
              </p>
              <button
                onClick={() => {
                  setFixAccountId('');
                  setShowFixForm(true);
                }}
                className="mt-3 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Wrench size={13} />
                <span>Sync {orphanedData.count} Loan Record(s)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Interactive Tab Bar, Search, and Sort Controls ─── */}
      <div className="card p-2.5 sm:p-3.5 space-y-2.5 sm:space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
          {/* Tab Navigation Pills (Horizontal scroll on mobile, wrap on sm+) */}
          <div className="flex items-center gap-1 sm:gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 overflow-x-auto no-scrollbar scrollbar-none sm:flex-wrap">
            <button
              onClick={() => setActiveTab('active')}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
                activeTab === 'active'
                  ? 'bg-white dark:bg-slate-800 text-brand-600 dark:text-brand-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <span>All Active</span>
              <span className="text-[10px] font-extrabold px-1.5 py-px rounded-full bg-slate-200 dark:bg-slate-700">
                {metrics.activeCount}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('lent')}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
                activeTab === 'lent'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400'
              }`}
            >
              <ArrowUpRight size={13} className="text-emerald-500" />
              <span><span className="sm:hidden">Lent</span><span className="hidden sm:inline">Money Lent</span></span>
            </button>

            <button
              onClick={() => setActiveTab('borrowed')}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
                activeTab === 'borrowed'
                  ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
              }`}
            >
              <ArrowDownRight size={13} className="text-rose-500" />
              <span><span className="sm:hidden">Borrowed</span><span className="hidden sm:inline">Money Borrowed</span></span>
            </button>

            <button
              onClick={() => setActiveTab('overdue')}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
                activeTab === 'overdue'
                  ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
              }`}
            >
              <AlertTriangle size={13} className={metrics.overdueCount > 0 ? 'text-rose-500' : 'text-slate-400'} />
              <span>Overdue</span>
              {metrics.overdueCount > 0 && (
                <span className="text-[10px] font-extrabold px-1.5 py-px rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300">
                  {metrics.overdueCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('settled')}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
                activeTab === 'settled'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <CheckCircle2 size={13} className="text-emerald-500" />
              <span><span className="sm:hidden">Settled</span><span className="hidden sm:inline">Settled / Paid</span></span>
              <span className="text-[10px] font-extrabold px-1.5 py-px rounded-full bg-slate-200 dark:bg-slate-700">
                {metrics.settledCount}
              </span>
            </button>
          </div>

          {/* Search Bar & Sorting (Inline & tidy on mobile) */}
          <div className="flex items-center gap-2 w-full min-w-0 lg:w-auto">
            <div className="relative flex-1 min-w-0 lg:w-64 lg:flex-none">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                inputMode="search"
                placeholder="Search loans…"
                aria-label="Search by contact, note, or amount"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input h-10 pl-9 pr-9 py-0 text-sm w-full [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 icon-btn w-7 h-7"
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="relative flex items-center flex-shrink-0">
              <SlidersHorizontal
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Sort loans"
                className="input h-10 py-0 pl-8 pr-8 text-sm font-semibold w-[8.5rem] sm:w-auto"
              >
                <option value="remaining">Balance</option>
                <option value="due_date">Due Date</option>
                <option value="start_date">Newest</option>
                <option value="progress">Progress %</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Compact, Optimized Active Loans Grid ─── */}
      {activeTab !== 'settled' && (
        <div className="space-y-4">
          {filteredLoans.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredLoans.map((loan: Loan) => {
                const principal = toNum(loan.principal_amount);
                const interest = toNum(loan.interest_amount);
                const repaid = toNum(loan.total_repaid);
                const remaining = toNum(loan.remaining_amount);
                const totalDue = principal + interest;
                const progress = totalDue > 0 ? (repaid / totalDue) * 100 : 0;
                const isLent = loan.direction === 'LENT';
                const dueStatus = getDueDateStatus(loan.due_date);
                const isOverdue = loan.status === 'OVERDUE' || (dueStatus?.isOverdue ?? false);

                return (
                  <div
                    key={loan.id}
                    className={`card p-4 hover:shadow-md transition-all flex flex-col justify-between border ${
                      isOverdue
                        ? 'border-rose-300/90 dark:border-rose-900/60 shadow-sm shadow-rose-500/5 bg-rose-50/20 dark:bg-rose-950/10'
                        : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Compact Header: Avatar + Contact Name + Direction Badge */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shadow-sm flex-shrink-0 ${
                              isLent
                                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900/40'
                                : 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-900/40'
                            }`}
                          >
                            {getInitials(loan.person_name)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">
                              {loan.person_name || 'Unnamed Contact'}
                            </h3>
                            <div className="flex items-center gap-1 mt-0.5">
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-px rounded flex items-center gap-0.5 ${
                                  isLent
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300'
                                }`}
                              >
                                {isLent ? 'Lent' : 'Borrowed'}
                              </span>

                              {isOverdue && (
                                <span className="text-[10px] font-bold uppercase px-1 py-px rounded bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300 flex items-center gap-0.5">
                                  <AlertTriangle size={8} /> Overdue
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Details popup button (Eye icon) on top corner */}
                        <button
                          onClick={() => setDetailsLoan(loan)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex-shrink-0"
                          title="View Full Loan Details & Timeline"
                        >
                          <Eye size={15} />
                        </button>
                      </div>

                      {/* Hero Remaining Outstanding Balance */}
                      <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800/80">
                        <div className="flex items-baseline justify-between">
                          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                            Remaining
                          </span>
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono">
                            of {formatCurrency(totalDue)}
                          </span>
                        </div>
                        <p
                          className={`text-xl font-extrabold font-mono tracking-tight mt-0.5 ${
                            isLent ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatCurrency(remaining)}
                        </p>

                        {/* Thin Progress Bar */}
                        <div className="mt-2">
                          <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold mb-1">
                            <span>Repaid {formatCurrency(repaid)}</span>
                            <span className="font-mono">{progress.toFixed(0)}%</span>
                          </div>
                          <div className="w-full bg-slate-200/70 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-1.5 rounded-full transition-all duration-500 ${
                                isLent ? 'bg-emerald-500' : 'bg-brand-500'
                              }`}
                              style={{ width: `${Math.min(progress, 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Single-line Metadata: Date / Due / Memo */}
                      <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-1">
                        <span className="flex items-center gap-1 truncate">
                          <Calendar size={11} className="text-slate-400 flex-shrink-0" />
                          {formatDateDMY(loan.start_date)}
                        </span>

                        {dueStatus && (
                          <span
                            className={`font-semibold px-1.5 py-0.5 rounded text-[10px] flex-shrink-0 ${
                              dueStatus.isOverdue
                                ? 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300'
                                : dueStatus.isSoon
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {dueStatus.label}
                          </span>
                        )}
                      </div>

                      {loan.description && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 italic pt-0.5">
                          "{loan.description}"
                        </p>
                      )}
                    </div>

                    {/* Compact Action Toolbar */}
                    <div className="flex items-center gap-1.5 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800/80">
                      <button
                        onClick={() => openRepay(loan)}
                        className="btn-primary flex-1 text-xs py-2 sm:py-1.5 font-bold shadow-sm shadow-brand-500/20 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Wallet size={12} />
                        <span>Pay</span>
                      </button>

                      <button
                        onClick={() => openAddFunds(loan)}
                        className="p-2 sm:p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 border border-emerald-200/60 dark:border-emerald-900/60 transition-colors flex-shrink-0 cursor-pointer"
                        title="Add more funds / capital to this loan"
                      >
                        <CircleDollarSign size={14} />
                      </button>

                      <button
                        onClick={() => handleOpenVoucher(loan)}
                        className="p-2 sm:p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex-shrink-0 cursor-pointer"
                        title="View Statement & Voucher"
                      >
                        <FileText size={14} />
                      </button>

                      <button
                        onClick={() => setDeletingLoanId(loan.id)}
                        className="p-2 sm:p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-rose-200/60 dark:border-rose-900/60 transition-colors flex-shrink-0 cursor-pointer"
                        title="Delete Loan Record"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={searchQuery ? 'No matching loan records' : 'No active loans in this view'}
              description={
                searchQuery
                  ? 'Try adjusting your search query or sorting filters.'
                  : 'Start recording personal lending, borrowings, and credit agreements.'
              }
              action={
                <button
                  onClick={() => setShowCreateForm(true)}
                  className="btn-primary text-xs font-semibold px-4 py-2"
                >
                  <Plus size={15} /> Create Loan Agreement
                </button>
              }
            />
          )}
        </div>
      )}

      {/* ─── Settled / Completed Loans View (Cards on Mobile, Table on Tablet/Desktop) ─── */}
      {activeTab === 'settled' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} className="text-emerald-500" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
              Completed &amp; Settled Agreements ({filteredLoans.length})
            </h2>
          </div>

          {filteredLoans.length > 0 ? (
            <>
              {/* Mobile Card List View (< sm) */}
              <div className="sm:hidden space-y-2.5">
                {filteredLoans.map((loan: Loan) => {
                  const isLent = loan.direction === 'LENT';
                  return (
                    <div key={loan.id} className="card p-3 space-y-2 hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-700 dark:text-slate-300 flex-shrink-0">
                            {getInitials(loan.person_name)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                              {loan.person_name || 'Unknown Contact'}
                            </p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className={`badge text-[10px] ${isLent ? 'badge-success' : 'badge-brand'}`}>
                                {isLent ? 'Lent' : 'Borrowed'}
                              </span>
                              <span className="badge badge-success text-[10px] font-bold">PAID</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(toNum(loan.total_repaid))}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            Principal {formatCurrency(toNum(loan.principal_amount))}
                          </p>
                        </div>
                      </div>

                      {loan.description && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate pl-10">
                          {loan.description}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[10px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <Calendar size={11} className="text-slate-400" />
                          {formatDateDMY(loan.start_date)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setDetailsLoan(loan)}
                            className="px-2 py-1 rounded-lg text-slate-500 hover:text-brand-600 dark:hover:text-brand-400 bg-slate-100 dark:bg-slate-800 flex items-center gap-1 text-[11px] font-medium"
                          >
                            <Eye size={12} />
                            <span>Details</span>
                          </button>
                          <button
                            onClick={() => handleOpenVoucher(loan)}
                            className="px-2 py-1 rounded-lg text-slate-500 hover:text-brand-600 dark:hover:text-brand-400 bg-slate-100 dark:bg-slate-800 flex items-center gap-1 text-[11px] font-medium"
                          >
                            <FileText size={12} />
                            <span>Voucher</span>
                          </button>
                          <button
                            onClick={() => setDeletingLoanId(loan.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                            title="Delete Record"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tablet & Desktop Table View (>= sm) */}
              <div className="hidden sm:block card p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-900/40 border-b border-slate-100 dark:border-slate-800">
                        <th className="p-4">Counterparty</th>
                        <th className="p-4">Direction</th>
                        <th className="p-4 text-right">Settled Principal</th>
                        <th className="p-4 text-right">Total Repaid</th>
                        <th className="p-4">Agreement Date</th>
                        <th className="p-4 text-center">Status</th>
                        <th className="p-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                      {filteredLoans.map((loan: Loan) => {
                        const isLent = loan.direction === 'LENT';
                        return (
                          <tr
                            key={loan.id}
                            className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors"
                          >
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-700 dark:text-slate-300">
                                  {getInitials(loan.person_name)}
                                </div>
                                <div>
                                  <p className="font-bold text-slate-900 dark:text-slate-100">
                                    {loan.person_name || 'Unknown Contact'}
                                  </p>
                                  {loan.description && (
                                    <p className="text-[10px] text-slate-400 truncate max-w-[200px]">
                                      {loan.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="p-4">
                              <span
                                className={`badge text-[10px] ${
                                  isLent ? 'badge-success' : 'badge-brand'
                                }`}
                              >
                                {isLent ? 'Lent (Receivable)' : 'Borrowed (Payable)'}
                              </span>
                            </td>
                            <td className="p-4 text-right font-bold font-mono text-slate-900 dark:text-slate-100">
                              {formatCurrency(toNum(loan.principal_amount))}
                            </td>
                            <td className="p-4 text-right font-bold font-mono text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(toNum(loan.total_repaid))}
                            </td>
                            <td className="p-4 text-slate-500 font-medium whitespace-nowrap">
                              {formatDateDMY(loan.start_date)}
                            </td>
                            <td className="p-4 text-center">
                              <span className="badge badge-success text-[10px] font-bold">PAID</span>
                            </td>
                            <td className="p-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => setDetailsLoan(loan)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                  title="View Loan Statement Details"
                                >
                                  <Eye size={14} />
                                </button>
                                <button
                                  onClick={() => handleOpenVoucher(loan)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                  title="View Voucher Statement"
                                >
                                  <FileText size={14} />
                                </button>
                                <button
                                  onClick={() => setDeletingLoanId(loan.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                  title="Delete Loan Record"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <EmptyState
              title="No settled loans found"
              description="Loans will automatically appear here once all outstanding balance is fully repaid."
            />
          )}
        </div>
      )}

      {/* ─── POPUP MODAL: Full Loan Details & Amortization Statement ─── */}
      <LoanDetailsModal
        isOpen={!!detailsLoan}
        onClose={() => setDetailsLoan(null)}
        loan={detailsLoan}
        onRecordPayment={(loan) => openRepay(loan)}
        onOpenVoucher={(loan) => handleOpenVoucher(loan)}
      />

      {/* ─── Modal: New Loan Agreement ─── */}
      <LoanCreateModal
        isOpen={showCreateForm}
        onClose={() => setShowCreateForm(false)}
        people={people}
        accounts={accounts}
      />

      {/* ─── Modal: Record Repayment ─── */}
      <LoanRepayModal
        isOpen={showRepayForm}
        onClose={() => {
          setShowRepayForm(false);
          setSelectedLoan(null);
        }}
        loan={selectedLoan}
        accounts={accounts}
      />

      {/* ─── Modal: Add More Funds ─── */}
      <LoanAddFundsModal
        isOpen={showAddFundsForm}
        onClose={() => {
          setShowAddFundsForm(false);
          setSelectedLoan(null);
        }}
        loan={selectedLoan}
        accounts={accounts}
      />

      {/* ─── Modal: Fix Orphaned Loans ─── */}
      <Modal
        isOpen={showFixForm}
        onClose={() => {
          setShowFixForm(false);
          setFixAccountId('');
        }}
        title="Synchronize Legacy Loans"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200">
            Select the primary account to link for missing ledger transactions.
          </div>

          <div>
            <label className="label">Funding Account</label>
            <select
              className="input text-xs font-medium"
              value={fixAccountId}
              onChange={(e) => setFixAccountId(e.target.value)}
            >
              <option value="">Select funding account...</option>
              {accounts?.map((a: Account) => (
                <option key={a.account_id} value={a.account_id}>
                  {a.account_name} ({formatCurrency(a.current_balance)})
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              onClick={() => {
                if (!fixAccountId) {
                  toast.error('Please select an account');
                  return;
                }
                fixOrphanedMutation.mutate({ account_id: fixAccountId });
              }}
              className="btn-primary flex-1 text-xs"
              disabled={fixOrphanedMutation.isPending}
            >
              {fixOrphanedMutation.isPending ? 'Syncing...' : 'Sync Loans'}
            </button>
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() => {
                setShowFixForm(false);
                setFixAccountId('');
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>

      {/* ─── Printable Voucher Modal ─── */}
      <VoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        data={voucherReportData}
      />

      {/* ─── Delete Loan Confirmation Modal ─── */}
      <ConfirmModal
        isOpen={!!deletingLoanId}
        onClose={() => {
          setDeletingLoanId(null);
          deleteMutation.reset();
        }}
        onConfirm={() => {
          if (deletingLoanId) {
            deleteMutation.mutate(deletingLoanId);
          }
        }}
        title="Delete Loan Agreement"
        message={
          deleteMutation.isError
            ? (deleteMutation.error as any)?.response?.data?.error?.message ||
              'Cannot delete this loan. It may have existing repayments or linked transactions.'
            : 'Are you sure you want to delete this loan? This will remove all associated transactions and adjust running balances.'
        }
        confirmText="Delete Loan"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
