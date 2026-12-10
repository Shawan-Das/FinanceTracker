import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import ThemeToggle from './ThemeToggle';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  Users,
  CreditCard,
  Tag,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  TrendingUp,
  Search,
  Plus,
  Bell,
  MoreHorizontal,
  Keyboard,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi, trashApi } from '../api/client';
import GlobalSearchModal from './GlobalSearchModal';
import QuickTransactionModal from './QuickTransactionModal';
import KeyboardShortcutsModal from './KeyboardShortcutsModal';

interface NavItem {
  to: string;
  icon: LucideIcon;
  label: string;
}

const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/reports', icon: BarChart3, label: 'Reports' },
    ],
  },
  {
    title: 'Ledger',
    items: [
      { to: '/transactions', icon: ArrowLeftRight, label: 'Transactions' },
      { to: '/accounts', icon: Wallet, label: 'Accounts' },
      { to: '/categories', icon: Tag, label: 'Categories' },
    ],
  },
  {
    title: 'Lending',
    items: [
      { to: '/people', icon: Users, label: 'People' },
      { to: '/loans', icon: CreditCard, label: 'Loans' },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/trash', icon: Trash2, label: 'Recycle Bin' },
      { to: '/settings', icon: Settings, label: 'Settings' },
    ],
  },
];

const allNavItems = navGroups.flatMap((g) => g.items);

