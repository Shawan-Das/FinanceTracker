import { useState, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { transactionsApi, accountsApi, peopleApi, categoriesApi, loansApi } from '../api/client';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import QueryError from '../components/QueryError';
import Pagination from '../components/Pagination';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import VoucherModal, { VoucherReportData } from '../components/VoucherModal';
import { useAuth } from '../contexts/AuthContext';
import { formatTxType, formatDateDMY } from '../utils/format';
import toast from 'react-hot-toast';
import { Plus, Filter, Trash2, Edit, Download, FileText, Search, X, Check, ArrowLeftRight, Mail } from 'lucide-react';
import type { Transaction, TransactionType, Account, Person, Category, Loan } from '../types';

const toNum = (v: any): number => (typeof v === 'number' ? v : parseFloat(v) || 0);

const formatCurrency = (amount: number) =>
  `৳${amount.toLocaleString('en-BD', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

function toDateStr(d: any): string {
  if (!d) return new Date().toISOString().split('T')[0];
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const date = new Date(d);
  return isNaN(date.getTime()) ? new Date().toISOString().split('T')[0] : date.toISOString().split('T')[0];
}

const TRANSACTION_TYPES: TransactionType[] = [
  'INCOME', 'EXPENSE', 'TRANSFER',
  'LEND', 'LEND_REPAYMENT', 'BORROW', 'BORROW_REPAYMENT',
];

export default function TransactionsPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTxId, setDeletingTxId] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(
    Boolean(searchParams.get('person_id') || searchParams.get('account_id') || searchParams.get('type'))
  );
  const [voucherReportData, setVoucherReportData] = useState<VoucherReportData | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  // Filters (pre-populated from URL query params if present, e.g. from PeoplePage #16)
  const [filters, setFilters] = useState({
    from: searchParams.get('from') || '',
    to: searchParams.get('to') || '',
    account_id: searchParams.get('account_id') || '',
    person_id: searchParams.get('person_id') || '',
    type: searchParams.get('type') || '',
    search: searchParams.get('search') || '',
  });

  // Form state
  const [formType, setFormType] = useState<TransactionType>('INCOME');
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [formAmount, setFormAmount] = useState('');
  const [formAccountId, setFormAccountId] = useState('');
  const [formToAccountId, setFormToAccountId] = useState('');
  const [formPersonId, setFormPersonId] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formReference, setFormReference] = useState('');
  const [formSendReceipt, setFormSendReceipt] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Queries
  const queryParams: Record<string, any> = { page, limit: 30, ...filters };
  Object.keys(queryParams).forEach((key) => {
    if (!queryParams[key]) delete queryParams[key];
  });

  const { data, isLoading, isError: txError, refetch: refetchTx } = useQuery({
    queryKey: ['transactions', queryParams],
    queryFn: () => transactionsApi.list(queryParams).then((r) => ({ data: r.data.data, pagination: r.data.pagination })),
  });

  const { data: accounts } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => accountsApi.list().then((r) => r.data.data),
    staleTime: 120_000,
  });

  const { data: people } = useQuery({
    queryKey: ['people'],
    queryFn: () => peopleApi.list().then((r) => r.data.data),
    staleTime: 120_000,
  });

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list().then((r) => r.data.data),
    staleTime: 120_000,
  });

  const { data: loans } = useQuery({
    queryKey: ['loans'],
    queryFn: () => loansApi.list().then((r) => r.data.data),
    staleTime: 120_000,
  });

  const [formLoanId, setFormLoanId] = useState('');

  const createMutation = useMutation({
    mutationFn: (data: any) => transactionsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['people'] });
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      toast.success('Transaction record added!');
      resetForm();
      setShowForm(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => transactionsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['people'] });
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      toast.success('Transaction updated');
      resetForm();
      setShowForm(false);
    },
    onError: () => {
      toast.error('Failed to update transaction');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => transactionsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['people'] });
      queryClient.invalidateQueries({ queryKey: ['loans'] });
      toast.success('Transaction removed');
    },
  });

  const resetForm = () => {
    setFormType('INCOME');
    setFormDate(new Date().toISOString().split('T')[0]);
    setFormAmount('');
    setFormAccountId('');
    setFormToAccountId('');
    setFormPersonId('');
    setFormLoanId('');
    setFormCategoryId('');
    setFormDescription('');
    setFormReference('');
    setFormSendReceipt(false);
    setEditingTx(null);
    setFormErrors({});
  };

  const openEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setFormType(tx.transaction_type);
    setFormDate(toDateStr(tx.transaction_date));
    setFormAmount(String(tx.amount));
    setFormAccountId(tx.account_id ? String(tx.account_id) : '');
    setFormToAccountId(tx.transfer?.to_account_id ? String(tx.transfer.to_account_id) : '');
    setFormPersonId(tx.person_id ? String(tx.person_id) : '');
    setFormLoanId(tx.loan_id ? String(tx.loan_id) : '');
    setFormCategoryId(tx.category_id ? String(tx.category_id) : '');
    setFormDescription(tx.description || '');
    setFormReference(tx.reference || '');
    setFormErrors({});
    setShowForm(true);
  };

  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};
    const amt = parseFloat(formAmount);
    if (!formAmount || isNaN(amt) || amt <= 0) {
      errs.amount = 'Amount must be greater than ৳0.00';
    }
    if (!formDate) {
      errs.date = 'Transaction date is required';
    }
    if (showFromAccount && !formAccountId) {
      errs.accountId = 'Please select an account';
    }
    if (showToAccount) {
      if (!formToAccountId) {
        errs.toAccountId = 'Please select destination account';
      } else if (formToAccountId === formAccountId) {
        errs.toAccountId = 'Destination account cannot be the same as source account';
      }
    }
    if (showPerson && !formPersonId) {
      errs.personId = 'Please select a contact person';
    }
    if (showCategory && !formCategoryId) {
      errs.categoryId = 'Please choose a classification category';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error('Please resolve the highlighted form errors');
      return;
    }

    const payload: any = {
      transaction_type: formType,
      transaction_date: formDate,
      amount: parseFloat(formAmount),
      description: formDescription || undefined,
      reference: formReference || undefined,
    };
    if (formAccountId) payload.account_id = formAccountId;
    if (formToAccountId && formType === 'TRANSFER') payload.to_account_id = formToAccountId;
    if (formPersonId) payload.person_id = formPersonId;
    if (formLoanId) payload.loan_id = formLoanId;
    if (formCategoryId) payload.category_id = formCategoryId;
    if (formSendReceipt && !editingTx) payload.send_receipt = true;

    if (editingTx) {
      updateMutation.mutate({
        id: editingTx.id,
        data: {
          transaction_date: payload.transaction_date,
          amount: payload.amount,
          account_id: payload.account_id || null,
          person_id: payload.person_id || null,
          category_id: payload.category_id || null,
          loan_id: payload.loan_id || null,
          description: payload.description,
          reference: payload.reference,
        },
      });
    } else {
      createMutation.mutate(payload);
    }
  };

  // Reactive filter updater (#13)
  const updateFilter = (key: string, val: string) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({ from: '', to: '', account_id: '', person_id: '', type: '', search: '' });
    setPage(1);
  };

  const getEffect = (tx: Transaction): string => {
    if (['INCOME', 'LEND_REPAYMENT', 'BORROW'].includes(tx.transaction_type)) return '+';
    if (['EXPENSE', 'LEND', 'BORROW_REPAYMENT'].includes(tx.transaction_type)) return '-';
    return '±';
  };

  const showPerson = ['LEND', 'LEND_REPAYMENT', 'BORROW', 'BORROW_REPAYMENT'].includes(formType);
  const showFromAccount = formType !== 'ADJUSTMENT';
  const showToAccount = formType === 'TRANSFER';
  const showCategory = ['INCOME', 'EXPENSE'].includes(formType);
  const showReceiptToggle = !editingTx && ['LEND', 'BORROW', 'LEND_REPAYMENT', 'BORROW_REPAYMENT'].includes(formType);

  const relevantLoans = useMemo(() => {
    if (!loans || !formPersonId) return [];
    const targetDir = formType === 'LEND_REPAYMENT' ? 'LENT' : 'BORROWED';
    return loans.filter((l: Loan) => l.person_id === formPersonId && l.direction === targetDir && l.status !== 'PAID');
  }, [loans, formPersonId, formType]);

  const handleExport = async (format: 'csv' | 'json') => {
    try {
      const exportParams: Record<string, any> = { format };
      if (filters.from) exportParams.from = filters.from;
      if (filters.to) exportParams.to = filters.to;
      if (filters.type) exportParams.type = filters.type;

      const response = await transactionsApi.export(exportParams);
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `transactions.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch {
      toast.error('Failed to export transactions');
    }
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
      from_account_name: tx.transfer?.from_account_name,
      to_account_name: tx.transfer?.to_account_name,
    });
    setIsVoucherModalOpen(true);
  };

  const filteredCategories = categories?.filter((c: Category) => {
    if (formType === 'INCOME') return c.type === 'INCOME';
    if (formType === 'EXPENSE') return c.type === 'EXPENSE';
    return false;
  });

  const hasActiveFilters = Object.values(filters).some((val) => val !== '');

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            Transaction Ledger
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Track and search every financial entry across your accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`btn-secondary text-xs font-semibold px-3.5 py-2 ${
              hasActiveFilters ? 'border-brand-500 text-brand-600 dark:text-brand-400' : ''
            }`}
          >
            <Filter size={15} />
            <span>Filter</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-brand-500" />
            )}
          </button>

          <button
            onClick={() => handleExport('csv')}
            className="btn-secondary text-xs font-semibold px-3.5 py-2"
          >
            <Download size={15} />
            <span>CSV Export</span>
          </button>

          <Link
            to="/trash?tab=transactions"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 transition-colors border border-slate-200 dark:border-slate-700"
            title="View Deleted Transactions in Recycle Bin"
          >
            <Trash2 size={14} className="text-slate-500 dark:text-slate-400" />
            <span>Recycle Bin</span>
          </Link>

          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="btn-primary text-xs font-semibold px-3.5 py-2 shadow-sm shadow-brand-500/20"
          >
            <Plus size={15} />
            <span>New Entry</span>
          </button>
        </div>
      </div>

      {/* Filter Panel Drawer */}
      {showFilters && (
        <div className="card p-5 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-slate-800/80">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
              Search & Filter Ledger
            </h3>
            <button
              onClick={() => setShowFilters(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="label">Start Date</label>
              <input
                type="date"
                className="input text-xs"
                value={filters.from}
                onChange={(e) => updateFilter('from', e.target.value)}
              />
            </div>
            <div>
              <label className="label">End Date</label>
              <input
                type="date"
                className="input text-xs"
                value={filters.to}
                onChange={(e) => updateFilter('to', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Account</label>
              <select
                className="input text-xs"
                value={filters.account_id}
                onChange={(e) => updateFilter('account_id', e.target.value)}
              >
                <option value="">All Accounts</option>
                {accounts?.map((a: Account) => (
                  <option key={a.account_id} value={a.account_id}>{a.account_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Contact / Person</label>
              <select
                className="input text-xs"
                value={filters.person_id}
                onChange={(e) => updateFilter('person_id', e.target.value)}
              >
                <option value="">All People</option>
                {people?.map((p: Person) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Type</label>
              <select
                className="input text-xs"
                value={filters.type}
                onChange={(e) => updateFilter('type', e.target.value)}
              >
                <option value="">All Types</option>
                {TRANSACTION_TYPES.map((t) => (
                  <option key={t} value={t}>{formatTxType(t)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Keyword Search</label>
              <input
                type="text"
                className="input text-xs"
                placeholder="Search notes..."
                value={filters.search}
                onChange={(e) => updateFilter('search', e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <span className="text-xs text-slate-500 font-medium">
              {hasActiveFilters
                ? '⚡ Filters update table in real-time'
                : 'Select any filters to narrow ledger records'}
            </span>
            <div className="flex gap-2">
              {hasActiveFilters && (
                <button onClick={clearFilters} className="btn-secondary text-xs px-3 py-1.5">
                  Reset All
                </button>
              )}
              <button onClick={() => setShowFilters(false)} className="btn-primary text-xs px-4 py-1.5">
                Close Panel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Table Card */}
      <div className="card p-0 overflow-hidden">
        {isLoading ? (
          <LoadingSpinner message="Fetching transactions log..." />
        ) : txError ? (
          <QueryError title="Failed to load transaction records" onRetry={() => refetchTx()} />
        ) : data?.data && data.data.length > 0 ? (
          <>
            {/* Desktop Table View (sm+) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/60 dark:bg-slate-900/40 border-b border-slate-100 dark:border-slate-800">
                    <th className="p-4">Date</th>
                    <th className="p-4">Description</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Account</th>
                    <th className="p-4">Person</th>
                    <th className="p-4">Category</th>
                    <th className="p-4 text-right">Amount</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                  {data.data.map((tx: Transaction) => (
                    <tr key={tx.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors">
                      <td className="p-4 text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
                        {new Date(tx.transaction_date).toLocaleDateString('en-BD', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="p-4 font-bold text-slate-900 dark:text-slate-100 max-w-[220px] truncate">
                        {tx.description || formatTxType(tx.transaction_type)}
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        <span className="badge badge-neutral text-[10px]">
                          {formatTxType(tx.transaction_type)}
                        </span>
                      </td>
                      <td className="p-4 text-slate-500 dark:text-slate-400 font-medium">
                        {tx.account_name || '-'}
                      </td>
                      <td className="p-4 text-slate-500 dark:text-slate-400 font-medium">
                        {tx.person_name || '-'}
                      </td>
                      <td className="p-4 text-slate-500 dark:text-slate-400 font-medium">
                        {tx.category_name ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400">
                            {tx.category_name}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className={`p-4 text-right font-extrabold text-sm whitespace-nowrap ${
                        getEffect(tx) === '+' ? 'text-emerald-600 dark:text-emerald-400' :
                        getEffect(tx) === '-' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'
                      }`}>
                        {getEffect(tx)}{formatCurrency(tx.amount)}
                      </td>
                      <td className="p-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEdit(tx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Edit Record"
                          >
                            <Edit size={15} />
                          </button>
                          <button
                            onClick={() => handleOpenVoucher(tx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Voucher, Invoice & Receipt"
                          >
                            <FileText size={15} />
                          </button>
                          <button
                            onClick={() => setDeletingTxId(tx.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List View (Phones) */}
            <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800/80 p-2">
              {data.data.map((tx: Transaction) => (
                <div key={tx.id} className="p-3 space-y-2 hover:bg-slate-50/60 dark:hover:bg-slate-900/40 rounded-xl transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {tx.description || formatTxType(tx.transaction_type)}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
                        <span>{new Date(tx.transaction_date).toLocaleDateString('en-BD', { month: 'short', day: 'numeric' })}</span>
                        {tx.account_name && (
                          <>
                            <span>•</span>
                            <span className="font-medium text-slate-600 dark:text-slate-300 truncate max-w-[100px]">{tx.account_name}</span>
                          </>
                        )}
                        {tx.category_name && (
                          <>
                            <span>•</span>
                            <span className="text-brand-600 dark:text-brand-400 font-semibold">{tx.category_name}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-sm font-extrabold ${
                        getEffect(tx) === '+' ? 'text-emerald-600 dark:text-emerald-400' :
                        getEffect(tx) === '-' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'
                      }`}>
                        {getEffect(tx)}{formatCurrency(tx.amount)}
                      </p>
                    </div>
                  </div>

                  {/* Mobile Actions Ribbon */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100/60 dark:border-slate-800/40 text-xs">
                    <span className="badge badge-neutral text-[10px] uppercase">
                      {formatTxType(tx.transaction_type)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEdit(tx)}
                        className="px-2 py-1 rounded-lg text-xs text-slate-500 hover:text-brand-600 dark:hover:text-brand-400 bg-slate-100 dark:bg-slate-800 flex items-center gap-1"
                      >
                        <Edit size={12} />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => handleOpenVoucher(tx)}
                        className="px-2 py-1 rounded-lg text-xs text-slate-500 hover:text-brand-600 dark:hover:text-brand-400 bg-slate-100 dark:bg-slate-800 flex items-center gap-1"
                      >
                        <FileText size={12} />
                        <span>Voucher</span>
                      </button>
                      <button
                        onClick={() => setDeletingTxId(tx.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                        title="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {data.pagination && (
              <Pagination pagination={data.pagination} onPageChange={setPage} />
            )}
          </>
        ) : (
          <EmptyState
            title="No transactions found"
            description="Start logging your income, expenses, or transfers to populate your financial ledger."
            action={
              <button
                onClick={() => { resetForm(); setShowForm(true); }}
                className="btn-primary text-xs font-semibold px-4 py-2"
              >
                <Plus size={15} /> Add First Entry
              </button>
            }
          />
        )}
      </div>

      {/* Modal: Create/Edit Transaction */}
      <Modal
        isOpen={showForm}
        onClose={() => { setShowForm(false); resetForm(); }}
        title={editingTx ? 'Edit Transaction' : 'Record New Transaction'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Transaction Type</label>
            <select
              className="input text-xs font-semibold"
              value={formType}
              onChange={(e) => {
                const next = e.target.value as TransactionType;
                setFormType(next);
                setFormCategoryId('');
                setFormErrors({});
              }}
            >
              {TRANSACTION_TYPES.map((t) => (
                <option key={t} value={t}>{formatTxType(t)}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">
                Amount (৳) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                className={`input font-mono font-bold ${
                  formErrors.amount ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20 dark:bg-rose-950/20' : ''
                }`}
                placeholder="0.00"
                step="0.01"
                min="0.01"
                value={formAmount}
                onChange={(e) => {
                  setFormAmount(e.target.value);
                  if (formErrors.amount) setFormErrors((prev) => ({ ...prev, amount: '' }));
                }}
              />
              {formErrors.amount && (
                <p className="text-[11px] text-rose-500 mt-1 font-medium">{formErrors.amount}</p>
              )}
            </div>
            <div>
              <label className="label">
                Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                className={`input text-xs ${
                  formErrors.date ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20 dark:bg-rose-950/20' : ''
                }`}
                value={formDate}
                onChange={(e) => {
                  setFormDate(e.target.value);
                  if (formErrors.date) setFormErrors((prev) => ({ ...prev, date: '' }));
                }}
              />
              {formErrors.date && (
                <p className="text-[11px] text-rose-500 mt-1 font-medium">{formErrors.date}</p>
              )}
            </div>
          </div>

          {showFromAccount && (
            <div>
              <label className="label">
                {showToAccount ? 'Source Account' : 'Account'} <span className="text-rose-500">*</span>
              </label>
              <select
                className={`input text-xs font-medium ${
                  formErrors.accountId ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20 dark:bg-rose-950/20' : ''
                }`}
                value={formAccountId}
                onChange={(e) => {
                  setFormAccountId(e.target.value);
                  if (formErrors.accountId) setFormErrors((prev) => ({ ...prev, accountId: '' }));
                }}
              >
                <option value="">Select account...</option>
                {accounts?.map((a: Account) => (
                  <option key={a.account_id} value={a.account_id}>
                    {a.account_name} ({formatCurrency(a.current_balance)})
                  </option>
                ))}
              </select>
              {formErrors.accountId && (
                <p className="text-[11px] text-rose-500 mt-1 font-medium">{formErrors.accountId}</p>
              )}
            </div>
          )}

          {showToAccount && (
            <div>
              <label className="label">
                Destination Account <span className="text-rose-500">*</span>
              </label>
              <select
                className={`input text-xs font-medium ${
                  formErrors.toAccountId ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20 dark:bg-rose-950/20' : ''
                }`}
                value={formToAccountId}
                onChange={(e) => {
                  setFormToAccountId(e.target.value);
                  if (formErrors.toAccountId) setFormErrors((prev) => ({ ...prev, toAccountId: '' }));
                }}
              >
                <option value="">Select destination account...</option>
                {accounts
                  ?.filter((a: Account) => String(a.account_id) !== formAccountId)
                  .map((a: Account) => (
                    <option key={a.account_id} value={a.account_id}>
                      {a.account_name} ({formatCurrency(a.current_balance)})
                    </option>
                  ))}
              </select>
              {formErrors.toAccountId && (
                <p className="text-[11px] text-rose-500 mt-1 font-medium">{formErrors.toAccountId}</p>
              )}
            </div>
          )}

          {showPerson && (
            <div>
              <label className="label">
                Person / Contact <span className="text-rose-500">*</span>
              </label>
              <select
                className={`input text-xs font-medium ${
                  formErrors.personId ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20 dark:bg-rose-950/20' : ''
                }`}
                value={formPersonId}
                onChange={(e) => {
                  setFormPersonId(e.target.value);
                  if (formErrors.personId) setFormErrors((prev) => ({ ...prev, personId: '' }));
                }}
              >
                <option value="">Select contact...</option>
                {people?.map((p: Person) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.phone ? `(${p.phone})` : ''}
                  </option>
                ))}
              </select>
              {formErrors.personId && (
                <p className="text-[11px] text-rose-500 mt-1 font-medium">{formErrors.personId}</p>
              )}
            </div>
          )}

          {/* Loan Selector — for Loan Received / Loan Repaid (links repayment to a specific loan) */}
          {(formType === 'LEND_REPAYMENT' || formType === 'BORROW_REPAYMENT') && formPersonId && (
            <div>
              <label className="label">
                Link to Loan <span className="text-xs text-slate-400 font-normal">(optional — auto-linked if left blank)</span>
              </label>
              <select
                className="input text-xs font-medium"
                value={formLoanId}
                onChange={(e) => setFormLoanId(e.target.value)}
              >
                <option value="">Auto-detect from active loans</option>
                {relevantLoans.map((l: Loan) => (
                  <option key={l.id} value={l.id}>
                    {l.person_name} — ৳{toNum(l.remaining_amount).toLocaleString('en-BD', { maximumFractionDigits: 0 })} remaining
                    {l.status === 'OVERDUE' ? ' (Overdue)' : ''}
                  </option>
                ))}
              </select>
              {relevantLoans.length === 0 && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                  No active loans found for this contact — repayment will be recorded standalone.
                </p>
              )}
            </div>
          )}

          {showCategory && (
            <div>
              <label className="label">
                Classification Category <span className="text-rose-500">*</span>
              </label>
              <select
                className={`input text-xs font-medium ${
                  formErrors.categoryId ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20 dark:bg-rose-950/20' : ''
                }`}
                value={formCategoryId}
                onChange={(e) => {
                  setFormCategoryId(e.target.value);
                  if (formErrors.categoryId) setFormErrors((prev) => ({ ...prev, categoryId: '' }));
                }}
              >
                <option value="">Choose category...</option>
                {filteredCategories?.map((c: Category) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {formErrors.categoryId && (
                <p className="text-[11px] text-rose-500 mt-1 font-medium">{formErrors.categoryId}</p>
              )}
            </div>
          )}

          <div>
            <label className="label">Description / Particulars (Optional)</label>
            <input
              type="text"
              className="input text-xs"
              placeholder="e.g. Office lunch, Client milestone payment..."
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
            />
          </div>

          <div>
            <label className="label">Reference / Voucher No (Optional)</label>
            <input
              type="text"
              className="input text-xs font-mono"
              placeholder="e.g. INV-9042, CHQ-882"
              value={formReference}
              onChange={(e) => setFormReference(e.target.value)}
            />
          </div>

          {/* Automated Receipt Dispatch Toggle */}
          {showReceiptToggle && (
            <div className="p-3.5 rounded-xl bg-brand-50/60 dark:bg-brand-950/40 border border-brand-200/70 dark:border-brand-900/60">
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formSendReceipt}
                  onChange={(e) => setFormSendReceipt(e.target.checked)}
                  className="mt-0.5 rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
                />
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-brand-900 dark:text-brand-200">
                    <Mail size={13} className="text-brand-600 dark:text-brand-400" />
                    <span>Send PDF receipt via Email</span>
                  </div>
                  <p className="text-[11px] text-brand-700 dark:text-brand-300 mt-0.5">
                    Automatically dispatch an official transaction receipt to their registered email address.
                  </p>
                </div>
              </label>
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              className="btn-secondary flex-1 text-xs h-10 font-semibold cursor-pointer"
              onClick={() => { setShowForm(false); resetForm(); }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary flex-[2] text-xs h-10 font-bold shadow-md shadow-brand-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              <span className="truncate">
                {editingTx ? 'Update Entry' : 'Save Transaction'}
              </span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Voucher, Invoice & Receipt Report Modal */}
      <VoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        data={voucherReportData}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deletingTxId}
        onClose={() => setDeletingTxId(null)}
        onConfirm={() => {
          if (deletingTxId) {
            deleteMutation.mutate(deletingTxId);
            setDeletingTxId(null);
          }
        }}
        title="Delete Transaction"
        message="Are you sure you want to delete this transaction record? This will adjust your account balances accordingly."
        confirmText="Delete Transaction"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
