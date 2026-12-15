import { Sparkles } from 'lucide-react';

/** Balqen logo: lime tile + wordmark. `tone` picks wordmark color for the surface it sits on. */
export default function BrandMark({
  size = 'md',
  tone = 'auto',
  showText = true,
}: {
  size?: 'sm' | 'md';
  tone?: 'auto' | 'light';
  showText?: boolean;
}) {
  const tile = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  const icon = size === 'sm' ? 16 : 20;
  return (
    <div className="flex items-center gap-2.5">
      <div className={`${tile} bg-accent text-accent-fg flex items-center justify-center shrink-0`}>
        <Sparkles size={icon} strokeWidth={2.4} />
      </div>
      {showText && (
        <span
          className={`font-extrabold tracking-tight ${size === 'sm' ? 'text-base' : 'text-lg'} ${
            tone === 'light' ? 'text-white' : 'text-slate-900 dark:text-white'
          }`}
        >
          Balqen
        </span>
      )}
    </div>
  );
}
