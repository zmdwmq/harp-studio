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
  primary:
    'border border-transparent bg-hs-accent text-hs-accent-fg font-bold shadow-hs-card hover:bg-hs-accent-hover',
  secondary:
    'border border-hs-border bg-hs-card text-hs-sub hover:border-hs-border-strong hover:text-hs-text',
  subtle:
    'border border-hs-border bg-hs-surface-1 text-hs-muted hover:border-hs-accent/60 hover:text-hs-accent',
  ghost: 'border border-transparent text-hs-muted hover:bg-hs-hover hover:text-hs-text',
  'accent-soft':
    'border border-hs-accent/35 bg-hs-accent-soft text-hs-accent hover:bg-hs-accent/20',
  success:
    'border border-hs-good/35 bg-hs-good-soft text-hs-good-fg hover:bg-hs-good/20',
  warning:
    'border border-hs-warn/35 bg-hs-warn-soft text-hs-warn-fg hover:bg-hs-warn/20',
  danger:
    'border border-hs-danger/35 bg-hs-danger-soft text-hs-danger-fg hover:bg-hs-danger/20',
};

const ACTIVE_CLASS = 'border-hs-accent/70 bg-hs-accent-soft text-hs-accent';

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
          'inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap transition duration-hs-fast active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-45 disabled:pointer-events-none',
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
