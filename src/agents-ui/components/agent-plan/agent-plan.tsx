import {
  useCallback, useEffect, useId, useLayoutEffect, useRef, useState,
  type HTMLAttributes, type KeyboardEvent, type PointerEvent as ReactPointerEvent,
} from 'react';
import { RotateCw } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import './agent-plan.css';

export type PlanStepStatus = 'pending' | 'active' | 'done' | 'failed';

export type PlanStep = {
  /** Stable id – animations, timers and announcements follow it. */
  id: string;
  title: string;
  /** One line under the title. */
  detail?: string;
  /** Tool the step calls, shown as a code chip. */
  tool?: string;
  status?: PlanStepStatus;
  /** How long the step took, in ms. Leave out to have it measured from when it turned active. */
  duration?: number;
  /** Shown under a failed step. */
  error?: string;
};

export type PlanStatus = 'draft' | 'running' | 'done';

export type AgentPlanProps = Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'onChange'> & {
  steps?: PlanStep[];
  defaultSteps?: PlanStep[];
  status?: PlanStatus;
  onChange?: (steps: PlanStep[]) => void;
  onRun?: (steps: PlanStep[]) => void;
  onCancel?: () => void;
  onRetry?: (stepId: string) => void;
  /** Goal of the plan – heading and list label. */
  title?: string;
  /** Estimated run time shown while reviewing, e.g. "~2 min". */
  estimate?: string;
};

const fmtStep = (ms: number) => `${(Math.max(0, Math.floor(ms / 100)) / 10).toFixed(1)}s`;
const fmtTotal = (ms: number) => `${Math.max(1, Math.round(ms / 1000))}s`;
const q = (s: string) => `“${s}”`;

/* ---------- small marks (drawn for this component) ---------- */
function ListIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" aria-hidden="true">
      <path d="M6.5 4.5h7M6.5 8h7M6.5 11.5h7" />
      <circle cx="3.25" cy="4.5" r=".6" fill="currentColor" /><circle cx="3.25" cy="8" r=".6" fill="currentColor" /><circle cx="3.25" cy="11.5" r=".6" fill="currentColor" />
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="6" /><path d="M8 5v3.2l2 1.3" />
    </svg>
  );
}
function GripIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      {[4, 8, 12].map((y) => [6, 10].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" />))}
    </svg>
  );
}
function CrossIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" aria-hidden="true">
      <path d="m4.5 4.5 7 7M11.5 4.5l-7 7" />
    </svg>
  );
}
function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" aria-hidden="true">
      <path d="M8 4.5v7M4.5 8h7" />
    </svg>
  );
}
function PlayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5.5 3.8v8.4L12 8z" /></svg>
  );
}
function Spinner({ size }: { size: number }) {
  return (
    <svg className="aui-pl__spinner" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} x1="8" y1="1.75" x2="8" y2="4.75" transform={`rotate(${i * 45} 8 8)`} style={{ animationDelay: `${(i - 8) * 100}ms` }} />
      ))}
    </svg>
  );
}
function CheckMark({ size = 12, width = 1.6 }: { size?: number; width?: number }) {
  return (
    <svg className="aui-pl__pop" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={width * (16 / size)} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className="aui-pl__draw" pathLength={1} d="M4.6 8.3 6.9 10.6l4.5-5" />
    </svg>
  );
}
function BangMark() {
  return (
    <svg className="aui-pl__pop" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
      <path d="M8 4.3v4.6M8 11.7h.01" />
    </svg>
  );
}

const btnBase = 'aui-pl__btn h-7 gap-1.5 rounded-[6px] text-[13px] leading-4 font-medium focus-visible:ring-0 focus-visible:border-0';

