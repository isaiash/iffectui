import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent, type ReactNode,
} from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { FileText, Globe, Pencil, Search, Sparkles, SquareTerminal } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import { Kbd } from '../../../components/ui/kbd';
import './agent-monitor.css';

export type AgentMonitorState = 'idle' | 'running' | 'waiting' | 'paused' | 'finished' | 'failed' | 'cancelled';
export type AgentStepKind = 'read' | 'search' | 'edit' | 'run' | 'think' | 'web';

export type AgentRunStep = {
  id: string;
  label: string;
  state: 'queued' | 'running' | 'done' | 'failed';
  kind?: AgentStepKind;
  /** Logo of the tool the step used. */
  icon?: ReactNode;
  /** When the step began (ms, same clock as since / now). */
  since?: number;
  /** How long it took (ms). Running steps count up from since. */
  took?: number;
  /** Info card: the tool's name, a sentence on what happened, the command or place it touched. */
  tool?: string;
  detail?: string;
  output?: string;
};

export type AgentMonitorProps = {
  state?: AgentMonitorState;
  agent?: { name: string; role?: string; mark?: ReactNode };
  steps?: AgentRunStep[];
  current?: { label: string; kind?: AgentStepKind; icon?: ReactNode };
  since?: number;
  until?: number;
  pausedFor?: number;
  cost?: number;
  ask?: { title: string; command?: string; icon?: ReactNode };
  outcome?: { added?: number; removed?: number; files?: number; note?: string };
  error?: string;
  onAllow?: () => void;
  onDecline?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onCancel?: () => void;
  onRetry?: () => void;
  onOpenLog?: () => void;
  defaultFolded?: boolean;
  /** Clock source (ms). Without it the card keeps its own fresh. */
  now?: number;
  className?: string;
};

const STATE_LABEL: Record<AgentMonitorState, string> = {
  idle: 'Idle', running: 'Running', waiting: 'Needs you', paused: 'Paused', finished: 'Finished', failed: 'Failed', cancelled: 'Cancelled',
};
const TONE: Record<AgentMonitorState, { bg: string; ink: string }> = {
  idle: { bg: 'var(--mon-neutral-bg)', ink: 'var(--mon-mute)' },
  paused: { bg: 'var(--mon-neutral-bg)', ink: 'var(--mon-mute)' },
  cancelled: { bg: 'var(--mon-neutral-bg)', ink: 'var(--mon-mute)' },
  running: { bg: 'var(--mon-blue-bg)', ink: 'var(--mon-blue)' },
  waiting: { bg: 'var(--mon-amber-bg)', ink: 'var(--mon-amber)' },
  finished: { bg: 'var(--mon-green-bg)', ink: 'var(--mon-green)' },
  failed: { bg: 'var(--mon-red-bg)', ink: 'var(--mon-red)' },
};

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const secs = (ms: number) => `${(Math.max(0, ms) / 1000).toFixed(1)}s`;
const spoken = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};

