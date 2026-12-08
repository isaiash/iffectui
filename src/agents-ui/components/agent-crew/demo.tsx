import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Theme } from '../../types';
import { AgentCrew, type CrewAgent, type CrewHandoff, type CrewProject, type CrewStatus, type CrewSteerAction, type CrewTool } from './agent-crew';

/* Tool marks: GitHub and Linear from Simple Icons (CC0); the others are small marks drawn for this demo. */
const Logos = {
  linear: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#5e6ad2" d="M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z" /></svg>,
  github: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg>,
  vercel: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5L23 21.5H1Z" fill="currentColor" /></svg>,
  notion: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="3.5" fill="var(--acr-card)" stroke="currentColor" strokeWidth="2.2" /><path d="M8 17V7.5l8 9V7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg>,
  model: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" stroke="#d9774f" strokeWidth="3" strokeLinecap="round" /></svg>,
};
const T = {
  linear: { name: 'Linear', logo: Logos.linear },
  github: { name: 'GitHub', logo: Logos.github },
  vercel: { name: 'Vercel', logo: Logos.vercel },
  notion: { name: 'Notion', logo: Logos.notion },
} satisfies Record<string, CrewTool>;

type Def = { id: string; name: string; model?: string; tools?: CrewTool[]; mark: string; limit: number; task?: string; children?: Def[] };
type Live = { status: CrewStatus; activity: string; tokens: number; last?: { from: string; text: string } };
type Step = { t: number; set: Record<string, Partial<Live>>; handoff?: [string, string, string] };
type Scene = { def: Def; start: Record<string, Live>; steps: Step[]; loop: number };

const idle = (tokens: number, activity = 'Idle'): Live => ({ status: 'idle', activity, tokens });
const work = (tokens: number, activity: string): Live => ({ status: 'active', activity, tokens });

