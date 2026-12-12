import { type InputHTMLAttributes, forwardRef } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, id, className = '', ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
    return (
      <div className="flex flex-col gap-1 w-full">
        {label && (
          <label htmlFor={inputId} className="text-xs font-bold text-ink-primary uppercase tracking-wide">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={[
            'w-full min-h-[44px] rounded-lg px-3 py-2',
            'bg-cmd-well border text-sm text-ink-primary',
            'placeholder:text-ink-muted/60 transition-colors duration-150',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-cmd-navy focus-visible:ring-offset-1 focus-visible:ring-offset-cmd-ivory',
            error
              ? 'border-hazard-red focus-visible:ring-hazard-red'
              : 'border-cmd-steel hover:border-cmd-navy',
            props.disabled ? 'opacity-50 cursor-not-allowed border-dashed' : '',
            className,
          ].join(' ')}
          {...props}
        />
        {error && (
          <p role="alert" className="text-xs text-hazard-red font-medium flex items-center gap-1">
            <span aria-hidden="true">⚠</span> {error}
          </p>
        )}
        {hint && !error && (
          <p className="text-xs text-ink-muted">{hint}</p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
