import { describe, expect, it } from 'vitest';
import {
  PRO_PURCHASE_INFO,
  buildLicenseRequestMessage,
  formatLicenseError,
} from '../license';

describe('license UX helpers (error localization & request template)', () => {
  it('formats Rust verification errors into actionable zh/en/ja messages', () => {
    expect(
      formatLicenseError('License is bound to a different machine request code', 'zh')
    ).toContain('另一台电脑');
    expect(
      formatLicenseError('License is bound to a different machine request code', 'en')
    ).toContain('another machine request code');
    expect(
      formatLicenseError('License is bound to a different machine request code', 'ja')
    ).toContain('別の端末リクエストコード');

    expect(formatLicenseError('License signature verification failed', 'zh')).toContain(
      'HSPRO1...'
    );
    expect(formatLicenseError('Desktop runtime required', 'en')).toContain(
      'Windows desktop app'
    );
    expect(formatLicenseError('Invalid .hslic JSON format', 'ja')).toContain('HarpStudio Pro');
    expect(formatLicenseError('License content is empty', 'zh')).toContain('粘贴');
  });

  it('builds request template with version and request code in three locales', () => {
    const zh = buildLicenseRequestMessage('HSREQ-1234-5678-ABCD', 'v1.1.1', 'zh');
    expect(zh).toContain('v1.1.1');
    expect(zh).toContain('HSREQ-1234-5678-ABCD');

    const en = buildLicenseRequestMessage('HSREQ-1234-5678-ABCD', 'v1.1.1', 'en');
    expect(en).toContain('Request Code: HSREQ-1234-5678-ABCD');

    const ja = buildLicenseRequestMessage('HSREQ-1234-5678-ABCD', 'v1.1.1', 'ja');
    expect(ja).toContain('リクエストコード: HSREQ-1234-5678-ABCD');

    expect(PRO_PURCHASE_INFO.contactEmail).toBe('support@harpstudio.app');
    expect(PRO_PURCHASE_INFO.priceZh).toContain('¥68');
  });
});