const CHECKOUT: Scene = {
  def: {
    id: 'lead', name: 'Lead', model: 'Claude Opus', tools: [T.linear, T.github], mark: '000111101', limit: 200_000, task: 'Fix the checkout crash on empty carts, get it reviewed and merged',
    children: [
      { id: 'researcher', name: 'Researcher', model: 'Claude Sonnet', tools: [T.linear, T.notion], mark: '111010101', limit: 200_000, task: 'Find where and why empty carts crash the checkout',
        children: [{ id: 'search', name: 'Web search', model: 'Claude Haiku', mark: '010111111', limit: 64_000, task: 'Look for known issues with empty payment sessions' }] },
      { id: 'coder', name: 'Coder', model: 'Claude Sonnet', tools: [T.github, T.vercel], mark: '101101010', limit: 200_000, task: 'Guard empty carts in cart.ts, add tests and open a pull request',
        children: [
          { id: 'linter', name: 'Linter', model: 'Claude Haiku', tools: [T.github], mark: '000101111', limit: 32_000, task: 'Lint the changed files' },
          { id: 'tests', name: 'Test runner', model: 'Claude Haiku', tools: [T.github], mark: '101111010', limit: 64_000, task: 'Run the checkout test suite' },
        ] },
      { id: 'reviewer', name: 'Reviewer', model: 'Claude Opus', tools: [T.github], mark: '010111101', limit: 200_000, task: 'Review PR #482 before it merges',
        children: [{ id: 'docs', name: 'Docs writer', model: 'Claude Haiku', tools: [T.notion], mark: '111010111', limit: 128_000, task: 'Write the release note for 2.4.1' }] },
    ],
  },
  start: {
    lead: work(36_000, 'Planning the fix'),
    researcher: idle(8_000, 'Waiting for work'), search: idle(1_000),
    coder: idle(12_000, 'Waiting for work'), linter: idle(960), tests: idle(3_000),
    reviewer: idle(6_000, 'Waiting for work'), docs: idle(6_000),
  },
  steps: [
    { t: 1400, handoff: ['lead', 'researcher', 'Find where empty carts crash'], set: { lead: { activity: 'Delegating', tokens: 44_000 }, researcher: { status: 'active', activity: 'Reading the bug report', tokens: 32_000, last: { from: 'Lead', text: 'Find where empty carts crash' } } } },
    { t: 3000, handoff: ['researcher', 'search', 'Known empty-session issues?'], set: { researcher: { activity: 'Tracing cart.ts', tokens: 62_000 }, search: { status: 'active', activity: 'Searching docs', tokens: 14_000 } } },
    { t: 4800, handoff: ['search', 'researcher', '3 matching reports'], set: { researcher: { activity: 'Comparing reports', tokens: 88_000, last: { from: 'Web search', text: '3 matching reports' } }, search: { status: 'done', activity: 'Found 3 matches', tokens: 26_000 } } },
    { t: 6400, handoff: ['researcher', 'lead', 'Root cause: cart.ts:142'], set: { lead: { activity: 'Assigning the patch', tokens: 58_000, last: { from: 'Researcher', text: 'Root cause: cart.ts:142' } }, researcher: { status: 'done', activity: 'Found the cause', tokens: 104_000 } } },
    { t: 7800, handoff: ['lead', 'coder', 'Guard empty carts, add tests'], set: { lead: { activity: 'Watching the patch' }, coder: { status: 'active', activity: 'Editing cart.ts', tokens: 76_000, last: { from: 'Lead', text: 'Guard empty carts, add tests' } } } },
    { t: 9400, handoff: ['coder', 'linter', 'Lint 3 files'], set: { coder: { activity: 'Writing 2 tests', tokens: 112_000 }, linter: { status: 'active', activity: 'Linting 3 files', tokens: 13_000 } } },
    { t: 10800, handoff: ['linter', 'coder', 'All clean'], set: { coder: { last: { from: 'Linter', text: 'All clean' } }, linter: { status: 'done', activity: 'All clean', tokens: 15_000 } } },
    { t: 11400, handoff: ['coder', 'tests', 'Run the checkout suite'], set: { coder: { activity: 'Waiting on tests', tokens: 136_000 }, tests: { status: 'active', activity: '182/214 passing', tokens: 37_000 } } },
    { t: 13000, set: { tests: { activity: '214/214 passing', tokens: 47_000 } } },
    { t: 13600, handoff: ['tests', 'coder', '214/214 pass'], set: { coder: { activity: 'Opening PR #482', tokens: 166_000, last: { from: 'Test runner', text: '214/214 pass' } }, tests: { status: 'done', activity: 'All 214 pass' } } },
    { t: 15200, handoff: ['coder', 'reviewer', 'Review PR #482'], set: { coder: { status: 'done', activity: 'Opened PR #482', tokens: 172_000 }, reviewer: { status: 'active', activity: 'Reading the diff', tokens: 68_000, last: { from: 'Coder', text: 'Review PR #482' } } } },
    { t: 17000, handoff: ['reviewer', 'docs', 'Note the fix for 2.4.1'], set: { reviewer: { activity: 'Checking the tests', tokens: 94_000 }, docs: { status: 'active', activity: 'Writing the release note', tokens: 36_000 } } },
    { t: 18800, handoff: ['docs', 'reviewer', 'Release note ready'], set: { reviewer: { last: { from: 'Docs writer', text: 'Release note ready' } }, docs: { status: 'done', activity: 'Note written', tokens: 45_000 } } },
    { t: 19800, handoff: ['reviewer', 'lead', 'Approved – ready to merge'], set: { lead: { status: 'waiting', activity: 'Merge PR #482?', tokens: 66_000, last: { from: 'Reviewer', text: 'Approved – ready to merge' } }, reviewer: { status: 'done', activity: 'Approved PR #482', tokens: 104_000 } } },
  ],
  loop: 25000,
};

