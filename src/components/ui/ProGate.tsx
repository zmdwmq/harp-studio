import React from 'react';
import { Crown, Lock } from 'lucide-react';
import { AppLocale, TRANSLATIONS } from '../../core/i18n';
import { ProFeatureKey, requestProUpgrade, useLicense } from '../../core/license';
import { safeGetItem } from '../../core/safeStorage';
import { STORAGE_KEYS } from '../../core/storageKeys';
import { Button } from './Button';
import { Card } from './Card';

export const ProBadge: React.FC<{
  unlocked?: boolean;
  className?: string;
}> = ({ unlocked = false, className = '' }) => (
  <span
    className={`inline-flex items-center gap-0.5 rounded-hs-pill border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
      unlocked
        ? 'border-amber-400/40 bg-hs-warn-soft text-hs-warn-fg'
        : 'border-amber-500/35 bg-amber-500/10 text-hs-warn-fg'
    } ${className}`}
  >
    <Crown className="h-2.5 w-2.5" />
    PRO
  </span>
);

function resolveGateLocale(explicit?: AppLocale): AppLocale {
  if (explicit) return explicit;
  const saved = safeGetItem(STORAGE_KEYS.locale) ?? safeGetItem(STORAGE_KEYS.localeLegacy);
  if (saved === 'zh' || saved === 'en' || saved === 'ja') return saved;
  return 'zh';
}

export interface ProGateProps {
  feature: ProFeatureKey;
  featureLabel: string;
  description?: string;
  locale?: AppLocale;
  mode?: 'block' | 'inline';
  children: React.ReactNode;
}

export const ProGate: React.FC<ProGateProps> = ({
  feature,
  featureLabel,
  description,
  locale,
  mode = 'block',
  children,
}) => {
  const { isPro } = useLicense();
  if (isPro) {
    return <>{children}</>;
  }
  const lt = TRANSLATIONS[resolveGateLocale(locale)].license;

  if (mode === 'inline') {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => requestProUpgrade(feature, featureLabel)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            requestProUpgrade(feature, featureLabel);
          }
        }}
        className="inline-flex cursor-pointer items-center gap-1.5 opacity-80 hover:opacity-100 transition duration-hs-fast"
        title={`${featureLabel}（${lt.inlineGateSuffix}）`}
      >
        <Lock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
        <span>{featureLabel}</span>
        <ProBadge />
      </div>
    );
  }

  return (
    <Card variant="inset" padding="md" className="flex flex-col items-center justify-center gap-3 py-8 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-500/35 bg-hs-warn-soft text-hs-warn-fg">
        <Lock className="h-5 w-5" />
      </div>
      <div className="space-y-1 max-w-md">
        <div className="flex items-center justify-center gap-2 text-hs-base font-semibold text-hs-text">
          <span>{featureLabel}</span>
          <ProBadge />
        </div>
        <p className="text-hs-xs text-hs-muted leading-relaxed">
          {description ?? lt.defaultGateDesc}
        </p>
      </div>
      <Button
        type="button"
        variant="primary"
        size="sm"
        pill
        leftIcon={<Crown className="h-3.5 w-3.5" />}
        onClick={() => requestProUpgrade(feature, featureLabel)}
      >
        {lt.unlockBtn}
      </Button>
    </Card>
  );
};
