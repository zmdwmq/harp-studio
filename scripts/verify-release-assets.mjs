import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const errors = [];

function requireFile(relPath) {
  const full = path.join(root, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required file: ${relPath}`);
    return null;
  }
  return fs.readFileSync(full, 'utf8');
}

// 1. License & Third-Party Attribution
requireFile('LICENSE');
const thirdParty = requireFile('THIRD_PARTY_LICENSES.md');
if (thirdParty) {
  const requiredNotices = [
    'GeneralUser GS',
    'onnxruntime-web',
    'spessasynth',
    'cpal',
    'flacenc',
    'ed25519-dalek',
  ];
  for (const token of requiredNotices) {
    if (!thirdParty.includes(token)) {
      errors.push(`THIRD_PARTY_LICENSES.md missing required attribution: ${token}`);
    }
  }
}

// 2. Tauri CSP & Updater Security Baseline
const tauriConfRaw = requireFile('src-tauri/tauri.conf.json');
if (tauriConfRaw) {
  try {
    const conf = JSON.parse(tauriConfRaw);
    const csp = conf?.app?.security?.csp ?? '';
    if (!csp.includes("object-src 'none'")) {
      errors.push("tauri.conf.json CSP must enforce object-src 'none'");
    }
    if (!csp.includes("frame-ancestors 'none'")) {
      errors.push("tauri.conf.json CSP must enforce frame-ancestors 'none'");
    }
    if (csp.includes("'unsafe-eval'")) {
      errors.push("tauri.conf.json CSP must not allow 'unsafe-eval'");
    }
    if (!conf?.plugins?.updater?.pubkey) {
      errors.push('tauri.conf.json plugins.updater.pubkey must be configured');
    }
    const resources = conf?.bundle?.resources ?? [];
    if (!resources.includes('../THIRD_PARTY_LICENSES.md')) {
      errors.push('tauri.conf.json bundle.resources must include ../THIRD_PARTY_LICENSES.md');
    }
  } catch (err) {
    errors.push(`Failed to parse src-tauri/tauri.conf.json: ${err.message}`);
  }
}

// 3. ORT Wasm Lazy-Load Isolation Check on built dist/
const distIndexHtml = path.join(root, 'dist', 'index.html');
const distAssetsDir = path.join(root, 'dist', 'assets');
if (fs.existsSync(distIndexHtml) && fs.existsSync(distAssetsDir)) {
  const html = fs.readFileSync(distIndexHtml, 'utf8');
  if (html.includes('vendor-onnxruntime') || html.includes('ort-wasm')) {
    errors.push('dist/index.html must not eagerly load or preload vendor-onnxruntime / ort-wasm');
  }

  const entryJsFiles = fs
    .readdirSync(distAssetsDir)
    .filter((name) => /^index-.*\.js$/.test(name));
  for (const file of entryJsFiles) {
    const content = fs.readFileSync(path.join(distAssetsDir, file), 'utf8');
    if (content.includes('ort-wasm-simd')) {
      errors.push(`Main entry chunk ${file} must not statically reference ort-wasm-simd`);
    }
  }
} else {
  errors.push('dist/index.html or dist/assets missing; run npm run build:web first');
}

if (errors.length > 0) {
  console.error('[verify-release-assets] FAILED:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('[verify-release-assets] All license, security, and lazy-ORT checks passed.');