const LAUNCH: Scene = {
  def: {
    id: 'editor', name: 'Editor', model: 'Claude Opus', tools: [T.notion, T.linear], mark: '000111101', limit: 200_000, task: 'Get the 2.4 launch post written, checked and ready to publish',
    children: [
      { id: 'l-research', name: 'Researcher', model: 'Claude Sonnet', tools: [T.linear, T.github], mark: '111010101', limit: 200_000, task: 'Collect what changed in 2.4 from the changelog and tickets' },
      { id: 'writer', name: 'Writer', model: 'Claude Sonnet', tools: [T.notion], mark: '111000111', limit: 200_000, task: 'Draft the post – 800 words, friendly, with three examples',
        children: [
          { id: 'facts', name: 'Fact checker', model: 'Claude Haiku', tools: [T.github], mark: '111101000', limit: 64_000, task: 'Check every claim and number against the changelog' },
          { id: 'seo', name: 'SEO', model: 'Claude Haiku', tools: [T.notion], mark: '101111101', limit: 32_000, task: 'Title, description and links for search' },
        ] },
    ],
  },
  start: { editor: work(24_000, 'Outlining the post'), 'l-research': idle(8_000, 'Waiting for work'), writer: idle(8_000, 'Waiting for work'), facts: idle(1_000), seo: idle(640) },
  steps: [
    { t: 1200, handoff: ['editor', 'l-research', 'What shipped in 2.4?'], set: { editor: { activity: 'Delegating' }, 'l-research': { status: 'active', activity: 'Reading 42 tickets', tokens: 48_000, last: { from: 'Editor', text: 'What shipped in 2.4?' } } } },
    { t: 3600, handoff: ['l-research', 'editor', '6 features, 14 fixes'], set: { editor: { activity: 'Briefing the writer', tokens: 40_000, last: { from: 'Researcher', text: '6 features, 14 fixes' } }, 'l-research': { status: 'done', activity: 'Listed 6 features', tokens: 96_000 } } },
    { t: 5000, handoff: ['editor', 'writer', 'Draft from the outline'], set: { writer: { status: 'active', activity: 'Writing the intro', tokens: 44_000, last: { from: 'Editor', text: 'Draft from the outline' } } } },
    { t: 7400, set: { writer: { activity: 'Writing example 2 of 3', tokens: 92_000 } } },
    { t: 9200, handoff: ['writer', 'facts', 'Check the numbers'], set: { writer: { activity: 'Polishing', tokens: 116_000 }, facts: { status: 'active', activity: 'Checking 11 claims', tokens: 19_000 } } },
    { t: 10200, handoff: ['writer', 'seo', 'Title and description'], set: { seo: { status: 'active', activity: 'Writing the title', tokens: 6_000 } } },
    { t: 11800, handoff: ['seo', 'writer', "Title: What's new in 2.4"], set: { writer: { last: { from: 'SEO', text: "Title: What's new in 2.4" } }, seo: { status: 'done', activity: 'Title ready', tokens: 10_000 } } },
    { t: 12600, handoff: ['facts', 'writer', '1 number fixed'], set: { writer: { last: { from: 'Fact checker', text: '1 number fixed' } }, facts: { status: 'done', activity: 'Fixed 1 number', tokens: 33_000 } } },
    { t: 14000, handoff: ['writer', 'editor', 'Draft ready – 812 words'], set: { writer: { status: 'done', activity: 'Draft ready', tokens: 128_000 }, editor: { status: 'waiting', activity: 'Publish the post?', tokens: 62_000, last: { from: 'Writer', text: 'Draft ready – 812 words' } } } },
  ],
  loop: 19000,
};