export function AgentPlan({
  steps: stepsProp, defaultSteps = [], status = 'draft', onChange, onRun, onCancel, onRetry,
  title, estimate, className, ...rest
}: AgentPlanProps) {
  const uid = useId();
  const hintId = `${uid}-hint`;
  const [inner, setInner] = useState<PlanStep[]>(defaultSteps);
  const steps = stepsProp ?? inner;
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const draft = status === 'draft';

  const commit = useCallback((next: PlanStep[]) => {
    if (!stepsProp) setInner(next);
    onChange?.(next);
  }, [stepsProp, onChange]);

  /* ---------- announcements ---------- */
  const [say, setSay] = useState('');

  /* ---------- clocks: when each step turned active / finished, when the run started ---------- */
  const [now, setNow] = useState(() => Date.now());
  const marks = useRef(new Map<string, { since?: number; end?: number; st?: PlanStepStatus }>());
  const run = useRef<{ start: number; end?: number } | null>(null);
  const prevStatus = useRef<PlanStatus>(status);

  useLayoutEffect(() => {
    const t = Date.now();
    if (status === 'running' && prevStatus.current !== 'running') {
      run.current = { start: t };
      marks.current.clear();
      setSay('Running plan');
    }
    if (status === 'draft') run.current = null;
    prevStatus.current = status;
    steps.forEach((s, i) => {
      const st = s.status ?? 'pending';
      const m = marks.current.get(s.id) ?? {};
      if (m.st === st) return;
      if (st === 'active') { m.since = t; m.end = undefined; }
      if ((st === 'done' || st === 'failed') && m.end === undefined) m.end = t;
      if (st === 'pending') { m.since = undefined; m.end = undefined; }
      if (m.st && m.st !== st && status !== 'draft') {
        if (st === 'done') setSay(`Step ${i + 1} done: ${s.title}`);
        if (st === 'failed') setSay(`Step ${i + 1} failed: ${s.title}${s.error ? `. ${s.error}` : ''}`);
      }
      m.st = st;
      marks.current.set(s.id, m);
    });
    if (status === 'done' && run.current && !run.current.end) {
      run.current.end = t;
      setSay(`Plan done in ${fmtTotal(t - run.current.start)}`);
    }
  });

  const live = status === 'running';
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [live]);

  /* ---------- FLIP: rows glide to their new place whenever the order changes ---------- */
  const rowEls = useRef(new Map<string, HTMLLIElement>());
  const lastTops = useRef(new Map<string, number>());
  const dragRef = useRef<{ id: string; pointerId: number; grab: number } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const orderKey = steps.map((s) => s.id).join('|');
  const lastOrder = useRef(orderKey);
  useLayoutEffect(() => {
    const tops = new Map<string, number>();
    rowEls.current.forEach((el, id) => tops.set(id, el.offsetTop));
    const changed = lastOrder.current !== orderKey;
    lastOrder.current = orderKey;
    if (changed) tops.forEach((top, id) => {
      const before = lastTops.current.get(id);
      const el = rowEls.current.get(id);
      if (!el || before === undefined || before === top || dragRef.current?.id === id) return;
      el.style.transition = 'none';
      el.style.transform = `translateY(${before - top}px)`;
      void el.offsetHeight;
      el.style.transition = 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), padding 0.42s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.14s ease';
      el.style.transform = '';
      const done = (ev: TransitionEvent) => { if (ev.propertyName !== 'transform') return; el.style.transition = ''; el.removeEventListener('transitionend', done); };
      el.addEventListener('transitionend', done);
    });
    lastTops.current = tops;
  });

  /* ---------- editing ---------- */
  const [editing, setEditing] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');
  const [leaving, setLeaving] = useState<string[]>([]);
  const [entering, setEntering] = useState<string | null>(null);
  const [addVal, setAddVal] = useState('');
  const focusAfter = useRef<string | null>(null);

  useEffect(() => {
    if (!focusAfter.current) return;
    rowEls.current.get(focusAfter.current)?.focus();
    focusAfter.current = null;
  });

  const move = (id: string, to: number, announce = true) => {
    const list = stepsRef.current;
    const from = list.findIndex((s) => s.id === id);
    if (from < 0 || to < 0 || to >= list.length || to === from) return;
    const next = [...list];
    const [s] = next.splice(from, 1);
    next.splice(to, 0, s);
    commit(next);
    if (announce) setSay(`Moved ${q(s.title)} to position ${to + 1} of ${next.length}`);
  };

  const remove = (id: string) => {
    const list = stepsRef.current;
    const i = list.findIndex((s) => s.id === id);
    if (i < 0) return;
    const el = rowEls.current.get(id);
    const nextFocus = list[i + 1]?.id ?? list[i - 1]?.id ?? null;
    const wasFocused = el?.contains(document.activeElement);
    if (el) { el.style.height = `${el.offsetHeight}px`; void el.offsetHeight; el.style.height = '0px'; }
    setLeaving((l) => [...l, id]);
    window.setTimeout(() => {
      setLeaving((l) => l.filter((x) => x !== id));
      const cur = stepsRef.current;
      const gone = cur.find((s) => s.id === id);
      commit(cur.filter((s) => s.id !== id));
      if (gone) setSay(`Removed ${q(gone.title)}`);
      if (wasFocused && nextFocus) focusAfter.current = nextFocus;
    }, 260);
  };

  const startEdit = (s: PlanStep) => { if (!draft) return; setEditing(s.id); setEditVal(s.title); };
  const saveEdit = () => {
    const id = editing;
    if (!id) return;
    setEditing(null);
    const v = editVal.trim();
    const cur = stepsRef.current;
    const s = cur.find((x) => x.id === id);
    focusAfter.current = id;
    if (!s || !v || v === s.title) return;
    commit(cur.map((x) => (x.id === id ? { ...x, title: v } : x)));
    setSay(`Renamed to ${q(v)}`);
  };

  const add = () => {
    const v = addVal.trim();
    if (!v) return;
    const id = `step-${Date.now().toString(36)}`;
    const next = [...stepsRef.current, { id, title: v }];
    commit(next);
    setEntering(id);
    setAddVal('');
    setSay(`Added ${q(v)} as step ${next.length}`);
  };

  const onRowKey = (e: KeyboardEvent<HTMLLIElement>, s: PlanStep, i: number) => {
    if (e.target !== e.currentTarget || !draft) return;
    const list = stepsRef.current;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const to = i + (e.key === 'ArrowDown' ? 1 : -1);
      if (e.altKey) { move(s.id, to); focusAfter.current = s.id; }
      else if (list[to]) rowEls.current.get(list[to].id)?.focus();
    } else if (e.key === 'Enter') { e.preventDefault(); startEdit(s); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(s.id); }
  };

  /* ---------- pointer drag: the row follows the pointer, the others slide aside ---------- */
  const onGripDown = (e: ReactPointerEvent<HTMLSpanElement>, s: PlanStep) => {
    if (!draft || e.button !== 0) return;
    const el = rowEls.current.get(s.id);
    if (!el) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { id: s.id, pointerId: e.pointerId, grab: e.clientY - el.getBoundingClientRect().top };
    el.style.transition = 'padding 0.42s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.14s ease';
    setDragId(s.id);
  };
  const onGripMove = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const el = rowEls.current.get(d.id);
    const listEl = el?.parentElement;
    if (!el || !listEl) return;
    const listTop = listEl.getBoundingClientRect().top;
    const want = e.clientY - d.grab - listTop; // desired top of the row inside the list
    const mid = want + el.offsetHeight / 2;
    const others = stepsRef.current.filter((x) => x.id !== d.id);
    let to = 0;
    others.forEach((o) => { const oe = rowEls.current.get(o.id); if (oe && oe.offsetTop + oe.offsetHeight / 2 < mid) to += 1; });
    const from = stepsRef.current.findIndex((x) => x.id === d.id);
    if (to !== from) move(d.id, to, false);
    requestAnimationFrame(() => { el.style.transform = `translateY(${want - el.offsetTop}px)`; });
    el.style.transform = `translateY(${want - el.offsetTop}px)`;
  };
  const onGripUp = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragId(null);
    const el = rowEls.current.get(d.id);
    if (el) {
      el.style.transition = 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), padding 0.42s cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = '';
      window.setTimeout(() => { el.style.transition = ''; }, 440);
    }
    const list = stepsRef.current;
    const i = list.findIndex((x) => x.id === d.id);
    if (i >= 0) setSay(`Moved ${q(list[i].title)} to position ${i + 1} of ${list.length}`);
  };

  /* ---------- derived run state ---------- */
  const failedIdx = steps.findIndex((s) => s.status === 'failed');
  const activeIdx = steps.findIndex((s) => s.status === 'active');
  const firstOpen = steps.findIndex((s) => s.status !== 'done');
  const runIdx = activeIdx >= 0 ? activeIdx : firstOpen >= 0 ? firstOpen : steps.length - 1;
  const clock = Math.max(now, Date.now());
  const elapsed = run.current ? (run.current.end ?? clock) - run.current.start : 0;
  const stepTime = (s: PlanStep) => {
    const m = marks.current.get(s.id);
    if (s.status === 'active') return m?.since ? fmtStep(Math.max(0, clock - m.since)) : '0.0s';
    if (s.status === 'done') return s.duration !== undefined ? fmtStep(s.duration) : m?.since && m.end ? fmtStep(m.end - m.since) : null;
    return null;
  };

  return (
    <div
      {...rest}
      data-status={status}
      className={cn('aui-agent-plan relative grid w-full max-w-[440px] text-[13px] leading-5', className)}
    >
      <div className="aui-pl__card relative rounded-[10px]">
        <div className="aui-pl__head grid gap-1 px-4 pt-4 pb-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="aui-pl__icon size-4 shrink-0"><ListIcon /></span>
              <span className="aui-pl__mute truncate text-xs leading-4">Plan · {steps.length} {steps.length === 1 ? 'step' : 'steps'}</span>
            </span>
            {draft && estimate && (
              <span className="aui-pl__swap ml-auto flex items-center gap-1.5">
                <span className="aui-pl__icon size-4"><ClockIcon /></span>
                <span className="aui-pl__mute text-xs leading-4"><span className="aui-pl__sr">Estimated time</span>{estimate}</span>
              </span>
            )}
          </div>
          {title && <h3 className="aui-pl__title m-0 text-[15px] leading-6 font-medium">{title}</h3>}
        </div>
        <p id={hintId} className="aui-pl__sr">Press Enter to rename, Alt plus arrow keys to move, Delete to remove.</p>

        <ol className="aui-pl__list relative m-0 list-none px-1.5 pb-1.5" aria-label={title ? `Plan: ${title}` : 'Plan'}>
          {steps.map((s, i) => {
            const st = s.status ?? 'pending';
            const time = draft ? null : stepTime(s);
            const isEditing = editing === s.id;
            const last = i === steps.length - 1;
            return (
              <li
                key={s.id}
                ref={(el) => { if (el) rowEls.current.set(s.id, el); else rowEls.current.delete(s.id); }}
                className="aui-pl__step relative grid grid-cols-[20px_minmax(0,1fr)_auto] items-start gap-x-2.5 rounded-[6px]"
                data-state={st}
                data-editing={isEditing ? '' : undefined}
                data-dragging={dragId === s.id ? '' : undefined}
                data-leaving={leaving.includes(s.id) ? '' : undefined}
                data-entering={entering === s.id ? '' : undefined}
                onAnimationEnd={(e) => { if (e.target === e.currentTarget && entering === s.id) setEntering(null); }}
                tabIndex={draft ? 0 : -1}
                aria-describedby={draft ? hintId : undefined}
                aria-current={st === 'active' ? 'step' : undefined}
                onKeyDown={(e) => onRowKey(e, s, i)}
              >
                {draft && (
                  <span
                    className="aui-pl__grip absolute top-2 left-1.5 grid h-5 w-[18px] place-items-center rounded-[5px]"
                    aria-hidden="true"
                    onPointerDown={(e) => onGripDown(e, s)}
                    onPointerMove={onGripMove}
                    onPointerUp={onGripUp}
                    onPointerCancel={onGripUp}
                  >
                    <GripIcon />
                  </span>
                )}
                <span className="aui-pl__marker relative grid size-5 place-items-center rounded-full" data-state={draft ? 'pending' : st}>
                  {draft || st === 'pending' ? (
                    <span className="text-[11px] leading-[11px] font-medium">{i + 1}</span>
                  ) : st === 'active' ? (
                    <span className="aui-pl__pop grid place-items-center"><Spinner size={14} /></span>
                  ) : st === 'done' ? (
                    <CheckMark />
                  ) : (
                    <BangMark />
                  )}
                </span>
                <div className="grid min-w-0 gap-0.5">
                  {isEditing ? (
                    <input
                      autoFocus
                      className="aui-pl__edit -mx-1.5 -my-1 h-7 w-[calc(100%+12px)] rounded-[6px] px-1.5 text-[13px] leading-5 font-medium"
                      aria-label={`Rename step ${i + 1}`}
                      value={editVal}
                      onChange={(e) => setEditVal(e.target.value)}
                      onFocus={(e) => e.currentTarget.select()}
                      onBlur={saveEdit}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); saveEdit(); }
                        if (e.key === 'Escape') { e.preventDefault(); setEditing(null); focusAfter.current = s.id; }
                      }}
                    />
                  ) : (
                    <span className="aui-pl__name font-medium" onDoubleClick={() => startEdit(s)}>{s.title}</span>
                  )}
                  {(s.detail || s.tool) && (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {s.detail && <span className="aui-pl__mute text-xs leading-4">{s.detail}</span>}
                      {s.tool && <code className="aui-pl__tool overflow-hidden rounded-[5px] px-[5px] font-mono text-[11px] leading-4 whitespace-nowrap">{s.tool}</code>}
                    </span>
                  )}
                  {!draft && (
                    <span className="aui-pl__sr">, {st === 'done' ? 'Done' : st === 'active' ? 'In progress' : st === 'failed' ? 'Failed' : 'Pending'}</span>
                  )}
                  {st === 'failed' && !draft && (
                    <span className="aui-pl__fade grid justify-items-start gap-2 pt-1">
                      {s.error && <span className="aui-pl__error text-xs leading-4">{s.error}</span>}
                      {onRetry && (
                        <Button
                          type="button"
                          variant="ghost"
                          className={cn(btnBase, 'aui-pl__btn--secondary pr-2.5 pl-2 leading-5')}
                          onClick={() => onRetry(s.id)}
                        >
                          <RotateCw className="aui-pl__icon size-4" strokeWidth={1.1} aria-hidden="true" />
                          Retry from here
                        </Button>
                      )}
                    </span>
                  )}
                </div>
                <span className={cn('flex items-center', draft && 'w-[22px]')}>
                  {draft ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      tabIndex={0}
                      className="aui-pl__remove -my-1 size-7 rounded-[6px] focus-visible:ring-0"
                      aria-label={`Remove step ${i + 1}: ${s.title}`}
                      onClick={() => remove(s.id)}
                    >
                      <CrossIcon />
                    </Button>
                  ) : time ? (
                    <span key={`${st}`} className="aui-pl__time aui-pl__fade text-xs leading-5 tabular-nums" data-done={st === 'done' ? '' : undefined}>
                      {st === 'done' && <span className="aui-pl__sr">took</span>}
                      {time}
                    </span>
                  ) : null}
                </span>
                {!last && (
                  <span className="aui-pl__rail" aria-hidden="true" data-filled={!draft && st === 'done' ? '' : undefined} />
                )}
              </li>
            );
          })}
        </ol>

        <div className="aui-pl__tail" inert={!draft}>
          <div className="overflow-hidden">
            <div className="px-1.5 pb-2">
              <label className="aui-pl__add -mt-1 grid cursor-text grid-cols-[20px_minmax(0,1fr)] items-center gap-x-2.5 rounded-[6px]">
                <span className="aui-pl__icon grid size-5 place-items-center"><PlusIcon /></span>
                <input
                  className="h-5 min-w-0 border-0 bg-transparent p-0 text-[13px] leading-5 outline-none"
                  placeholder="Add step"
                  aria-label="Add a step at the end"
                  value={addVal}
                  onChange={(e) => setAddVal(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="aui-pl__foot flex h-12 items-center gap-3 pr-2.5 pl-4">
          {draft ? (
            <>
              <span key="hint" className="aui-pl__hint aui-pl__mute aui-pl__swap min-w-0 truncate text-xs leading-4">Drag to reorder · double-click to rename</span>
              <span key="actions" className="aui-pl__swap ml-auto flex gap-2">
                {onCancel && (
                  <Button type="button" variant="ghost" className={cn(btnBase, 'aui-pl__btn--secondary px-2.5')} onClick={onCancel}>Cancel</Button>
                )}
                <Button type="button" className={cn(btnBase, 'aui-pl__btn--primary pr-2 pl-2.5')} onClick={() => onRun?.(steps)}>
                  Run plan
                  <PlayIcon />
                </Button>
              </span>
            </>
          ) : status === 'done' ? (
            <>
              <span key="done" className="aui-pl__swap flex items-center gap-2">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <circle className="aui-pl__badge-done" cx="8" cy="8" r="7" />
                  <path className="aui-pl__draw" pathLength={1} d="M5.2 8.2 7.1 10l3.7-4" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="aui-pl__status-label" data-tone="done">Done in {fmtTotal(elapsed)}</span>
              </span>
              {onRun && (
                <span key="again" className="aui-pl__swap ml-auto flex gap-2">
                  <Button type="button" variant="ghost" className={cn(btnBase, 'aui-pl__btn--secondary pr-2.5 pl-2')} onClick={() => onRun(steps)}>
                    <RotateCw className="aui-pl__icon size-4" strokeWidth={1.1} aria-hidden="true" />
                    Run again
                  </Button>
                </span>
              )}
            </>
          ) : failedIdx >= 0 ? (
            <span key="failed" className="aui-pl__swap flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <circle className="aui-pl__badge-failed" cx="8" cy="8" r="7" />
                <path d="M8 4.8v3.8M8 11.2h.01" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="aui-pl__error" />
              </svg>
              <span className="aui-pl__status-label" data-tone="failed">Stopped · step {failedIdx + 1} failed</span>
            </span>
          ) : (
            <>
              <span key="running" className="aui-pl__swap flex items-center gap-2">
                <span className="grid size-4 place-items-center"><Spinner size={14} /></span>
                <span className="aui-pl__status-label aui-pl__shimmer" data-text={`Running · ${runIdx + 1} of ${steps.length}`}>
                  Running · {runIdx + 1} of {steps.length}
                </span>
              </span>
              <span key="elapsed" className="aui-pl__elapsed aui-pl__swap ml-auto pr-1.5 text-xs leading-4 tabular-nums">{fmtTotal(elapsed)}</span>
            </>
          )}
        </div>
      </div>
      <p className="aui-pl__sr" role="status" aria-live="polite">{say}</p>
    </div>
  );
}
