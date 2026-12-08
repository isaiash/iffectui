# Trace Waterfall observation

Reference: [public Trace Waterfall preview](https://www.affectui.com/components/trace-waterfall), rendered Clean/light at 1440px. A six-metric strip precedes the span list alongside a time grid. The longest finished call is flagged. Clicking a span opens a compact overlay with time, cost, tokens and available payload text. Public docs describe keyboard tree navigation and stacked narrow rows.

Local: `/agents/trace-waterfall`. The demo extends its running bars with a bounded sample clock. Playwright exercises folding, roving focus, opening and dismissing details, the slowest-call marker and 390px layout. Local previews were rendered at 1280px light and 390px dark. The details overlay has a fixed position within the trace panel rather than tracking the selected bar. Full insertion/exit transitions, range animations and hosted icons were not reproduced.
