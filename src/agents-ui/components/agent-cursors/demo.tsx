import { useCallback, useEffect, useRef, useState } from 'react';
import type { Theme } from '../../types';
import {
  AgentCursors, CursorMarks, acceptSuggestion,
  type AgentCursor, type CursorAgent, type DocBlock, type DocCell, type DocComment, type DocSuggestion,
} from './agent-cursors';

/* ----------------------------------------------------------------- scenes */

type Scene = {
  blocks: DocBlock[];
  cursors: Record<string, AgentCursor | null>;
  suggestions: DocSuggestion[];
  comments: DocComment[];
  costs: Record<string, number>;
};
type Step = [number, (s: Scene) => Scene];

const LOOP_MS = 14400;

const cur = (id: string, c: AgentCursor | null): ((s: Scene) => Scene) => (s) => ({ ...s, cursors: { ...s.cursors, [id]: c } });
const patchCur = (id: string, p: Partial<AgentCursor>) => (s: Scene): Scene => (s.cursors[id] ? { ...s, cursors: { ...s.cursors, [id]: { ...s.cursors[id]!, ...p } } } : s);
const addSug = (sug: DocSuggestion) => (s: Scene): Scene => ({ ...s, suggestions: [...s.suggestions.filter((x) => x.id !== sug.id), sug] });
const setIns = (id: string, text: string, agent: string, typing = true) => (s: Scene): Scene => {
  if (!s.suggestions.some((x) => x.id === id)) return s;
  const next = { ...s, suggestions: s.suggestions.map((x) => (x.id === id ? { ...x, insert: text } : x)) };
  return s.cursors[agent]?.in === id ? patchCur(agent, { at: text.length, typing })(next) : next;
};
const accept = (id: string) => (s: Scene): Scene => ({ ...s, ...acceptSuggestion(s.blocks, s.suggestions, id) });
const patchComment = (id: string, p: Partial<DocComment>) => (s: Scene): Scene => ({ ...s, comments: s.comments.map((c) => (c.id === id ? { ...c, ...p } : c)) });
const addComment = (c: DocComment) => (s: Scene): Scene => ({ ...s, comments: [...s.comments.filter((x) => x.id !== c.id), c] });
const patchBlock = (id: string, p: Partial<DocBlock>) => (s: Scene): Scene => ({ ...s, blocks: s.blocks.map((b) => (b.id === id ? { ...b, ...p } : b)) });
const patchCell = (id: string, p: Partial<DocCell>) => (s: Scene): Scene => ({
  ...s, blocks: s.blocks.map((b) => (b.rows ? { ...b, rows: b.rows.map((r) => r.map((c) => (c.id === id ? { ...c, ...p } : c))) } : b)),
});
const addRow = (row: DocCell[]) => (s: Scene): Scene => ({ ...s, blocks: s.blocks.map((b) => (b.kind === 'table' ? { ...b, rows: [...(b.rows ?? []), row] } : b)) });

/** One step per letter. */
function typing(start: number, every: number, text: string, make: (partial: string, done: boolean) => (s: Scene) => Scene): Step[] {
  return [...text].map((_, i) => [start + i * every, make(text.slice(0, i + 1), i === text.length - 1)]);
}

/* Doc tab */

const docAgents: CursorAgent[] = [
  { id: 'researcher', name: 'Researcher', avatar: CursorMarks.burst },
  { id: 'designer', name: 'Designer', avatar: CursorMarks.sparkle },
  { id: 'coder', name: 'Coder', avatar: CursorMarks.pixel },
  { id: 'writer', name: 'Writer', avatar: CursorMarks.knot },
];

const P1 = 'Teams lose about 40% of their week to status updates. Pulse turns that work into a short daily brief, so nobody has to write one.';
const CODE = 'const rollout = {\n  waitlist: "Nov 3",\n  everyone: "second week of November",\n};';
const TITLE = 'Pulse 2.0 – launch brief';
const iSecond = CODE.indexOf('second');
const iWait = CODE.indexOf('waitlist');
const iBrief = TITLE.indexOf('brief');

const docBlocks = (): DocBlock[] => [
  { id: 'title', kind: 'title', text: TITLE },
  { id: 'p1', kind: 'paragraph', text: P1 },
  { id: 'hero', kind: 'image', width: 0.5, height: 88, float: 'left', loading: true, alt: 'Pulse brief screen' },
  { id: 'p2', kind: 'paragraph', text: 'The hero is the brief itself: one calm screen a team lead reads on Monday morning. Short, current and written from the work, so the week starts without a status meeting.' },
  { id: 'h1', kind: 'heading', text: 'Rollout' },
  { id: 'code', kind: 'code', text: CODE },
  { id: 'p3', kind: 'paragraph', text: 'Launch week: one short post, a demo video and an email to the waitlist.' },
  { id: 'h2', kind: 'heading', text: 'What ships' },
  { id: 'i1', kind: 'item', text: 'Daily briefs for every project, written from the work itself' },
  { id: 'i2', kind: 'item', text: 'Nudges when a task has been quiet for too long' },
];

