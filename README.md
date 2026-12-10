# iffectUI

Animated agent-dashboard components built with React 19, Tailwind CSS v4 and [shadcn/ui](https://ui.shadcn.com). The project is the foundation for an agent dashboard. It includes 33 `Agent*` components, a showcase site for browsing them, and a small library of MIT-licensed base components.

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
| http://127.0.0.1:4173/agents-dashboard | The agents dashboard (run `npm run dashboard` so its API is up) |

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
├── agents-dashboard/   # The agents dashboard web app (tabs, API client)
├── site/               # Base component catalogue site
├── entry.tsx           # Route split between the showcase and the catalogue
└── lib/utils.ts        # cn() helper
server/                 # agents-dashboard API: CQRS core, domain, projections, providers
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

## agents-dashboard

A web dashboard for running crews of AI agents, built on the iffectUI components and theme. Its main view, **agents-crew**, shows every agent in the crew live, using the `AgentCrew` component.

```sh
npm ci
npm run dashboard        # API on :4174 + Vite on :4173
open http://127.0.0.1:4173/agents-dashboard
```

![Proposed crew waiting for confirmation](docs/agents-dashboard/proposal.png)

It runs on your **subscriptions, not API keys**: agents go through the Claude Code and Codex CLIs on your computer, signed in to your Claude and ChatGPT plans.

```sh
claude auth login      # Claude Pro or Max
npx codex login        # choose "Sign in with ChatGPT"
```

Until a CLI is signed in, its agents run in a clearly labelled **simulated** mode, and a built-in **Mock** provider is always available, so you can try the whole flow first. Add `#fail` to a request to see a failure and a retry.

### How it works

1. **Request.** You describe what you need. The session's planner model proposes a crew: a lead plus 2 to 6 specialists, each with a task, a provider, a model and the agents it depends on.
2. **Confirm.** You review the proposal. You can change any agent's provider, model or task, remove agents, or discard it. Nothing runs before you confirm.
3. **Execute.** Independent agents run in parallel; an agent starts once the agents it depends on are done, and the lead writes the final answer from everyone's results. Output streams into the UI as it is produced.

Tabs:

| Tab | What it does |
| --- | --- |
| Crew | Request composer, proposal review and confirmation, and the live crew (`AgentCrew`) with handoffs, status, context use and steering (stop, retry, message). |
| Execution | Per-agent live output (Markdown, tool calls, activity), timing and tokens; stop or retry an agent, stop or resume the run, leave a note for an agent's next attempt, browse earlier runs. |
| Sessions | Create, open, rename, archive and restore sessions. Each one has its own requests, crews and runs, and several can run at once. |
| Pull requests | Every pull request the crews proposed or opened, from all sessions or this one. Review the changed files and diff, approve (opens it on GitHub) or discard, squash-merge, refresh state and checks from GitHub. Also the session's working copy, with **Sync with main**. |
| Connections | Turn connections on or off and set them up: Claude and Codex, long-term memory (Hindsight, PostgreSQL, Obsidian), GitHub (with a `gh` check) and a shared skills repository. **Defaults** apply to every session; **This session** overrides or switches them off for one session, and sets its repository, base branch, automatic PRs and planner. |
| Event log | The raw, live event log the read models are built from, per session or for all of them. |

### Architecture: CQRS with an event log

```
 UI ──POST /api/commands/:type──▶ CommandBus ─▶ handler ─▶ Session aggregate (rules) ─▶ EventStore (append-only JSONL)
  ▲                                                                                          │
  │                                                         ┌──────────── subscribe ─────────┤
  │                                                         ▼                                ▼
  └──GET /api/sessions…  ◀── QueryBus ◀── read models (projections)            process managers (planner, runner)
  └──SSE /api/stream     ◀────────────────────────── every new event              │ call providers, then
                                                                                  └─▶ dispatch commands
```

- **Command side** (`server/app/commands.ts`, `server/domain/session.ts`): each command is validated with zod, the `Session` aggregate is rebuilt from its own event stream, the rules are checked, and new events are appended with optimistic concurrency. Commands for one session run one at a time.
- **Event store** (`server/cqrs/core.ts`, `jsonl-persistence.ts`): the single source of truth, an append-only log in `.data/events.jsonl` (`EVENTS_FILE` to move it). On start-up the log is replayed.
- **Query side** (`server/projections/`): projections fold events into read models (`SessionsProjection`, `EventLogProjection`). Queries only read those; they cannot change anything.
- **Settings aggregate** (`server/domain/connections.ts`): the global connection defaults live in their own `settings` stream; per-session overrides are events on the session. `effectiveConnections()` merges the two and is used by both sides.
- **Process managers** (`server/app/orchestrator.ts`, `git-workflow.ts`, `run-resources.ts`): react to events (`CrewRequested`, `RunStarted`, `AgentCompleted`, …), call the providers and report back only through commands, so every rule stays in one place and every change lands in the log. Work that was in flight when the server stopped is marked failed on restart so it can be retried.
- **Live UI** (`src/agents-dashboard/api.ts`): the browser sends commands, reads read models, and refetches them (throttled) when Server-Sent Events say the log changed.

**Why this stack.** A small, explicit CQRS core in TypeScript (about 200 lines, no framework) on **Fastify** for HTTP and SSE, with **React 19 + Tailwind v4 + shadcn/ui** reused from iffectUI on the web side.

- CQRS frameworks such as NestJS CQRS or Axon bring dependency injection, decorators and their own runtime. Here the whole model is one aggregate, about 25 event types and a few projections, so plain functions (`decide` and `evolve`) are easier to read, test and replay. The same TypeScript types are shared by the server and the UI.
- Fastify is fast, has first-class TypeScript types, and SSE needs nothing more than a raw response. SSE fits better than WebSockets because updates only flow from the server to the browser; commands go over plain HTTP.
- An append-only JSONL file keeps it a zero-setup local tool while keeping the event-sourcing guarantees. `EventPersistence` is a two-method interface, so Postgres or EventStoreDB can replace it.

### Providers: your subscriptions, no API keys

Providers implement one interface (`server/providers/types.ts`): `refresh()` checks the sign-in, `plan()` turns a request into a crew, and `run()` streams one agent's work and stops when its `AbortSignal` fires. Register a new one in `server/providers/registry.ts` (and add it to `CONNECTIONS` in `server/domain/connections.ts` to switch it on and off), and it appears in the Connections tab and in every model picker.

| Provider | Runs through | Sign in with | Notes |
| --- | --- | --- | --- |
| Claude | The Claude Code CLI in print mode (`claude -p --output-format stream-json`) | `claude auth login` with your Claude Pro or Max account | Models are Claude Code aliases (`opus` by default, `sonnet`, `haiku`) that follow the newest model on your plan; `CLAUDE_MODEL` sets the default. Agents get read-only tools (Read, Grep, Glob, WebSearch, WebFetch), plus Edit, Write and Bash in a repository working copy. `CLAUDE_CLI_PATH` and `CLAUDE_WORKDIR` are optional. |
| Codex | `@openai/codex-sdk`, which drives the Codex CLI | `codex login` → "Sign in with ChatGPT" | Read-only sandbox in `CODEX_WORKDIR` (default: the current directory); `workspace-write` in a repository working copy. `CODEX_MODELS` and `CODEX_MODEL` set the model list and the default; `CODEX_CLI_PATH` points at your own `codex`. |
| Mock | nothing | nothing | Canned output, for demos and tests. |

How subscriptions are enforced:

- The dashboard never reads an API key. Before starting a CLI it removes `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `OPENAI_API_KEY`, `CODEX_API_KEY` and the base-URL overrides from its environment, so the CLI falls back to its own subscription login.
- `claude auth status` and `codex login status` are checked at start-up, every minute, and when you press **Check** in the Connections tab, which shows the CLI version, whether you are signed in, and the plan. A CLI signed in with an API key instead of a subscription is reported and not used.
- Runs show tokens, not dollars: usage counts against your plan's limits.

Set `SIMULATE_UNCONFIGURED=0` to make providers that are not signed in fail instead of simulating.

### Connections

![Connections for one session](docs/agents-dashboard/connections.png)

Each connection has a global default (on or off, plus its settings) and each session can follow it, turn it on or off, or change single values; empty values fall back to the default. A provider that is off cannot plan or run agents, so proposals that use it cannot be confirmed.

| Connection | What it does | Setup |
| --- | --- | --- |
| Claude, Codex | The model providers above. | Default model per provider. |
| Hindsight | Long-term memory through its REST API: recall before each run, retain each finished run. | Local (Docker: `docker run -p 8888:8888 … images.hindsight.ai/hindsight:latest`, see the Hindsight README) or Cloud (`https://api.hindsight.ai`), plus a memory bank. For Cloud, name the environment variable that holds the key (default `HINDSIGHT_API_KEY`). |
| PostgreSQL | Long-term memory in one table with a full-text index, created on first use. | Host, port, database (`createdb agents_memory`), user, and the variable that holds the password (default `PGPASSWORD`). |
| Obsidian | Long-term memory as Markdown notes with front matter, in a folder of your vault. | Vault folder and notes folder. |
| GitHub | Clones, pushes and opens pull requests with `git` and the `gh` CLI. The check shows the `gh` version, whether it is signed in, and the account. | `gh auth login`. Optionally the account `gh` must be signed in as, and the default base branch. |
| Skills repository | Optional. Cloned (and fetched before every run) to `WORKSPACES_DIR/skills/`; agents get its path and are told to use the skills that fit. | `owner/name`, branch and an optional folder. |

Memory is one choice: switching a backend on switches the others off, by default or for a session. Secrets are never stored: settings only hold the *name* of an environment variable, so nothing secret reaches the event log. A finished run shows where its result was saved, and agents show how many memories were recalled.

### Repositories, working copies and pull requests

![Pull requests waiting for review](docs/agents-dashboard/pull-requests.png)

A session can work on a GitHub repository (Connections → This session). Then every run gets its own local working copy:

1. **Before work starts**, the repository is cloned once to `WORKSPACES_DIR/repos/` (default `.data/workspaces`) and fetched, and the run gets a git worktree in `WORKSPACES_DIR/worktrees/<session>-<run>` on a new branch `agents/<run>` from the newest base branch. Agents wait until it is ready. Resuming a run, or **Sync with main**, fetches and merges the base branch again; a conflict is undone and reported.
2. **Agents work in that copy.** Claude gets Edit, Write and Bash on top of its read tools there, and Codex runs with a `workspace-write` sandbox in it. They are told not to push.
3. **When the run finishes**, the copy is synced with the base branch once more, the changes are committed, and a pull request is proposed with the changed files and the diff. With **Automatic PRs** off (the default), it waits in the Pull requests tab until you approve it; with it on, it opens right away. Either way, every pull request stays listed there.
4. **Approve** pushes the branch and runs `gh pr create`. **Squash and merge** runs `gh pr merge --squash`. **Refresh from GitHub** reads state, review decision and checks with `gh pr view`.

git uses `gh`'s login (`gh auth git-credential`) for github.com, so no token is stored. GitHub does not let you approve your own pull request, so in the dashboard "approve" means "approve this change to be opened".

### Dashboard scripts

| Command | Description |
| --- | --- |
| `npm run dashboard` | API (with reload) and Vite dev server together |
| `npm run dashboard:api` | Only the API, on `PORT` (default 4174) |
| `npm run dashboard:start` | Production: build, then serve the UI and the API from one port |
| `npm run test:dashboard` | CQRS tests (the full flow, rule violations, failure and retry, stopping, rebuilding read models from the log), the Claude CLI provider against a stand-in CLI (no API key reaches it), connections and per-session overrides, the memory backends, and the repository flow against real git repositories and a stand-in `gh`. Set `TEST_PG_PORT` to also run the PostgreSQL memory test against a local server. |
| `npm run typecheck` | TypeScript check for the server and the dashboard |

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
