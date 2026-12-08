import {
  useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type HTMLAttributes, type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { cn } from '../../../lib/utils';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '../../../components/ui/toggle-group';
import './agent-inbox.css';

export type AgentTaskStatus = 'running' | 'waiting' | 'done' | 'failed';
export type AgentTaskStep = { label: string; time?: string };
export type AgentTask = {
  id: string;
  title: string;
  description?: string;
  /** Model or agent name shown above the steps. */
  agent: string;
  status: AgentTaskStatus;
  /** Epoch ms – running and waiting tasks count up from here. */
  startedAt?: number;
  /** Milliseconds the task took – shown for finished tasks. */
  elapsed?: number;
  /** Number of tool calls. */
  tools?: number;
  /** Number of sources read. */
  sources?: number;
  /** Oldest first; an open card shows the last four. */
  steps?: AgentTaskStep[];
};
export type AgentInboxView = 'board' | 'list';

export type AgentInboxProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  tasks: AgentTask[];
  /** Approve on a waiting task. Without it the task turns running inside the board. */
  onApprove?: (task: AgentTask) => void;
  /** Reject on a waiting task. Without it the task turns failed. */
  onReject?: (task: AgentTask) => void;
  /** Retry on a failed task. Without it the task runs again and its clock starts over. */
  onRetry?: (task: AgentTask) => void;
  /** Shows an Open button on running and done tasks. */
  onOpen?: (task: AgentTask) => void;
  /** Heading after "Agents /". */
  title?: string;
  view?: AgentInboxView;
  defaultView?: AgentInboxView;
  onViewChange?: (view: AgentInboxView) => void;
  /** Id of the open card (controlled); null closes every card. */
  open?: string | null;
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  /** Clock for running times; without it the board ticks once a second. */
  now?: number;
};

type Lane = 'needs' | 'running' | 'done';
const LANES: { id: Lane; label: string }[] = [
  { id: 'needs', label: 'Needs you' },
  { id: 'running', label: 'Running' },
  { id: 'done', label: 'Done' },
];
const laneOf = (s: AgentTaskStatus): Lane => (s === 'waiting' || s === 'failed' ? 'needs' : s === 'running' ? 'running' : 'done');

/** A status change shows in place first; the card glides to its new column after this pause. */
const MOVE_DELAY = 900;
const GLIDE = { duration: 560, easing: 'cubic-bezier(0.32, 0.72, 0.24, 1)' };
const STEPS_SHOWN = 4;