const POSTGRES: Scene = {
  def: {
    id: 'pg-lead', name: 'Lead', model: 'Claude Opus', tools: [T.github, T.vercel], mark: '000111101', limit: 200_000, task: 'Move the production database to Postgres 17 without downtime',
    children: [
      { id: 'planner', name: 'Planner', model: 'Claude Sonnet', tools: [T.linear], mark: '111101101', limit: 200_000, task: 'Plan the migration steps and the rollback' },
      { id: 'migrator', name: 'Migrator', model: 'Claude Sonnet', tools: [T.github, T.vercel], mark: '101111101', limit: 200_000, task: 'Run the migration on a copy, then on production',
        children: [
          { id: 'backup', name: 'Backup', model: 'Claude Haiku', tools: [T.vercel], mark: '111010101', limit: 32_000, task: 'Take and verify a snapshot before every step' },
          { id: 'verifier', name: 'Verifier', model: 'Claude Haiku', tools: [T.github], mark: '101010111', limit: 64_000, task: 'Compare row counts and checksums after each step' },
        ] },
      { id: 'monitor', name: 'Monitor', model: 'Claude Haiku', tools: [T.vercel], mark: '001011111', limit: 64_000, task: 'Watch errors and latency during the switch' },
    ],
  },
  start: {
    'pg-lead': work(32_000, 'Reading the runbook'), planner: { status: 'done', activity: 'Plan with 7 steps', tokens: 76_000 },
    migrator: idle(8_000, 'Waiting for work'), backup: idle(640), verifier: idle(1_000), monitor: work(8_000, 'p95 at 84ms'),
  },
  steps: [
    { t: 1200, handoff: ['pg-lead', 'migrator', 'Start with the copy'], set: { 'pg-lead': { activity: 'Watching the copy' }, migrator: { status: 'active', activity: 'Preparing the copy', tokens: 40_000, last: { from: 'Lead', text: 'Start with the copy' } } } },
    { t: 2600, handoff: ['migrator', 'backup', 'Snapshot first'], set: { backup: { status: 'active', activity: 'Snapshot 38%', tokens: 7_000 } } },
    { t: 4400, handoff: ['backup', 'migrator', 'Snapshot verified'], set: { backup: { status: 'done', activity: 'Snapshot verified', tokens: 10_000 }, migrator: { activity: 'Step 3 of 7', tokens: 88_000, last: { from: 'Backup', text: 'Snapshot verified' } } } },
    { t: 6400, set: { migrator: { activity: 'Step 6 of 7', tokens: 124_000 }, monitor: { activity: 'p95 at 91ms', tokens: 13_000 } } },
    { t: 7600, handoff: ['migrator', 'verifier', 'Compare the tables'], set: { verifier: { status: 'active', activity: 'Checking 64 tables', tokens: 22_000 } } },
    { t: 9800, handoff: ['verifier', 'migrator', 'All 64 tables match'], set: { verifier: { status: 'done', activity: 'All tables match', tokens: 32_000 }, migrator: { status: 'done', activity: 'Copy migrated', tokens: 140_000, last: { from: 'Verifier', text: 'All 64 tables match' } } } },
    { t: 10800, handoff: ['migrator', 'pg-lead', 'Copy done – ready for production'], set: { 'pg-lead': { status: 'waiting', activity: 'Switch production now?', tokens: 54_000, last: { from: 'Migrator', text: 'Copy done – ready for production' } } } },
  ],
  loop: 16000,
};

const SCENES: Record<string, Scene> = { checkout: CHECKOUT, launch: LAUNCH, postgres: POSTGRES };
const PROJECTS: CrewProject[] = [
  { id: 'checkout', name: 'Fix the checkout crash', working: 2 },
  { id: 'launch', name: 'Write the launch post', working: 1 },
  { id: 'postgres', name: 'Migrate to Postgres 17', working: 2 },
];
const RATE: Record<string, number> = { 'Claude Opus': 15, 'Claude Sonnet': 3, 'Claude Haiku': 1 };

type Times = Record<string, { started?: number; ended?: number }>;

function build(def: Def, live: Record<string, Live>, times: Times, start: Record<string, Live>): CrewAgent {
  const l = live[def.id] ?? start[def.id];
  const rate = RATE[def.model ?? ''] ?? 3;
  return {
    id: def.id, name: def.name, model: def.model, modelLogo: def.model ? Logos.model : undefined, tools: def.tools, mark: def.mark, task: def.task,
    status: l.status, activity: l.activity, context: l.tokens / def.limit, contextLimit: def.limit, last: l.last,
    started: times[def.id]?.started, ended: times[def.id]?.ended, cost: (l.tokens / 1e6) * rate,
    children: def.children?.map((c) => build(c, live, times, start)),
  };
}

