import { useEffect, useMemo, useRef, useState } from 'react';
import type { Theme } from '../../types';
import { AgentBoard, type BoardAgent, type BoardOutput, type BoardProject, type BoardUpdate } from './agent-board';

/* ---- small marks drawn for the demo fixtures (approximations, not brand assets) */

const ClaudeMark = () => (
  <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
    <g stroke="#d97757" strokeWidth="2" strokeLinecap="round">
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + 0.2;
        const r1 = 2.2, r2 = i % 2 ? 8.2 : 9.6;
        return <line key={i} x1={10 + Math.cos(a) * r1} y1={10 + Math.sin(a) * r1} x2={10 + Math.cos(a) * r2} y2={10 + Math.sin(a) * r2} />;
      })}
    </g>
  </svg>
);
const FaceMark = ({ color, blob }: { color: string; blob?: boolean }) => (
  <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
    {blob ? <path d="M10 2.6c4.6 0 7.6 2.6 7.6 6.9 0 4.6-3.4 7.9-7.6 7.9S2.3 14.3 2.3 9.6C2.3 5.3 5.4 2.6 10 2.6Z" fill={color} /> : <circle cx="10" cy="10" r="8.75" fill={color} />}
    {/* two short white strokes – the "eyes" of the pixel agents */}
    <path d="M6 7l1.7 3.2M10.3 6.6l.5 3.5" fill="none" stroke="#fff" strokeWidth="2.25" strokeLinecap="round" />
  </svg>
);
/** Six open links rotated around the centre – the OpenAI blossom. */
const CodexMark = () => (
  <svg viewBox="0 0 20 20" className="size-5 text-foreground" aria-hidden>
    <g fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" transform="translate(10 10) scale(1.2) translate(-10 -10)">
      {[0, 60, 120, 180, 240, 300].map((r) => <path key={r} d="M7.6 11.4V5.9a3.25 3.25 0 0 1 6.3-1.15" transform={`rotate(${r} 10 10)`} />)}
    </g>
  </svg>
);
const IntercomMark = () => (
  <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
    <rect width="20" height="20" rx="5" fill="#1f8ded" />
    <g fill="none" stroke="#fff" strokeWidth="1.1" strokeLinecap="round">
      <path d="M5.3 6.6v4M7.65 5.6v6.1M10 5.3v6.7M12.35 5.6v6.1M14.7 6.6v4" />
      <path d="M5.4 13.8q4.6 2.5 9.2 0" />
    </g>
  </svg>
);
/** Disc with the octocat cut out of it (even-odd), so the card shows through the cat. */
const GitHubMark = () => (
  <svg viewBox="0 0 20 20" className="size-5 text-foreground" aria-hidden>
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M10 .25a9.75 9.75 0 1 0 0 19.5a9.75 9.75 0 1 0 0-19.5ZM7.9 19.4v-2.1c-2.3.5-2.9-1-3.5-2.1-.4-.6.2-.7.7-.3.7.6 1.1 1.4 2.8 1 0-1.5.2-2.9.8-3.4-2.3-.3-4.1-1.2-4.1-4.2 0-1 .3-1.7.9-2.4-.2-.6-.3-1.5.1-2.5.8-.1 1.7.3 2.6 1a9 9 0 0 1 3.6 0c.9-.7 1.8-1.1 2.6-1 .4 1 .3 1.9.1 2.5.6.7.9 1.4.9 2.4 0 3-1.8 3.9-4.1 4.2.5.5.8 1.2.8 2.3v4.6Z"
    />
  </svg>
);
const LinearMark = () => (
  <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
    <circle cx="10" cy="10" r="10" fill="#5e6ad2" />
    <g stroke="var(--card)" strokeWidth="1.3">
      <path d="M1.2 8.8 11.2 18.8M1 12.6l6.4 6.4M2.8 5.4 14.6 17.2" />
    </g>
  </svg>
);
const FigmaMark = () => (
  <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
    <path d="M10 0H6.7a3.33 3.33 0 0 0 0 6.7H10Z" fill="#f24e1e" />
    <path d="M10 0h3.3a3.33 3.33 0 0 1 0 6.7H10Z" fill="#ff7262" />
    <path d="M10 6.7H6.7a3.33 3.33 0 0 0 0 6.6H10Z" fill="#a259ff" />
    <circle cx="13.3" cy="10" r="3.33" fill="#1abcfe" />
    <path d="M6.7 13.3H10v3.4a3.33 3.33 0 1 1-3.3-3.4Z" fill="#0acf83" />
  </svg>
);

