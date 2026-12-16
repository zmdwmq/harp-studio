import React from 'react';
import { cn } from './cn';

export type PillVariant =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'draw'
  | 'slide'
  | 'indigo';

export type PillSize = '2xs' | 'xs' | 'sm';

export interface PillProps {
  variant?: PillVariant;
  size?: PillSize;
  mono?: boolean;
  dot?: boolean;
  active?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  title?: string;
  className?: string;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<PillSize, string> = {
  '2xs': 'px-1.5 py-0.5 text-hs-2xs',
  xs: 'px-2 py-0.5 text-hs-xs',
  sm: 'px-2.5 py-1 text-hs-sm',
};

const VARIANT_CLASSES: Record<PillVariant, string> = {
  neutral: 'border-hs-border bg-hs-bg text-hs-muted',
  accent: 'border-sky-500/35 bg-hs-accent-soft text-hs-accent',
  success: 'border-emerald-500/35 bg-hs-good-soft text-hs-good-fg',
  warning: 'border-amber-500/35 bg-hs-warn-soft text-hs-warn-fg',
  danger: 'border-rose-500/35 bg-hs-danger-soft text-hs-danger-fg',
  draw: 'border-orange-500/35 bg-orange-500/15 text-orange-300',
  slide: 'border-teal-500/35 bg-teal-500/15 text-teal-300',
  indigo: 'border-indigo-400/35 bg-indigo-500/20 text-indigo-300',
};

const DOT_CLASSES: Record<PillVariant, string> = {
  neutral: 'bg-slate-400',
  accent: 'bg-sky-400',
  success: 'bg-emerald-400',
  warning: 'bg-amber-400',
  danger: 'bg-rose-400',
  draw: 'bg-orange-400',
  slide: 'bg-teal-400',
  indigo: 'bg-indigo-400',
};

export const Pill: React.FC<PillProps> = ({
  variant = 'neutral',
  size = 'xs',
  mono = false,
  dot = false,
  active = false,
  onClick,
  title,
  className,
  children,
}) => {
  const sharedClass = cn(
    'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-hs-pill border font-medium leading-none transition duration-hs-fast',
    SIZE_CLASSES[size],
    VARIANT_CLASSES[variant],
    mono && 'font-mono',
    active && 'ring-1 ring-sky-400/60',
    onClick && 'cursor-pointer hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70',
    className,
  );

  const inner = (
    <>
      {dot && <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', DOT_CLASSES[variant])} />}
      {children}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} title={title} className={sharedClass}>
        {inner}
      </button>
    );
  }

  return (
    <span title={title} className={sharedClass}>
      {inner}
    </span>
  );
};