function useScene(project: string) {
  const scene = SCENES[project];
  const [live, setLive] = useState<Record<string, Live>>(scene.start);
  const [handoffs, setHandoffs] = useState<CrewHandoff[]>([]);
  const times = useRef<Times>({});
  /* Agents the user paused or stopped: the script leaves their status and line alone (it still delivers
     what they are handed) and keeps what it would have set, to apply on Resume. */
  const held = useRef<Record<string, Partial<Live>>>({});
  const stamp = useCallback((next: Record<string, Live>) => {
    const now = Date.now();
    for (const [id, l] of Object.entries(next)) {
      const t = (times.current[id] ??= {});
      if (l.status === 'active' && (t.started === undefined || t.ended !== undefined)) { t.started = t.started ?? now - 2000; t.ended = undefined; }
      if ((l.status === 'done' || l.status === 'failed') && t.started !== undefined && t.ended === undefined) t.ended = now;
    }
    return next;
  }, []);

  useEffect(() => {
    let round = 0;
    let timers: number[] = [];
    const run = () => {
      times.current = {};
      held.current = {};
      setLive(stamp({ ...scene.start }));
      setHandoffs([]);
      const r = round++;
      timers = scene.steps.map((s, i) => window.setTimeout(() => {
        setLive((cur) => {
          const next = { ...cur };
          for (const [id, p] of Object.entries(s.set)) {
            const h = held.current[id];
            if (h) {
              const { last, ...rest } = p;
              Object.assign(h, rest);
              if (last) next[id] = { ...next[id], last };
            } else next[id] = { ...next[id], ...p };
          }
          return stamp(next);
        });
        if (s.handoff) setHandoffs((h) => [...h, { id: `${project}-${r}-${i}`, from: s.handoff![0], to: s.handoff![1], label: s.handoff![2] }]);
      }, s.t));
      timers.push(window.setTimeout(run, scene.loop));
    };
    run();
    return () => timers.forEach(clearTimeout);
  }, [scene, project, stamp]);

  const steer = useCallback((agent: CrewAgent, action: CrewSteerAction, message?: string) => {
    let patch: Partial<Live> | undefined;
    switch (action) {
      case 'pause': held.current[agent.id] = { status: agent.status, activity: agent.activity }; patch = { status: 'paused', activity: 'Paused by you' }; break;
      case 'resume': patch = { status: 'active', ...held.current[agent.id] }; delete held.current[agent.id]; break;
      case 'stop': held.current[agent.id] ??= {}; patch = { status: 'idle', activity: 'Stopped by you' }; break;
      case 'approve': patch = { status: 'done', activity: project === 'checkout' ? 'Merged PR #482' : 'Approved' }; break;
      case 'decline': patch = { status: 'idle', activity: 'Declined' }; break;
      case 'retry': patch = { status: 'active', activity: 'Retrying' }; break;
      case 'message': if (message) patch = { last: { from: 'You', text: message } }; break;
    }
    if (patch) { const p = patch; setLive((cur) => (cur[agent.id] ? stamp({ ...cur, [agent.id]: { ...cur[agent.id], ...p } }) : cur)); }
  }, [project, stamp]);

  const root = useMemo(() => build(scene.def, live, times.current, scene.start), [scene, live]);
  return { root, handoffs, steer };
}

export default function Demo({ theme }: { theme: Theme }) {
  const [project, setProject] = useState('checkout');
  const { root, handoffs, steer } = useScene(project);
  return (
    <div data-theme={theme} className="grid h-[588px] w-full content-center justify-center">
      <div className="w-[760px] max-w-full">
        <AgentCrew root={root} handoffs={handoffs} projects={PROJECTS} project={project} onProjectChange={setProject} onSteer={steer} />
      </div>
    </div>
  );
}
