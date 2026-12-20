import { Link } from 'react-router-dom';
import {
  Wallet,
  ArrowLeftRight,
  HandCoins,
  FileText,
  Zap,
  Trash2,
  KeyRound,
  EyeOff,
  Download,
  Keyboard,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react';
import PublicPageLayout from '../components/PublicPageLayout';
import { useAuth } from '../contexts/AuthContext';

const features: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Wallet,
    title: 'All your money in one place',
    body: 'Cash in hand, bank accounts and mobile wallets like bKash, each with its own running balance.',
  },
  {
    icon: ArrowLeftRight,
    title: 'Income, spending and transfers',
    body: 'Log every entry with a category and note. Move money between your own accounts without counting it twice.',
  },
  {
    icon: HandCoins,
    title: 'Loans and the people behind them',
    body: 'See who owes you and who you owe, with due dates, partial repayments and overdue reminders.',
  },
  {
    icon: FileText,
    title: 'Reports and vouchers',
    body: 'Monthly income and spending, category breakdowns, and printable vouchers you can save as PDF.',
  },
  {
    icon: Zap,
    title: 'One-tap entries',
    body: 'Balqen learns the entries you repeat and offers them as shortcuts. Make your own too.',
  },
  {
    icon: Trash2,
    title: 'Nothing lost by accident',
    body: 'Deleted items go to a Recycle Bin, so a wrong tap is easy to undo.',
  },
];

const principles: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: KeyRound,
    title: 'You type it in',
    body: "Balqen never asks for bank logins or card numbers. It only knows what you choose to record.",
  },
  {
    icon: EyeOff,
    title: 'No ads, no selling',
    body: 'There are no advertising or analytics trackers, and your ledger is never sold or shared for marketing.',
  },
  {
    icon: Download,
    title: 'Yours to take',
    body: 'Export reports any time. Ask us and we delete your account and everything in it.',
  },
  {
    icon: Keyboard,
    title: 'Fast on any screen',
    body: 'Keyboard shortcuts on desktop, a thumb-friendly layout on phones, and light and dark themes.',
  },
];

export default function AboutPage() {
  const { user } = useAuth();

  return (
    <PublicPageLayout title="About Balqen">
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16">
        <div className="ink-card p-8 sm:p-14">
          <div className="absolute -top-28 -right-20 w-96 h-96 rounded-full bg-accent/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-40 left-1/3 w-96 h-96 rounded-full bg-brand-500/25 blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent">About Balqen</p>
            <h1 className="mt-4 text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.05] text-white">
              A ledger for everyday money.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-ink-muted leading-relaxed">
              Balqen keeps track of your cash, bank and wallet balances, what you spend, and money you lend or borrow
              from people you know. It's built for the way money actually moves in Bangladesh: a lot of cash, mobile
              wallets, and informal loans between friends and family.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {user ? (
                <Link to="/" className="btn-accent">
                  Open your dashboard <ArrowRight size={16} />
                </Link>
              ) : (
                <Link to="/register" className="btn-accent">
                  Create a free account <ArrowRight size={16} />
                </Link>
              )}
              <Link to="/contact" className="btn bg-white/10 text-white hover:bg-white/15 focus-visible:ring-white/40">
                Talk to us
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mt-16">
        <p className="eyebrow">What it does</p>
        <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight max-w-xl">
          Everything a household ledger needs, and not much else.
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, body }) => (
            <div key={title} className="card p-6">
              <span className="w-10 h-10 rounded-full bg-subtle border border-line flex items-center justify-center text-slate-700 dark:text-slate-200">
                <Icon size={18} />
              </span>
              <h3 className="mt-4 font-bold">{title}</h3>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Principles */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mt-16">
        <div className="card p-6 sm:p-10 grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="eyebrow">How we treat your data</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight">Private by default.</h2>
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Your ledger is visible only to you. The <Link to="/privacy" className="font-semibold text-slate-900 dark:text-white underline underline-offset-2">Privacy Policy</Link>{' '}
              lists exactly what we store and who handles it.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            {principles.map(({ icon: Icon, title, body }) => (
              <div key={title}>
                <span className="w-9 h-9 rounded-full bg-accent text-accent-fg flex items-center justify-center">
                  <Icon size={16} />
                </span>
                <h3 className="mt-3 font-bold">{title}</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who builds it */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mt-16">
        <div className="grid gap-6 lg:grid-cols-2 items-center">
          <div>
            <p className="eyebrow">Who's behind it</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight">An independent project.</h2>
            <p className="mt-3 text-[15px] text-slate-600 dark:text-slate-300 leading-7">
              Balqen isn't backed by a bank or a big company. Messages from the contact page go straight to the
              developer's inbox, so bug reports and ideas shape what gets built next.
            </p>
          </div>
          <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-semibold">Found a bug or have an idea?</p>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">We reply to every message by email.</p>
            </div>
            <Link to="/contact" className="btn-ink shrink-0">
              Contact support
            </Link>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
