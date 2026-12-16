import { describe, expect, it } from 'vitest';
import { JAM_STYLES } from '../jamStyles';
import { auditAllJamStyles, extractJamStyleFingerprint } from '../jamStyleAudit';

describe('jamStyleAudit', () => {
  it('verifies all 16 accompaniment styles are measurably distinct from one another', () => {
    expect(JAM_STYLES.length).toBe(16);
    const report = auditAllJamStyles(0.22);
    expect(report.pairsChecked).toBe((16 * 15) / 2);
    expect(report.violations).toEqual([]);
    expect(report.minDistance).toBeGreaterThanOrEqual(0.22);
  });

  it('distinguishes drumless classical styles from drum-driven band grooves', () => {
    const classical = extractJamStyleFingerprint(
      JAM_STYLES.find((s) => s.id === 'classical_piano_arp')!,
    );
    const rock = extractJamStyleFingerprint(
      JAM_STYLES.find((s) => s.id === 'blues_rock')!,
    );
    expect(classical.hasDrums).toBe(false);
    expect(rock.hasDrums).toBe(true);
    expect(classical.arpeggioSustain).toBe(true);
  });
});