const docStart = (): Scene => ({
  blocks: docBlocks(),
  cursors: {},
  suggestions: [],
  comments: [{ id: 'c-coder', agent: 'coder', block: 'code', text: 'Should waitlist and everyone share one date format? I\'d use "Nov 3" everywhere.' }],
  costs: {},
});

const docSteps: Step[] = [
  [400, cur('researcher', { block: 'p1', at: 11, doing: 'Checking the numbers' })],
  [700, cur('designer', { block: 'hero', point: 'middle', doing: 'Waiting for the render' })],
  [900, cur('coder', { block: 'code', at: iSecond, doing: 'Reading the config' })],
  [1200, cur('writer', { block: 'title', at: iBrief, doing: 'Reading the brief' })],
  [1600, patchCur('researcher', { select: [11, 20] })],
  [2000, patchCur('coder', { doing: 'Fixing the date', select: [iSecond, iSecond + 23] })],
  [2400, patchCur('writer', { doing: 'Finding a sharper title', select: [iBrief, iBrief + 5] })],
  [2600, (s) => cur('researcher', { block: 'p1', in: 's-num', at: 0, typing: true, doing: 'Fixing the number' })(addSug({ id: 's-num', agent: 'researcher', block: 'p1', at: 11, remove: 'about 40%', insert: '', note: 'Q3 survey of 1,240 teams' })(s))],
  [2700, cur('designer', { block: 'hero', point: 'corner', doing: 'Resizing the hero' })],
  // the handles and size label show once the pointer has reached the corner
  [3350, patchCur('designer', { select: true })],
  ...typing(2900, 150, '38%', (t, done) => setIns('s-num', t, 'researcher', !done)),
  [3300, (s) => cur('coder', { block: 'code', in: 's-date', at: 0, typing: true, doing: 'Fixing the date' })(addSug({ id: 's-date', agent: 'coder', block: 'code', at: iSecond, remove: 'second week of November', insert: '', note: 'Matches the launch calendar' })(s))],
  [3500, patchBlock('hero', { width: 0.36 })],
  ...typing(3600, 120, 'Nov 10', (t, done) => setIns('s-date', t, 'coder', !done)),
  [4200, (s) => cur('writer', { block: 'title', in: 's-title', at: 0, typing: true, doing: 'Renaming' })(addSug({ id: 's-title', agent: 'writer', block: 'title', at: iBrief, remove: 'brief', insert: '', note: "It's a plan with dates now, not a brief" })(s))],
  [4300, cur('designer', { block: 'hero', point: 'middle', doing: 'Looks right' })],
  ...typing(4500, 130, 'plan', (t, done) => setIns('s-title', t, 'writer', !done)),
  [5200, cur('writer', null)],
  [5400, (s) => cur('researcher', { block: 'c-research', at: 0, typing: true, doing: 'Adding the source' })(addComment({ id: 'c-research', agent: 'researcher', block: 'p1', text: '', open: true })(s))],
  [5600, cur('designer', null)],
  ...typing(5800, 34, 'Q3 survey of 1,240 teams: 38%, not 40%.', (t, done) => (s) => patchCur('researcher', { at: t.length, typing: !done })(patchComment('c-research', { text: t })(s))),
  [6300, cur('coder', { block: 'code', at: iWait, doing: 'Checking the rest' })],
  [7100, (s) => (s.suggestions.some((x) => x.id === 's-num') ? cur('researcher', { block: 'p1', in: 's-num', at: 3, doing: 'Adding the source' })(s) : s)],
  [7600, (s) => patchCur('researcher', { block: 'p1', in: undefined, at: 14 })(accept('s-num')(s))],
  [8300, (s) => cur('researcher', { block: 'p1', at: Math.max(0, (s.blocks.find((b) => b.id === 'p1')?.text ?? '').indexOf('short')), doing: 'Done' })(patchComment('c-research', { open: false })(s))],
  [8600, cur('coder', null)],
  [9600, cur('researcher', null)],
];

/* Table tab */

const tableAgents: CursorAgent[] = [
  { id: 'planner', name: 'Planner', avatar: CursorMarks.sparkle },
  { id: 'analyst', name: 'Analyst', avatar: CursorMarks.burst },
  { id: 'ops', name: 'Ops', avatar: CursorMarks.pixel },
  { id: 'reviewer', name: 'Reviewer', avatar: CursorMarks.knot },
];

