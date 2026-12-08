// Usage: node scripts/agents-eval/compare.mjs <slug> [--themes dark,light]
// Text-anchored comparison of eval/agents/<slug>/ref/<theme>.anchors.json (from affectui.com) against
// eval/agents/<slug>/local/<theme>.json (from our harness). Writes eval/agents/<slug>/compare.json and prints a summary.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const slug = args[0];
const themes = (args.includes('--themes') ? args[args.indexOf('--themes') + 1] : 'dark,light').split(',');
const dir = join(root, 'eval', 'agents', slug);
const norm = (t) => t.replace(/\s+/g, ' ').trim().toLowerCase();
const rgba = (c) => { const m = (c || '').match(/[\d.]+/g) || []; return [0, 1, 2].map((i) => Number(m[i] || 0)).concat(m[3] === undefined ? 1 : Number(m[3])); };
const colorDist = (a, b) => { const x = rgba(a), y = rgba(b); return Math.round(Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) + Math.abs(x[3] - y[3]) * 255); };

const report = { slug, themes: {} };
for (const theme of themes) {
  const refPath = join(dir, 'ref', `${theme}.anchors.json`);
  const locPath = join(dir, 'local', `${theme}.json`);
  if (!existsSync(refPath) || !existsSync(locPath)) { report.themes[theme] = { missing: [refPath, locPath].filter((p) => !existsSync(p)) }; continue; }
  const refRaw = JSON.parse(readFileSync(refPath, 'utf8'));
  const ref = Array.isArray(refRaw) ? { anchors: refRaw } : refRaw;
  const loc = JSON.parse(readFileSync(locPath, 'utf8'));
  const pool = loc.anchors.map((a) => ({ ...a, k: norm(a.text), used: false }));
  const rows = []; let geo = 0, col = 0, fnt = 0, found = 0;
  for (const a of ref.anchors) {
    const k = norm(a.text);
    const cands = pool.filter((p) => !p.used && p.k === k);
    if (!cands.length) { rows.push({ text: a.text, missing: true }); continue; }
    const best = cands.sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
    best.used = true; found++;
    const dx = Math.round((best.x - a.x) * 10) / 10, dy = Math.round((best.y - a.y) * 10) / 10, dw = Math.round((best.w - a.w) * 10) / 10;
    const cd = colorDist(best.color, a.color);
    const fontOk = best.font === a.font;
    const g = Math.max(0, 1 - (Math.abs(dx) + Math.abs(dy)) / 24);
    geo += g; col += cd <= 12 ? 1 : cd <= 40 ? 0.5 : 0; fnt += fontOk ? 1 : 0;
    if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5 || Math.abs(dw) > 3 || cd > 12 || !fontOk) rows.push({ text: a.text, dx, dy, dw, color: cd > 12 ? `${best.color} vs ref ${a.color}` : undefined, font: fontOk ? undefined : `${best.font} vs ref ${a.font}` });
  }
  const n = ref.anchors.length || 1;
  const extra = pool.filter((p) => !p.used).map((p) => p.text).slice(0, 30);
  const stage = ref.stage && loc.stage ? { ref: ref.stage, local: loc.stage, dh: Math.round(loc.stage.h - ref.stage.h), bgSame: colorDist(ref.stage.bg, loc.stage.bg) <= 3 } : undefined;
  const coverage = found / n;
  const score = Math.round(100 * (0.35 * coverage + 0.35 * (geo / n) + 0.15 * (col / n) + 0.15 * (fnt / n)) - (stage && Math.abs(stage.dh) > 4 ? Math.min(10, Math.abs(stage.dh) / 4) : 0));
  report.themes[theme] = { score, coverage: Math.round(coverage * 100), geometry: Math.round(100 * geo / n), color: Math.round(100 * col / n), font: Math.round(100 * fnt / n), stage, mismatches: rows.slice(0, 60), extraLocalText: extra, localAnims: loc.anims?.length ?? 0, refAnims: ref.anims?.length };
}
writeFileSync(join(dir, 'compare.json'), JSON.stringify(report, null, 1));
for (const [t, r] of Object.entries(report.themes)) {
  if (r.missing) { console.log(`${t}: missing ${r.missing.join(', ')}`); continue; }
  console.log(`${t}: score ${r.score} | text coverage ${r.coverage}% | geometry ${r.geometry} | color ${r.color} | font ${r.font} | stage Δh ${r.stage?.dh ?? '?'}px | mismatches ${r.mismatches.length} | extra local text ${r.extraLocalText.length}`);
}
console.log(`details: ${join(dir, 'compare.json')}`);
