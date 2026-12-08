import { useCallback, useEffect, useRef, useState } from 'react';
import type { Theme } from '../../types';
import { AgentActivityLog, ChipIcons, type ActivityAgent, type ActivityAnswer, type ActivityEntry } from './agent-activity-log';

const agents: ActivityAgent[] = [
  { id: 'builder', name: 'Builder', mark: '111010101' },
  { id: 'checkout', name: 'Checkout agent', color: 'rgb(139, 92, 246)', mark: '101111000' },
  { id: 'copy', name: 'Copy agent', color: 'rgb(229, 72, 142)', mark: '101101111' },
];

const at = (h: number, m: number) => { const d = new Date(); d.setHours(h, m, 0, 0); return d; };

const START: ActivityEntry[] = [
  { id: 'e1', kind: 'read', agent: 'builder', action: 'read the brief in', chip: { label: '#pricing-launch', icon: ChipIcons.slack, href: '#' }, at: at(9, 12), group: 'Plan' },
  { id: 'e2', kind: 'tool', agent: 'builder', action: 'pulled the frames from', chip: { label: 'Pricing / Desktop', icon: ChipIcons.figma, href: '#' }, at: at(9, 13), group: 'Plan' },
  { id: 'e3', kind: 'tool', agent: 'builder', action: 'handed checkout and copy to two sub-agents', at: at(9, 14), group: 'Plan' },
  { id: 'e4', kind: 'tool', agent: 'checkout', thread: 'checkout', action: 'set up the plans in', chip: { label: 'Pro · Team', icon: ChipIcons.stripe }, at: at(9, 15), group: 'Build' },
];

type Step = (list: ActivityEntry[]) => ActivityEntry[];
const add = (e: ActivityEntry): Step => (l) => [...l, e];
const patch = (id: string, p: Partial<ActivityEntry>): Step => (l) => l.map((e) => (e.id === id ? { ...e, ...p } : e));

/** One step every 1.5s, the same story as the affectUI preview. */
const SCRIPT: Step[] = [
  add({ id: 'e5', kind: 'edit', agent: 'copy', thread: 'copy', action: 'drafted the plan copy in', chip: { label: 'Pricing copy', icon: ChipIcons.notion, href: '#' }, at: at(9, 15), group: 'Build', status: 'running' }),
  patch('e5', { status: 'done' }),
  add({ id: 'e6', kind: 'edit', agent: 'builder', action: 'created', chip: { label: 'PricingTable.tsx', icon: ChipIcons.file }, after: '+184', at: at(9, 17), group: 'Build', status: 'running' }),
  patch('e6', { status: 'done' }),
  add({ id: 'e7', kind: 'edit', agent: 'checkout', thread: 'checkout', action: 'added Stripe checkout to', chip: { label: 'checkout.ts', icon: ChipIcons.file }, after: '+62 −8', at: at(9, 18), group: 'Build', status: 'running' }),
  patch('e7', { status: 'done' }),
  add({ id: 'e8', kind: 'message', agent: 'copy', thread: 'copy', action: 'left a note', quote: 'Kept the annual toggle – @maya asked for it last week – and put the savings right next to it.', at: at(9, 19), group: 'Build' }),
  add({ id: 'e9', kind: 'tool', agent: 'builder', action: 'merged both into', chip: { label: 'PR #482', icon: ChipIcons.github, href: '#' }, merges: ['checkout', 'copy'], at: at(9, 20), group: 'Build' }),
  add({ id: 'e10', kind: 'test', agent: 'builder', action: 'ran the tests', at: at(9, 21), group: 'Test', status: 'running' }),
  patch('e10', { status: 'failed', badge: '4 of 12 failed' }),
  add({ id: 'e11', kind: 'edit', agent: 'builder', action: 'fixed the currency format in', chip: { label: 'format.ts', icon: ChipIcons.file }, after: '+6 −2', at: at(9, 22), group: 'Test', status: 'running' }),
  patch('e11', { status: 'done' }),
  add({ id: 'e12', kind: 'test', agent: 'builder', action: 'ran the tests again', at: at(9, 23), group: 'Test', status: 'running' }),
  patch('e12', { status: 'done', badge: '12 of 12 passed' }),
  add({ id: 'e13', kind: 'ask', agent: 'builder', action: 'wants to deploy', chip: { label: 'pricing-v2', icon: ChipIcons.github }, quote: 'All 12 tests pass and the PR is merged. Deploy to production now?', at: at(9, 24), group: 'Ship' }),
];
const DEPLOYED: ActivityEntry = { id: 'e14', kind: 'done', action: 'Deployed', chip: { label: 'pricing-v2', icon: ChipIcons.github }, after: 'to production', at: at(9, 25), group: 'Ship' };

const STEP_MS = 1500;
const AUTO_ANSWER_MS = 6000;
const DEPLOY_MS = 1450;
const RESTART_MS = 4500;

function Run({ onDone }: { onDone: () => void }) {
  const [entries, setEntries] = useState<ActivityEntry[]>(START);
  const timers = useRef<number[]>([]);
  const answered = useRef(false);
  const started = useRef(performance.now());

  const answer = useCallback((id: string, a: ActivityAnswer, manual = false) => {
    if (answered.current) return;
    answered.current = true;
    timers.current.forEach(clearTimeout);
    setEntries((l) => l.map((e) => (e.id === id ? { ...e, answer: a } : e)));
    // Manual answers land on the next tick of the 1.5s step clock, like the original; the auto answer uses its fixed offset.
    const deployIn = manual ? STEP_MS - ((performance.now() - started.current) % STEP_MS) : DEPLOY_MS;
    timers.current = [
      window.setTimeout(() => setEntries((l) => [...l, DEPLOYED]), deployIn),
      window.setTimeout(onDone, deployIn + RESTART_MS),
    ];
  }, [onDone]);

  useEffect(() => {
    started.current = performance.now();
    timers.current = SCRIPT.map((step, i) => window.setTimeout(() => setEntries(step), STEP_MS * (i + 1)));
    timers.current.push(window.setTimeout(() => answer('e13', 'approved'), STEP_MS * SCRIPT.length + AUTO_ANSWER_MS));
    return () => timers.current.forEach(clearTimeout);
  }, [answer]);

  return (
    <AgentActivityLog
      entries={entries}
      agents={agents}
      task="Ship the pricing page"
      onAnswer={(e, a) => answer(e.id, a, true)}
    />
  );
}

export default function Demo({ theme }: { theme: Theme }) {
  const [round, setRound] = useState(0);
  const next = useCallback(() => setRound((r) => r + 1), []);
  return (
    <div data-theme={theme} className="grid h-[555px] w-full content-start justify-center px-6 pt-[37px]">
      <div className="w-[560px] max-w-full">
        <Run key={round} onDone={next} />
      </div>
    </div>
  );
}
