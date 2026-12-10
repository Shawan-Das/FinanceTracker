import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { acquireScrollLock } from '../utils/scrollLock';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}

// Modals can stack (e.g. Loan details → Voucher). Track open ones so one
// Escape press closes only the top modal. Scroll locking is ref-counted in
// utils/scrollLock so closing one overlay never unlocks the page under another.
const openStack: string[] = [];

export default function Modal({ isOpen, onClose, title, children, maxWidth = 'max-w-lg' }: ModalProps) {
  const id = useId();
  const titleId = `${id}-title`;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    openStack.push(id);
    const releaseScroll = acquireScrollLock();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openStack[openStack.length - 1] === id) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      const idx = openStack.lastIndexOf(id);
      if (idx !== -1) openStack.splice(idx, 1);
      releaseScroll();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, id]);

  if (!isOpen) return null;

  // Phones: bottom sheet sized to the *visible* viewport (dvh), so the end of
  // the content is never hidden behind the browser toolbar or home indicator.
  // sm+: centered dialog.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6">
      <div
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm animate-in fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative z-10 ${maxWidth} w-full max-h-sheet sm:max-h-dialog
                    flex flex-col overflow-hidden bg-surface border border-line shadow-2xl
                    rounded-t-3xl sm:rounded-2xl animate-in fade-in slide-in-from-bottom-2 duration-200`}
      >
        {/* Grab handle (phones) */}
        <div className="sm:hidden flex justify-center pt-2 pb-1 shrink-0" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-line shrink-0">
          <h2
            id={titleId}
            className="min-w-0 text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-snug"
          >
            {title}
          </h2>
          <button onClick={onClose} className="icon-btn w-8 h-8 shrink-0" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6
                     pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 text-slate-800 dark:text-slate-200"
        >
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
