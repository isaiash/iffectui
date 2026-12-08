// Usage: node scripts/agents-eval/local-capture.mjs <slug> [--port 4190] [--themes dark,light] [--frames 0,300,600,1200,2500,5000]
// Captures our harness stage the same way the reference was captured on affectui.com: 1440x1000 viewport, scale 1.
// Output: eval/agents/<slug>/local/{theme}.png, {theme}.json (auiExtract), frames/{theme}-{ms}.png
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const args = process.argv.slice(2);
const slug = args[0];
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i > -1 ? args[i + 1] : d; };
if (!slug) { console.error('slug required'); process.exit(1); }
const port = Number(opt('port', 4190));
const themes = opt('themes', 'dark,light').split(',');
const frames = opt('frames', '0,300,600,1200,2500,5000').split(',').filter(Boolean).map(Number);
const settle = Number(opt('settle', 6000));
const extractSrc = readFileSync(join(here, 'extract.js'), 'utf8');
const out = join(root, 'eval', 'agents', slug, 'local');
mkdirSync(join(out, 'frames'), { recursive: true });

async function up(url) { try { const r = await fetch(url); return r.ok; } catch { return false; } }
let server;
const base = `http://127.0.0.1:${port}`;
if (!(await up(base))) {
  server = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], { cwd: root, stdio: 'ignore', detached: true });
  for (let i = 0; i < 60 && !(await up(base)); i++) await new Promise((r) => setTimeout(r, 500));
}
const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
const errors = [];
try {
  for (const theme of themes) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(`${theme}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${theme} console: ${m.text()}`); });
    await page.goto(`${base}/agents-ui/stage/${slug}?theme=${theme}&w=894`);
    await page.waitForSelector('[data-aui-look] > *', { timeout: 15000 });
    await page.evaluate(() => document.fonts.ready);
    const stage = page.locator('[data-aui-stage]');
    // Motion frames, measured from a fresh mount (same as clicking "Reset preview" on affectUI).
    await page.evaluate(() => (window).__auiReset?.());
    const t0 = Date.now();
    for (const ms of frames) {
      const wait = ms - (Date.now() - t0);
      if (wait > 0) await page.waitForTimeout(wait);
      await stage.screenshot({ path: join(out, 'frames', `${theme}-${String(ms).padStart(5, '0')}.png`) });
    }
    const left = settle - (Date.now() - t0);
    if (left > 0) await page.waitForTimeout(left);
    await stage.screenshot({ path: join(out, `${theme}.png`) });
    const json = await page.evaluate(`(${extractSrc})('[data-aui-stage]', '[data-aui-look]', 450)`);
    writeFileSync(join(out, `${theme}.json`), json);
    await page.close();
  }
} finally {
  await browser.close();
  if (server) try { process.kill(-server.pid); } catch {}
}
writeFileSync(join(out, 'errors.txt'), errors.join('\n'));
console.log(`captured ${slug} -> ${out}${errors.length ? `\n${errors.length} runtime errors (see errors.txt)` : ''}`);