/* Small stroke icons, drawn for this component. */
const Ico = ({ size = 11, children, sw = 1.4 }: { size?: number; children: ReactNode; sw?: number }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const FoldIcon = () => <Ico size={12}><path d="M3.75 2.4 6 4.65 8.25 2.4M3.75 9.6 6 7.35 8.25 9.6" /></Ico>;
const PauseIcon = () => <Ico><path d="M4.6 3.6v4.8M7.4 3.6v4.8" /></Ico>;
const PlayIcon = () => <Ico><path d="M4.4 3.4v5.2L8.6 6z" /></Ico>;
const XIcon = () => <Ico><path d="M4 4l4 4M8 4 4 8" /></Ico>;
const LogIcon = () => <Ico size={12}><path d="M4.6 7.4 7.6 4.4M5 4.4h2.6V7" /></Ico>;
const RetryIcon = () => <Ico size={12}><path d="M2.8 6a3.2 3.2 0 1 0 1-2.3" /><path d="M2.6 2.2v1.8h1.8" /></Ico>;
const CheckIcon = () => <Ico sw={1.8}><path d="M3.2 6.2 5.1 8l3.7-4" /></Ico>;

const KIND_ICON: Record<AgentStepKind, typeof FileText> = { read: FileText, search: Search, edit: Pencil, run: SquareTerminal, think: Sparkles, web: Globe };
function StepGlyph({ step, size }: { step: { icon?: ReactNode; kind?: AgentStepKind }; size: number }) {
  if (step.icon) return <span className="grid place-items-center [&>svg]:size-full" style={{ width: size, height: size }}>{step.icon}</span>;
  const K = KIND_ICON[step.kind ?? 'think'];
  return <K size={size} strokeWidth={1.9} aria-hidden="true" style={{ color: 'var(--mon-sub)' }} />;
}

/** Keeps the previous content around for a moment so a change of key rolls or morphs instead of jumping. */
function Swap({ swapKey, kind = 'roll', className, children }: { swapKey: string; kind?: 'roll' | 'morph'; className?: string; children: ReactNode }) {
  const [old, setOld] = useState<{ key: string; node: ReactNode } | null>(null);
  const lastKey = useRef(swapKey);
  const lastNode = useRef<ReactNode>(children);
  const timer = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    if (lastKey.current === swapKey) return;
    setOld({ key: lastKey.current, node: lastNode.current });
    lastKey.current = swapKey;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOld(null), 420);
  }, [swapKey]);
  useLayoutEffect(() => { lastNode.current = children; });
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <span className={cn('aui-mon__swap', kind === 'morph' && 'aui-mon__swap--morph', className)}>
      {old && <span key={`old-${old.key}`} aria-hidden="true" className={kind === 'roll' ? 'aui-mon__roll-out' : 'aui-mon__morph-out'}>{old.node}</span>}
      <span key={swapKey} className={cn('flex min-w-0 items-center', old && (kind === 'roll' ? 'aui-mon__roll-in' : 'aui-mon__morph-in'))}>{children}</span>
    </span>
  );
}

const quietBtn = 'h-[26px] gap-[5px] rounded-[7px] px-2 text-[12px] leading-5 font-medium shadow-none transition-[background-color,color,transform] duration-150 active:scale-[0.97] [&_svg:not([class*=size-])]:size-auto';

