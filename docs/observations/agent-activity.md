# Agent / Activity

Reference: [public AffectUI preview](https://www.affectui.com/screens/agent-activity). Only the rendered preview and visible documentation were used; no source bundles or paid code were read.

- All shows six Today rows and three Yesterday rows. On its own shows four Today rows; You approved shows five across both days; Undone initially shows one Yesterday row. Changing filters leaves the open step inspector in place.
- The initial inspector shows the weekly update, its linked task, what happened, who approved it, and whether it can be taken back. Final rows have no Undo, and Undone stays visible as a filterable state.
- The local demo recreates the feed, search and keyboard shortcuts, step details, navigation to the local Tasks demo, and simulated Undo. App marks are local glyphs rather than brand assets. Timestamps and undo availability are fixture values; there is no live timer, service call, or real reversal. Permissions is a labeled local placeholder.

Local route: `/agents/agent-activity`. Browser coverage: `tests/browser/agent-activity.spec.mjs`.
