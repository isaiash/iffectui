# Agent Handoff observation

Reference: [public Agent Handoff preview](https://www.affectui.com/components/agent-handoff), rendered Clean/light at 1440px. Agent cards sit above two columns of handoffs, joined by blue lines. Handoff cards summarize passed context and expand to show individual items. The public docs describe disclosing why an item was lost, restoring it and forwarding tasks to eligible agents.

Local: `/agents/agent-handoff`. The demo changes its fixture state when a task is forwarded or an item restored. Playwright exercises item disclosure/restoration, keyboard forwarding, rejecting backward targets and the 390px layout. Local previews were rendered at 1280px light and 390px dark. The local relay does not simulate a live pipeline, animated light pulses or the hosted fade at the bottom of columns.
