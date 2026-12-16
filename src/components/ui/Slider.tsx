import React from 'react';
import { cn } from './cn';

export interface SliderProps {
  label?: React.ReactNode;
  valueText?: React.ReactNode;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  labelWidthClass?: string;
  valueWidthClass?: string;
  title?: string;
  ariaLabel?: string;
  className?: string;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  valueText,
  min,
  max,
  step,
  value,
  onChange,
  disabled = false,
  labelWidthClass = 'w-20',
  valueWidthClass = 'w-14',
  title,
  ariaLabel,
  className,
}) => {
  return (
    <div className={cn('flex items-center gap-2', className)} title={title}>
      {label !== undefined && (
        <span className={cn('shrink-0 truncate text-hs-xs text-hs-muted', labelWidthClass)}>
          {label}
        </span>
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1"
      />
      {valueText !== undefined && (
        <span
          className={cn(
            'shrink-0 text-right font-mono text-hs-xs text-hs-accent',
            valueWidthClass,
          )}
        >
          {valueText}
        </span>
      )}
    </div>
  );
};
