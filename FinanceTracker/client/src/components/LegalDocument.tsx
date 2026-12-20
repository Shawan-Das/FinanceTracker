import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import PublicPageLayout from './PublicPageLayout';
import { SITE } from '../config/site';

export interface LegalSection {
  id: string;
  title: string;
  content: React.ReactNode;
}

/** Long-form legal page: title block, table of contents, numbered sections. */
export default function LegalDocument({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  return (
    <PublicPageLayout title={title}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14">
        <p className="eyebrow">Legal</p>
        <h1 className="mt-2 text-3xl sm:text-5xl font-extrabold tracking-tight">{title}</h1>
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Last updated {SITE.legalUpdated}</p>

        <div className="mt-10 grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-14">
          {/* Contents */}
          <aside className="lg:sticky lg:top-24 self-start">
            <details className="lg:hidden card px-5 py-4 group" >
              <summary className="text-sm font-semibold cursor-pointer list-none flex items-center justify-between">
                On this page
                <span className="text-slate-400 group-open:rotate-180 transition-transform">⌄</span>
              </summary>
              <ol className="mt-3 space-y-2 text-sm">
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
                      {i + 1}. {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </details>
            <nav className="hidden lg:block" aria-label="On this page">
              <p className="eyebrow mb-3">On this page</p>
              <ol className="space-y-2 text-sm border-l border-line">
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className="block -ml-px pl-4 border-l border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-900 dark:text-slate-400 dark:hover:text-white dark:hover:border-white transition-colors"
                    >
                      <span className="text-slate-400 mr-1.5">{i + 1}.</span>
                      {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          {/* Body */}
          <article className="card p-6 sm:p-10 min-w-0">
            <div className="legal-prose text-base">{intro}</div>
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24 pt-8 mt-8 border-t border-line">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                  <span className="text-slate-400 mr-2">{i + 1}.</span>
                  {s.title}
                </h2>
                <div className="legal-prose mt-3">{s.content}</div>
              </section>
            ))}

            <div className="mt-10 rounded-3xl bg-subtle border border-line p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
              <div>
                <p className="font-semibold">Questions about this page?</p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">We read every message and reply by email.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/contact" className="btn-ink">
                  Contact support
                </Link>
                <a href={`mailto:${SITE.supportEmail}`} className="btn-secondary">
                  <Mail size={15} /> Email us
                </a>
              </div>
            </div>
          </article>
        </div>
      </div>
    </PublicPageLayout>
  );
}
