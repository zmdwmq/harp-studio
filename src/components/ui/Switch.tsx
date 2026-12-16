import React from 'react';
import { cn } from './cn';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Accessible toggle switch styled with four-theme semantic tokens.
 */
export const Switch: React.FC<SwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  size = 'md',
  className,
}) => {
  const id = React.useId();

  const toggleButton = (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer items-center rounded-hs-pill border transition-colors duration-hs-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hs-accent/60 disabled:cursor-not-allowed disabled:opacity-45',
        size === 'sm' ? 'h-4 w-7' : 'h-5 w-9',
        checked
          ? 'border-transparent bg-hs-accent'
          : 'border-hs-border-strong bg-hs-surface-1',
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block rounded-full bg-white shadow-sm transition-transform duration-hs-fast',
          size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5',
          checked
            ? size === 'sm'
              ? 'translate-x-3.5'
              : 'translate-x-4'
            : 'translate-x-0.5',
        )}
      />
    </button>
  );

  if (!label && !description) {
    return <span className={className}>{toggleButton}</span>;
  }

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3',
        disabled && 'opacity-50',
        className,
      )}
    >
      <label
        htmlFor={id}
        className={cn('min-w-0 flex-1 select-none', !disabled && 'cursor-pointer')}
      >
        {label && <div className="text-hs-sm font-medium text-hs-text">{label}</div>}
        {description && <div className="text-hs-xs text-hs-muted">{description}</div>}
      </label>
      {toggleButton}
    </div>
  );
};
