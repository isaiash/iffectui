# iffectUI

Animated agent-dashboard components built with React 19, Tailwind CSS v4 and [shadcn/ui](https://ui.shadcn.com). The project is the foundation for an agent dashboard; see [iffectui-dashboard](https://github.com/isaiash/iffectui-dashboard), which uses iffectUI as a git submodule. It includes 33 `Agent*` components, a showcase site for browsing them, and a small library of MIT-licensed base components.

## Features

- **33 agent components**, including Board, Fleet, Inbox, Graph, Flame Graph, Metro Map, State Machine, Steering and Workbench. Each one ships with its own demo and animation.
- **Built on shadcn/ui primitives** (Radix UI + Tailwind). The styles are scoped under `.aui`, so they don't leak into a host app.
- **Light and dark themes**, with support for `prefers-reduced-motion`.
- **Showcase site** with a library grid, live previews, a code view, replay controls and docs for each component.
- **Evaluation pipeline**: Claude Code agents for building and evaluating components (see [Development workflow](#development-workflow)).

## Getting started

Requires Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Then open:

| Route | What it shows |
| --- | --- |
| http://127.0.0.1:4173/agents-ui | Agent components showcase |
| http://127.0.0.1:4173/agents-ui/agent-board | One component's page (any slug) |
| http://127.0.0.1:4173/agents-ui/stage/agent-board?theme=dark | A bare demo stage, used for screenshots |
| http://127.0.0.1:4173/components | Catalogue of the base components |

## Using a component

Each component lives in its own folder:

```
src/agents-ui/components/agent-board/
├── agent-board.tsx   # the component (named export)
├── agent-board.css   # its scoped styles and keyframes
├── demo.tsx          # example wiring with fixture data
└── meta.ts           # title, description and docs for the showcase
```

To use one in another app:

1. Copy the component folder and `src/components/ui/` (the shadcn primitives it imports) into the app.
2. Import `src/agents-ui/styles.css` once. It holds the theme tokens.
3. Render the component inside an element with the `aui` class (add `dark` for the dark theme).

```tsx
import { AgentBoard } from './agents-ui/components/agent-board/agent-board';

export function Dashboard({ agents, projects, updates }) {
  return (
    <div className="aui">
      <AgentBoard agents={agents} projects={projects} updates={updates} />
    </div>
  );
}
```

See each `demo.tsx` for the props and data shapes.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server on port 4173 |
| `npm run build` | Production build into `dist/` |
| `npm run build:showcase` | Static, hash-routed showcase into `dist-showcase/`, which can be hosted anywhere |
| `npm run preview` | Serve the production build |
| `npm test` | Unit tests (registry and vendor integrity) |
| `npm run test:e2e` | Playwright browser tests. Run `npx playwright install chromium` first and stop the dev server. |

## Project structure

```
src/
├── agents-ui/          # Agent components, showcase app, registry, stage harness
├── components/ui/      # shadcn/ui primitives
├── agent-management/   # Earlier agent-management screen demos
├── site/               # Base component catalogue site
├── entry.tsx           # Route split between the showcase and the catalogue
└── lib/utils.ts        # cn() helper
vendor/
├── affectui/           # MIT edition of affectUI (base components)
└── cuelark/            # MIT-licensed cuelark sources
scripts/
├── build-registry.mjs  # Generates the shadcn registry in public/r
└── agents-eval/        # Capture and compare tools for the evaluation pipeline
tests/                  # Unit and Playwright tests
docs/                   # Pipeline docs and design notes
.claude/agents/         # Builder and evaluator agent definitions
```

## Development workflow

New agent components are built and checked with two Claude Code subagents, defined in `.claude/agents/`:

- **agent-ui-builder** implements a component from its public demo, using shadcn/ui primitives.
- **agent-ui-evaluator** captures the reference and our version side by side, compares layout, colour, typography and motion, and writes `evaluation.json` next to the component.

The full process is in [docs/agents-ui/PIPELINE.md](docs/agents-ui/PIPELINE.md). Evaluation captures are written to `eval/`, which is git-ignored.

## Licensing and provenance

- The agent components in `src/agents-ui/` are original implementations. They were written from observing public demos and contain no vendor source code. No affectUI Pro source is included in this repository.
- `vendor/affectui/` is the MIT edition of [affectUI](https://github.com/flohoeller/affectui). See its [LICENSE](vendor/affectui/LICENSE) and [UPSTREAM.md](vendor/affectui/UPSTREAM.md).
- `vendor/cuelark/` is MIT-licensed. See its [LICENSE](vendor/cuelark/LICENSE) and [NOTICE.md](vendor/cuelark/NOTICE.md).
- shadcn/ui primitives in `src/components/ui/` are MIT-licensed.