export function formatElapsed(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`;
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ glyphs (drawn for this component) */

const Spark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" className={className}>
    <path d="M7 1.3Q7.6 5.4 11.7 6 7.6 6.6 7 10.7 6.4 6.6 2.3 6 6.4 5.4 7 1.3Z" fill="currentColor" />
    <circle cx="11.6" cy="11.4" r="1.1" fill="currentColor" opacity="0.55" />
  </svg>
);

const STATUS_COLOR: Record<AgentTaskStatus, string> = {
  running: 'text-[var(--aib-run)]',
  waiting: 'text-[var(--aib-wait)]',
  failed: 'text-[var(--aib-fail)]',
  done: 'text-[var(--aib-done)]',
};

function StatusGlyph({ status }: { status: AgentTaskStatus }) {
  if (status === 'running') {
    return (
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" className="aib-spin">
        <circle cx="6" cy="6" r="4.6" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.6" />
        <path d="M6 1.4A4.6 4.6 0 0 1 10.6 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (status === 'waiting') {
    return <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M6 1.7 10.9 10.1H1.1Z" fill="currentColor" strokeLinejoin="round" /></svg>;
  }
  if (status === 'failed') {
    return (
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
        <circle cx="6" cy="6" r="4.8" fill="currentColor" />
        <path d="M6 3.6v2.8M6 8.3v.1" stroke="var(--aib-card)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  return <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="3.4" fill="currentColor" /></svg>;
}

const SourcesIcon = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
    <circle cx="5.2" cy="5.2" r="3.3" /><path d="m7.7 7.7 2.6 2.6" />
  </svg>
);
const ToolsIcon = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7.7 1.7a2.5 2.5 0 0 0-2.3 3.4L1.8 8.7a1.1 1.1 0 0 0 1.5 1.5l3.6-3.6a2.5 2.5 0 0 0 3.4-2.3L8.8 5.4 7.4 5l-.4-1.4 1.1-1.5Z" />
  </svg>
);
const BoardIcon = () => (
  <svg viewBox="0 0 14 14" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round">
    <rect x="1.8" y="2.2" width="3.2" height="9.6" rx="1" /><rect x="8.9" y="2.2" width="3.2" height="6.4" rx="1" />
  </svg>
);
const ListIcon = () => (
  <svg viewBox="0 0 14 14" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
    <path d="M2.2 3.6h9.6M2.2 7h9.6M2.2 10.4h9.6" />
  </svg>
);

/* ------------------------------------------------------------------ card */

type CardProps = {
  task: AgentTask;
  now: number;
  open: boolean;
  list: boolean;
  foldId: string;
  onToggle: () => void;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
  onRetry: () => void;
  onOpen?: () => void;
  register: (el: HTMLLIElement | null) => void;
};

function stateWord(t: AgentTask) {
  return t.status === 'waiting' ? 'Waiting for you ·' : t.status === 'failed' ? 'Failed' : t.status === 'running' ? 'Running ·' : 'Done in';
}
function timeOf(t: AgentTask, now: number) {
  if (t.status === 'failed') return undefined;
  if (t.status === 'done') return t.elapsed !== undefined ? formatElapsed(t.elapsed) : undefined;
  return t.startedAt !== undefined ? formatElapsed(now - t.startedAt) : t.elapsed !== undefined ? formatElapsed(t.elapsed) : undefined;
}

const btn = 'h-7 rounded-[8px] px-3 text-[12.5px] leading-5 font-medium gap-0 shadow-none transition-[background-color] duration-[160ms] ease-[ease] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aib-focus)]';
const btnPrimary = cn(btn, 'bg-[var(--aib-primary)] text-[var(--aib-primary-ink)] hover:bg-[var(--aib-primary-hover)]');
const btnSecondary = cn(btn, 'bg-[var(--aib-card)] text-[var(--aib-fg)] shadow-[inset_0_0_0_1px_var(--aib-line)] hover:bg-[var(--aib-well)] hover:text-[var(--aib-fg)]');

function InboxCard({ task, now, open, list, foldId, onToggle, onClose, onApprove, onReject, onRetry, onOpen, register }: CardProps) {
  const mainRef = useRef<HTMLButtonElement>(null);
  const time = timeOf(task, now);
  const word = stateWord(task);
  // in the board a running or done card shows only its clock; waiting and failed say so in words
  const showWord = list || task.status === 'waiting' || task.status === 'failed' || time === undefined;
  const steps = (task.steps ?? []).slice(-STEPS_SHOWN);
  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape' && open) { e.stopPropagation(); onClose(); mainRef.current?.focus(); }
  };
  // Esc also works when focus fell back to the page (e.g. the pressed button was replaced)
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.activeElement && document.activeElement !== document.body) return;
      onClose(); mainRef.current?.focus();
    };
    document.addEventListener('keydown', onDoc);
    return () => document.removeEventListener('keydown', onDoc);
  }, [open, onClose]);
  // a pressed action button may disappear with the status change – keep focus on the card
  const act = (f: () => void) => () => {
    f();
    requestAnimationFrame(() => { if (!document.activeElement || document.activeElement === document.body) mainRef.current?.focus({ preventScroll: true }); });
  };

  return (
    <li
      ref={register}
      data-status={task.status}
      onKeyDown={onKeyDown}
      className={cn(
        'group/card relative rounded-[10px] bg-[var(--aib-card)] shadow-[var(--aib-shadow)] transition-[box-shadow,opacity] duration-[200ms,240ms] ease-[ease]',
        'has-[.aib-main:hover]:shadow-[var(--aib-shadow-lift)]',
        open && 'shadow-[var(--aib-shadow-lift)]',
      )}
    >
      <button
        ref={mainRef}
        type="button"
        aria-expanded={open}
        aria-controls={foldId}
        onClick={onToggle}
        className="aib-main grid w-full cursor-pointer gap-1.5 rounded-[10px] pt-3 pr-3.5 pb-3 pl-3 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aib-focus)]"
      >
        <span className="flex min-w-0 items-start gap-2.5">
          <span className={cn('grid h-5 w-4 shrink-0 place-items-center transition-colors duration-300 ease-[ease]', STATUS_COLOR[task.status])}><Spark /></span>
          <span title={task.title} className="min-w-0 truncate text-[14px] leading-5 font-medium text-[var(--aib-fg)]">{task.title}</span>
        </span>
        {task.description && (
          <span className={cn('overflow-hidden text-[13px] leading-[19px] text-[var(--aib-sub)]', list ? 'pl-[26px]' : '', open ? '' : list ? 'line-clamp-1' : 'line-clamp-2')}>
            {task.description}
          </span>
        )}
        <span className={cn('mt-1 flex items-center justify-between gap-x-2.5 gap-y-0.5', list ? 'pl-[26px]' : 'flex-wrap')}>
          <span className="flex min-w-0 items-center gap-2">
            <span key={task.status} className={cn('aib-pop grid size-3 shrink-0 place-items-center', STATUS_COLOR[task.status])}><StatusGlyph status={task.status} /></span>
            <span className="flex min-w-0 gap-[3.5px] text-[12.5px] leading-5 whitespace-nowrap text-[var(--aib-sub)]">
              {showWord ? <span className="truncate">{word}</span> : <span className="sr-only">{word}</span>}
              {time !== undefined && <span className="shrink-0 tabular-nums">{time}</span>}
            </span>
          </span>
          {(task.sources !== undefined || task.tools !== undefined) && (
            <span className="flex shrink-0 items-center text-[12px] leading-5 text-[var(--aib-mute)] tabular-nums">
              {task.sources !== undefined && (
                <span className="flex items-center gap-[5px] px-[9px]" title={`${task.sources} sources`}><SourcesIcon /><span className="sr-only">Sources </span>{task.sources}</span>
              )}
              {task.tools !== undefined && (
                <span className={cn('flex items-center gap-[5px] pl-[9px]', task.sources !== undefined && 'border-l border-[var(--aib-line)]')} title={`${task.tools} tool calls`}><ToolsIcon /><span className="sr-only">Tool calls </span>{task.tools}</span>
              )}
            </span>
          )}
        </span>
      </button>
      <div id={foldId} className="aib-fold" data-open={open ? '' : undefined} inert={!open}>
        <div className="min-h-0 overflow-hidden">
          <div className="mr-3.5 ml-3 border-t border-[var(--aib-line)] pt-2.5 pb-3">
            <div className="text-[12px] leading-5 text-[var(--aib-mute)]">{task.agent}</div>
            {steps.length > 0 && (
              <ol className="aib-steps mt-1.5 grid gap-[5px] pl-3">
                {steps.map((s, i) => (
                  <li key={`${i}-${s.label}`} className="flex justify-between gap-2.5 text-[12.5px] leading-[18px]">
                    <span className="text-[var(--aib-sub)]">{s.label}</span>
                    {s.time && <time className="shrink-0 whitespace-nowrap text-[var(--aib-mute)]">{s.time}</time>}
                  </li>
                ))}
              </ol>
            )}
            {(task.status === 'waiting' || task.status === 'failed' || onOpen) && (
              <div className="mt-2.5 flex justify-end gap-1.5">
                {task.status === 'waiting' && (
                  <>
                    <Button type="button" className={btnSecondary} onClick={act(onReject)}>Reject</Button>
                    <Button type="button" className={btnPrimary} onClick={act(onApprove)}>Approve</Button>
                  </>
                )}
                {task.status === 'failed' && <Button type="button" className={btnPrimary} onClick={act(onRetry)}>Retry</Button>}
                {(task.status === 'running' || task.status === 'done') && onOpen && (
                  <Button type="button" className={btnSecondary} onClick={onOpen}>Open</Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ inbox */

export function AgentInbox({
  tasks: taskProp, onApprove, onReject, onRetry, onOpen,
  title = 'Agent inbox', view: viewProp, defaultView = 'board', onViewChange,
  open: openProp, defaultOpen = null, onOpenChange, now: nowProp, className, ...rest
}: AgentInboxProps) {
  const uid = useId();

  // fallback status changes when no handler is passed
  const [local, setLocal] = useState<Record<string, Partial<AgentTask>>>({});
  const tasks = useMemo(() => taskProp.map((t) => (local[t.id] ? { ...t, ...local[t.id] } : t)), [taskProp, local]);

  // clock
  const [tick, setTick] = useState(() => Date.now());
  const live = tasks.some((t) => t.status === 'running' || t.status === 'waiting');
  useEffect(() => {
    if (nowProp !== undefined || !live) return;
    setTick(Date.now());
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [nowProp, live]);
  const now = nowProp ?? tick;

  // layout
  const [viewState, setViewState] = useState<AgentInboxView>(defaultView);
  const rootRef = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < 620));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const chosen = viewProp ?? viewState;
  const view: AgentInboxView = narrow ? 'list' : chosen;
  const pickView = (v: string) => {
    if (v !== 'board' && v !== 'list') return;
    if (viewProp === undefined) setViewState(v);
    onViewChange?.(v);
  };

  // open card
  const [openState, setOpenState] = useState<string | null>(defaultOpen);
  const openId = openProp !== undefined ? openProp : openState;
  const setOpen = useCallback((id: string | null) => {
    if (openProp === undefined) setOpenState(id);
    onOpenChange?.(id);
  }, [openProp, onOpenChange]);

  // which column each card is shown in – lags a status change by MOVE_DELAY, then glides (FLIP)
  const [shown, setShown] = useState<Record<string, Lane>>(() => Object.fromEntries(tasks.map((t) => [t.id, laneOf(t.status)])));
  const timers = useRef(new Map<string, { lane: Lane; handle: number }>());
  const cards = useRef(new Map<string, HTMLLIElement>());
  const before = useRef<Map<string, DOMRect> | null>(null);

  useEffect(() => {
    for (const t of tasks) {
      const target = laneOf(t.status);
      const cur = shown[t.id];
      const pending = timers.current.get(t.id);
      if (cur === undefined) { setShown((s) => ({ ...s, [t.id]: target })); continue; }
      if (cur === target) { if (pending) { clearTimeout(pending.handle); timers.current.delete(t.id); } continue; }
      if (pending?.lane === target) continue;
      if (pending) clearTimeout(pending.handle);
      const handle = window.setTimeout(() => {
        timers.current.delete(t.id);
        const rects = new Map<string, DOMRect>();
        cards.current.forEach((el, id) => rects.set(id, el.getBoundingClientRect()));
        before.current = rects;
        setShown((s) => ({ ...s, [t.id]: target }));
      }, MOVE_DELAY);
      timers.current.set(t.id, { lane: target, handle });
    }
  }, [tasks, shown]);
  useEffect(() => () => timers.current.forEach((p) => clearTimeout(p.handle)), []);

  useLayoutEffect(() => {
    const prev = before.current;
    if (!prev) return;
    before.current = null;
    if (reducedMotion()) return;
    cards.current.forEach((el, id) => {
      const a = prev.get(id);
      if (!a) return;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      el.style.zIndex = '2';
      const anim = el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], GLIDE);
      const done = () => { el.style.zIndex = ''; };
      anim.onfinish = done; anim.oncancel = done;
    });
  }, [shown]);

  const lanes = useMemo(() => {
    const m: Record<Lane, AgentTask[]> = { needs: [], running: [], done: [] };
    for (const t of tasks) m[shown[t.id] ?? laneOf(t.status)].push(t);
    return m;
  }, [tasks, shown]);

  const needs = tasks.filter((t) => t.status === 'waiting' || t.status === 'failed').length;
  const running = tasks.filter((t) => t.status === 'running').length;

  const patch = (t: AgentTask, p: Partial<AgentTask>) => setLocal((l) => ({ ...l, [t.id]: { ...l[t.id], ...p } }));
  const approve = (t: AgentTask) => (onApprove ? onApprove(t) : patch(t, { status: 'running', startedAt: Date.now() }));
  const reject = (t: AgentTask) => (onReject ? onReject(t) : patch(t, { status: 'failed' }));
  const retry = (t: AgentTask) => (onRetry ? onRetry(t) : patch(t, { status: 'running', startedAt: Date.now() }));

  const list = view === 'list';

  return (
    <div
      ref={rootRef}
      data-view={view}
      className={cn('aui-agent-inbox relative block w-full text-[13px] leading-5 text-[var(--aib-sub)]', className)}
      {...rest}
    >
      <div className="mb-3 flex h-8 items-center justify-between gap-3 px-0.5">
        <span className="flex min-w-0 items-center gap-2.5 text-[14px] leading-5">
          <span className="text-[var(--aib-mute)]">Agents</span>
          <span className="font-medium text-[var(--aib-faint)]" aria-hidden="true">/</span>
          <span className="truncate font-medium text-[var(--aib-fg)]">{title}</span>
        </span>
        {!narrow && (
          <ToggleGroup
            type="single"
            role="radiogroup"
            aria-label="Layout"
            value={chosen}
            onValueChange={pickView}
            rovingFocus={false}
            spacing={0.5}
            className="gap-0.5 rounded-[10px] bg-[var(--aib-well)] p-[3px]"
          >
            {(['board', 'list'] as const).map((v) => (
              <ToggleGroupItem
                key={v}
                value={v}
                className={cn(
                  'h-[26px] min-w-0 gap-1.5 rounded-[7px] px-2.5 text-[12.5px] leading-5 font-medium text-[var(--aib-mute)] transition-[background-color,color,box-shadow] duration-[180ms] ease-[ease]',
                  'hover:bg-transparent hover:text-[var(--aib-fg)] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aib-focus)]',
                  'data-[state=on]:bg-[var(--aib-card)] data-[state=on]:text-[var(--aib-fg)] data-[state=on]:shadow-[var(--aib-view-shadow)] [&_svg:not([class*=size-])]:size-[13px]',
                )}
              >
                {v === 'board' ? <BoardIcon /> : <ListIcon />}
                {v === 'board' ? 'Board' : 'List'}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </div>

      <div key={view} className={cn('aib-lanes grid items-start gap-2', list ? 'grid-cols-1' : 'grid-cols-3')}>
        {LANES.map((lane) => {
          const items = lanes[lane.id];
          return (
            <section key={lane.id} aria-label={lane.label} className="rounded-[14px] bg-[var(--aib-well)] p-1">
              <header className={cn('grid h-[34px] items-center pr-2 pl-2.5', list ? 'grid-cols-[20px_auto_1fr] gap-1' : 'grid-cols-[20px_1fr_20px]')}>
                <span className="flex h-3.5 w-5 text-[var(--aib-run)] opacity-70"><Spark /></span>
                <span className={cn('truncate text-[11px] leading-5 font-medium tracking-[0.08em] text-[var(--aib-mute)] uppercase', !list && 'text-center')}>{lane.label}</span>
                <Badge
                  variant="secondary"
                  className="h-[18px] min-w-5 justify-self-start rounded-[6px] bg-[var(--aib-count)] px-[5px] py-0 text-[11px] leading-5 font-medium text-[var(--aib-sub)] tabular-nums"
                >
                  {items.length}
                </Badge>
              </header>
              <ul className="grid gap-1.5">
                {items.length === 0 && <li className="pt-[18px] pb-5 text-center text-[12.5px] leading-5 text-[var(--aib-faint)]">Nothing here</li>}
                {items.map((t) => (
                  <InboxCard
                    key={t.id}
                    task={t}
                    now={now}
                    list={list}
                    open={openId === t.id}
                    foldId={`${uid}-${t.id}`}
                    onToggle={() => setOpen(openId === t.id ? null : t.id)}
                    onClose={() => setOpen(null)}
                    onApprove={() => approve(t)}
                    onReject={() => reject(t)}
                    onRetry={() => retry(t)}
                    onOpen={onOpen ? () => onOpen(t) : undefined}
                    register={(el) => { if (el) cards.current.set(t.id, el); else cards.current.delete(t.id); }}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <span className="sr-only" aria-live="polite">{`${needs} ${needs === 1 ? 'needs' : 'need'} you, ${running} running`}</span>
    </div>
  );
}

