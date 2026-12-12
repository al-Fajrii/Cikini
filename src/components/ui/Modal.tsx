import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

const sizeClasses = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg' };

export function Modal({ open, onClose, title, children, footer, size = 'md' }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open) { el.showModal(); } else { el.close(); }
  }, [open]);

  function handleBackdropClick(e: React.MouseEvent<HTMLDialogElement>) {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
      onClose();
    }
  }

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={handleBackdropClick}
      className={[
        'w-full rounded-2xl p-0 shadow-tactical',
        'bg-cmd-ivory border border-cmd-steel text-ink-primary',
        'backdrop:bg-ink-primary/60 backdrop:backdrop-blur-sm',
        sizeClasses[size],
      ].join(' ')}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-cmd-steel/50">
        <h2 className="text-lg font-bold text-ink-primary leading-tight">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup modal"
          className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-cmd-cyan/30 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cmd-navy"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="px-5 py-4 tactical-scroll overflow-y-auto max-h-[60vh]">
        {children}
      </div>

      {/* Footer */}
      {footer && (
        <div className="px-5 py-4 border-t border-cmd-steel/50 flex items-center justify-end gap-2 flex-wrap">
          {footer}
        </div>
      )}
    </dialog>
  );
}
