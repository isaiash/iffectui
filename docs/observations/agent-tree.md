# Agent Tree observation

Reference: [public Agent Tree preview](https://www.affectui.com/components/agent-tree), rendered Clean/light at 1440px. The preview shows the orchestrator centered over sibling cards with blue connectors; grandchildren hang under their own branch. The summary and parent cards show rolled-up spend. Public docs describe branch folding, waiting/failed prompts, a narrow indented layout and dark mode.

Local: `/agents/agent-tree`. The fixture includes a waiting Analyst so the prompt is immediately testable. Playwright exercises keyboard folding, unchanged branch spend, approval, Escape/focus return and 390px dark layout. Local previews were rendered at 1280px light and 390px dark. The local layout uses CSS connectors and generic marks, not hosted icons, animated connectors, or the hosted replay.
