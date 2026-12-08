// Usage: node scripts/agents-eval/sbs.mjs <slug> [--themes dark,light] [--frames]
// Builds side-by-side images (affectUI reference left, ours right, same width) for visual review:
// eval/agents/<slug>/sbs-<theme>.png. Reference images: eval/agents/<slug>/ref/<theme>.png (+ ref/frames/<theme>-<ms>.png).
import { chromium } from '@playwright/test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const slug = args[0];
const themes = (args.includes('--themes') ? args[args.indexOf('--themes') + 1] : 'dark,light').split(',');
const dir = join(root, 'eval', 'agents', slug);
const uri = (p) => `data:image/${p.endsWith('.jpg') ? 'jpeg' : 'png'};base64,${readFileSync(p).toString('base64')}`;
const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1460, height: 800 }, deviceScaleFactor: 1 });
async function shot(pairs, out) {
  const rows = pairs.map(([label, a, b]) => `<div class=row><h3>${label}</h3><div class=pair><figure><figcaption>affectUI</figcaption>${a ? `<img src="${uri(a)}">` : '<p>missing</p>'}</figure><figure><figcaption>iffectUI (shadcn)</figcaption>${b ? `<img src="${uri(b)}">` : '<p>missing</p>'}</figure></div></div>`).join('');
  await page.setContent(`<style>body{margin:0;padding:12px;background:#777;font:12px sans-serif;color:#fff}h3{margin:6px 0}.pair{display:flex;gap:12px}figure{margin:0;width:710px}img{width:710px;display:block}figcaption{padding:2px 0}</style>${rows}`);
  await page.screenshot({ path: out, fullPage: true });
  console.log(out);
}
for (const theme of themes) {
  const ref = ['png', 'jpg'].map((e) => join(dir, 'ref', `${theme}.${e}`)).find(existsSync);
  const loc = join(dir, 'local', `${theme}.png`);
  await shot([[`${theme} · settled`, ref, existsSync(loc) ? loc : undefined]], join(dir, `sbs-${theme}.png`));
  if (args.includes('--frames')) {
    const fr = existsSync(join(dir, 'ref', 'frames')) ? readdirSync(join(dir, 'ref', 'frames')).filter((f) => f.startsWith(theme)).sort() : [];
    const pairs = fr.map((f) => { const ms = f.match(/-(\d+)\./)?.[1]; const l = join(dir, 'local', 'frames', `${theme}-${ms}.png`); return [`${theme} · ${Number(ms)}ms`, join(dir, 'ref', 'frames', f), existsSync(l) ? l : undefined]; });
    if (pairs.length) await shot(pairs, join(dir, `sbs-${theme}-frames.png`));
  }
}
await browser.close();
