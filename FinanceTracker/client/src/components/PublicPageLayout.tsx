import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowRight, Mail } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import BrandMark from './BrandMark';
import ThemeToggle from './ThemeToggle';
import { LEGAL_LINKS, SITE } from '../config/site';

/**
 * Shell for the public information pages (About, Contact, Privacy, Terms).
 * Works for signed-in and signed-out visitors alike.
 */
export default function PublicPageLayout({ title, children }: { title: string; children: React.ReactNode }) {
  const { user, loading } = useAuth();

  useEffect(() => {
    document.title = `${title} · ${SITE.name}`;
    window.scrollTo(0, 0);
  }, [title]);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-30 bg-canvas/85 backdrop-blur-md border-b border-line/70">
        <div className="max-w-6xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link to={user ? '/' : '/login'} className="rounded-xl" aria-label={`${SITE.name} home`}>
            <BrandMark size="sm" />
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Site">
            {LEGAL_LINKS.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-surface text-slate-900 border border-line shadow-xs dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            {!loading &&
              (user ? (
                <Link to="/" className="btn-ink h-9 px-4 text-xs sm:text-sm">
                  Open app <ArrowRight size={15} />
                </Link>
              ) : (
                <>
                  <Link to="/login" className="hidden sm:inline-flex btn-ghost h-9 px-3.5">
                    Sign in
                  </Link>
                  <Link to="/register" className="btn-ink h-9 px-4 text-xs sm:text-sm">
                    Get started
                  </Link>
                </>
              ))}
          </div>
        </div>

        {/* Phones: page links as a scrollable row */}
        <nav className="md:hidden flex gap-1 overflow-x-auto scrollbar-none px-4 pb-2.5" aria-label="Site">
          {LEGAL_LINKS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  isActive ? 'bg-ink text-white dark:bg-white dark:text-ink' : 'bg-surface border border-line text-slate-600 dark:text-slate-300'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="flex-1 w-full">{children}</main>

      <footer className="border-t border-line mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid gap-8 sm:grid-cols-[1fr_auto] items-start">
          <div className="space-y-3">
            <BrandMark size="sm" />
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm">
              A personal ledger for your accounts, spending, loans and the people you lend to.
            </p>
            <a
              href={`mailto:${SITE.supportEmail}`}
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-brand-600 dark:text-slate-200 dark:hover:text-brand-300"
            >
              <Mail size={15} /> {SITE.supportEmail}
            </a>
          </div>
          <nav className="flex flex-wrap sm:flex-col gap-x-5 gap-y-2 text-sm" aria-label="Footer">
            {LEGAL_LINKS.map(({ to, label }) => (
              <Link key={to} to={to} className="text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-8 text-xs text-slate-400">
          © {new Date().getFullYear()} {SITE.name}
        </div>
      </footer>
    </div>
  );
}
