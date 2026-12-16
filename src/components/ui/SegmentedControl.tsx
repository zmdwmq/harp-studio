import React from 'react';
import { cn } from './cn';

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: React.ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string | number> {
  value: T;
  onChange: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  ariaLabel?: string;
  className?: string;
}

/**
 * Compact segmented control for mutually exclusive view/mode options.
 */
export function SegmentedControl<T extends string | number>({
  value,
  onChange,
  options,
  size = 'md',
  fullWidth = false,
  ariaLabel,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-hs-control border border-hs-border bg-hs-surface-1 p-0.5',
        fullWidth && 'flex w-full',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-[calc(var(--hs-radius-control)-2px)] font-medium whitespace-nowrap transition duration-hs-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hs-accent/60 disabled:pointer-events-none disabled:opacity-45',
              size === 'sm' ? 'px-2.5 py-1 text-hs-xs' : 'px-3 py-1.5 text-hs-sm',
              fullWidth && 'flex-1',
              active
                ? 'border border-hs-border-strong/50 bg-hs-panel text-hs-text shadow-hs-card font-semibold'
                : 'border border-transparent text-hs-muted hover:text-hs-text',
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
