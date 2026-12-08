import { useCallback, useEffect, useRef, useState } from 'react';
import type { Theme } from '../../types';
import { AgentInbox, type AgentTask, type AgentTaskStep } from './agent-inbox';

const S = 1000;

/** The five background tasks of the preview, with clocks relative to the moment the scene starts. */
function initialTasks(t0: number): AgentTask[] {
  return [
    {
      id: 'migrate', title: 'Migrate users table', agent: 'Opus 5.5', status: 'waiting', startedAt: t0 - 372.2 * S, sources: 9, tools: 14,
      description: 'Split users into accounts and profiles on Postgres 17. The dry run on staging passed.',
      steps: [
        { label: 'Read schema and 14 migrations', time: '6m ago' },
        { label: 'Wrote migration 0042_split_users', time: '4m ago' },
        { label: 'Dry run on staging – no errors', time: '2m ago' },
        { label: 'Wants to run it on production', time: '1m ago' },
      ],
    },
    {
      id: 'crm', title: 'Clean up CRM contacts', agent: 'Haiku 5.5', status: 'failed', sources: 2, tools: 6,
      description: 'Matched 1,312 likely duplicates, then the merge hit the API rate limit.',
      steps: [
        { label: 'Loaded 18,240 contacts', time: '9m ago' },
        { label: 'Matched 1,312 likely duplicates', time: '8m ago' },
        { label: 'Merge stopped – API rate limit (429)', time: '7m ago' },
      ],
    },
    {
      id: 'review', title: 'Review PR #482', agent: 'Sonnet 5.5', status: 'running', startedAt: t0 - 220.2 * S, sources: 12, tools: 21,
      description: 'Billing webhooks: reading the diff and the test run, writing comments.',
      steps: [
        { label: 'Read 12 changed files', time: '2m ago' },
        { label: 'Ran the test suite – 214 passed', time: '1m ago' },
        { label: 'Writing review comments', time: 'now' },
      ],
    },
    {
      id: 'notes', title: 'Release notes v2.4', agent: 'Sonnet 5.5', status: 'running', startedAt: t0 - 78.2 * S, sources: 23, tools: 5,
      description: 'Grouping 23 merged pull requests into features and fixes.',
      steps: [
        { label: 'Collected 23 merged pull requests', time: '1m ago' },
        { label: 'Drafting the highlights', time: 'now' },
      ],
    },
    {
      id: 'digest', title: 'Weekly metrics digest', agent: 'Haiku 5.5', status: 'done', elapsed: 252 * S, sources: 3, tools: 8,
      description: 'Pulled numbers from three dashboards and posted the summary to #metrics.',
      steps: [
        { label: 'Pulled numbers from 3 dashboards', time: '22m ago' },
        { label: 'Posted to #metrics', time: '18m ago' },
      ],
    },
  ];
}

/* The story the preview plays on its own until you point at or focus the inbox. */
const OPEN_AT = 700;
const APPROVE_AT = 3300;
const CLOSE_AT = 4800;
const LOOP = 11700;
/** How long an approved or retried task runs before it finishes. */
const FINISH_AFTER = 4200;

const add = (steps: AgentTaskStep[] | undefined, label: string) => [...(steps ?? []), { label, time: 'now' }];

function Scene({ onLoop }: { onLoop: () => void }) {
  const t0 = useRef(Date.now());
  const [tasks, setTasks] = useState(() => initialTasks(t0.current));
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const [now, setNow] = useState(t0.current);
  const [open, setOpen] = useState<string | null>(null);
  const story = useRef<number[]>([]);
  const sims = useRef<number[]>([]);

  // clocks tick once a second, counted from the start of the scene
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const update = useCallback((id: string, f: (t: AgentTask, at: number) => AgentTask) => {
    const at = Date.now();
    setNow(at);
    setTasks((list) => list.map((t) => (t.id === id ? f(t, at) : t)));
  }, []);

  const approve = useCallback((task: AgentTask) => {
    update(task.id, (t, at) => ({ ...t, status: 'running', startedAt: at - 359.4 * S, steps: add(t.steps, 'Approved by you – running on production') }));
    sims.current.push(window.setTimeout(() => {
      update(task.id, (t) => (t.status !== 'running' ? t : { ...t, status: 'done', startedAt: undefined, elapsed: 408 * S, tools: 17, steps: add(t.steps, 'Migrated 48,210 rows') }));
    }, FINISH_AFTER));
  }, [update]);
  const reject = useCallback((task: AgentTask) => {
    update(task.id, (t) => ({ ...t, status: 'failed', startedAt: undefined, steps: add(t.steps, 'Rejected by you') }));
  }, [update]);
  const retry = useCallback((task: AgentTask) => {
    update(task.id, (t, at) => ({ ...t, status: 'running', startedAt: at, elapsed: undefined, steps: add(t.steps, 'Retrying with a slower pace') }));
    sims.current.push(window.setTimeout(() => {
      update(task.id, (t, at) => (t.status !== 'running' ? t : { ...t, status: 'done', elapsed: Math.floor((at - (t.startedAt ?? at)) / S) * S, startedAt: undefined, steps: add(t.steps, 'Merged 1,312 duplicates') }));
    }, FINISH_AFTER + 100));
  }, [update]);

  useEffect(() => {
    const at = (ms: number, f: () => void) => story.current.push(window.setTimeout(f, ms));
    at(OPEN_AT, () => setOpen('migrate'));
    at(APPROVE_AT, () => { const m = tasksRef.current.find((t) => t.id === 'migrate'); if (m?.status === 'waiting') approve(m); });
    at(CLOSE_AT, () => setOpen(null));
    at(LOOP, onLoop);
    const s = story.current, q = sims.current;
    return () => { s.forEach(clearTimeout); q.forEach(clearTimeout); };
  }, [approve, onLoop]);

  // any pointer or keyboard attention hands the board over to you
  const stop = useCallback(() => { story.current.forEach(clearTimeout); story.current = []; }, []);

  return (
    <AgentInbox
      tasks={tasks}
      now={now}
      open={open}
      onOpenChange={setOpen}
      onApprove={approve}
      onReject={reject}
      onRetry={retry}
      onOpen={() => {}}
      onPointerEnter={stop}
      onFocusCapture={stop}
      onKeyDownCapture={stop}
    />
  );
}

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [run, setRun] = useState(0);
  const loop = useCallback(() => setRun((n) => n + 1), []);
  return (
    // same frame as the preview: a 718px inbox, 24px above it, clipped at the bottom edge of the stage
    <div className="-mb-14 h-[664px] w-[718px] max-w-full overflow-hidden pt-6 animate-in fade-in duration-300">
      <Scene key={run} onLoop={loop} />
    </div>
  );
}