const row = (id: string, task: string, owner: string, due: string, status?: [string, DocCell['tone']]): DocCell[] => [
  { id: `${id}-task`, text: task }, { id: `${id}-owner`, text: owner }, { id: `${id}-due`, text: due }, { id: `${id}-status`, text: status?.[0] ?? '', tone: status?.[1] },
];

const tableStart = (): Scene => ({
  blocks: [
    { id: 'tt', kind: 'title', text: 'Pulse 2.0 – launch tasks' },
    {
      id: 'tasks', kind: 'table', rows: [
        [{ id: 'h-task', text: 'Task' }, { id: 'h-owner', text: 'Owner' }, { id: 'h-due', text: 'Due' }, { id: 'h-status', text: 'Status' }],
        row('r1', 'Write the launch post', 'Writer', 'Nov 3', ['Doing', 'blue']),
        row('r2', 'Record the demo video', 'Designer', 'Nov 5', ['To do', 'gray']),
        row('r3', 'Email the waitlist', 'Ops', 'Nov 12', ['To do', 'gray']),
        row('r4', 'Live Q&A', '—', 'Nov 14', ['Idea', 'orange']),
      ],
    },
  ],
  cursors: {}, suggestions: [], comments: [], costs: {},
});

const typeCell = (id: string, agent: string) => (t: string, done: boolean) => (s: Scene) => patchCur(agent, { block: id, at: t.length, typing: !done })(patchCell(id, { text: t })(s));

/** Status pills are typed too; the pill shows from the first letter. */
const typePill = (id: string, agent: string) => (t: string, done: boolean) => (s: Scene) => patchCur(agent, { block: id, at: t.length, typing: !done })(patchCell(id, { text: t, tone: 'gray' })(s));

const tableSteps: Step[] = [
  [400, cur('planner', { block: 'r3-due', at: 0, doing: 'Checking the dates' })],
  [800, cur('analyst', { block: 'r4-owner', at: 0, doing: 'Finding an owner' })],
  [1000, cur('ops', { block: 'r2-status', at: 0, doing: 'Updating the status' })],
  [1300, cur('reviewer', { block: 'r1-task', at: 6, doing: 'Reading the tasks' })],
  [1600, patchCur('planner', { doing: 'Fixing the date', select: [0, 6] })],
  [1900, patchCur('analyst', { select: [0, 1] })],
  [2200, patchCur('ops', { select: [0, 5] })],
  [2500, (s) => cur('planner', { block: 'r3-due', in: 't-due', at: 0, typing: true, doing: 'Fixing the date' })(addSug({ id: 't-due', agent: 'planner', block: 'r3-due', at: 0, remove: 'Nov 12', insert: '', note: 'Lines up with launch week' })(s))],
  ...typing(2800, 110, 'Nov 10', (t, done) => setIns('t-due', t, 'planner', !done)),
  [3000, (s) => cur('analyst', { block: 'r4-owner', in: 't-owner', at: 0, typing: true, doing: 'Assigning' })(addSug({ id: 't-owner', agent: 'analyst', block: 'r4-owner', at: 0, remove: '—', insert: '', note: 'Maya ran the last Q&A' })(s))],
  ...typing(3300, 100, 'Maya', (t, done) => setIns('t-owner', t, 'analyst', !done)),
  [3500, (s) => cur('ops', { block: 'r2-status', in: 't-status', at: 0, typing: true, doing: 'Updating the status' })(addSug({ id: 't-status', agent: 'ops', block: 'r2-status', at: 0, remove: 'To do', insert: '', note: 'Recording started this morning' })(s))],
  [3600, (s) => cur('reviewer', { block: 'c-review', at: 0, typing: true, doing: 'Leaving a note' })(addComment({ id: 'c-review', agent: 'reviewer', block: 'r1-task', text: '', open: true })(s))],
  ...typing(3800, 100, 'Doing', (t, done) => setIns('t-status', t, 'ops', !done)),
  ...typing(4000, 38, 'Draft is in – ready for review today.', (t, done) => (s) => patchCur('reviewer', { at: t.length, typing: !done })(patchComment('c-review', { text: t })(s))),
  [4900, cur('analyst', { block: 'r4-task', at: 0, doing: 'Adding a task' })],
  [5700, (s) => cur('analyst', { block: 'r5-task', at: 0, typing: true, doing: 'Adding a task' })(addRow(row('r5', '', '', ''))(s))],
  [6200, (s) => cur('reviewer', { block: 'r2-task', at: 0, doing: 'Reading on' })(patchComment('c-review', { open: false })(s))],
  [6300, cur('planner', { block: 'r4-due', at: 0, doing: 'Checking the Q&A date' })],
  ...typing(6400, 55, 'Press kit', typeCell('r5-task', 'analyst')),
  [7000, cur('ops', null)],
  [7200, cur('planner', { block: 'r5-due', at: 0, doing: 'Adding a task' })],
  ...typing(7200, 50, 'Designer', typeCell('r5-owner', 'analyst')),
  [7600, accept('t-due')],
  [7950, addRow(row('r6', '', '', ''))],
  ...typing(7980, 55, 'Nov 8', typeCell('r5-due', 'planner')),
  [8600, cur('analyst', { block: 'r6-task', at: 0, typing: true, doing: 'Adding a task' })],
  ...typing(8620, 53, 'Partner email', typeCell('r6-task', 'analyst')),
  [8650, cur('planner', { block: 'r5-status', at: 0, typing: true, doing: 'Adding a task' })],
  ...typing(8676, 55, 'To do', typePill('r5-status', 'planner')),
  [9000, cur('reviewer', null)],
  [9180, patchCur('analyst', { doing: 'Done' })],
  [9600, cur('planner', { block: 'r6-owner', at: 0, typing: true, doing: 'Adding a task' })],
  ...typing(9647, 53, 'Ops', typeCell('r6-owner', 'planner')),
  ...typing(10146, 54, 'Nov 11', typeCell('r6-due', 'planner')),
  [10200, cur('analyst', null)],
  ...typing(10838, 57, 'To do', typePill('r6-status', 'planner')),
  [11330, cur('planner', { block: 'r6-task', at: 0, doing: 'Done' })],
  [12190, cur('planner', null)],
];

