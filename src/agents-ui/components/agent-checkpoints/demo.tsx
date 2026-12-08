import { useCallback, useEffect, useRef, useState } from 'react';
import type { Theme } from '../../types';
import { ChipIcons } from '../agent-activity-log/agent-activity-log';

// GitHub mark cropped to fill its 11px tile, and a boxed "N" for Notion, drawn for this demo.
const GitHub = (
  <svg viewBox="1.8 1.6 20.4 20.4" aria-hidden="true" className="fill-[#181717] dark:fill-white">
    <path d="M12 1.8a10.2 10.2 0 0 0-3.2 19.9c.5.1.7-.2.7-.5v-1.8c-2.9.6-3.5-1.3-3.5-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.6 1.1 1.6 1.1.9 1.6 2.4 1.1 3 .8.1-.7.4-1.1.6-1.4-2.3-.3-4.7-1.1-4.7-5.1 0-1.1.4-2 1-2.8-.1-.3-.4-1.3.1-2.8 0 0 .9-.3 2.8 1a9.6 9.6 0 0 1 5.1 0c1.9-1.3 2.8-1 2.8-1 .6 1.5.2 2.5.1 2.8.6.7 1 1.6 1 2.8 0 4-2.4 4.8-4.7 5.1.4.3.7 1 .7 1.9v2.8c0 .3.2.6.7.5A10.2 10.2 0 0 0 12 1.8z" />
  </svg>
);
const Notion = (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="fill-black dark:fill-white">
    <path fillRule="evenodd" d="M2.4 2.4 16.6.6l5.2 3.5v16.7L6.6 23.4 1.6 19.7V3.3zm4 4.3v14.6l13.4-1.1V5.6zM4 3.6l2.3 1.9 12.4-.8L16.3 3z" />
    <path d="M8.6 9.3h2.8l3.6 5.6V10.4h-1V9.3h3.4v1.1h-.9v8h-1.5l-4.5-7v5.7h1v1.1H8.4v-1.1h.9v-6.7h-.7z" />
  </svg>
);
import { AgentCheckpoints, type Checkpoint } from './agent-checkpoints';

const RUN: Checkpoint[] = [
  { id: 'c1', title: 'Read the brief', icon: ChipIcons.slack, at: 9_000, cost: 0.02 },
  { id: 'c2', title: 'Scaffolded the pricing page', icon: GitHub, parent: 'c1', at: 30_000, files: 4, cost: 0.06 },
  { id: 'c3', title: 'Wrote the plan copy', icon: Notion, parent: 'c2', at: 47_000, files: 1, cost: 0.05 },
  { id: 'c4', title: 'Built the pricing table', icon: ChipIcons.figma, parent: 'c3', at: 81_000, files: 3, cost: 0.11 },
  { id: 'c5', title: 'Added Stripe checkout', icon: ChipIcons.stripe, parent: 'c4', at: 122_000, files: 5, cost: 0.14 },
  { id: 'c6', title: 'Tests failing – 4 of 12', icon: GitHub, parent: 'c5', at: 148_000, cost: 0.04 },
  // Rewound to "Built the pricing table": a second attempt
  { id: 'c7', title: 'Switched to Stripe Elements', icon: ChipIcons.stripe, parent: 'c4', at: 186_000, files: 3, cost: 0.12 },
  { id: 'c8', title: 'Tests pass – 12 of 12', icon: GitHub, parent: 'c7', at: 210_000, cost: 0.04 },
  { id: 'c9', title: 'Opened the pull request', icon: GitHub, parent: 'c8', at: 221_000, files: 1, cost: 0.03 },
];

// Measured on the original: each checkpoint lands 1.3–1.5 s after the previous one and settles ~0.7 s after it
// appears; the loop restarts 5 s after the pull request.
const GAPS = [1300, 1450, 1440, 1460, 1440, 1420, 1450, 1450];
const SETTLE = [620, 740, 690, 750, 680, 710, 780, 720, 800];
const RESTART_MS = 5000;
// After a person rewinds, the new attempt plays back faster, then the demo holds still.
const REPLAY_AT = [0, 940, 2350];
const REPLAY_SETTLE = [200, 690, 740];

function Run({ onDone }: { onDone: () => void }) {
  const [list, setList] = useState<Checkpoint[]>([{ ...RUN[0], status: 'running' }]);
  const [head, setHead] = useState<string>('c1');
  const listRef = useRef(list);
  listRef.current = list;
  const timers = useRef<number[]>([]);
  const later = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };
  const settle = (id: string, status: Checkpoint['status']) => setList((l) => l.map((c) => (c.id === id ? { ...c, status } : c)));

  useEffect(() => {
    let t = 0;
    RUN.forEach((cp, i) => {
      if (i > 0) { t += GAPS[i - 1]; later(t, () => { setList((l) => [...l, { ...cp, status: 'running' }]); setHead(cp.id); }); }
      later(t + SETTLE[i], () => settle(cp.id, cp.id === 'c6' ? 'failed' : 'done'));
    });
    later(t + RESTART_MS, onDone);
    const ref = timers;
    return () => ref.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A person rewinding: stop the script for good, mark what was in progress as stopped and play the second
  // attempt (from "Switched to Stripe Elements" on) as a new lane out of the checkpoint they picked.
  const rewind = useCallback((cp: Checkpoint) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const tag = `r${Date.now()}`;
    const retry = RUN.slice(RUN.findIndex((c) => c.id === 'c7'));
    const last = listRef.current.at(-1)?.at ?? 0;
    const base = retry[0].at!;
    const fresh = retry.map((c, i) => ({ ...c, id: `${tag}-${c.id}`, parent: i === 0 ? cp.id : `${tag}-${retry[i - 1].id}`, at: last + 38_000 + (c.at! - base) }));
    setList((l) => [...l.map((c) => (c.status === 'running' ? { ...c, status: 'stopped' as const } : c)), { ...fresh[0], status: 'running' }]);
    setHead(fresh[0].id);
    fresh.forEach((c, i) => {
      if (i > 0) later(REPLAY_AT[i], () => { setList((x) => [...x, { ...c, status: 'running' }]); setHead(c.id); });
      later(REPLAY_AT[i] + REPLAY_SETTLE[i], () => settle(c.id, 'done'));
    });
  }, []);

  return <AgentCheckpoints checkpoints={list} head={head} onRewind={rewind} task="Ship the pricing page" />;
}

export default function Demo({ theme }: { theme: Theme }) {
  const [round, setRound] = useState(0);
  const next = useCallback(() => setRound((r) => r + 1), []);
  return (
    <div data-theme={theme} className="flex h-[448px] w-full justify-center px-6 pt-[53px]">
      <div className="w-[480px] max-w-full">
        <Run key={round} onDone={next} />
      </div>
    </div>
  );
}
