import { useCallback, useEffect, useRef, useState } from 'react';
import type { Theme } from '../../types';
import { AgentPlan, type PlanStatus, type PlanStep } from './agent-plan';

/** The proposal the agent makes; Cancel and every loop start from it. */
const PROPOSAL: PlanStep[] = [
  { id: 'revenue', title: 'Pull Q3 revenue and ARR', detail: 'Monthly revenue, ARR and net retention', tool: 'stripe.query' },
  { id: 'launches', title: 'Summarize product launches', detail: 'Shipped projects and adoption', tool: 'linear.search' },
  { id: 'slides', title: 'Build the KPI slides', detail: 'Six charts in the board template', tool: 'slides.create' },
  { id: 'memo', title: 'Draft the board memo', detail: 'One page, wins, risks and asks', tool: 'docs.write' },
  { id: 'review', title: 'Send the draft to Maya for review', tool: 'gmail.draft' },
];

/** How long each step "works" in the preview (ms), and the duration the agent reports for it. */
const WORK: Record<string, number> = { revenue: 1300, launches: 1190, memo: 1190, slides: 1400, review: 870 };
const REPORTED: Record<string, number> = { revenue: 1300, launches: 1100, memo: 1300, slides: 1400, review: 900 };
const FAILS_ONCE = 'slides';
const ERROR = 'Slides API timed out after 30s';

/* Walkthrough timeline (ms from the start of a loop), measured on the original preview. */
const REORDER_AT = 1470;
const RUN_AT = 2950;
const FIRST_STEP_DELAY = 330;
const RETRY_AFTER = 1740;
const RETRY_STEP_DELAY = 215;
const RESTART_AFTER = 3680;

const fresh = () => PROPOSAL.map((s) => ({ ...s }));

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [steps, setSteps] = useState<PlanStep[]>(fresh);
  const [status, setStatus] = useState<PlanStatus>('draft');
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const auto = useRef(true); // the scripted walkthrough runs until you touch the plan
  const script = useRef<number[]>([]);
  const runner = useRef<number[]>([]);
  const failedOnce = useRef(false);

  const later = (bag: { current: number[] }, ms: number, fn: () => void) => { bag.current.push(window.setTimeout(fn, ms)); };
  const clear = (bag: { current: number[] }) => { bag.current.forEach(clearTimeout); bag.current = []; };

  const patch = (id: string, p: Partial<PlanStep>) => setSteps((list) => list.map((s) => (s.id === id ? { ...s, ...p } : s)));

  /** Works through the steps from index `from`: active → done (or failed once for the slides step). */
  const work = useCallback((from: number, delay: number) => {
    clear(runner);
    const step = (i: number) => {
      const list = stepsRef.current;
      const s = list[i];
      if (!s) {
        setStatus('done');
        if (auto.current) later(script, RESTART_AFTER, restart);
        return;
      }
      patch(s.id, { status: 'active', error: undefined, duration: undefined });
      const ms = WORK[s.id] ?? 1000;
      later(runner, ms, () => {
        if (s.id === FAILS_ONCE && !failedOnce.current) {
          failedOnce.current = true;
          patch(s.id, { status: 'failed', error: ERROR });
          if (auto.current) later(script, RETRY_AFTER, () => retry(s.id));
          return;
        }
        patch(s.id, { status: 'done', duration: REPORTED[s.id] ?? ms });
        step(i + 1);
      });
    };
    later(runner, delay, () => step(from));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = useCallback((list: PlanStep[]) => {
    failedOnce.current = false;
    setSteps(list.map((s) => ({ ...s, status: 'pending' as const, duration: undefined, error: undefined })));
    setStatus('running');
    later(runner, 0, () => work(0, FIRST_STEP_DELAY));
  }, [work]);

  const retry = useCallback((id: string) => {
    const list = stepsRef.current;
    const i = list.findIndex((s) => s.id === id);
    if (i < 0) return;
    setSteps(list.map((s, k) => (k >= i ? { ...s, status: 'pending' as const, error: undefined, duration: undefined } : s)));
    setStatus('running');
    work(i, RETRY_STEP_DELAY);
  }, [work]);

  const restart = useCallback(() => {
    clear(runner);
    clear(script);
    setSteps(fresh());
    setStatus('draft');
    startScript();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function startScript() {
    later(script, REORDER_AT, () => setSteps((list) => {
      const from = list.findIndex((s) => s.id === 'memo');
      if (from < 0) return list;
      const next = [...list];
      const [m] = next.splice(from, 1);
      next.splice(2, 0, m);
      return next;
    }));
    later(script, RUN_AT, () => run(stepsRef.current));
  }

  useEffect(() => {
    startScript();
    return () => { clear(script); clear(runner); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Any press or key inside the plan hands control to you: the walkthrough stops for good. */
  const takeOver = () => {
    if (!auto.current) return;
    auto.current = false;
    clear(script);
  };

  return (
    <div className="flex min-h-[508px] w-full justify-center pt-[45px]" onPointerDownCapture={takeOver} onKeyDownCapture={takeOver}>
      <AgentPlan
        title="Prepare the Q3 board update"
        estimate="~2 min"
        steps={steps}
        status={status}
        onChange={setSteps}
        onRun={run}
        onCancel={() => { clear(runner); setSteps(fresh()); setStatus('draft'); }}
        onRetry={retry}
        className="self-start"
      />
    </div>
  );
}
