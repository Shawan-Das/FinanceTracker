import { Link } from 'react-router-dom';
import { LEGAL_LINKS } from '../config/site';

/** Compact row of About / Privacy / Terms / Contact links for page footers. */
export default function LegalLinks({ className = '' }: { className?: string }) {
  return (
    <nav aria-label="Legal and support" className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs ${className}`}>
      {LEGAL_LINKS.map(({ to, label }) => (
        <Link key={to} to={to} className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors">
          {label}
        </Link>
      ))}
    </nav>
  );
}