export function AgentMonitor({
  state = 'idle', agent = { name: 'Agent' }, steps = [], current, since, until, pausedFor = 0, cost, ask, outcome, error,
  onAllow, onDecline, onPause, onResume, onCancel, onRetry, onOpenLog, defaultFolded = false, now: nowProp, className,
}: AgentMonitorProps) {
  const [folded, setFolded] = useState(defaultFolded);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const foldRef = useRef<HTMLButtonElement>(null);
  const barRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const closeRef = useRef<HTMLButtonElement>(null);
  const refocus = useRef<'fold' | 'bar' | null>(null);

  // own clock when not driven from outside
  const live = state === 'running' || state === 'waiting';
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined || !live) return;
    const id = window.setInterval(() => setTick(Date.now()), 250);
    return () => clearInterval(id);
  }, [nowProp, live]);
  const now = nowProp ?? tick;

  const end = until ?? now;
  const elapsed = since === undefined ? 0 : Math.max(0, end - since - pausedFor);
  const tookOf = (s: AgentRunStep) => s.took ?? (s.since !== undefined ? Math.max(0, end - s.since) : 0);

  const running = steps.find((s) => s.state === 'running');
  const shown = useMemo(() => steps.filter((s) => s.state !== 'queued'), [steps]);
  const rows = useMemo(() => steps.filter((s) => s.state === 'done' || s.state === 'failed').reverse(), [steps]);
  const total = steps.length;
  const where = total ? `${shown.length}/${total}` : '';
  const task = current ?? running;
  const sum = shown.reduce((a, s) => a + tookOf(s), 0) || 1;

  // rows that arrive after the first paint drop in
  const known = useRef<Set<string> | null>(null);
  if (known.current === null) known.current = new Set(rows.map((r) => r.id));
  useEffect(() => { rows.forEach((r) => known.current!.add(r.id)); });

  // step list: three rows tall, a soft fade at the edge that has more
  const [more, setMore] = useState<'none' | 'top' | 'bottom' | 'both'>('none');
  const measure = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const top = el.scrollTop > 1;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    setMore(top && bottom ? 'both' : top ? 'top' : bottom ? 'bottom' : 'none');
  }, []);
  useEffect(measure, [rows.length, measure, folded]);
  const scrollable = rows.length > 3;

  useEffect(() => {
    if (refocus.current === 'fold') foldRef.current?.focus();
    if (refocus.current === 'bar') barRef.current?.focus();
    refocus.current = null;
  }, [folded]);
  useEffect(() => { if (openId && !steps.some((s) => s.id === openId)) setOpenId(null); }, [steps, openId]);

  const focusId = openId ?? hoverId;
  const label = `${agent.name}: ${STATE_LABEL[state]}${state === 'running' && task ? ` – ${task.label}` : state === 'waiting' && ask ? ` – ${ask.title}` : ''}`;
  const tone = TONE[state];
  const showCost = cost !== undefined && state !== 'idle';
  const costText = `$${(cost ?? 0).toFixed(3)}`;
  const showClock = since !== undefined && (state === 'running' || state === 'waiting' || state === 'paused' || state === 'failed');

  const onCardKey = (e: KeyboardEvent<HTMLElement>) => {
    if (state !== 'waiting' || openId) return;
    const t = e.target as HTMLElement;
    if (e.key === 'Enter' && (t === e.currentTarget || !t.closest('button'))) { e.preventDefault(); onAllow?.(); }
    if (e.key === 'Escape') { e.preventDefault(); onDecline?.(); }
  };

  const face = (
    <span className="aui-mon__tile grid size-[26px] shrink-0 place-items-center rounded-[7px] text-[12px] font-medium [&>svg]:size-[14px]" style={{ color: 'var(--mon-strong)' }}>
      {agent.mark ?? agent.name.charAt(0).toUpperCase()}
    </span>
  );

  /* ---------- folded: the small bar ---------- */
  if (folded) {
    const tools: AgentRunStep[] = [];
    for (const s of [...shown].reverse()) if (!tools.some((t) => (t.tool ?? t.id) === (s.tool ?? s.id))) tools.unshift(s);
    const visible = tools.slice(-4);
    const extra = tools.length - visible.length;
    const endKey = state === 'running' ? 'clock' : state;
    return (
      <div className={cn('aui-agent-monitor relative', className)}>
        <button
          ref={barRef}
          type="button"
          aria-label={`${label} – open`}
          onClick={() => { refocus.current = 'fold'; setFolded(false); }}
          className="aui-mon__card aui-mon__open relative inline-flex h-11 max-w-full items-center gap-3 rounded-[13px] pr-3 pl-[9px] outline-none"
        >
          {face}
          <span className="truncate text-[12.5px] leading-5 font-medium" style={{ color: 'var(--mon-title)' }}>{agent.name}</span>
          {visible.length > 0 && (
            <span className="flex items-center">
              {extra > 0 && <span className="mr-1 text-[10px] leading-5 font-medium" style={{ color: 'var(--mon-faint)' }}>+{extra}</span>}
              {visible.map((s, i) => (
                <span key={s.tool ?? s.id} className="aui-mon__tool relative grid size-6 place-items-center rounded-[7px]" data-back={state === 'running' && i < visible.length - 1 ? '' : undefined}>
                  <StepGlyph step={s} size={12} />
                  <span className="aui-mon__tip aui-mon__pop z-10 grid gap-px rounded-[9px] px-2.5 py-[7px] text-left">
                    <span className="text-[12px] leading-4 font-medium" style={{ color: 'var(--mon-title)' }}>{s.label}</span>
                    <span className="text-[11px] leading-[14px]" style={{ color: 'var(--mon-mute)' }}>{[s.tool, s.state === 'running' ? null : secs(tookOf(s))].filter(Boolean).join(' · ')}</span>
                  </span>
                </span>
              ))}
            </span>
          )}
          <Swap swapKey={endKey} kind="morph">
            {state === 'running' ? (
              <span className="aui-mon__shine text-[12px] leading-5 font-medium tabular-nums" aria-label={`Running for ${spoken(elapsed)}`}>{clock(elapsed)}</span>
            ) : state === 'finished' ? (
              <span className="flex h-[22px] items-center gap-1 rounded-[6px] pr-2 pl-1.5 text-[12px] leading-5 font-medium" style={{ background: tone.bg, color: tone.ink }}><CheckIcon />{spoken(elapsed)}</span>
            ) : state === 'waiting' || state === 'failed' ? (
              <span className="flex h-[22px] items-center rounded-[6px] px-2 text-[12px] leading-5 font-medium" style={{ background: tone.bg, color: tone.ink }}>{STATE_LABEL[state]}</span>
            ) : (
              <span className="text-[12px] leading-5 font-medium" style={{ color: 'var(--mon-mute)' }}>{STATE_LABEL[state]}</span>
            )}
          </Swap>
        </button>
      </div>
    );
  }

  /* ---------- the card ---------- */
  const wellKey = state === 'running' ? `run-${task?.label ?? ''}` : state === 'waiting' ? `ask-${ask?.title ?? ''}` : state;
  let well: ReactNode;
  if (state === 'running' && task) {
    well = (
      <>
        <span className="aui-mon__tile grid size-6 shrink-0 place-items-center rounded-[6px]"><StepGlyph step={task} size={14} /></span>
        <span className="aui-mon__shine truncate text-[12px] leading-5 font-medium">{task.label}</span>
      </>
    );
  } else if (state === 'waiting' && ask) {
    well = (
      <>
        {ask.icon && <span className="aui-mon__tile grid size-6 shrink-0 place-items-center rounded-[6px]"><StepGlyph step={{ icon: ask.icon }} size={14} /></span>}
        <span className="shrink-0 truncate text-[12px] leading-5 font-medium" style={{ color: 'var(--mon-strong)' }}>{ask.title}</span>
        {ask.command && <code className="aui-mon__tile min-w-0 truncate rounded-[5px] px-1.5 font-mono text-[11px] leading-5" style={{ color: 'var(--mon-strong)' }}>{ask.command}</code>}
      </>
    );
  } else if (state === 'finished') {
    const parts = [outcome?.files !== undefined ? `${outcome.files} files` : null, outcome?.added !== undefined ? `+${outcome.added}` : null, outcome?.removed !== undefined ? `−${outcome.removed}` : null, outcome?.note ?? null].filter(Boolean);
    well = (
      <>
        <span className="shrink-0 text-[12px] leading-5 font-medium" style={{ color: 'var(--mon-strong)' }}>Finished in {spoken(elapsed)}</span>
        {parts.length > 0 && <span className="truncate text-[12px] leading-5" style={{ color: 'var(--mon-mute)' }}>{parts.join(' · ')}</span>}
      </>
    );
  } else if (state === 'failed') {
    well = (
      <>
        <span className="size-1.5 shrink-0 rounded-[2px]" style={{ background: 'var(--mon-red)' }} />
        <span className="truncate text-[12px] leading-5 font-medium" style={{ color: 'var(--mon-strong)' }}>{error ?? 'Something went wrong'}</span>
      </>
    );
  } else {
    const text = state === 'paused' ? `Paused${task ? ` · ${task.label}` : ''}` : state === 'cancelled' ? `Cancelled after ${spoken(elapsed)}` : 'No task yet';
    well = <span className="truncate text-[12px] leading-5" style={{ color: 'var(--mon-faint)' }}>{text}</span>;
  }
  const hasTile = (state === 'running' && !!task) || (state === 'waiting' && !!ask?.icon);

  const controlsKey = state === 'running' || state === 'paused' ? 'steer' : state === 'waiting' ? 'ask' : state === 'failed' ? 'retry' : 'none';
  const segBtn = 'h-6 gap-1 rounded-[7px] pr-[9px] pl-[7px] text-[11.5px] leading-5 font-medium shadow-none transition-[background-color,box-shadow,color,transform] duration-150 active:scale-[0.97] hover:text-[var(--mon-strong)] [&_svg:not([class*=size-])]:size-auto';
  let controls: ReactNode = null;
  if (controlsKey === 'steer') {
    const paused = state === 'paused';
    controls = (
      <span className="ml-1 flex gap-1">
        <Button size={null} type="button" variant="ghost" aria-pressed={paused} onClick={paused ? onResume : onPause} className={cn(segBtn, paused ? 'bg-[var(--mon-press)] text-[var(--mon-strong)] hover:bg-[var(--mon-press)]' : 'bg-[var(--mon-well)] text-[var(--mon-sub)] hover:bg-[var(--mon-press)]')}>
          <Swap swapKey={paused ? 'resume' : 'pause'} kind="morph">
            <span className="flex items-center gap-1"><span style={{ color: 'var(--mon-mute)' }} className="flex">{paused ? <PlayIcon /> : <PauseIcon />}</span>{paused ? 'Resume' : 'Pause'}</span>
          </Swap>
        </Button>
        <Button size={null} type="button" variant="ghost" onClick={onCancel} className={cn(segBtn, 'bg-[var(--mon-well)] text-[var(--mon-sub)] hover:bg-[var(--mon-press)]')}>
          <span style={{ color: 'var(--mon-mute)' }} className="flex"><XIcon /></span>Cancel
        </Button>
      </span>
    );
  } else if (controlsKey === 'ask') {
    controls = (
      <span className="flex items-center gap-1">
        <Button size={null} type="button" variant="ghost" onClick={onDecline} className={cn(quietBtn, 'text-[var(--mon-sub)] hover:bg-[var(--mon-hover)] hover:text-[var(--mon-strong)]')}>
          Decline<Kbd className="h-[15px] min-w-0 rounded-[4px] px-1 text-[10px] leading-[15px] font-medium" style={{ background: 'var(--mon-kbd)', color: 'var(--mon-mute)' }}>Esc</Kbd>
        </Button>
        <Button size={null} type="button" onClick={onAllow} className={cn(quietBtn, 'bg-[var(--mon-go)] px-2.5 text-[var(--mon-go-ink)] hover:bg-[var(--mon-go)] hover:opacity-90')}>
          Allow<Kbd className="h-[15px] min-w-0 rounded-[4px] px-1 text-[10px] leading-[15px] font-medium" style={{ background: 'var(--mon-go-kbd)', color: 'var(--mon-go-kbd-ink)' }}>⏎</Kbd>
        </Button>
      </span>
    );
  } else if (controlsKey === 'retry') {
    controls = (
      <Button size={null} type="button" onClick={onRetry} className={cn(quietBtn, 'bg-[var(--mon-go)] px-2.5 text-[var(--mon-go-ink)] hover:bg-[var(--mon-go)] hover:opacity-90')}>
        <RetryIcon />Try again
      </Button>
    );
  }

  const openStep = openId ? steps.find((s) => s.id === openId) : undefined;
  const runStart = since ?? 0;

  return (
    <div className={cn('aui-agent-monitor relative w-[340px] max-w-full', className)}>
      <section
        aria-label={label}
        tabIndex={-1}
        onKeyDown={onCardKey}
        className="aui-mon__card aui-mon__open relative grid gap-2.5 rounded-[14px] px-3.5 pt-3.5 pb-2.5 outline-none"
      >
        {/* agent, cost, state, fold */}
        <div className="flex h-[30px] items-center gap-2">
          {face}
          <span className="grid min-w-0 flex-1">
            <span className="truncate text-[13px] leading-4 font-medium" style={{ color: 'var(--mon-title)' }}>{agent.name}</span>
            {agent.role && <span className="truncate text-[11px] leading-[14px]" style={{ color: 'var(--mon-mute)' }}>{agent.role}</span>}
          </span>
          {showCost && (
            <Swap swapKey={live ? 'busy' : 'still'} kind="morph" className="shrink-0">
              <span aria-label={`Cost so far ${costText}`} className={cn('text-[11px] leading-[14px] tabular-nums', live && 'aui-mon__shine')} style={live ? undefined : { color: 'var(--mon-mute)' }}>{costText}</span>
            </Swap>
          )}
          <span className="flex h-[18px] shrink-0 items-center gap-[5px] overflow-hidden rounded-[4px] px-1.5 transition-[background-color,color] duration-300" style={{ background: tone.bg }}>
            <span className={cn('size-1.5 rounded-[2px]', live ? 'aui-mon__breathe' : 'opacity-55')} style={{ background: tone.ink }} />
            <Swap swapKey={state}>
              <span className="text-[11px] leading-[18px] font-medium whitespace-nowrap" style={{ color: tone.ink }}>{STATE_LABEL[state]}</span>
            </Swap>
          </span>
          <Button
            size={null}
            ref={foldRef}
            type="button"
            variant="ghost"
            aria-label="Fold away"
            onClick={() => { refocus.current = 'bar'; setOpenId(null); setFolded(true); }}
            className="-mr-1 -ml-0.5 size-[22px] shrink-0 rounded-[6px] p-0 text-[var(--mon-faint)] transition-[background-color,color] duration-150 hover:bg-[var(--mon-hover)] hover:text-[var(--mon-strong)] [&_svg:not([class*=size-])]:size-auto"
          >
            <FoldIcon />
          </Button>
        </div>

        {/* the well: what it does right now */}
        <div
          className={cn('flex h-9 items-center gap-2 rounded-lg pr-2.5 transition-[background-color] duration-300', hasTile ? 'pl-1.5' : 'pl-2.5')}
          style={{ background: state === 'waiting' ? 'var(--mon-amber-bg)' : 'var(--mon-well)' }}
        >
          <Swap swapKey={wellKey} className="h-9 min-w-0 flex-1 items-center">
            <span className="flex min-w-0 items-center gap-[7px]">{well}</span>
          </Swap>
          {showClock && (
            <span className="aui-mon__morph-in shrink-0 text-[12px] leading-5 tabular-nums" aria-label={`Running for ${spoken(elapsed)}`} style={{ color: 'var(--mon-mute)' }}>{clock(elapsed)}</span>
          )}
        </div>

        {/* time strip */}
        {shown.length > 0 && (
          <div role="img" aria-label={shown.map((s) => `${s.label}, ${secs(tookOf(s))}`).join('; ')} className="my-[2px] h-1.5">
            <span
              className="aui-mon__strip flex h-1.5 gap-[2px]"
              data-done={state === 'finished' ? '' : undefined}
              data-focus={focusId ? '' : undefined}
              onPointerLeave={() => setHoverId(null)}
            >
              {shown.map((s) => (
                <span
                  key={s.id}
                  className="aui-mon__seg relative h-1.5 min-w-[3px] cursor-pointer rounded-[3px]"
                  data-state={s.state === 'running' ? (state === 'running' || state === 'paused' ? 'running' : 'done') : s.state}
                  data-paused={s.state === 'running' && state === 'paused' ? '' : undefined}
                  data-lit={focusId === s.id ? '' : undefined}
                  style={{ flexGrow: Math.max(0.5, (tookOf(s) / sum) * 100), flexBasis: 0 }}
                  onPointerEnter={() => {
                    if (s.state === 'running') return;
                    setHoverId(s.id);
                    rowRefs.current.get(s.id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                  }}
                  onClick={() => { if (s.state !== 'running') setOpenId((o) => (o === s.id ? null : s.id)); }}
                />
              ))}
              {state === 'waiting' && <span className="aui-mon__seg relative h-1.5 w-3 flex-none rounded-[3px]" data-state="ask" />}
            </span>
          </div>
        )}

        {/* finished steps, newest first */}
        {rows.length > 0 && (
          <PopoverPrimitive.Root open={!!openStep} onOpenChange={(o) => { if (!o) setOpenId(null); }}>
            <ol
              ref={listRef}
              aria-label="Finished steps"
              tabIndex={scrollable ? 0 : undefined}
              onScroll={measure}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); listRef.current?.scrollBy({ top: e.key === 'ArrowDown' ? 26 : -26, behavior: 'smooth' }); }
              }}
              onPointerLeave={() => setHoverId(null)}
              data-more={more === 'none' ? undefined : more}
              data-focus={focusId ? '' : undefined}
              className="aui-mon__steps relative grid content-start overflow-y-auto rounded-[7px] outline-none"
              style={{ height: Math.min(rows.length, 3) * 26 }}
            >
              {rows.map((s) => {
                const isNew = !known.current!.has(s.id);
                const lit = focusId === s.id;
                const row = (
                  <li key={s.id} className="aui-mon__step relative flex h-[26px] shrink-0 items-center gap-2 rounded-[7px] px-2" data-new={isNew ? '' : undefined} data-lit={lit ? '' : undefined}>
                    <button
                      ref={(el) => { if (el) rowRefs.current.set(s.id, el); else rowRefs.current.delete(s.id); }}
                      type="button"
                      aria-label={`${s.label} – details`}
                      aria-expanded={openId === s.id}
                      onPointerEnter={() => setHoverId(s.id)}
                      onFocus={() => setHoverId(s.id)}
                      onBlur={() => setHoverId(null)}
                      onClick={() => setOpenId((o) => (o === s.id ? null : s.id))}
                      className="absolute inset-0 rounded-[7px] text-[12px] text-[var(--mon-sub)] outline-none focus-visible:outline-2 focus-visible:-outline-offset-2"
                    />
                    <span className="aui-mon__tile pointer-events-none relative grid size-[18px] shrink-0 place-items-center rounded-[5px]" aria-hidden="true"><StepGlyph step={s} size={11} /></span>
                    <span className="pointer-events-none relative min-w-0 flex-1 truncate text-[12px] leading-5" style={{ color: 'var(--mon-sub)' }}>{s.label}</span>
                    <span className="pointer-events-none relative shrink-0 text-[12px] leading-5 tabular-nums" style={{ color: s.state === 'failed' ? 'var(--mon-red)' : 'var(--mon-faint)' }}>
                      {s.state === 'failed' ? 'Failed' : secs(tookOf(s))}
                    </span>
                  </li>
                );
                return row;
              })}
            </ol>
            {openStep && (
              <>
                <PopoverPrimitive.Anchor virtualRef={{ current: rowRefs.current.get(openStep.id) ?? listRef.current! }} />
                <PopoverPrimitive.Content
                  side="bottom"
                  align="start"
                  sideOffset={6}
                  alignOffset={-4}
                  avoidCollisions={false}
                  aria-label={openStep.label}
                  onOpenAutoFocus={(e) => { e.preventDefault(); closeRef.current?.focus(); }}
                  onEscapeKeyDown={() => { const row = rowRefs.current.get(openStep.id); requestAnimationFrame(() => row?.focus()); }}
                  onCloseAutoFocus={(e) => e.preventDefault()}
                  className="aui-mon__pop aui-mon__info z-20 grid w-[320px] max-w-[calc(100vw-24px)] gap-2.5 rounded-xl p-3 outline-none"
                >
                  <div className="flex h-8 items-center gap-2.5">
                    <span className="aui-mon__tile grid size-6 shrink-0 place-items-center rounded-[6px]"><StepGlyph step={openStep} size={14} /></span>
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate text-[13px] leading-[18px] font-medium" style={{ color: 'var(--mon-title)' }}>{openStep.label}</span>
                      {openStep.tool && <span className="text-[11px] leading-[14px]" style={{ color: 'var(--mon-mute)' }}>{openStep.tool}</span>}
                    </span>
                    <PopoverPrimitive.Close asChild onClick={() => { const row = rowRefs.current.get(openStep.id); requestAnimationFrame(() => row?.focus()); }}>
                      <Button size={null} ref={closeRef} type="button" variant="ghost" aria-label="Close" className="size-[22px] shrink-0 rounded-[6px] p-0 text-[var(--mon-faint)] hover:bg-[var(--mon-hover)] hover:text-[var(--mon-strong)] [&_svg:not([class*=size-])]:size-auto">
                        <XIcon />
                      </Button>
                    </PopoverPrimitive.Close>
                  </div>
                  <dl className="grid grid-cols-4 gap-px overflow-hidden rounded-lg" style={{ background: 'var(--mon-line)', boxShadow: '0 0 0 1px var(--mon-line)' }}>
                    {[
                      ['Started', `+${clock((openStep.since ?? runStart) - runStart)}`],
                      ['Took', secs(tookOf(openStep))],
                      ['Share', `${Math.round((tookOf(openStep) / sum) * 100)}%`],
                      ['State', openStep.state === 'failed' ? 'Failed' : openStep.state === 'running' ? 'Running' : 'Done'],
                    ].map(([k, v]) => (
                      <div key={k} className="grid gap-px px-2 py-1.5" style={{ background: 'var(--mon-card)' }}>
                        <dt className="text-[10.5px] leading-[14px]" style={{ color: 'var(--mon-mute)' }}>{k}</dt>
                        <dd className="text-[12px] leading-4 font-medium tabular-nums" style={{ color: 'var(--mon-strong)' }}>{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {openStep.detail && <p className="text-[12px] leading-[18px]" style={{ color: 'var(--mon-sub)' }}>{openStep.detail}</p>}
                  {openStep.output && <code className="block truncate rounded-md px-2 py-[5px] font-mono text-[11px] leading-4" style={{ background: 'var(--mon-well)', color: 'var(--mon-strong)' }}>{openStep.output}</code>}
                </PopoverPrimitive.Content>
              </>
            )}
          </PopoverPrimitive.Root>
        )}

        {/* foot: steer, where it is, log */}
        <div className="-mx-1 flex h-7 items-center gap-1">
          <Swap swapKey={controlsKey} kind="morph" className="shrink-0">
            <span className="flex items-center gap-1">{controls}</span>
          </Swap>
          <span className="min-w-0 flex-1 pr-1 text-right text-[11px] leading-5 tabular-nums" style={{ color: 'var(--mon-faint)' }}>{where}</span>
          <Button size={null} type="button" variant="ghost" onClick={onOpenLog} className={cn(quietBtn, 'text-[var(--mon-mute)] hover:bg-[var(--mon-hover)] hover:text-[var(--mon-strong)]')}>
            Log<LogIcon />
          </Button>
        </div>
      </section>
    </div>
  );
}
