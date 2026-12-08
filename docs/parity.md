# Parity evidence

## MIT

All 128 registry variants contain the unmodified source at the pinned Git revision. Three demo families have local appearance baselines for Clean/Classic and light/dark at 390 and 1280px. These are regression baselines, not comparisons with the hosted website (which uses different fixtures and canvas). Captured on macOS arm64, Playwright Chromium v1255, scale 1, system fonts, reduced motion. At normal motion the clean Tool Call Card reveal is sampled at 0/190/380ms; reduced motion uses 1ms.

## Independently authored agent management demos

The following recreations use the rendered public demos and public documentation as references. They do not use official Pro source. All actions use local data. The public MIT registry still exposes only the upstream MIT variants.

| Local demo | Evidence and remaining differences |
| --- | --- |
| `/agents/agent-inbox` | [Observed layout and palette](observations/agent-inbox.md). Measurements match on selected states. Fonts, icons and motion frames do not have verified parity. |
| `/agents/agents` | At 1280px and 390px viewports, the Builder card width matched the public fullscreen reference (302px and 352px respectively); height differed by 0.1px. List rows matched at 42px. The desktop dialog matched 460px width and was 4.1px shorter. These are layout measurements, not pixel or motion equivalence. |
| `/agents/agent-run-detail` | [Observed trace and timing](observations/agent-run-detail.md). Local replay speed and shell differ. |
| `/agents/agent-step-inspector` | [Observed step inspection](observations/agent-step-inspector.md). Ask why uses a fixture answer, not streaming. |
| `/agents/agent-tree` | [Observed tree](observations/agent-tree.md). |
| `/agents/trace-waterfall` | [Observed timeline](observations/trace-waterfall.md). |
| `/agents/agent-handoff` | [Observed handoff](observations/agent-handoff.md). |
| `/agents/agent-steering`, `/agents/agent-state-machine`, `/agents/agent-workbench` | [Observed states and controls](observations/steering-state-machine-workbench.md). |
| `/agents/agent-tasks` | [Observed task list](observations/agent-tasks.md). Artifact tabs use a text editor and simulated data. |
| `/agents/agent-activity` | [Observed activity feed](observations/agent-activity.md). Undo is simulated without live expiry. |

An interaction regression test or a matching rectangle is not evidence of 1:1 parity. Closing that acceptance gap would require matched fixtures, fonts and stage dimensions, aligned light/dark captures for each interactive state, and frame-by-frame comparisons of the same actions on both pages.
