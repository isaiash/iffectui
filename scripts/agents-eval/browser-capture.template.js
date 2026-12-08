// Paste into the built-in browser (browser_repl) after replacing __SLUG__ and __THEME__ and pasting extract.js where marked.
// Uses its own tab per slug so several agents can work in parallel. Prints: docs text, anchors JSON (save it to
// eval/agents/<slug>/ref/<theme>.anchors.json), then the full node tree in chunks. Screenshots go to the tool output:
// copy their "[Image source: …]" files to eval/agents/<slug>/ref/.
// Everything is block-scoped: the REPL context is shared with other agents, so never declare generic globals.
{
const SLUG = '__SLUG__', THEME = '__THEME__';
const TABVAR = 'tab_' + SLUG.replace(/-/g, '_');
if (!globalThis[TABVAR]) globalThis[TABVAR] = await browser.tabs.create('about:blank');
const pg = globalThis[TABVAR].page;
await pg.setViewportSize({ width: 1440, height: 1000 });
if (!(await pg.url()).includes('/components/' + SLUG)) await pg.goto('https://www.affectui.com/components/' + SLUG);
for (const n of ['Decline', 'Close']) { const b = pg.getByRole('button', { name: n, exact: true }); if (await b.count()) await b.first().click({ timeout: 1500 }).catch(() => {}); }
const prev = pg.locator('.doc__section--preview');
await prev.getByRole('radio', { name: THEME === 'dark' ? 'Dark theme' : 'Light theme' }).click();
await prev.locator('.stage').scrollIntoViewIfNeeded();
// Motion frames after a fresh start
await prev.getByRole('button', { name: 'Reset preview' }).click();
const t0 = Date.now();
for (const ms of [0, 300, 600, 1200, 2500]) { const w = ms - (Date.now() - t0); if (w > 0) await pg.waitForTimeout(Math.min(1000, w)); while (Date.now() - t0 < ms) await pg.waitForTimeout(Math.min(1000, ms - (Date.now() - t0))); console.log('frame', ms); await prev.locator('.stage').screenshot({ scale: 'css' }); }
while (Date.now() - t0 < 6000) await pg.waitForTimeout(Math.min(1000, 6000 - (Date.now() - t0)));
console.log('settled (6000ms)'); await prev.locator('.stage').screenshot({ scale: 'css' });
// ---- paste the whole auiExtract function from scripts/agents-eval/extract.js here ----
const data = JSON.parse(await pg.evaluate(`(${auiExtract.toString()})('.doc__section--preview .stage', '.doc__section--preview .stage__look', 450)`));
globalThis['data_' + TABVAR + '_' + THEME] = data;
console.log('ANCHORS', JSON.stringify({ stage: data.stage, anchors: data.anchors, anims: data.anims.map(({ kf, ...a }) => a) }));
// Docs (When to use, API, Accessibility, Motion, Responsive, Notes for AI) – only needed once per slug
if (THEME === 'dark') console.log('DOCS', await pg.evaluate(() => [...document.querySelectorAll('.doc__section')].filter((s) => !s.classList.contains('doc__section--preview')).map((s) => s.innerText).join('\n\n').slice(0, 9000)));
}
// Next calls: print the node tree in chunks, e.g. console.log(JSON.stringify(globalThis['data_tab_agent_board_dark'].nodes).slice(0, 40000))
