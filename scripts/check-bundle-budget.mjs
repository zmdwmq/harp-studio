import fs from 'node:fs';
import path from 'node:path';

const assetsDir = path.resolve(process.cwd(), 'dist', 'assets');
if (!fs.existsSync(assetsDir)) {
  console.error(`[bundle-budget] Missing build output directory: ${assetsDir}`);
  process.exit(1);
}

const files = fs.readdirSync(assetsDir).map((name) => {
  const fullPath = path.join(assetsDir, name);
  const sizeKb = fs.statSync(fullPath).size / 1024;
  return { name, sizeKb };
});

// M53 baseline + 10% budget ceiling
const CHUNK_BUDGETS = [
  { label: 'index entry JS', pattern: /^index-.*\.js$/, maxKb: 305, required: true },
  { label: 'practice-panels JS', pattern: /^practice-panels-.*\.js$/, maxKb: 410, required: true },
  { label: 'audio-engine JS', pattern: /^audio-engine-.*\.js$/, maxKb: 260, required: true },
  { label: 'vendor-spessasynth JS', pattern: /^vendor-spessasynth-.*\.js$/, maxKb: 960, required: true },
  { label: 'vendor-onnxruntime JS', pattern: /^vendor-onnxruntime-.*\.js$/, maxKb: 450, required: true },
  { label: 'ort-wasm (lazy)', pattern: /^ort-wasm-.*\.wasm$/, maxKb: 31800, required: false },
];

const TOTAL_NON_WASM_BUDGET_KB = 3230;

let failed = false;
console.log('=== HarpStudio Bundle Budget Report (M53 baseline + 10%) ===');

for (const rule of CHUNK_BUDGETS) {
  const matched = files.filter((f) => rule.pattern.test(f.name));
  if (matched.length === 0) {
    if (rule.required) {
      console.error(`FAIL  ${rule.label.padEnd(24)} MISSING`);
      failed = true;
    }
    continue;
  }
  const totalKb = matched.reduce((acc, f) => acc + f.sizeKb, 0);
  const pct = ((totalKb / rule.maxKb) * 100).toFixed(1);
  const ok = totalKb <= rule.maxKb;
  if (!ok) failed = true;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${rule.label.padEnd(24)} ${totalKb.toFixed(1).padStart(8)} KB / ${String(rule.maxKb).padStart(6)} KB (${pct}%)`,
  );
}

const totalNonWasmKb = files
  .filter((f) => !f.name.endsWith('.wasm'))
  .reduce((acc, f) => acc + f.sizeKb, 0);
const totalPct = ((totalNonWasmKb / TOTAL_NON_WASM_BUDGET_KB) * 100).toFixed(1);
const totalOk = totalNonWasmKb <= TOTAL_NON_WASM_BUDGET_KB;
if (!totalOk) failed = true;
console.log(
  `${totalOk ? 'PASS' : 'FAIL'}  ${'Total JS+CSS (non-wasm)'.padEnd(24)} ${totalNonWasmKb.toFixed(1).padStart(8)} KB / ${String(TOTAL_NON_WASM_BUDGET_KB).padStart(6)} KB (${totalPct}%)`,
);

if (failed) {
  console.error('\n[bundle-budget] One or more bundle budgets exceeded!');
  process.exit(1);
}
console.log('\n[bundle-budget] All bundle budgets within +10% threshold.');
