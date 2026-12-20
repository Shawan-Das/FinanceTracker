import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Mail, Copy, CheckCircle2, Bug, ShieldCheck, Send, LifeBuoy } from 'lucide-react';
import PublicPageLayout from '../components/PublicPageLayout';
import { useAuth } from '../contexts/AuthContext';
import { supportApi, SupportTopic } from '../api/client';
import { SITE } from '../config/site';

const TOPICS: { value: SupportTopic; label: string }[] = [
  { value: 'general', label: 'General question' },
  { value: 'bug', label: 'Bug report' },
  { value: 'account', label: 'Account & sign-in' },
  { value: 'privacy', label: 'Data & privacy request' },
  { value: 'feedback', label: 'Feedback & ideas' },
];

const PLACEHOLDERS: Record<SupportTopic, string> = {
  general: 'How can we help?',
  bug: 'What did you do, what did you expect, and what happened instead? Which page and device?',
  account: "Describe the problem. Never send your password; we'll never ask for it.",
  privacy: 'For example: "Please delete my account and all its data." Send this from the email you signed up with.',
  feedback: 'What would make Balqen more useful for you?',
};

const MAX_LEN = 5000;

export default function ContactPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const initialTopic = TOPICS.some((t) => t.value === params.get('topic')) ? (params.get('topic') as SupportTopic) : 'general';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<SupportTopic>(initialTopic);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  // Prefill from the signed-in account.
  useEffect(() => {
    if (user) {
      setName((n) => n || user.full_name || '');
      setEmail((e) => e || user.email || '');
    }
  }, [user]);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SITE.supportEmail);
      toast.success('Email address copied');
    } catch {
      toast.error('Could not copy. Select the address instead.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 10) {
      toast.error('Please write at least a sentence so we can help');
      return;
    }
    setSending(true);
    setFailed(false);
    try {
      await supportApi.contact({ name: name.trim(), email: email.trim(), topic, message: message.trim(), website });
      setSentTo(email.trim());
      setMessage('');
    } catch {
      // The API client already shows the server's error message as a toast.
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <PublicPageLayout title="Contact support">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14">
        <p className="eyebrow">Support</p>
        <h1 className="mt-2 text-3xl sm:text-5xl font-extrabold tracking-tight">How can we help?</h1>
        <p className="mt-3 text-[15px] text-slate-600 dark:text-slate-300 max-w-xl">
          Send a message and we'll reply by email. You can also write to us directly.
        </p>

        <div className="mt-10 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] items-start">
          {/* Direct contact + tips */}
          <div className="space-y-5">
            <div className="ink-card p-6 sm:p-7">
              <div className="absolute -top-20 -right-16 w-64 h-64 rounded-full bg-accent/20 blur-3xl pointer-events-none" />
              <div className="relative z-10">
                <span className="w-10 h-10 rounded-full bg-accent text-accent-fg flex items-center justify-center">
                  <Mail size={18} />
                </span>
                <p className="mt-4 text-sm text-ink-muted">Email support</p>
                <a href={`mailto:${SITE.supportEmail}`} className="mt-1 block text-lg sm:text-xl font-bold text-white break-all hover:underline">
                  {SITE.supportEmail}
                </a>
                <div className="mt-5 flex flex-wrap gap-2">
                  <a href={`mailto:${SITE.supportEmail}`} className="btn-accent text-xs">
                    <Send size={14} /> Open email app
                  </a>
                  <button onClick={copyEmail} className="btn bg-white/10 text-white hover:bg-white/15 text-xs focus-visible:ring-white/40">
                    <Copy size={14} /> Copy address
                  </button>
                </div>
              </div>
            </div>

            <div className="card p-6 space-y-5">
              <div className="flex gap-3">
                <span className="avatar w-9 h-9 bg-subtle border border-line text-slate-600 dark:text-slate-300">
                  <Bug size={16} />
                </span>
                <div>
                  <p className="text-sm font-semibold">Reporting a bug</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    Tell us the page, what you clicked and what went wrong. A screenshot helps; reply to our email with it.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="avatar w-9 h-9 bg-subtle border border-line text-slate-600 dark:text-slate-300">
                  <ShieldCheck size={16} />
                </span>
                <div>
                  <p className="text-sm font-semibold">Deleting your account</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    Choose "Data & privacy request" and send it from the email you signed up with. See the{' '}
                    <Link to="/privacy#retention" className="font-semibold text-slate-900 dark:text-white underline underline-offset-2">
                      Privacy Policy
                    </Link>{' '}
                    for what gets deleted.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="avatar w-9 h-9 bg-subtle border border-line text-slate-600 dark:text-slate-300">
                  <LifeBuoy size={16} />
                </span>
                <div>
                  <p className="text-sm font-semibold">Locked out?</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    Too many wrong passwords lock sign-in for a few minutes. You can also{' '}
                    <Link to="/forgot-password" className="font-semibold text-slate-900 dark:text-white underline underline-offset-2">
                      reset your password
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="card p-6 sm:p-8">
            {sentTo ? (
              <div className="py-10 text-center animate-in fade-in" role="status">
                <span className="mx-auto w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 size={28} />
                </span>
                <h2 className="mt-5 text-xl font-bold">Message sent</h2>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  Thanks for writing. We'll reply to <strong className="text-slate-900 dark:text-white">{sentTo}</strong>.
                </p>
                <button onClick={() => setSentTo(null)} className="btn-secondary mt-6">
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
                <div>
                  <h2 className="section-title text-lg">Send us a message</h2>
                  <p className="section-sub mt-0.5">All fields are required.</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="c-name" className="label">Your name</label>
                    <input
                      id="c-name"
                      className="input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={100}
                      autoComplete="name"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="c-email" className="label">Email for our reply</label>
                    <input
                      id="c-email"
                      type="email"
                      className="input"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      maxLength={255}
                      autoComplete="email"
                      required
                    />
                  </div>
                </div>

                <div>
                  <span className="label">Topic</span>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Topic">
                    {TOPICS.map((t) => (
                      <button
                        key={t.value}
                        type="button"
                        role="radio"
                        aria-checked={topic === t.value}
                        onClick={() => setTopic(t.value)}
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                          topic === t.value
                            ? 'bg-ink text-white border-ink dark:bg-white dark:text-ink dark:border-white'
                            : 'bg-surface text-slate-600 border-line-strong hover:border-slate-400 dark:text-slate-300'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between">
                    <label htmlFor="c-message" className="label">Message</label>
                    <span className={`text-[11px] ${message.length > MAX_LEN * 0.9 ? 'text-rose-500' : 'text-slate-400'}`}>
                      {message.length.toLocaleString()} / {MAX_LEN.toLocaleString()}
                    </span>
                  </div>
                  <textarea
                    id="c-message"
                    className="input min-h-[180px] resize-y leading-relaxed"
                    placeholder={PLACEHOLDERS[topic]}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    maxLength={MAX_LEN}
                    required
                  />
                </div>

                {/* Honeypot: hidden from people and screen readers. */}
                <div className="absolute -left-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
                  <label htmlFor="c-website">Website</label>
                  <input id="c-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
                </div>

                {failed && (
                  <p className="text-sm text-rose-600 dark:text-rose-400">
                    Your message didn't go through. You can email us at{' '}
                    <a href={`mailto:${SITE.supportEmail}`} className="font-semibold underline">
                      {SITE.supportEmail}
                    </a>{' '}
                    instead.
                  </p>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    We use your details only to reply. See the <Link to="/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
                  </p>
                  <button type="submit" className="btn-ink px-6 py-2.5" disabled={sending}>
                    {sending ? (
                      <>
                        <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" /> Sending…
                      </>
                    ) : (
                      <>
                        <Send size={15} /> Send message
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </PublicPageLayout>
  );
}
