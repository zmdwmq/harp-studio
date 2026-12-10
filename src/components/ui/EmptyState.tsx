import React from 'react';
import { cn } from './cn';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  hints?: string[];
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  hints,
  action,
  compact = false,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-hs-card border border-dashed border-hs-border bg-hs-bg px-4 text-center',
        compact ? 'py-4' : 'py-8',
        className,
      )}
    >
      {icon && (
        <span className="flex h-8 w-8 items-center justify-center rounded-hs-control border border-hs-border bg-hs-card text-hs-muted">
          {icon}
        </span>
      )}
      <div className="space-y-0.5">
        <div className="text-hs-sm font-medium text-hs-sub">{title}</div>
        {description && <div className="text-hs-xs text-hs-muted">{description}</div>}
      </div>
      {hints && hints.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
          {hints.map((hint) => (
            <span
              key={hint}
              className="rounded-hs-control border border-hs-border bg-hs-panel px-2 py-0.5 font-mono text-hs-2xs text-hs-muted"
            >
              {hint}
            </span>
          ))}
        </div>
      )}
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
};
