# Agent / Step Inspector

Reference: [rendered public preview](https://www.affectui.com/screens/agent-step-inspector) and its public API, keyboard and responsive notes. This is independently authored; no Pro install, source, or preview assets were used. Open `/agents/agent-step-inspector` locally; add `?theme=dark`, `?state=empty`, or `?state=loading` for alternate views.

The public preview showed a folded workspace rail, five run tabs, three sample posts, and the selected item's input, actions with a shared time axis, comparison, and output. The gift guide exceeded the caption limit. Ask why offered keeping five ideas with a link in bio. During a sampled public Re-run step, the Running state was first observed at 0.53 seconds, the final writing row at 3.53 seconds, and completion at 4.55 seconds. These are browser observation times, not exact internal milestones. The local fixture schedules the last writing row at 3.45 seconds and completion at 4.5 seconds; reduced motion skips replay.

The local fixture has three items, and uses a canned immediate Ask why reply instead of streaming. It does not implement hosted large-list virtualization, full shell parity, or an agent backend. Layout and behavior are tested locally without hosted screenshot baselines.