/** The reference preview starts its story a little sooner after a reset. */
const lead = (steps: Step[], ms: number): Step[] => steps.map(([t, fn]) => [Math.max(100, t - ms), fn]);

const SCENES = {
  doc: { agents: docAgents, start: docStart, steps: lead(docSteps, 200) },
  table: { agents: tableAgents, start: tableStart, steps: tableSteps },
};
type TabId = keyof typeof SCENES;

/* ------------------------------------------------------------------- run */

function Run({ tab, onTab }: { tab: TabId; onTab: (t: TabId) => void }) {
  const scene = SCENES[tab];
  const [state, setState] = useState<Scene>(scene.start);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    let alive = true;
    const run = () => {
      timers.current.forEach(clearTimeout);
      setState(scene.start());
      timers.current = scene.steps.map(([ms, fn]) => window.setTimeout(() => alive && setState(fn), ms));
      timers.current.push(window.setTimeout(run, LOOP_MS));
    };
    run();
    // Agents in the document cost a little every ~half second.
    const meter = window.setInterval(() => setState((s) => {
      const costs = { ...s.costs };
      let changed = false;
      for (const [id, c] of Object.entries(s.cursors)) if (c) { costs[id] = (costs[id] ?? 0) + 0.01 + ((id.length * 7 + Math.round((costs[id] ?? 0) * 100)) % 3) * 0.01; changed = true; }
      return changed ? { ...s, costs } : s;
    }), 555);
    return () => { alive = false; timers.current.forEach(clearTimeout); clearInterval(meter); };
  }, [scene]);

  const agents = scene.agents.map((a) => ({ ...a, cost: state.costs[a.id] }));
  const onAccept = useCallback((s: DocSuggestion) => setState((st) => accept(s.id)(st)), []);
  const onReject = useCallback((s: DocSuggestion) => setState((st) => ({ ...st, suggestions: st.suggestions.filter((x) => x.id !== s.id) })), []);
  const onAcceptAll = useCallback(() => setState((st) => st.suggestions.reduce((acc, x) => accept(x.id)(acc), st)), []);
  const onResolve = useCallback((c: DocComment) => setState((st) => ({ ...st, comments: st.comments.filter((x) => x.id !== c.id) })), []);

  return (
    <AgentCursors
      title="Product / Launches"
      agents={agents}
      blocks={state.blocks}
      cursors={state.cursors}
      suggestions={state.suggestions}
      comments={state.comments}
      onAccept={onAccept}
      onReject={onReject}
      onAcceptAll={onAcceptAll}
      onResolveComment={onResolve}
      onReply={() => {}}
      height={620}
      tabs={[{ id: 'doc', label: 'Doc' }, { id: 'table', label: 'Table' }]}
      tab={tab}
      onTabChange={(t) => onTab(t as TabId)}
    />
  );
}

export default function Demo({ theme }: { theme: Theme }) {
  const [tab, setTab] = useState<TabId>('doc');
  return (
    <div data-theme={theme} className="grid h-[678px] w-full content-start justify-center pt-[45px]">
      <div className="w-[700px] max-w-full">
        <Run key={tab} tab={tab} onTab={setTab} />
      </div>
    </div>
  );
}
