import { CheckCircle2 } from 'lucide-react';
import BrandMark from './BrandMark';

// Illustrative bar heights for the preview card (sample data, not the user's).
const SAMPLE_BARS = [38, 52, 44, 66, 58, 74, 61, 82, 70, 90, 78, 96];

/** Left-hand ink panel shared by the sign-in and sign-up screens (desktop only). */
export default function AuthShowcase({
  title,
  subtitle,
  points,
}: {
  title: string;
  subtitle: string;
  points: string[];
}) {
  return (
    <div className="hidden lg:flex flex-1 p-3">
      <div className="ink-card flex-1 flex flex-col justify-between p-10 xl:p-12">
        <div className="absolute -top-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-accent/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -left-24 w-[28rem] h-[28rem] rounded-full bg-brand-500/25 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <BrandMark tone="light" />
        </div>

        <div className="relative z-10 max-w-md space-y-8">
          <div>
            <h2 className="text-3xl xl:text-[40px] font-extrabold text-white leading-[1.1] tracking-tight">{title}</h2>
            <p className="mt-4 text-sm text-ink-muted leading-relaxed">{subtitle}</p>
          </div>

          {/* Product preview */}
          <div className="rounded-3xl bg-white/[0.06] border border-white/10 p-5 backdrop-blur-sm" aria-hidden="true">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">Total balance</p>
                <p className="mt-1 text-2xl font-extrabold text-white tracking-tight">৳1,24,560</p>
              </div>
              <span className="rounded-full bg-accent/15 text-accent text-[11px] font-semibold px-2.5 py-1">4.2 mo runway</span>
            </div>
            <div className="mt-5 flex items-end gap-1.5 h-20">
              {SAMPLE_BARS.map((h, i) => (
                <div
                  key={i}
                  className={`flex-1 rounded-t-[4px] ${i === SAMPLE_BARS.length - 1 ? 'bg-accent' : 'bg-white/15'}`}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
            <p className="mt-3 text-[10px] text-ink-muted/70">Sample data</p>
          </div>

          <ul className="space-y-2.5">
            {points.map((text) => (
              <li key={text} className="flex items-center gap-3 text-sm text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 text-xs text-ink-muted">© {new Date().getFullYear()} Balqen</div>
      </div>
    </div>
  );
}
