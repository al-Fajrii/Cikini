import { type ButtonHTMLAttributes, forwardRef } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const variantClasses: Record<Variant, string> = {
  primary:  'bg-cmd-navy text-white border-cmd-navy hover:bg-[#253d78] active:bg-[#1e3060]',
  secondary:'bg-cmd-cyan/40 text-ink-primary border-cmd-steel hover:bg-cmd-cyan/60',
  danger:   'bg-hazard-red text-white border-hazard-red hover:bg-red-600 active:bg-red-700',
  ghost:    'bg-transparent text-ink-primary border-transparent hover:bg-cmd-cyan/30',
};

const sizeClasses: Record<Size, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs',
  md: 'min-h-[44px] px-4 py-2 text-sm',
  lg: 'min-h-[48px] px-5 py-2.5 text-base',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading = false, disabled, className = '', children, ...props }, ref) => {
    const isDisabled = disabled || loading;
    return (
      <button
        ref={ref}
        disabled={isDisabled}
        className={[
          'inline-flex items-center justify-center gap-2 rounded-lg border font-bold',
          'transition-colors duration-150',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-cmd-navy focus-visible:ring-offset-2 focus-visible:ring-offset-cmd-ivory',
          isDisabled ? 'opacity-50 cursor-not-allowed border-dashed' : 'cursor-pointer',
          variantClasses[variant],
          sizeClasses[size],
          className,
        ].join(' ')}
        {...props}
      >
        {loading && (
          <span
            aria-hidden="true"
            className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0"
          />
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
