import { useEffect, useState } from 'react';
import type { Theme } from '../../types';
import { AgentTimeSplit, type TimeSlice } from './agent-time-split';

const MIN = 60_000;
/** The week so far, in minutes. */
const START = { working: 24 * 60 + 28, tools: 6 * 60 + 12, waiting: 10 * 60 + 41, idle: 3 * 60 + 39 };

/* The preview advances one step every 1.4s, measured on the original: six steps of work (+7m working, +3m tool
   calls), three steps waiting on you (+6m waiting, +3m tool calls), then the agent picks up again (+28m working,
   +3m tool calls). After 60 steps the week starts over. */
const STEP_MS = 1400;
const STEPS = 60;
const phase = (k: number) => k % 10; // 1–6 working, 7–9 waiting, 0 back at work

function weekAt(step: number) {
  const t = { ...START };
  for (let k = 1; k <= step; k++) {
    const p = phase(k);
    t.tools += 3;
    if (p >= 1 && p <= 6) t.working += 7;
    else if (p >= 7) t.waiting += 6;
    else t.working += 28;
  }
  return t;
}

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => (s + 1) % STEPS), STEP_MS);
    return () => window.clearInterval(id);
  }, []);

  const t = weekAt(step);
  const slices: TimeSlice[] = [
    { id: 'working', label: 'Working', ms: t.working * MIN },
    { id: 'tools', label: 'Tool calls', ms: t.tools * MIN },
    { id: 'waiting', label: 'Waiting on you', ms: t.waiting * MIN },
    { id: 'idle', label: 'Idle', ms: t.idle * MIN },
  ];
  const p = phase(step);

  return (
    <div className="-my-[11px] grid min-h-[430px] w-full content-center justify-items-center px-6">
      <div className="w-full max-w-[500px]">
        <AgentTimeSplit
          title="Support agent this week"
          slices={slices}
          live={!(p >= 7 && p <= 9)}
          onAction={() => {}}
        />
      </div>
    </div>
  );
}
