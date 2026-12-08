# Agent / Tasks

Reference: [public AffectUI preview](https://www.affectui.com/screens/agent-tasks). Only the rendered preview and visible documentation were used; no source bundles or paid code were read.

- The sample groups nine active tasks under Northwind, Platform, and Evalkit. Done shows four different rows and leaves the open task inspector in place.
- The initial inspector opens Ingest pipeline and shows its pending decision, progress, steps, history, artifacts, and prior decision. The new-task line switches to Active and shows a project picker and Create.
- The local demo recreates the grouped list, keyboard tree navigation, task creation, responsive inspector, and local editable artifact tabs. Its CSS and symbols are independent approximations, not a pixel match. Artifact tabs use a plain text editor rather than upstream document, spreadsheet, and folder viewers. Inbox and Agent Orchestration handoffs are labeled local placeholders. All state is in memory.

Local route: `/agents/agent-tasks`. Browser coverage: `tests/browser/agent-tasks.spec.mjs`.
