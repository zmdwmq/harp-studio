import React from 'react';
import { cn } from './cn';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'subtle'
  | 'ghost'
  | 'accent-soft'
  | 'success'
  | 'warning'
  | 'danger';

export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  active?: boolean;
  pill?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'px-2 py-0.5 text-hs-2xs',
  sm: 'px-2.5 py-1 text-hs-sm',
  md: 'px-3 py-1.5 text-hs-sm',
  lg: 'px-4 py-2 text-hs-md font-semibold',
  icon: 'p-1.5',
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'border border-transparent bg-sky-500 text-slate-950 font-bold hover:bg-sky-400',
  secondary:
    'border border-hs-border bg-hs-card text-hs-sub hover:border-hs-border-strong hover:text-hs-text',
  subtle:
    'border border-hs-border bg-hs-bg text-hs-muted hover:border-sky-400 hover:text-sky-300',
  ghost: 'border border-transparent text-hs-muted hover:bg-hs-hover hover:text-hs-text',
  'accent-soft': 'border border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25',
  success:
    'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25',
  warning: 'border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25',
  danger: 'border border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20',
};

const ACTIVE_CLASS = 'border-sky-400 bg-sky-500/20 text-sky-300';

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      active = false,
      pill = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      type = 'button',
      className,
      children,
      ...rest
    },
    ref,
  ) => {
    const showActiveTint =
      active && (variant === 'secondary' || variant === 'subtle' || variant === 'ghost');

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap transition duration-hs-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-45 disabled:pointer-events-none',
          pill ? 'rounded-hs-pill' : 'rounded-hs-control',
          SIZE_CLASSES[size],
          VARIANT_CLASSES[variant],
          showActiveTint && ACTIVE_CLASS,
          fullWidth && 'w-full',
          className,
        )}
        {...rest}
      >
        {leftIcon}
        {children}
        {rightIcon}
      </button>
    );
  },
);

Button.displayName = 'Button';