/* ---- fixtures */

const AGENTS: BoardAgent[] = [
  { id: 'claude', name: 'Claude Code', tone: 'orange', logo: <ClaudeMark /> },
  { id: 'kenny', name: 'Kenny', tone: 'purple', logo: <FaceMark color="#9b5cf6" /> },
  { id: 'codex', name: 'Codex', tone: 'blue', logo: <CodexMark /> },
  { id: 'keith', name: 'Keith', tone: 'pink', logo: <FaceMark color="#f5294b" blob /> },
];
const PROJECTS: BoardProject[] = [
  { id: 'support', name: 'Support inbox', source: 'Intercom', logo: <IntercomMark /> },
  { id: 'billing', name: 'billing-api', source: 'GitHub', logo: <GitHubMark /> },
  { id: 'onboarding', name: 'Onboarding', source: 'Linear', logo: <LinearMark /> },
  { id: 'design', name: 'Design system', source: 'Figma', logo: <FigmaMark /> },
];
const OUTPUTS: BoardOutput[] = [
  { id: 'replies', name: 'Replies' },
  { id: 'prs', name: 'Pull requests' },
  { id: 'tickets', name: 'Tickets' },
  { id: 'docs', name: 'Docs' },
];

/** Already on the board when the preview opens, oldest first. */
const SEED: BoardUpdate[] = [
  { id: 's1', agent: 'codex', project: 'billing', text: 'Added retries to the webhook worker', output: 'prs', ref: '#600' },
  { id: 's2', agent: 'claude', project: 'support', text: 'Answered 14 billing tickets', output: 'replies', ref: '#4812' },
  { id: 's3', agent: 'claude', project: 'billing', text: 'Wrote the Stripe v2 migration', output: 'prs', ref: '#601' },
  { id: 's4', agent: 'kenny', project: 'onboarding', text: 'Triaged the sign-up bugs', output: 'tickets', ref: 'ENG-212' },
  { id: 's5', agent: 'keith', project: 'design', text: 'Documented the new Button tokens', output: 'docs', ref: 'Button' },
  { id: 's6', agent: 'keith', project: 'onboarding', text: 'Rewrote the welcome checklist', output: 'docs', ref: 'Welcome' },
];