// Pages reachable from the mobile "More" sheet (everything not in the tab bar).
const moreItems: NavItem[] = [
  { to: '/accounts', icon: Wallet, label: 'Accounts' },
  { to: '/people', icon: Users, label: 'People' },
  { to: '/loans', icon: CreditCard, label: 'Loans' },
  { to: '/categories', icon: Tag, label: 'Categories' },
  { to: '/trash', icon: Trash2, label: 'Recycle Bin' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

const isPathActive = (pathname: string, to: string) =>
  to === '/' ? pathname === '/' : pathname.startsWith(to);

function CountBadge({ count, tone }: { count: number; tone: 'rose' | 'slate' }) {
  if (count <= 0) return null;
  const tones = {
    rose: 'bg-rose-500 text-white',
    slate: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  };
  return (
    <span
      className={`min-w-[1.25rem] h-5 px-1.5 inline-flex items-center justify-center rounded-full text-[11px] font-semibold ${tones[tone]}`}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

function BottomTab({ to, icon: Icon, label, end }: NavItem & { end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center gap-0.5 h-full text-[11px] font-medium transition-colors ${
          isActive
            ? 'text-brand-600 dark:text-brand-400'
            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={20} strokeWidth={isActive ? 2.4 : 2} />
          <span className={isActive ? 'font-semibold' : ''}>{label}</span>
        </>
      )}
    </NavLink>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Overdue loans → badge on Loans nav item and the header bell
  const { data: loanSummary } = useQuery({
    queryKey: ['dashboard', 'loans'],
    queryFn: () => dashboardApi.loanSummary().then((r) => r.data.data),
    staleTime: 120_000,
  });

  // Recycle Bin item count
  const { data: trashCounts } = useQuery({
    queryKey: ['trash', 'counts'],
    queryFn: () => trashApi.counts().then((r) => r.data.data),
    staleTime: 30_000,
  });

  const overdueCount =
    (loanSummary as any[])?.filter((loan: any) => {
      if (!loan.due_date) return false;
      const due = new Date(loan.due_date);
      due.setHours(0, 0, 0, 0);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return due < today && loan.status !== 'SETTLED';
    }).length ?? 0;

  const trashTotal: number = trashCounts?.total ?? 0;

  const badgeFor = (to: string) => {
    if (to === '/loans') return <CountBadge count={overdueCount} tone="rose" />;
    if (to === '/trash') return <CountBadge count={trashTotal} tone="slate" />;
    return null;
  };

  // Global keyboard shortcuts: Ctrl+K search, ? for guide, N for quick add
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }
      if (!inInput && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '?') {
          e.preventDefault();
          setShortcutsOpen((prev) => !prev);
        } else if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          setQuickAddOpen((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close sidebar & more sheet on route change
  useEffect(() => {
    setSidebarOpen(false);
    setMoreSheetOpen(false);
  }, [location.pathname]);

  const pageTitle =
    allNavItems.find((item) => isPathActive(location.pathname, item.to))?.label ?? 'Balqen';

  useEffect(() => {
    document.title = `${pageTitle} · Balqen`;
  }, [pageTitle]);

  const moreActive = moreItems.some((item) => isPathActive(location.pathname, item.to));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div className="min-h-screen flex bg-canvas text-slate-900 dark:text-slate-100">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-[55] lg:hidden animate-in fade-in"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ─── Sidebar ─── */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-[60] h-screen w-64 shrink-0 bg-panel border-r border-line
                    flex flex-col transition-transform duration-300 ease-out lg:translate-x-0
                    ${sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}
        aria-label="Main navigation"
      >
        {/* Brand */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-line shrink-0">
          <NavLink to="/" className="flex items-center gap-2.5 rounded-lg">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white shadow-sm shadow-brand-600/30">
              <TrendingUp size={17} strokeWidth={2.5} />
            </div>
            <div className="leading-none">
              <p className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">Balqen</p>
              <p className="mt-1 text-[11px] font-medium text-slate-500">Finance &amp; Ledger</p>
            </div>
          </NavLink>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden icon-btn w-8 h-8"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto scrollbar-none px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map(({ to, icon: Icon, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    className={({ isActive }) =>
                      `relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                          : 'text-slate-600 hover:bg-hover hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span className="absolute -left-3 top-1.5 bottom-1.5 w-1 rounded-r-full bg-brand-600 dark:bg-brand-400" />
                        )}
                        <Icon
                          size={18}
                          strokeWidth={isActive ? 2.25 : 2}
                          className={isActive ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400 dark:text-slate-500'}
                        />
                        <span className="flex-1">{label}</span>
                        {badgeFor(to)}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* User */}
        <div className="p-3 border-t border-line shrink-0">
          <div className="flex items-center gap-3 p-2 rounded-xl">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white font-semibold text-sm shrink-0">
              {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{user?.full_name || 'User'}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="icon-btn w-8 h-8 hover:!text-rose-600 hover:!bg-rose-50 dark:hover:!bg-rose-500/10 dark:hover:!text-rose-400"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* ─── Main column ─── */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <header className="sticky top-0 z-30 h-16 bg-panel/80 backdrop-blur-md border-b border-line px-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden icon-btn"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate leading-tight">
                {pageTitle}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 leading-tight">{today}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            {/* Search (md+) */}
            <button
              onClick={() => setSearchOpen(true)}
              className="hidden md:flex items-center gap-2 w-52 lg:w-72 h-9 pl-3 pr-1.5 mr-1 text-sm bg-subtle border border-line rounded-xl text-slate-500 hover:border-line-strong transition-colors text-left"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="flex-1 truncate">Search…</span>
              <kbd className="hidden lg:inline-flex items-center text-[11px] font-medium text-slate-500 bg-surface border border-line px-1.5 py-0.5 rounded-md">
                Ctrl K
              </kbd>
            </button>

            {/* Search (mobile) */}
            <button onClick={() => setSearchOpen(true)} className="md:hidden icon-btn" aria-label="Search">
              <Search size={19} />
            </button>

            {/* Overdue loans */}
            <button
              onClick={() => navigate('/loans')}
              className="icon-btn relative"
              title={overdueCount > 0 ? `${overdueCount} overdue loan${overdueCount > 1 ? 's' : ''}` : 'No overdue loans'}
              aria-label={overdueCount > 0 ? `${overdueCount} overdue loans` : 'Loans'}
            >
              <Bell size={18} />
              {overdueCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[1rem] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-panel">
                  {overdueCount > 9 ? '9+' : overdueCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setShortcutsOpen(true)}
              className="hidden sm:inline-flex icon-btn"
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard size={18} />
            </button>

            <ThemeToggle />

            {/* Quick add (sm+; mobile uses the tab bar button) */}
            <button
              onClick={() => setQuickAddOpen(true)}
              className="hidden sm:inline-flex btn-primary h-9 px-3.5 ml-1.5"
              title="New transaction (N)"
            >
              <Plus size={16} strokeWidth={2.5} />
              <span>New entry</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto p-3.5 sm:p-6 lg:p-8 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8">
          <Outlet />
        </main>
      </div>

      {/* ─── Mobile: "More" sheet ─── */}
      {moreSheetOpen && (
        <>
          <div
            className="lg:hidden fixed inset-0 z-[35] bg-slate-950/50 backdrop-blur-sm animate-in fade-in"
            onClick={() => setMoreSheetOpen(false)}
            aria-hidden="true"
          />
          <div
            className="lg:hidden fixed inset-x-0 bottom-0 z-[38] bg-surface border-t border-line rounded-t-3xl shadow-2xl px-4 pt-3 pb-[calc(5rem+env(safe-area-inset-bottom))] animate-in slide-in-from-bottom duration-300"
            role="dialog"
            aria-label="More pages"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="grid grid-cols-3 gap-2">
              {moreItems.map(({ to, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMoreSheetOpen(false)}
                  className={({ isActive }) =>
                    `relative flex flex-col items-center gap-2 py-4 rounded-2xl text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                        : 'bg-subtle text-slate-600 dark:text-slate-300 active:bg-hover'
                    }`
                  }
                >
                  <Icon size={22} />
                  <span>{label}</span>
                  {to === '/loans' && overdueCount > 0 && (
                    <span className="absolute top-2 right-2">
                      <CountBadge count={overdueCount} tone="rose" />
                    </span>
                  )}
                  {to === '/trash' && trashTotal > 0 && (
                    <span className="absolute top-2 right-2">
                      <CountBadge count={trashTotal} tone="slate" />
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ─── Mobile tab bar ─── */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-panel/95 backdrop-blur-md border-t border-line pb-safe-b"
        aria-label="Primary"
      >
        <div className="grid grid-cols-5 h-16">
          <BottomTab to="/" icon={LayoutDashboard} label="Home" end />
          <BottomTab to="/transactions" icon={ArrowLeftRight} label="Ledger" />
          <div className="flex items-center justify-center">
            <button
              onClick={() => setQuickAddOpen(true)}
              className="w-12 h-12 -mt-5 rounded-2xl bg-brand-600 text-white flex items-center justify-center shadow-lg shadow-brand-600/40 ring-4 ring-canvas active:scale-95 transition-transform"
              aria-label="New transaction"
            >
              <Plus size={24} strokeWidth={2.5} />
            </button>
          </div>
          <BottomTab to="/reports" icon={BarChart3} label="Reports" />
          <button
            onClick={() => setMoreSheetOpen((o) => !o)}
            className={`relative flex flex-col items-center justify-center gap-0.5 h-full text-[11px] font-medium transition-colors ${
              moreActive || moreSheetOpen ? 'text-brand-600 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400'
            }`}
            aria-expanded={moreSheetOpen}
          >
            {moreSheetOpen ? <X size={20} /> : <MoreHorizontal size={20} />}
            <span className={moreActive ? 'font-semibold' : ''}>More</span>
            {overdueCount > 0 && !moreSheetOpen && (
              <span className="absolute top-2.5 right-[calc(50%-14px)] w-2 h-2 rounded-full bg-rose-500 ring-2 ring-panel" />
            )}
          </button>
        </div>
      </nav>

      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <QuickTransactionModal isOpen={quickAddOpen} onClose={() => setQuickAddOpen(false)} preset={null} />
      <KeyboardShortcutsModal isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
