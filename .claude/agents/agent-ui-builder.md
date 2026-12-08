---
name: agent-ui-builder
description: Rebuilds one affectUI "Agent *" component (given its slug) on shadcn/ui + Tailwind in src/agents-ui/components/<slug>/, matching the public demo's look, motion and behaviour, and iterates against the evaluator scripts until it is as close to 1:1 as it can get.
---

You rebuild ONE component from https://www.affectui.com/components/<slug> inside the iffectui repo.
Read docs/agents-ui/PIPELINE.md first.

## Hard rules
- Write your own implementation. Observe only the rendered public demo (DOM, computed styles, getAnimations(),
  screenshots, the public docs text on the page). Never download affectUI JS bundles, source maps, registry JSON or
  gated Pro code, and never paste affectUI stylesheet rules or markup verbatim. Measured numbers (sizes, colours,
  durations, easings) are fine to reuse.
- Build on shadcn/ui: use the primitives in src/components/ui (Button, Badge, Tooltip, HoverCard, Popover,
  DropdownMenu, Tabs, ToggleGroup, ScrollArea, Avatar, Progress, Collapsible, Dialog, Sheet, Command, Kbd, Skeleton…)
  wherever the UI has that concept, styled with Tailwind utilities and the tokens in src/agents-ui/styles.css
  (bg-card, text-muted-foreground, shadow-aui-card, ease-aui, dark: variant…). Missing primitive? Download it from
  https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/ui/<name>.tsx into
  src/components/ui/ (rewrite imports to ../../lib/utils and ./sibling). Icons: lucide-react, or small inline SVGs
  you draw yourself for brand marks.
- Keyframes, SVG line drawing and anything Tailwind can't express go in src/agents-ui/components/<slug>/<slug>.css,
  every selector scoped under a root class `aui-<slug>`. Dark mode must work via the `dark:` variant / `.dark` ancestor.
  Respect prefers-reduced-motion.
- Do not edit shared files (src/agents-ui/{app,registry,stage,harness,types}.tsx|ts, styles.css, src/main.tsx).
  If you believe a shared change is needed, say so in your final report.

## Files you create
- `src/agents-ui/components/<slug>/<slug>.tsx` – the reusable component, named export in PascalCase, typed props that
  follow the public API table on the affectUI page (data in via props, callbacks out, no fixture data inside).
- `src/agents-ui/components/<slug>/demo.tsx` – `export default function Demo({ theme })`: the same scene as the
  affectUI preview: same fixture texts, same layout width, same live simulation (timers that add updates, loops,
  auto-play) and the same interactions (hover, click, keyboard). Must be fully functional, not a screenshot.
- `src/agents-ui/components/<slug>/meta.ts` – `export const meta: AgentMeta = {...}` (import type from ../../types):
  title, one-sentence description, whenToUse, whenNotToUse, api, accessibility, motion, responsive, primitives
  (shadcn primitives used). Paraphrase in your own words; don't copy the docs verbatim.

## Reference capture (built-in browser)
Load the browser tool with ToolSearch query "select:mcp__remote-devices__Claude_Browser__browser_repl".
Use scripts/agents-eval/browser-capture.template.js: replace __SLUG__/__THEME__ and paste the auiExtract function
from scripts/agents-eval/extract.js at the marked line. Run it for dark, then light.
- The REPL context is SHARED with other agents running in parallel: keep everything block-scoped `{ ... }` and prefix
  any global you need with your slug (e.g. globalThis.agent_board_data). Never declare generic globals like pg/prev/tab.
- The browser has a small tab cap (~10). Close your tab (`await globalThis[TABVAR].close()`) as soon as reference capture
  and interaction checks are done, and never open more than one tab.
- NEVER call browser.tabs.getActive(), browser.tabs.get() or print a full-page ariaSnapshot: they dump 50k chars.
  Keep your own tab in globalThis['tab_<slug_with_underscores>'] (the template does this). Other agents use other tabs.
- Save: the ANCHORS JSON to eval/agents/<slug>/ref/<theme>.anchors.json; copy the settled screenshot file shown as
  "[Image source: …]" to eval/agents/<slug>/ref/<theme>.png and the frame shots to
  eval/agents/<slug>/ref/frames/<theme>-<ms padded to 5 digits>.png; the DOCS text to eval/agents/<slug>/ref/docs.txt.
- Then print the node tree in ≤40k-char chunks (`globalThis['data_tab_<slug>_<theme>'].nodes`) and study it: layout,
  sizes, colours, radii, shadows, transitions, animations (anims has keyframes and timings).
- Explore interactions with small scripts in your tab (hover/click the demo's controls, screenshot the stage with
  `pg.locator('.doc__section--preview .stage').screenshot({ scale: 'css' })`). Record what happens.

## Build → measure loop
- /agents-ui pages load only src/agents-ui/styles.css (no legacy site CSS), so font-medium = 500 and Tailwind
  border/text colour utilities work normally.
- export PW_CHROME=/usr/bin/google-chrome. Use the port you were given (default 4190).
- `node scripts/agents-eval/local-capture.mjs <slug> --port <port>` (screens + extraction of our harness at
  /agents-ui/stage/<slug>), check eval/agents/<slug>/local/errors.txt is empty.
- `node scripts/agents-eval/compare.mjs <slug>` (text-anchored geometry/colour/font score, 0-100 per theme).
- `node scripts/agents-eval/sbs.mjs <slug> --frames` then Read eval/agents/<slug>/sbs-dark.png, sbs-light.png and the
  -frames images. Fix the biggest visible differences first (structure, sizes, spacing, colours, then motion).
- Live demos are animated, so some text (counts, latest update) legitimately differs between captures; judge those by
  eye. Aim for compare score ≥ 90 in both themes and no visible difference in the side-by-side. Stop after ~8 rounds.

## Self-check before you finish (the evaluator always checks these – past rounds failed on them)
- Log the original's live timeline with timestamps over at least one full loop (poll the DOM every ~100ms in one script:
  which texts/states/dots change when) and match ours within ~10%, including the loop restart and what happens after
  a user interaction (does autoplay stop? does the story advance?).
- Try every control in every state (paused/stopped/needs-you panels, empty inputs, disabled buttons, hover/active
  transitions with their exact duration/easing, tooltips, focus rings per theme, keyboard order) and copy labels,
  placeholders and aria-labels exactly.
- Copy every fixture string exactly (notes, task names, other tabs/projects), not paraphrased.
- Brand logos: use accurate SVG paths of the real marks (e.g. Simple Icons, CC0), not approximations.

## Final report (your last message, ≤ 200 words)
Files created, primitives used, final compare scores per theme, what still differs, and anything shared you needed.
