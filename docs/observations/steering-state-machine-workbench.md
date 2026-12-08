# Agent Steering, Agent State Machine, and Agent Workbench

Independently implemented using the publicly rendered Clean previews and their visible API and accessibility sections. No upstream source, gated examples, registry payloads, compiled bundles, or source maps were consulted. The local demos are driven by fixture state only; they do not run agents or call services.

| Demo | Observation and local coverage | Differences and limits |
| --- | --- | --- |
| `/agents/agent-steering` | The public preview shows a vertical plan, run and step timers, a note composer, and inline picked-up and interrupted notes.[1] Local tests cover blank input, removal, pickup, immediate application, pause and resume, multiline input, Escape, and a finished run. | The local run is manually stepped rather than autoplayed. Pickup uses position-based animation, not a copy of the hosted effect. |
| `/agents/agent-state-machine` | The public preview shows a graph of state cards with transition counts, a retry loop, current-state emphasis, and state/transition details. The public accessibility text describes keyboard focus and approval controls.[2] Local tests cover keyboard inspection, approval, rejection, and a narrow graph. | On narrow screens the graph scrolls horizontally. The inspector appears below the diagram rather than floating next to its trigger. The SVG uses a simple grid with optional row/column pins, not an exact routing match. |
| `/agents/agent-workbench` | The public preview shows a requester, work history, files, and tool cards linked by connectors. Clicking a tool opens its details and per-request activity.[3] Local tests cover one inspector at a time, closing and focus return, live file/tool status, reverse chronological history, and completion on mobile. | Activity is manually stepped, the icons are local stand-ins, and the connectors and motion are approximations. |

The demos support light/dark, narrow layouts, and reduced motion. The browser tests verify local behavior; there is no claim of pixel parity, compatibility with a paid registry, or verification against gated examples.

## Sources

[1] https://www.affectui.com/components/agent-steering
[2] https://www.affectui.com/components/agent-state-machine
[3] https://www.affectui.com/components/agent-workbench
