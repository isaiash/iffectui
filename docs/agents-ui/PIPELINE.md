# Agent components on shadcn/ui – coordinator, builder and evaluator

Goal: rebuild every "Agent *" component shown on https://www.affectui.com/components (33 as of Dec 2026, all Pro)
with shadcn/ui primitives, matching the public demo's look, motion and behaviour, as the base of an agents dashboard.

## Roles
- **Coordinator** (the main Claude session): keeps the list in `src/agents-ui/registry.ts`, launches builders in
  small parallel batches with distinct ports, then an evaluator per finished component, and sends the evaluator's
  fix list back to a builder until the verdict is `match` or the round budget is spent.
- **Builder** – `.claude/agents/agent-ui-builder.md`: one component per run.
- **Evaluator** – `.claude/agents/agent-ui-evaluator.md`: independent verdict, writes `evaluation.json`, which the
  showcase reads (status dot + report on each page).

## Layout
- `src/components/ui/` – shadcn/ui (new-york-v4) primitives, MIT, fetched from github.com/shadcn-ui/ui.
- `src/agents-ui/styles.css` – Tailwind v4 + shadcn tokens tuned to the measured affectUI Clean palette.
- `src/agents-ui/components/<slug>/` – `<slug>.tsx`, `demo.tsx`, `meta.ts`, optional `<slug>.css`, `evaluation.json`.
- `src/agents-ui/app.tsx` – showcase at `/agents-ui` (library grid) and `/agents-ui/<slug>` (detail page).
- `src/agents-ui/harness.tsx` – bare stage at `/agents-ui/stage/<slug>?theme=dark|light&w=894` used for comparisons.
- `scripts/agents-eval/` – `extract.js` (DOM observation, same code on both sites), `browser-capture.template.js`
  (reference capture in the built-in browser), `local-capture.mjs`, `compare.mjs`, `sbs.mjs`.
- `eval/agents/<slug>/` – references, local captures, side-by-sides and reports.

## The stage
affectUI previews render in a 894×(content+112) stage at a 1440×1000 viewport: padding 56px/45px, radius 18px,
background #fafafa light / #1f1f21 dark, Inter 13px. Our `Stage` reproduces it so coordinates line up.

## Provenance
Only the rendered public pages are observed. No affectUI Pro source, bundles or stylesheets are copied; the
`vendor/affectui` folder holds only the MIT edition (see its UPSTREAM.md) and is not used by these components.
