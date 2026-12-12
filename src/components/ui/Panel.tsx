import { type ReactNode } from 'react';

export interface PanelProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  scrollable?: boolean;
}

export function Panel({ title, subtitle, children, footer, className = '', scrollable = false }: PanelProps) {
  return (
    <div className={['flex flex-col bg-cmd-well border border-cmd-steel rounded-2xl shadow-tactical overflow-hidden', className].join(' ')}>
      {(title || subtitle) && (
        <div className="px-4 py-3 border-b border-cmd-steel/50 shrink-0">
          {title && <h3 className="text-base font-bold text-ink-primary leading-tight">{title}</h3>}
          {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
        </div>
      )}
      <div className={['flex-1 min-h-0 p-4', scrollable ? 'overflow-y-auto tactical-scroll' : ''].join(' ')}>
        {children}
      </div>
      {footer && (
        <div className="px-4 py-3 border-t border-cmd-steel/50 shrink-0">
          {footer}
        </div>
      )}
    </div>
  );
}
