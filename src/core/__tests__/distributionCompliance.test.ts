import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..', '..', '..');

describe('M59: Windows Distribution & Compliance', () => {
  it('ships LICENSE and THIRD_PARTY_LICENSES.md covering all core assets & crates', () => {
    const licensePath = path.join(ROOT, 'LICENSE');
    const thirdPartyPath = path.join(ROOT, 'THIRD_PARTY_LICENSES.md');
    expect(fs.existsSync(licensePath)).toBe(true);
    expect(fs.existsSync(thirdPartyPath)).toBe(true);

    const thirdParty = fs.readFileSync(thirdPartyPath, 'utf8');
    for (const required of [
      'GeneralUser GS',
      'onnxruntime-web',
      'spessasynth_lib',
      '@breezystack/lamejs',
      'cpal',
      'flacenc',
      'ed25519-dalek',
      'tauri',
    ]) {
      expect(thirdParty).toContain(required);
    }
  });

  it('enforces Tauri CSP, updater pubkey, and license resource bundling', () => {
    const confRaw = fs.readFileSync(path.join(ROOT, 'src-tauri', 'tauri.conf.json'), 'utf8');
    const conf = JSON.parse(confRaw);
    const csp: string = conf?.app?.security?.csp ?? '';
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(typeof conf?.plugins?.updater?.pubkey).toBe('string');
    expect(conf.plugins.updater.pubkey.length).toBeGreaterThan(20);
    expect(conf?.bundle?.resources).toContain('../THIRD_PARTY_LICENSES.md');
    expect(conf?.bundle?.resources).toContain('../LICENSE');
  });

  it('keeps onnxruntime-web strictly dynamically imported inside jianpuYolo.ts', () => {
    const yoloSrc = fs.readFileSync(path.join(ROOT, 'src', 'core', 'jianpuYolo.ts'), 'utf8');
    expect(yoloSrc).toContain("await import('onnxruntime-web')");
    expect(yoloSrc).not.toMatch(/^\s*import\s+.*from\s+['"]onnxruntime-web['"]/m);

    const mainEntry = fs.readFileSync(path.join(ROOT, 'src', 'main.tsx'), 'utf8');
    expect(mainEntry).not.toContain('onnxruntime');
  });
});
