import { useEffect, useRef, useState } from 'react';
import type { Theme } from '../../types';
import { AgentSteering, type SteerNote, type SteerStep } from './agent-steering';

const NOTE_1 = "Use Postgres 16 syntax – prod isn't on 17 yet";
const NOTE_2 = 'Keep the old users view for a week';
const RENAMED = 'Write migration 0042 for Postgres 16';

const initialSteps = (): SteerStep[] => [
  { id: 's1', title: 'Read schema and 14 migrations', status: 'done', duration: 1400 },
  { id: 's2', title: 'Plan the split into accounts and profiles', status: 'pending' },
  { id: 's3', title: 'Write migration 0042_split_users', status: 'pending' },
  { id: 's4', title: 'Dry run on staging', status: 'pending' },
  { id: 's5', title: 'Open a pull request for review', status: 'pending' },
];

/* How long each step runs (index = step), and when the story's events happen after a loop starts – measured on the original. */
const RUN_MS = [0, 4560, 5200, 2600, 1800];
const SHOWN_MS = [1400, 4600, 5200, 2600, 1800];
const FIRST_STEP_AT = 150;
const TYPE_1_AT = 870;
const QUEUE_1_AT = 3050;
const TYPE_2_AT = 5600;
const QUEUE_2_AT = 7450;
const INTERRUPT_2_AT = 8400;
const RESTART_STEP_AFTER = 150; // an interrupted step starts over a beat later
const LOOP_AFTER_DONE = 3800;
const CHAR_MS = 39;
const RUN_CLOCK_MS = 126050; // the run has been going for 2m 06s when the preview starts

type State = { steps: SteerStep[]; queue: SteerNote[]; status: 'running' | 'paused' | 'done'; draft: string; startedAt: number };
const fresh = (): State => ({ steps: initialSteps(), queue: [], status: 'running', draft: '', startedAt: Date.now() - RUN_CLOCK_MS });

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [s, setS] = useState<State>(fresh);
  const ref = useRef(s);
  ref.current = s;
  const scripted = useRef(true); // the story types its own notes until someone touches the preview
  const stepTimer = useRef<number>();
  const story = useRef<number[]>([]);
  const nid = useRef(0);

  const update = (fn: (st: State) => State) => setS((st) => { const n = fn(st); ref.current = n; return n; });
  const later = (fn: () => void, msv: number) => { const t = window.setTimeout(fn, msv); story.current.push(t); return t; };
  const clearStory = () => { story.current.forEach(clearTimeout); story.current = []; };

  /* ---------- the run ---------- */
  const startStep = (i: number) => {
    update((st) => ({ ...st, steps: st.steps.map((x, k) => (k === i ? { ...x, status: 'active', startedAt: Date.now() } : x)) }));
    window.clearTimeout(stepTimer.current);
    stepTimer.current = window.setTimeout(() => finishStep(i), RUN_MS[i]);
  };
  const finishStep = (i: number) => {
    const st = ref.current;
    const step = st.steps[i];
    const ran = Date.now() - (step.startedAt as number);
    const took = ran >= SHOWN_MS[i] - 80 ? SHOWN_MS[i] : ran;
    const picked = st.queue.map((q) => ({ ...q, picked: 'next' as const }));
    const last = i === st.steps.length - 1;
    update((cur) => ({
      ...cur,
      queue: last ? cur.queue : [],
      status: last ? 'done' : cur.status,
      steps: cur.steps.map((x, k) => {
        if (k === i) return { ...x, status: 'done', duration: Math.floor(took / 100) * 100, startedAt: undefined };
        if (k === i + 1) {
          const renamed = picked.some((p) => p.id === 'n1') && x.id === 's3' ? RENAMED : x.title;
          return { ...x, title: renamed, notes: [...(x.notes ?? []), ...picked] };
        }
        return x;
      }),
    }));
    if (last) stepTimer.current = window.setTimeout(restart, LOOP_AFTER_DONE);
    else startStep(i + 1);
  };
  const interrupt = (text: string, queuedId?: string) => {
    const id = queuedId ?? `u${++nid.current}`;
    const i = ref.current.steps.findIndex((x) => x.status === 'active');
    if (i < 0) return;
    update((st) => ({
      ...st,
      queue: st.queue.filter((q) => q.id !== id),
      steps: st.steps.map((x, k) => (k === i ? { ...x, notes: [...(x.notes ?? []), { id, text, picked: 'now' }] } : x)),
    }));
    window.clearTimeout(stepTimer.current);
    if (ref.current.status !== 'running') return;
    stepTimer.current = window.setTimeout(() => startStep(i), RESTART_STEP_AFTER);
  };
  const queueNote = (text: string, id = `u${++nid.current}`) => update((st) => ({ ...st, draft: '', queue: [...st.queue, { id, text }] }));

  const typeOut = (text: string, at: number) => {
    for (let k = 1; k <= text.length; k++) later(() => update((st) => ({ ...st, draft: text.slice(0, k) })), at + (k - 1) * CHAR_MS);
  };
  const playStory = () => {
    typeOut(NOTE_1, TYPE_1_AT);
    later(() => queueNote(NOTE_1, 'n1'), QUEUE_1_AT);
    typeOut(NOTE_2, TYPE_2_AT);
    later(() => queueNote(NOTE_2, 'n2'), QUEUE_2_AT);
    later(() => interrupt(NOTE_2, 'n2'), INTERRUPT_2_AT);
  };
  const restart = () => {
    clearStory();
    window.clearTimeout(stepTimer.current);
    update(() => fresh());
    stepTimer.current = window.setTimeout(() => startStep(1), FIRST_STEP_AT);
    if (scripted.current) playStory();
  };

  useEffect(() => {
    restart();
    return () => { clearStory(); window.clearTimeout(stepTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* any touch hands the preview over: the story stops typing, the run carries on */
  const takeOver = () => {
    if (!scripted.current) return;
    scripted.current = false;
    clearStory();
  };

  return (
    <div className="-mt-[11px] min-h-[499px] w-full pt-16" onPointerDownCapture={takeOver} onKeyDownCapture={takeOver} onFocusCapture={takeOver}>
      <div className="mx-auto w-[calc(460px/1.1)] [zoom:1.1]">
        <AgentSteering
          title="Migrate users table"
          agent="Opus 5.5"
          steps={s.steps}
          queue={s.queue}
          status={s.status}
          startedAt={s.startedAt}
          draft={s.draft}
          onDraftChange={(draft) => update((st) => ({ ...st, draft }))}
          onQueue={(text) => queueNote(text)}
          onInterrupt={(text, id) => { update((st) => ({ ...st, draft: id ? st.draft : '' })); interrupt(text, id); }}
          onRemove={(id) => update((st) => ({ ...st, queue: st.queue.filter((q) => q.id !== id) }))}
          onPause={() => { window.clearTimeout(stepTimer.current); update((st) => ({ ...st, status: 'paused' })); }}
          onResume={() => {
            update((st) => ({ ...st, status: 'running' }));
            const i = ref.current.steps.findIndex((x) => x.status === 'active');
            if (i >= 0) startStep(i);
          }}
        />
      </div>
    </div>
  );
}
