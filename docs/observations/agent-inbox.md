# Agent Inbox observations

Reference: [public Agent Inbox preview and API notes](https://www.affectui.com/components/agent-inbox). Only the rendered page and public documentation were used, not gated downloads, application bundles or source maps. The local demo uses fixture state and never runs an external task. It is separate from the MIT registry.

## Measurement

Compared the component bounds (not the surrounding documentation stage) in Playwright Chromium on macOS, device scale 1, reduced motion. At a 1440px viewport both previews had a 718px inbox. At 390px the inbox was 326px wide; the view picker was hidden and lanes stacked while retaining card styling. With the migration card expanded, the following values agreed between the public preview and local build, rounded to CSS pixels:

| Metric | Clean | Classic |
|---|---:|---:|
| Desktop board lane widths | 234px | 234px |
| Desktop board lane gap | 8px | 4px |
| Desktop board first lane top, relative to inbox | 44px | 56px |
| Desktop board first card top | 82px | 88px |
| Desktop board inbox height | 615px | 628px |
| Desktop explicit List height | 867px | 904px |
| 390px viewport stacked inbox height | 950px | 985px |
| Tile radius | 10px | 16px |
| Tile fill, light / dark | `#fff` / `#1e1e20` | `#fff` / `#1c1c1f` |

Verified public interaction: the migration starts expanded in the settled desktop preview, opening another card closes it, Escape returns focus, and approving/rejecting/retrying changes status while the task can remain expanded. The inbox shows the last four timeline entries. The recreation implements the public callback behavior and local fallback status changes; Board/List state is retained when switching theme or variant.

## Limits

These are geometry and palette measurements, not a pixel-diff score. The local page uses its own preview controls and responsive canvas, system font fallback when Inter is absent, and independently drawn glyphs. The public stage can clip its list; the local demo lets the page scroll. Open reports fixture feedback rather than opening a real task. The local move animation is FLIP-style but its timing/choreography was not matched frame by frame.

Run `npm run dev` and visit `/agents/agent-inbox`. Focused tests: `IFFECTUI_TEST_PORT=4181 npm run test:e2e -- agent-inbox.spec.mjs --output=.local/test-4181`.
