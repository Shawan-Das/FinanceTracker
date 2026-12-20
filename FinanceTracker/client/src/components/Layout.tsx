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
  Sparkles,
  Search,
  Plus,
  Bell,
  MoreHorizontal,
  Keyboard,
  Trash2,
  LifeBuoy,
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
      { to: '/contact', icon: LifeBuoy, label: 'Help & support' },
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
  { to: '/contact', icon: LifeBuoy, label: 'Support' },
];

const isPathActive = (pathname: string, to: string) =>
  to === '/' ? pathname === '/' : pathname.startsWith(to);

function CountBadge({ count, tone }: { count: number; tone: 'rose' | 'muted' }) {
  if (count <= 0) return null;
  const tones = {
    rose: 'bg-rose-500 text-white',
    muted: 'bg-white/10 text-slate-200',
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
        `relative flex flex-col items-center justify-center gap-1 h-full text-[10.5px] font-medium transition-colors ${
          isActive ? 'text-white' : 'text-ink-muted hover:text-slate-200'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={20} strokeWidth={isActive ? 2.4 : 2} />
          <span className={isActive ? 'font-semibold' : ''}>{label}</span>
          {isActive && <span className="absolute top-1.5 w-1 h-1 rounded-full bg-accent" aria-hidden="true" />}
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
    if (to === '/trash') return <CountBadge count={trashTotal} tone="muted" />;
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
  const initial = user?.full_name?.charAt(0)?.toUpperCase() || 'U';

  return (
    <div className="min-h-screen flex bg-canvas text-slate-900 dark:text-slate-100">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[55] lg:hidden animate-in fade-in"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ─── Sidebar: a floating ink panel on desktop, a drawer on mobile ─── */}
      <aside
        className={`fixed lg:sticky top-0 lg:top-3 left-0 z-[60] h-screen lg:h-[calc(100vh-1.5rem)] w-[17rem] lg:w-64 shrink-0
                    lg:ml-3 lg:rounded-4xl bg-ink text-slate-300 border-r lg:border border-ink-line
                    flex flex-col transition-transform duration-300 ease-out lg:translate-x-0
                    ${sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}
        aria-label="Main navigation"
      >
        {/* Brand */}
        <div className="h-[4.5rem] px-5 flex items-center justify-between shrink-0">
          <NavLink to="/" className="flex items-center gap-2.5 rounded-xl">
            <div className="w-9 h-9 rounded-xl bg-accent text-accent-fg flex items-center justify-center">
              <Sparkles size={18} strokeWidth={2.4} />
            </div>
            <div className="leading-none">
              <p className="text-base font-extrabold tracking-tight text-white">Balqen</p>
              <p className="mt-1 text-[11px] font-medium text-ink-muted">Finance &amp; Ledger</p>
            </div>
          </NavLink>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-full text-ink-muted hover:text-white hover:bg-white/10"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto scrollbar-none px-3 pb-4 pt-1 space-y-5">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-muted/70">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map(({ to, icon: Icon, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-white/[0.08] text-white'
                          : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          size={18}
                          strokeWidth={isActive ? 2.3 : 2}
                          className={isActive ? 'text-accent' : 'text-ink-muted'}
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

        {/* Quick capture */}
        <div className="px-3 shrink-0">
          <div className="rounded-3xl bg-ink-soft border border-ink-line p-4">
            <p className="text-sm font-semibold text-white">Log as you spend</p>
            <p className="mt-1 text-xs text-ink-muted leading-relaxed">
              Press <kbd className="px-1.5 py-px rounded-md bg-white/10 text-slate-200 text-[11px] font-semibold">N</kbd> anywhere for a new entry.
            </p>
            <button onClick={() => setQuickAddOpen(true)} className="btn-accent w-full mt-3 py-2 text-xs">
              <Plus size={15} strokeWidth={2.6} /> New entry
            </button>
          </div>
        </div>

        {/* User */}
        <div className="p-3 shrink-0">
          <div className="flex items-center gap-3 p-2 rounded-2xl">
            <div className="avatar w-9 h-9 bg-brand-500 text-white text-sm">{initial}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.full_name || 'User'}</p>
              <p className="text-xs text-ink-muted truncate">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="inline-flex items-center justify-center w-8 h-8 rounded-full text-ink-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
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
        <header className="sticky top-0 z-30 h-16 lg:h-[4.5rem] bg-canvas/85 backdrop-blur-md px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden icon-btn bg-surface border border-line"
              aria-label="Open menu"
            >
              <Menu size={19} />
            </button>
            <div className="min-w-0 ml-1 lg:ml-0">
              <p className="hidden sm:block eyebrow leading-tight">{today}</p>
              <h1 className="text-lg sm:text-[22px] font-extrabold tracking-tight text-slate-900 dark:text-white truncate leading-tight">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            {/* Search (md+) */}
            <button
              onClick={() => setSearchOpen(true)}
              className="hidden md:flex items-center gap-2 w-52 lg:w-72 h-10 pl-4 pr-1.5 mr-1 text-sm bg-surface border border-line rounded-full text-slate-500 hover:border-line-strong transition-colors text-left"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="flex-1 truncate">Search anything…</span>
              <kbd className="hidden lg:inline-flex items-center text-[11px] font-semibold text-slate-500 bg-subtle border border-line px-2 py-1 rounded-full">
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
                <span className="absolute top-0.5 right-0.5 min-w-[1rem] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-canvas">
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
              className="hidden sm:inline-flex btn-ink h-10 px-4 ml-1.5"
              title="New transaction (N)"
            >
              <Plus size={16} strokeWidth={2.5} />
              <span>New entry</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1400px] mx-auto px-3.5 pt-2 sm:px-6 lg:px-8 pb-[calc(7.5rem+env(safe-area-inset-bottom))] lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* ─── Mobile: "More" sheet ─── */}
      {moreSheetOpen && (
        <>
          <div
            className="lg:hidden fixed inset-0 z-[35] bg-slate-950/60 backdrop-blur-sm animate-in fade-in"
            onClick={() => setMoreSheetOpen(false)}
            aria-hidden="true"
          />
          <div
            className="lg:hidden fixed inset-x-0 bottom-0 z-[38] bg-surface border-t border-line rounded-t-4xl shadow-2xl px-4 pt-3 pb-[calc(6.5rem+env(safe-area-inset-bottom))] animate-in slide-in-from-bottom duration-300"
            role="dialog"
            aria-label="More pages"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            <div className="grid grid-cols-3 gap-2">
              {moreItems.map(({ to, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMoreSheetOpen(false)}
                  className={({ isActive }) =>
                    `relative flex flex-col items-center gap-2 py-4 rounded-3xl text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-ink text-white dark:bg-white dark:text-ink'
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
                    <span className="absolute top-2 right-2 min-w-[1.25rem] h-5 px-1.5 inline-flex items-center justify-center rounded-full text-[11px] font-semibold bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                      {trashTotal > 99 ? '99+' : trashTotal}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ─── Mobile tab bar: floating ink pill ─── */}
      <nav
        className="lg:hidden fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 rounded-[1.6rem] bg-ink/95 backdrop-blur-md border border-ink-line shadow-float"
        aria-label="Primary"
      >
        <div className="grid grid-cols-5 h-16">
          <BottomTab to="/" icon={LayoutDashboard} label="Home" end />
          <BottomTab to="/transactions" icon={ArrowLeftRight} label="Ledger" />
          <div className="flex items-center justify-center">
            <button
              onClick={() => setQuickAddOpen(true)}
              className="w-12 h-12 rounded-full bg-accent text-accent-fg flex items-center justify-center active:scale-95 transition-transform"
              aria-label="New transaction"
            >
              <Plus size={24} strokeWidth={2.6} />
            </button>
          </div>
          <BottomTab to="/reports" icon={BarChart3} label="Reports" />
          <button
            onClick={() => setMoreSheetOpen((o) => !o)}
            className={`relative flex flex-col items-center justify-center gap-1 h-full text-[10.5px] font-medium transition-colors ${
              moreActive || moreSheetOpen ? 'text-white' : 'text-ink-muted'
            }`}
            aria-expanded={moreSheetOpen}
          >
            {moreSheetOpen ? <X size={20} /> : <MoreHorizontal size={20} />}
            <span className={moreActive ? 'font-semibold' : ''}>More</span>
            {moreActive && !moreSheetOpen && (
              <span className="absolute top-1.5 w-1 h-1 rounded-full bg-accent" aria-hidden="true" />
            )}
            {overdueCount > 0 && !moreSheetOpen && (
              <span className="absolute top-3 right-[calc(50%-14px)] w-2 h-2 rounded-full bg-rose-500 ring-2 ring-ink" />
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
