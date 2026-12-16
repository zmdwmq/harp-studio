import React from 'react';
import { cn } from './cn';

export type CardVariant = 'panel' | 'card' | 'inset';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article';
  variant?: CardVariant;
  padding?: CardPadding;
  interactive?: boolean;
  active?: boolean;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  panel: 'rounded-hs-card border border-hs-border bg-hs-panel shadow-hs-panel',
  card: 'rounded-hs-card border border-hs-border bg-hs-card shadow-hs-card',
  inset: 'rounded-hs-card border border-hs-border bg-hs-bg',
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5',
};

export const Card: React.FC<CardProps> = ({
  as = 'div',
  variant = 'panel',
  padding = 'md',
  interactive = false,
  active = false,
  className,
  children,
  ...rest
}) => {
  const Tag = as;
  return (
    <Tag
      className={cn(
        VARIANT_CLASSES[variant],
        PADDING_CLASSES[padding],
        interactive && 'cursor-pointer transition duration-hs-fast hover:border-hs-border-strong',
        active && 'border-sky-400 bg-hs-accent-soft shadow-hs-glow',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
};

export interface CardHeaderProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const CardHeader: React.FC<CardHeaderProps> = ({
  icon,
  title,
  subtitle,
  badge,
  actions,
  className,
}) => {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-2', className)}>
      <div className="flex min-w-0 items-center gap-2">
        {icon && <span className="shrink-0">{icon}</span>}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-hs-sm font-semibold uppercase tracking-wider text-hs-muted">
              {title}
            </span>
            {badge}
          </div>
          {subtitle && <p className="text-hs-xs text-hs-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
};