type Step = { update?: Omit<BoardUpdate, 'id'>; needs?: BoardProject['needs']; signOff?: boolean };
const BILLING_NEEDS: BoardProject['needs'] = { agent: 'claude', text: 'Sign off the Stripe v2 migration' };
/** The story advances one step per tick; after the last step the board resets and replays. */
const STEPS: Step[] = [
  { update: { agent: 'kenny', project: 'onboarding', text: 'Split ENG-212 into 3 sub-tasks', output: 'tickets', ref: 'ENG-215' } },
  { update: { agent: 'claude', project: 'support', text: 'Answered 6 refund questions', output: 'replies', ref: '#4830' } },
  { update: { agent: 'claude', project: 'billing', text: 'Backfilled 2,184 invoices', output: 'prs', ref: '#603' }, needs: BILLING_NEEDS },
  { update: { agent: 'codex', project: 'support', text: 'Fixed the refund macro', output: 'prs', ref: '#602' } },
  { update: { agent: 'keith', project: 'design', text: 'Added dark mode to the Card docs', output: 'docs', ref: 'Card' } },
  { update: { agent: 'codex', project: 'design', text: 'Opened PR #604 – rename color tokens', output: 'prs', ref: '#604' } },
  // waits for the person; runs by itself if nobody presses Review before this tick
  { signOff: true, update: { agent: 'claude', project: 'billing', text: 'Merged #603 after your sign-off', output: 'prs', ref: '#603' } },
  { update: { agent: 'kenny', project: 'support', text: 'Tagged 9 tickets as onboarding', output: 'tickets', ref: 'ENG-219' } },
  { update: { agent: 'codex', project: 'onboarding', text: 'Fixed the invite email link', output: 'prs', ref: '#606' } },
  { update: { agent: 'keith', project: 'billing', text: 'Wrote the v3.2 changelog', output: 'docs', ref: 'Changelog' } },
];
const SIGN_OFF = STEPS.findIndex((s) => s.signOff);
const TICK_MS = 1700;
/** The spark leaves a beat after the agent's dot turns green (a longer beat on the replay). */
const LAUNCH_MS = 30;
const REPLAY_LAUNCH_MS = 110;
/** The sign-off request appears once the update before it has landed. */
const NEEDS_MS = 1100;
/** A dot stays green this long after the agent's last spark. */
const WORK_MS = 4300;

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [updates, setUpdates] = useState<BoardUpdate[]>(SEED);
  const [needs, setNeeds] = useState<Record<string, BoardProject['needs'] | undefined>>({});
  const [working, setWorking] = useState<Record<string, boolean>>({});
  const signOffNow = useRef<() => void>(() => {});

  useEffect(() => {
    let alive = true;
    const timers = new Set<number>();
    const later = (ms: number, fn: () => void) => {
      const t = window.setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms);
      timers.add(t);
      return t;
    };
    // One idle timer per agent. Each spark restarts it; the replay seeds start theirs side by side.
    const idle: Record<string, number | undefined> = {};
    const setW = (agent: string, on: boolean) => setWorking((w) => (w[agent] === on ? w : { ...w, [agent]: on }));
    const busy = (agent: string, restart = true) => {
      setW(agent, true);
      if (restart && idle[agent] !== undefined) { window.clearTimeout(idle[agent]); timers.delete(idle[agent]!); }
      idle[agent] = later(WORK_MS, () => { setW(agent, false); idle[agent] = undefined; });
    };
    let seq = 0;
    let step = 0;
    let signedOff = false;
    const send = (u: Omit<BoardUpdate, 'id'>) => {
      const id = `u${++seq}`;
      busy(u.agent);
      later(LAUNCH_MS, () => setUpdates((list) => [...list, { ...u, id }]));
    };
    const runStep = (s: Step) => {
      if (s.signOff) {
        if (signedOff) return;
        signedOff = true;
        setNeeds((n) => ({ ...n, billing: undefined }));
      }
      if (s.update) send(s.update);
      if (s.needs) later(NEEDS_MS, () => { if (!signedOff) setNeeds((n) => ({ ...n, [s.update!.project]: s.needs })); });
    };
    const replay = () => {
      Object.values(idle).forEach((t) => t !== undefined && (window.clearTimeout(t), timers.delete(t)));
      setUpdates([]);
      setNeeds({});
      SEED.forEach((u) => busy(u.agent, false));
      const cycle = ++seq;
      later(REPLAY_LAUNCH_MS, () => setUpdates(SEED.map((u) => ({ ...u, id: `${u.id}-r${cycle}` }))));
      step = 0;
      signedOff = false;
    };
    const tick = () => {
      if (step < STEPS.length) runStep(STEPS[step++]);
      else replay();
      later(TICK_MS, tick);
    };
    later(TICK_MS, tick);
    // Review: sign off now, skip whatever was still queued before the sign-off and carry on from there.
    signOffNow.current = () => {
      if (signedOff || step > SIGN_OFF) return;
      runStep(STEPS[SIGN_OFF]);
      step = SIGN_OFF + 1;
    };
    return () => {
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const agents = useMemo(() => AGENTS.map((a) => ({ ...a, status: working[a.id] ? 'working' as const : 'idle' as const })), [working]);
  const projects = useMemo(() => PROJECTS.map((p) => ({ ...p, needs: needs[p.id] })), [needs]);

  return (
    <div className="w-full px-4">
      <AgentBoard
        agents={agents}
        projects={projects}
        outputs={OUTPUTS}
        updates={updates}
        onReview={() => signOffNow.current()}
      />
    </div>
  );
}
