import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { cn } from '../../../lib/utils';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../../../components/ui/popover';
import './agent-fleet.css';

export type FleetStatus = 'queued' | 'running' | 'waiting' | 'done' | 'failed' | 'stopped';
export type FleetStepStatus = 'done' | 'running' | 'waiting' | 'failed' | 'queued' | 'skipped';
export type FleetTool = { name: string; logo?: ReactNode };
export type FleetStep = {
  title: string;
  /** Without a status a step counts as done. */
  status?: FleetStepStatus;
  tool?: FleetTool;
  /** How long it took: milliseconds, or a ready-made label. */
  took?: number | string;
};
export type FleetAgent = {
  id: string;
  name: string;
  task: string;
  model?: string;
  avatar?: ReactNode;
  tools?: FleetTool[];
  status: FleetStatus;
  steps?: FleetStep[];
  /** The agent's own spend – main agents add up their sub-agents. */
  cost?: number;
  /** Start / end as epoch ms. */
  started?: number;
  ended?: number;
  /** What a waiting sub-agent needs you to decide. */
  ask?: string;
  /** What went wrong for a failed sub-agent. */
  error?: string;
  children?: FleetAgent[];
};
export type FleetResolveAction = 'approve' | 'reject' | 'retry' | 'dismiss';

export type AgentFleetProps = {
  agents: FleetAgent[];
  /** Id of the main agent whose tree is open (controlled); null folds them all. */
  open?: string | null;
  /** Uncontrolled start value – defaults to the first agent. */
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  onResolve?: (agent: FleetAgent, action: FleetResolveAction) => void;
  onSelect?: (agent: FleetAgent) => void;
  /** Clock for running times; without it the cards tick every second while something runs. */
  now?: number;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
  style?: CSSProperties;
};

/* ------------------------------------------------------------------ helpers */

const STATUS_LABEL: Record<FleetStatus, string> = { queued: 'Queued', running: 'Running', waiting: 'Needs you', done: 'Done', failed: 'Failed', stopped: 'Stopped' };

const LIST_W = 288;
const COL_GAP = 56;
const MAIN_H = 96;
const MAIN_GAP = 8;
const SUB_W = 240;
const SUB_H = 96;
const SUB_GAP = 10;
const INDENT = 32;
const ELBOW = 28;
const LEAVE_MS = 420;

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const pad = (n: number) => String(n).padStart(2, '0');
export function formatDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${pad(s % 60)}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${pad(m % 60)}m`;
}
const defaultCost = (a: number) => (a >= 10 ? `$${Math.round(a)}` : `$${a.toFixed(2)}`);

type Row = { agent: FleetAgent; depth: number; parent?: number };
function flatten(list: FleetAgent[] | undefined, depth = 1, parent?: number, out: Row[] = []) {
  for (const a of list ?? []) {
    const idx = out.length;
    out.push({ agent: a, depth, parent });
    flatten(a.children, depth + 1, idx, out);
  }
  return out;
}
const branchCost = (a: FleetAgent): number => (num(a.cost) ? a.cost : 0) + (a.children ?? []).reduce((s, c) => s + branchCost(c), 0);
const anyDeep = (a: FleetAgent, f: (x: FleetAgent) => boolean): boolean => f(a) || (a.children ?? []).some((c) => anyDeep(c, f));
const through = (s: FleetStatus) => s === 'done' || s === 'failed' || s === 'stopped';
const hasAsk = (a: FleetAgent) => (a.status === 'waiting' && !!a.ask) || (a.status === 'failed' && !!a.error);
const elapsed = (a: FleetAgent, now: number) => (num(a.started) ? formatDuration((num(a.ended) ? a.ended : now) - a.started) : undefined);

function summary(main: FleetAgent) {
  const subs = flatten(main.children).map((r) => r.agent);
  const n = subs.length;
  const count = (s: FleetStatus) => subs.filter((a) => a.status === s).length;
  const waiting = count('waiting'), failed = count('failed'), running = count('running'), done = count('done');
  const phrase = !n ? STATUS_LABEL[main.status]
    : waiting ? `${waiting} needs you`
    : failed ? `${failed} failed`
    : running ? `${running}/${n} running`
    : done === n ? `All ${n} done`
    : `${n} sub-agent${n === 1 ? '' : 's'}`;
  return { n, phrase, through: n ? subs.filter((a) => through(a.status)).length / n : main.status === 'done' ? 1 : 0 };
}

/* ------------------------------------------------------------------ glyphs */

const Spark = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="fill-[var(--afl-spark)]">
    <path d="M6 1.2c.25 2.55 1.35 3.65 3.9 3.9C7.35 5.35 6.25 6.45 6 9c-.25-2.55-1.35-3.65-3.9-3.9C4.65 4.85 5.75 3.75 6 1.2Z" />
    <circle cx="11" cy="11" r="1.1" opacity="0.55" />
  </svg>
);

function StatusGlyph({ status }: { status: FleetStatus }) {
  const p = { width: 12, height: 12, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true } as const;
  switch (status) {
    case 'running':
      return <svg {...p} className="afl-spin"><circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" /><path d="M12 3.5A8.5 8.5 0 0 1 20.5 12" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" /></svg>;
    case 'done':
      return <svg {...p}><path d="M5 13.5 9 17.5 19 7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" /></svg>;
    case 'waiting':
      return <svg {...p}><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" /><path d="M12 7.5V12l2.8 2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>;
    case 'failed':
      return <svg {...p}><path d="M10.3 4.2a2 2 0 0 1 3.4 0l7.1 12.3a2 2 0 0 1-1.7 3H4.9a2 2 0 0 1-1.7-3Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="2" /><path d="M12 9.5v3.5M12 16.3v.2" stroke="currentColor" strokeLinecap="round" strokeWidth="2" /></svg>;
    case 'stopped':
      return <svg {...p}><rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" /></svg>;
    default:
      return <svg {...p}><circle cx="12" cy="12" r="3.5" fill="currentColor" /></svg>;
  }
}

const TONE: Record<FleetStatus, string> = {
  running: 'bg-[var(--afl-run-bg)] text-[var(--afl-run-ink)]',
  done: 'bg-[var(--afl-done-bg)] text-[var(--afl-done-ink)]',
  waiting: 'bg-[var(--afl-wait-bg)] text-[var(--afl-wait-ink)]',
  failed: 'bg-[var(--afl-fail-bg)] text-[var(--afl-fail-ink)]',
  queued: 'bg-[var(--afl-rest-bg)] text-[var(--afl-sub)]',
  stopped: 'bg-[var(--afl-rest-bg)] text-[var(--afl-sub)]',
};

function StatusChip({ status }: { status: FleetStatus }) {
  return (
    <Badge data-status={status} className={cn('h-[18px] gap-1 rounded-[4px] border-0 py-0 pr-1.5 pl-1 text-[11px] leading-4 font-medium transition-none', TONE[status])}>
      <StatusGlyph status={status} />
      {STATUS_LABEL[status]}
    </Badge>
  );
}

function Ring({ value }: { value: number }) {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true" className="afl-ring shrink-0">
      <circle cx="6" cy="6" r="5.25" fill="none" stroke="var(--afl-mute)" strokeWidth="1.5" />
      <circle cx="6" cy="6" r="1.75" fill="none" stroke="var(--afl-mute)" strokeWidth="3.5" pathLength={1} className="afl-ring-pie" style={{ strokeDashoffset: 1 - Math.min(1, Math.max(0, value)) }} />
    </svg>
  );
}

const tile = 'grid size-4 shrink-0 place-items-center rounded-[4px] bg-[var(--afl-card)] shadow-[var(--afl-shadow)] [&_svg]:size-2.5';

function ToolTile({ tool, className }: { tool: FleetTool; className?: string }) {
  return (
    <span title={tool.name} className={cn(tile, className)}>
      {tool.logo ?? <span className="text-[8px] leading-none font-semibold text-[var(--afl-sub)]">{tool.name[0]}</span>}
    </span>
  );
}

function Tools({ tools }: { tools?: FleetTool[] }) {
  if (!tools?.length) return null;
  return (
    <span className="flex shrink-0">
      {tools.map((t, i) => <ToolTile key={t.name + i} tool={t} className={i > 0 ? '-ml-1' : undefined} />)}
    </span>
  );
}

function Avatar({ agent }: { agent: FleetAgent }) {
  return (
    <span className="grid size-[22px] shrink-0 place-items-center rounded-[6px] bg-[var(--afl-card)] shadow-[var(--afl-shadow)] [&_svg]:size-[13px]">
      {agent.avatar ?? <span className="text-[10px] leading-none font-semibold text-[var(--afl-sub)]">{agent.name[0]}</span>}
    </span>
  );
}

function Top({ agent }: { agent: FleetAgent }) {
  return (
    <span className="flex h-[30px] items-center gap-2">
      <Avatar agent={agent} />
      <span className="grid min-w-0 flex-1">
        <span className="truncate text-[13px] leading-4 font-medium text-[var(--afl-ink)]" title={agent.name}>{agent.name}</span>
        {agent.model && <span className="truncate text-[11px] leading-[14px] text-[var(--afl-mute)]">{agent.model}</span>}
      </span>
      <span className="flex self-start"><StatusChip status={agent.status} /></span>
    </span>
  );
}

function Task({ agent }: { agent: FleetAgent }) {
  return (
    <span className="flex h-4 min-w-0 items-center gap-1.5">
      <Tools tools={agent.tools} />
      <span className="min-w-0 flex-1 truncate text-[12px] leading-4 text-[var(--afl-sub)]" title={agent.task}>{agent.task}</span>
    </span>
  );
}

function Cost({ amount, time, climbing, format }: { amount: number; time?: string; climbing: boolean; format: (n: number) => string }) {
  return (
    <span className="overflow-hidden text-[11px] leading-4 whitespace-nowrap">
      <span className={cn('font-medium text-[var(--afl-ink-2)] tabular-nums', climbing && 'afl-shine')}>{format(amount)}</span>
      {time && <span className="text-[var(--afl-mute)] tabular-nums"> · {time}</span>}
    </span>
  );
}

/* ------------------------------------------------------------------ task window */

function stepEnd(s: FleetStep) {
  const st = s.status ?? 'done';
  if (st === 'done') return <><span className="sr-only">Done, </span>{s.took === undefined ? 'Done' : typeof s.took === 'number' ? formatDuration(s.took) : s.took}</>;
  return { running: 'Running', waiting: 'Needs you', failed: 'Failed', queued: 'Queued', skipped: 'Skipped' }[st];
}

function TaskWindow({ agent, onResolve, primaryRef }: { agent: FleetAgent; onResolve?: AgentFleetProps['onResolve']; primaryRef: React.RefObject<HTMLButtonElement | null> }) {
  const steps = agent.steps ?? [];
  const done = steps.filter((s) => (s.status ?? 'done') === 'done').length;
  const ask = onResolve && hasAsk(agent);
  const fail = agent.status === 'failed';
  const btn = 'h-5 rounded-[5px] px-2 text-[11px] leading-4 font-medium transition-[background-color,opacity] duration-[160ms] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--afl-focus)]';
  return (
    <>
      {ask && (
        <div className="grid gap-1 px-1.5 pt-1 pb-2">
          <span className="text-[12px] leading-4 font-medium text-[var(--afl-ink-2)]">{fail ? 'Failed' : 'Needs your answer'}</span>
          <p className="m-0 text-[12px] leading-4 text-[var(--afl-sub)]">{fail ? agent.error : agent.ask}</p>
          <span className="mt-1.5 flex justify-end gap-1.5">
            <Button type="button" variant="ghost" className={cn(btn, 'bg-[var(--afl-card)] text-[var(--afl-ink-2)] shadow-[var(--afl-shadow)] hover:bg-[var(--afl-press)] hover:text-[var(--afl-ink-2)] dark:hover:bg-[var(--afl-press)]')} onClick={() => onResolve!(agent, fail ? 'dismiss' : 'reject')}>
              {fail ? 'Dismiss' : 'Reject'}
            </Button>
            <Button ref={primaryRef} type="button" variant="ghost" className={cn(btn, 'bg-[var(--afl-primary)] text-[var(--afl-primary-ink)] hover:bg-[var(--afl-primary)] hover:text-[var(--afl-primary-ink)] hover:opacity-85 dark:hover:bg-[var(--afl-primary)]')} onClick={() => onResolve!(agent, fail ? 'retry' : 'approve')}>
              {fail ? 'Retry' : 'Approve'}
            </Button>
          </span>
        </div>
      )}
      {steps.length > 0 && (
        <>
          <div className={cn('flex items-baseline justify-between gap-2 px-1.5 pb-1.5', ask ? 'border-t-[0.5px] border-[var(--afl-line)] pt-2' : 'pt-0.5')}>
            <span className="text-[12px] leading-4 font-medium text-[var(--afl-ink-2)]">Tasks</span>
            <span className="text-[11px] leading-4 text-[var(--afl-mute)] tabular-nums">{`${done}/${steps.length} done`}</span>
          </div>
          <ol className="m-0 grid list-none rounded-[7px] bg-[var(--afl-well)] p-0.5">
            {steps.map((s, i) => {
              const st = s.status ?? 'done';
              const strong = st === 'waiting' || st === 'failed';
              const faint = st === 'queued' || st === 'skipped';
              return (
                <li key={i} className="afl-step flex h-7 items-center gap-2 rounded-[5px] px-1.5" style={{ animationDelay: `${60 + i * 30}ms` }}>
                  {s.tool ? <ToolTile tool={s.tool} /> : <span className="size-4 shrink-0" />}
                  <span className={cn('min-w-0 flex-1 truncate text-[12px] leading-4 transition-colors duration-[240ms]', strong ? 'font-medium text-[var(--afl-ink)]' : faint ? 'text-[var(--afl-faint)]' : 'text-[var(--afl-sub)]')} title={s.title}>{s.title}</span>
                  <span className={cn('shrink-0 text-[11px] leading-4 tabular-nums', strong ? 'font-medium text-[var(--afl-ink-2)]' : faint ? 'text-[var(--afl-faint)]' : st === 'running' ? 'afl-shine text-[var(--afl-ink-2)]' : 'text-[var(--afl-mute)]')}>{stepEnd(s)}</span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ sub-agent card */

type SubProps = {
  agent: FleetAgent;
  now: number;
  format: (n: number) => string;
  windowOpen: boolean;
  setWindow: (id: string | null) => void;
  onResolve?: AgentFleetProps['onResolve'];
  onSelect?: AgentFleetProps['onSelect'];
  dark: boolean;
};

function SubCard({ agent, now, format, windowOpen, setWindow, onResolve, onSelect, dark }: SubProps) {
  const primaryRef = useRef<HTMLButtonElement>(null);
  const answer = !!onResolve && hasAsk(agent);
  const hasWindow = (agent.steps?.length ?? 0) > 0 || answer;
  const clickable = hasWindow || !!onSelect;
  const muted = agent.status === 'queued' || agent.status === 'stopped';
  const n = agent.steps?.length ?? 0;
  const activate = () => { onSelect?.(agent); if (hasWindow) setWindow(windowOpen ? null : agent.id); };
  const card = (
    <div
      data-status={agent.status}
      data-clickable={clickable ? '' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={hasWindow ? undefined : clickable ? activate : undefined}
      onKeyDown={clickable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } } : undefined}
      className={cn(
        'relative grid h-24 w-full grid-cols-[minmax(0,1fr)] content-start gap-1.5 rounded-[8px] bg-[var(--afl-card)] px-2.5 pt-2.5 pb-2 shadow-[var(--afl-shadow)] outline-none',
        clickable && 'cursor-pointer hover:shadow-[var(--afl-shadow-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--afl-focus)]',
      )}
      style={{ transition: 'box-shadow 0.2s ease, opacity 0.24s ease' }}
    >
      <span className={cn('grid gap-1.5', muted && 'opacity-60')}>
        <Top agent={agent} />
        <Task agent={agent} />
      </span>
      <div className={cn('flex h-5 items-center gap-2', muted && 'opacity-60')}>
        <Cost amount={num(agent.cost) ? agent.cost : 0} time={elapsed(agent, now)} climbing={agent.status === 'running'} format={format} />
        {answer ? (
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            data-open={windowOpen ? '' : undefined}
            className="-mr-0.5 ml-auto h-5 shrink-0 cursor-pointer rounded-[5px] bg-[var(--afl-card)] px-2 text-[11px] leading-4 font-medium text-[var(--afl-ink-2)] shadow-[var(--afl-shadow)] outline-none transition-[background-color] duration-[160ms] hover:bg-[var(--afl-press)] data-[open]:bg-[var(--afl-press)]"
          >
            {agent.status === 'failed' ? 'Resolve' : 'Answer'}
          </button>
        ) : n > 0 ? (
          <span className="ml-auto shrink-0 text-[11px] leading-4 text-[var(--afl-mute)] tabular-nums">{`${n} task${n === 1 ? '' : 's'}`}</span>
        ) : null}
      </div>
    </div>
  );
  if (!hasWindow) return card;
  const label = answer ? `${agent.name}: ${STATUS_LABEL[agent.status]}` : `Tasks of ${agent.name}`;
  return (
    <Popover open={windowOpen} onOpenChange={(o) => setWindow(o ? agent.id : null)}>
      <PopoverTrigger asChild onClick={() => onSelect?.(agent)}>{card}</PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={0}
        aria-label={label}
        className={cn('aui-agent-fleet afl-pop grid max-h-[70vh] w-[312px] max-w-[calc(100vw-16px)] gap-0.5 overflow-auto rounded-[10px] border-0 bg-[var(--afl-card)] p-1.5 font-sans text-[var(--afl-ink)] shadow-[var(--afl-pop)]', dark && 'dark')}
        onOpenAutoFocus={(e) => { if (primaryRef.current) { e.preventDefault(); primaryRef.current.focus(); } }}
      >
        <TaskWindow agent={agent} onResolve={onResolve} primaryRef={primaryRef} />
      </PopoverContent>
    </Popover>
  );
}

/* ------------------------------------------------------------------ main agent card */

type MainProps = {
  agent: FleetAgent;
  index: number;
  open: boolean;
  dim: boolean;
  focusable: boolean;
  treeId: string;
  now: number;
  format: (n: number) => string;
  register: (i: number, el: HTMLButtonElement | null) => void;
  onToggle: (id: string) => void;
  onKey: (e: ReactKeyboardEvent<HTMLButtonElement>, i: number) => void;
  onFocusIdx: (i: number) => void;
};

function MainCard({ agent, index, open, dim, focusable, treeId, now, format, register, onToggle, onKey, onFocusIdx }: MainProps) {
  const s = summary(agent);
  return (
    <button
      ref={(el) => register(index, el)}
      type="button"
      data-status={agent.status}
      data-open={open ? '' : undefined}
      data-dim={dim ? '' : undefined}
      aria-expanded={open}
      aria-controls={open ? treeId : undefined}
      tabIndex={focusable ? 0 : -1}
      onClick={() => onToggle(agent.id)}
      onKeyDown={(e) => onKey(e, index)}
      onFocus={() => onFocusIdx(index)}
      className={cn(
        'relative grid h-24 w-full cursor-pointer grid-cols-[minmax(0,1fr)] content-start gap-1.5 rounded-[10px] border-0 bg-[var(--afl-card)] px-2.5 pt-2.5 pb-2 text-left font-[inherit] shadow-[var(--afl-shadow)] outline-none',
        'hover:shadow-[var(--afl-shadow-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--afl-focus)]',
        'data-[dim]:opacity-[var(--afl-dim)] data-[dim]:hover:opacity-85 data-[dim]:focus-visible:opacity-85',
      )}
      style={{ transition: 'box-shadow 0.2s ease, opacity 0.32s var(--afl-ease)' }}
    >
      <Top agent={agent} />
      <Task agent={agent} />
      <span className="flex h-5 items-center gap-2">
        <span className="flex min-w-0 items-center gap-[5px]">
          <Ring value={s.through} />
          <span className="truncate text-[11px] leading-4 font-medium text-[var(--afl-mute)]">{s.phrase}</span>
        </span>
        <span className="ml-auto flex min-w-0">
          <Cost amount={branchCost(agent)} time={elapsed(agent, now)} climbing={anyDeep(agent, (a) => a.status === 'running')} format={format} />
        </span>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ fleet */

function usePrefersReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!m) return;
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener?.('change', f);
    return () => m.removeEventListener?.('change', f);
  }, []);
  return r;
}

export function AgentFleet({ agents, open, defaultOpen, onOpenChange, onResolve, onSelect, now: nowProp, formatCost = defaultCost, title = 'Agents', className, style }: AgentFleetProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const treeId = useId();
  const reduced = usePrefersReducedMotion();
  const [inner, setInner] = useState<string | null>(() => (defaultOpen !== undefined ? defaultOpen : agents[0]?.id ?? null));
  const controlled = open !== undefined;
  const openId = controlled ? open : inner;
  const setOpen = useCallback((id: string | null) => { if (!controlled) setInner(id); onOpenChange?.(id); }, [controlled, onOpenChange]);

  /* clock */
  const ticking = nowProp === undefined && agents.some((a) => anyDeep(a, (x) => (x.status === 'running' || x.status === 'waiting') && num(x.started) && !num(x.ended)));
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    if (!ticking) return;
    setClock(Date.now());
    const t = window.setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ticking]);
  const now = nowProp ?? clock;

  /* width: tree beside the column, or under its card */
  const depthMax = useMemo(() => Math.max(1, ...agents.map((a) => Math.max(1, ...flatten(a.children).map((r) => r.depth)))), [agents]);
  const needW = LIST_W + COL_GAP + SUB_W + INDENT * (depthMax - 1);
  const [wide, setWide] = useState(true);
  const [dark, setDark] = useState(false);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => { setWide(el.clientWidth >= needW - 0.5); setDark(!!el.closest('.dark, [data-theme=dark]')); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [needW]);

  /* the old tree leaves first, then the new one draws in */
  const [shown, setShown] = useState<string | null>(openId ?? null);
  const [leaving, setLeaving] = useState(false);
  /* the tree that is open on mount is simply there; later ones animate */
  const [intro, setIntro] = useState(true);
  useEffect(() => { if (leaving) setIntro(false); }, [leaving]);
  useEffect(() => {
    if (openId === shown) { setLeaving(false); return; }
    if (shown == null || reduced) { setIntro(false); setShown(openId ?? null); setLeaving(false); return; }
    setLeaving(true);
    const t = window.setTimeout(() => { setShown(openId ?? null); setLeaving(false); }, LEAVE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, reduced]);

  /* one task window at a time */
  const [windowId, setWindowId] = useState<string | null>(null);
  useEffect(() => { setWindowId(null); }, [shown]);

  /* roving focus over the main agents */
  const mains = useRef<(HTMLButtonElement | null)[]>([]);
  const register = useCallback((i: number, el: HTMLButtonElement | null) => { mains.current[i] = el; }, []);
  const openIdx = agents.findIndex((a) => a.id === openId);
  const [focusIdx, setFocusIdx] = useState(Math.max(0, openIdx));
  const onKey = (e: ReactKeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = agents.length - 1;
    const to = e.key === 'ArrowDown' ? Math.min(last, i + 1) : e.key === 'ArrowUp' ? Math.max(0, i - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
    if (to < 0) return;
    e.preventDefault();
    setFocusIdx(to);
    mains.current[to]?.focus();
  };
  const toggle = (id: string) => setOpen(openId === id ? null : id);

  /* totals */
  const allSubs = agents.flatMap((a) => flatten(a.children).map((r) => r.agent));
  const everyone = [...agents, ...allSubs];
  const running = everyone.filter((a) => a.status === 'running').length;
  const needs = everyone.filter((a) => a.status === 'waiting').length;
  const total = agents.reduce((s, a) => s + branchCost(a), 0);
  const climbing = everyone.some((a) => a.status === 'running');
  const countsKey = `${agents.length}|${allSubs.length}|${running}|${needs}`;
  const [announce, setAnnounce] = useState('');
  const firstCounts = useRef(countsKey);
  useEffect(() => {
    if (countsKey === firstCounts.current) return;
    firstCounts.current = countsKey;
    setAnnounce(`${agents.length} agents, ${allSubs.length} sub-agents, ${running} running${needs ? `, ${needs} need you` : ''}, ${formatCost(total)} in total`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countsKey]);

  /* geometry of the shown tree */
  const shownIdx = agents.findIndex((a) => a.id === shown);
  const shownAgent = shownIdx >= 0 ? agents[shownIdx] : undefined;
  const rows = shownAgent ? flatten(shownAgent.children) : [];
  const listH = agents.length * (MAIN_H + MAIN_GAP) - MAIN_GAP;
  const treeH = rows.length ? rows.length * (SUB_H + SUB_GAP) - SUB_GAP : 0;
  const center = shownIdx * (MAIN_H + MAIN_GAP) + MAIN_H / 2;
  const top = rows.length ? Math.min(Math.max(0, center - treeH / 2), Math.max(0, listH - treeH)) : 0;
  const bodyH = Math.max(listH, top + treeH);
  const sideX = LIST_W + COL_GAP;
  const n = rows.length;
  const step = n > 1 ? Math.min(60, 110 / (n - 1)) : 0;
  const leaveDelay = (k: number) => 100 + (n - 1 - k) * step;

  const links: { key: string; d: string; mute: boolean; k: number }[] = [];
  const dots: { key: string; x: number; y: number; k: number }[] = [];
  if (wide && shownAgent && n) {
    const cy = center;
    dots.push({ key: 'main', x: LIST_W, y: cy, k: 0 });
    rows.forEach((r, k) => {
      const y = top + k * (SUB_H + SUB_GAP) + 21;
      const mute = r.agent.status === 'queued' || r.agent.status === 'stopped';
      if (r.depth === 1) {
        const dy = y - cy;
        const x1 = LIST_W, xm = LIST_W + ELBOW, x2 = sideX;
        let d: string;
        if (Math.abs(dy) < 0.5) d = `M${x1} ${cy}H${x2}`;
        else {
          const rr = Math.min(8, Math.abs(dy) / 2), s = Math.sign(dy);
          d = `M${x1} ${cy}H${xm - rr}Q${xm} ${cy} ${xm} ${cy + s * rr}V${y - s * rr}Q${xm} ${y} ${xm + rr} ${y}H${x2}`;
        }
        links.push({ key: r.agent.id, d, mute, k });
      } else if (r.parent !== undefined) {
        const p = rows[r.parent];
        const xs = sideX + (p.depth - 1) * INDENT + 21;
        const ys = top + r.parent * (SUB_H + SUB_GAP) + SUB_H;
        const x2 = sideX + (r.depth - 1) * INDENT;
        const rr = Math.min(6, (y - ys) / 2, (x2 - xs) / 2);
        links.push({ key: r.agent.id, d: `M${xs} ${ys}V${y - rr}Q${xs} ${y} ${xs + rr} ${y}H${x2}`, mute, k });
        if (!dots.some((dd) => dd.key === p.agent.id)) dots.push({ key: p.agent.id, x: xs, y: ys, k });
      }
    });
  }
  // draw order: links to the first level first, then the deeper ones
  const drawOrder = [...links].sort((a, b) => (rows[a.k].depth - rows[b.k].depth) || a.k - b.k).map((l) => l.key);

  const subCard = (r: Row) => (
    <SubCard agent={r.agent} now={now} format={formatCost} windowOpen={windowId === r.agent.id} setWindow={setWindowId} onResolve={onResolve} onSelect={onSelect} dark={dark} />
  );
  const leaveAttr = leaving ? '' : undefined;
  const staticAttr = intro && !leaving ? '' : undefined;
  const tree = (narrow: boolean) => shownAgent && n > 0 && (
    <div
      id={treeId}
      role="tree"
      aria-label={`Sub-agents of ${shownAgent.name}`}
      className={narrow ? 'relative grid gap-2.5 pt-2.5 pl-7' : 'absolute top-0 left-0 w-full'}
      style={narrow ? undefined : { height: treeH, transform: `translateY(${top}px)`, transition: reduced ? undefined : 'transform 0.32s var(--afl-ease)' }}
    >
      {rows.map((r, k) => (
        <div
          key={`${shown}-${r.agent.id}`}
          role="treeitem"
          aria-level={r.depth}
          aria-label={`${r.agent.name}: ${STATUS_LABEL[r.agent.status]}`}
          aria-selected={false}
          data-leaving={leaveAttr}
          data-static={staticAttr}
          className={cn('afl-rise', narrow ? 'relative' : 'absolute')}
          style={{
            ...(narrow ? { marginLeft: (r.depth - 1) * INDENT } : { left: (r.depth - 1) * INDENT, top: k * (SUB_H + SUB_GAP) }),
            width: narrow ? undefined : SUB_W,
            maxWidth: narrow ? SUB_W + 40 : undefined,
            animationDelay: `${leaving ? leaveDelay(k) : 90 + k * 50}ms`,
          }}
        >
          {narrow && <span aria-hidden="true" className="pointer-events-none absolute top-[-10px] -left-[15px] h-[31px] w-[15px] rounded-bl-[6px] border-b-[1.5px] border-l-[1.5px] border-[var(--afl-link)]" />}
          {subCard(r)}
        </div>
      ))}
    </div>
  );

  return (
    <div ref={rootRef} className={cn('aui-agent-fleet relative w-full font-sans text-[13px] text-[var(--afl-ink)]', className)} style={style}>
      <header className="mb-4 flex h-5 items-center gap-2">
        <span className="grid w-4 place-items-center"><Spark /></span>
        <span className="min-w-0 flex-1 truncate text-[13px] leading-5 font-medium text-[var(--afl-ink)]">{title}</span>
        <span className="flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1 text-[12px] leading-4 text-[var(--afl-mute)] tabular-nums">
          <span>{`${agents.length} agent${agents.length === 1 ? '' : 's'} / ${allSubs.length} sub-agent${allSubs.length === 1 ? '' : 's'}`}</span>
          <span>{`${running} running`}</span>
          {needs > 0 && <span>{`${needs} needs you`}</span>}
          <span className="min-w-11 text-right"><span className={cn('font-medium text-[var(--afl-ink-2)] tabular-nums', climbing && 'afl-shine')}>{formatCost(total)}</span></span>
        </span>
        <span className="sr-only" aria-live="polite">{announce}</span>
      </header>

      <div className={cn('relative', wide ? 'grid grid-cols-[288px_minmax(0,1fr)] gap-x-14' : 'block')} style={wide ? { height: bodyH } : undefined}>
        {wide && (
          <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
            {links.map((l) => (
              <path
                key={`${shown}-${l.key}`}
                d={l.d}
                pathLength={1}
                className="afl-link"
                data-leaving={leaveAttr}
                data-static={staticAttr}
                style={{ stroke: l.mute ? 'var(--afl-link-mute)' : 'var(--afl-link)', animationDelay: `${leaving ? leaveDelay(l.k) : drawOrder.indexOf(l.key) * 50}ms` }}
              />
            ))}
          </svg>
        )}
        <div className="relative grid content-start gap-2">
          {agents.map((a, i) => (
            <div key={a.id} className="grid">
              <MainCard
                agent={a}
                index={i}
                open={openId === a.id}
                dim={openId != null && openId !== a.id}
                focusable={i === Math.min(focusIdx, agents.length - 1)}
                treeId={treeId}
                now={now}
                format={formatCost}
                register={register}
                onToggle={toggle}
                onKey={onKey}
                onFocusIdx={setFocusIdx}
              />
              {!wide && shown === a.id && tree(true)}
            </div>
          ))}
        </div>
        {wide && (
          <div className="relative" style={{ height: bodyH }}>
            {tree(false)}
          </div>
        )}
        {wide && (
          <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
            {dots.map((d) => (
              <circle key={`${shown}-${d.key}`} cx={d.x} cy={d.y} r={3.25} className="afl-dot" data-leaving={leaveAttr} data-static={staticAttr} style={leaving ? { animationDelay: `${leaveDelay(d.k)}ms` } : undefined} />
            ))}
          </svg>
        )}
      </div>
    </div>
  );
}
