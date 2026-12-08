import {
  useCallback, useEffect, useId, useMemo, useRef, useState,
  type HTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type ReactNode,
} from 'react';
import { cn } from '../../../lib/utils';
import { Avatar, AvatarFallback } from '../../../components/ui/avatar';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import './agent-lanes.css';

export type LaneStatus = 'done' | 'running' | 'waiting' | 'failed';
export type LaneAgent = {
  id: string;
  name: string;
  model?: string;
  /** A logo (React node) shown on a small tile; without one the initials show. */
  avatar?: ReactNode;
};
export type LaneTask = {
  id: string;
  agentId: string;
  title: string;
  status: LaneStatus;
  /** Epoch ms. */
  start: number;
  /** Epoch ms. Without it the block reaches "now". */
  end?: number;
  /** Id of the next agent's task this one hands over to. */
  handoffTo?: string;
  /** One sentence on what needs deciding (waiting tasks). */
  ask?: string;
  /** Two or three short points on what got done – shown in the tooltip. */
  summary?: string[];
  /** Up to three small app logos shown before the title. */
  tools?: ReactNode[];
};

export type AgentLanesProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  agents: LaneAgent[];
  tasks: LaneTask[];
  /** How much time the lanes show, in ms. */
  span?: number;
  /** A clock you control; without it the lanes follow real time, every second. */
  now?: number;
  onApprove?: (task: LaneTask) => void;
  onReject?: (task: LaneTask) => void;
  /** Adds an Open link to the tooltip of blocks that don't wait. */
  onOpen?: (task: LaneTask) => void;
  /** Heading in the bar. */
  title?: string;
};

const MIN = 60_000;
const LANE = 48;
const BLOCK_TOP = 10;
const BLOCK_H = 28;
const TIP_W = 200;
const ASK_W = 280;

const STATUS_WORD: Record<LaneStatus, string> = { done: 'Done', running: 'Running', waiting: 'Needs you', failed: 'Failed' };
const mins = (ms: number) => Math.max(0, Math.round(ms / MIN));
const spanLabel = (ms: number) => (ms >= 60 * MIN && ms % (60 * MIN) === 0 ? `${ms / (60 * MIN)}h` : `${Math.round(ms / MIN)}m`);
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/* ------------------------------------------------------------------ glyphs (drawn for this component) */

const Spark = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <path d="M7 1.4C7.35 4.3 8.75 5.65 11.6 6 8.75 6.35 7.35 7.7 7 10.6 6.65 7.7 5.25 6.35 2.4 6 5.25 5.65 6.65 4.3 7 1.4Z" fill="currentColor" />
    <circle cx="11.3" cy="11.3" r="1.1" fill="currentColor" opacity="0.55" />
  </svg>
);
const Warn = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
    <path d="M6 1.7c.28 0 .52.14.68.4l3.9 6.9c.3.55-.08 1.2-.7 1.2H2.12c-.62 0-1-.65-.7-1.2l3.9-6.9c.16-.26.4-.4.68-.4Z" fill="currentColor" />
  </svg>
);

/* ------------------------------------------------------------------ component */

type Placed = LaneTask & { lane: number; from: number; to: number; dur: number };

export function AgentLanes({
  agents, tasks, span = 30 * MIN, now: nowProp, onApprove, onReject, onOpen, title = 'Agents', className, ...rest
}: AgentLanesProps) {
  const uid = useId();
  // real clock when none is given
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined) return;
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [nowProp]);
  const now = nowProp ?? tick;

  // without handlers the lanes change status themselves
  const [local, setLocal] = useState<Record<string, Partial<LaneTask>>>({});
  const all = useMemo(() => tasks.map((t) => (local[t.id] ? { ...t, ...local[t.id] } : t)), [tasks, local]);

  const laneOf = useMemo(() => new Map(agents.map((a, i) => [a.id, i])), [agents]);
  const left = now - span;
  const placed = useMemo(() => {
    const out: Placed[] = [];
    for (const t of all) {
      const lane = laneOf.get(t.agentId);
      if (lane === undefined) continue;
      const end = t.end ?? now;
      if (end <= left || t.start > now) continue;
      out.push({ ...t, lane, from: ((t.start - left) / span) * 100, to: ((Math.min(end, now) - left) / span) * 100, dur: end - t.start });
    }
    return out.sort((a, b) => a.lane - b.lane || a.start - b.start);
  }, [all, laneOf, left, now, span]);
  const byId = useMemo(() => new Map(placed.map((p) => [p.id, p])), [placed]);

  const running = all.filter((t) => t.status === 'running' && laneOf.has(t.agentId)).length;
  const waiting = all.filter((t) => t.status === 'waiting' && laneOf.has(t.agentId)).length;
  const announce = waiting > 0 ? `${waiting} task${waiting === 1 ? '' : 's'} need you` : `${running} running`;

  // open tooltip / decision
  const [open, setOpen] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const blockRefs = useRef(new Map<string, HTMLButtonElement>());
  const approveRef = useRef<HTMLButtonElement>(null);
  const openTask = open ? byId.get(open) : undefined;
  useEffect(() => { if (open && !openTask) setOpen(null); }, [open, openTask]);
  const openWaiting = openTask?.status === 'waiting';
  useEffect(() => { if (openWaiting) approveRef.current?.focus(); }, [openWaiting, open]);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (el?.closest?.('[data-alc-pop]') || el?.closest?.('[data-alc-block]')) return;
      setOpen(null);
    };
    document.addEventListener('pointerdown', down);
    return () => document.removeEventListener('pointerdown', down);
  }, [open]);

  const closeAndFocus = useCallback((id: string) => {
    setOpen(null);
    requestAnimationFrame(() => blockRefs.current.get(id)?.focus());
  }, []);
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape' && open) { e.stopPropagation(); closeAndFocus(open); }
  };

  const decide = (task: LaneTask, ok: boolean) => {
    if (ok) { if (onApprove) onApprove(task); else setLocal((m) => ({ ...m, [task.id]: { ...m[task.id], status: 'running' } })); }
    else if (onReject) onReject(task);
    else setLocal((m) => ({ ...m, [task.id]: { ...m[task.id], status: 'failed', end: now } }));
    closeAndFocus(task.id);
  };

  // remember the last tag text so it can fade out
  const lastTag = useRef(new Map<string, string>());

  const ticks = useMemo(() => {
    const step = span / 6;
    return [5, 4, 3, 2, 1].map((k) => ({ pct: 100 - (k * step * 100) / span, label: `− ${spanLabel(k * step)}` }));
  }, [span]);

  const h = agents.length * LANE;
  const curves = placed.flatMap((p) => {
    if (!p.handoffTo) return [];
    const q = byId.get(p.handoffTo);
    if (!q) return [];
    const x1 = p.to * 10, y1 = p.lane * LANE + LANE / 2, x2 = q.from * 10, y2 = q.lane * LANE + LANE / 2;
    return [{ id: `${p.id}-${q.id}`, d: `M ${x1} ${y1} C ${x1 + 24} ${y1}, ${x2 - 24} ${y2}, ${x2} ${y2}`, live: q.status === 'running' }];
  });

  return (
    <div ref={rootRef} className={cn('aui-agent-lanes relative text-[13px] leading-5', className)} onKeyDown={onKey} {...rest}>
      <div className="overflow-visible rounded-[10px] bg-[var(--alc-card)] shadow-[var(--alc-shadow)]">
        <header className="flex items-center gap-2.5 border-b-[0.5px] border-[var(--alc-line)] px-4 py-3.5">
          <span className="grid w-4 place-items-center text-[var(--alc-spark)]"><Spark /></span>
          <span className="overflow-hidden font-medium whitespace-nowrap text-[var(--alc-fg)]">{title}</span>
          <span className="alc-summary flex min-w-0 flex-1 gap-3 overflow-hidden text-xs leading-4 whitespace-nowrap">
            <span className="alc-dot flex items-center gap-1.5 text-[var(--alc-mute)]" data-tone="run">{running} running</span>
            {waiting > 0 && <span className="alc-dot flex items-center gap-1.5 text-[var(--alc-wait)]" data-tone="wait">{waiting} needs you</span>}
          </span>
          <span className="rounded-md bg-[var(--alc-chip)] px-2 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-[var(--alc-sub)]">Last {spanLabel(span)}</span>
        </header>

        <div className="alc-body grid grid-cols-[168px_minmax(0,1fr)] pt-[26px] pr-4 pb-3">
          <ul className="grid">
            {agents.map((a) => {
              const mine = all.filter((t) => t.agentId === a.id);
              const tag = mine.some((t) => t.status === 'waiting') ? 'Needs you' : mine.some((t) => t.status === 'running') ? null : 'Idle';
              if (tag) lastTag.current.set(a.id, tag);
              const shown = tag ?? lastTag.current.get(a.id) ?? 'Idle';
              return (
                <li key={a.id} className="flex h-12 items-center gap-2.5 pr-3 pl-4 transition-opacity duration-[240ms]">
                  <Avatar className="size-6 shrink-0 overflow-hidden rounded-md bg-[var(--alc-card)] shadow-[var(--alc-shadow)]">
                    <AvatarFallback className="grid size-full place-items-center rounded-md bg-transparent text-[10px] font-medium text-[var(--alc-sub)] [&_svg]:size-3.5">
                      {a.avatar ?? initials(a.name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="alc-who grid min-w-0">
                    <span className="flex min-w-0 items-center">
                      <span className="overflow-hidden font-medium text-ellipsis whitespace-nowrap text-[var(--alc-name)]" dir="auto">{a.name}</span>
                      <span className="alc-state" data-on={tag ? '' : undefined} aria-hidden={!tag}>
                        <Badge
                          className={cn(
                            'w-auto min-w-0 justify-start overflow-hidden rounded-[4px] border-0 px-[5px] py-0 text-[11px] leading-4 font-medium',
                            shown === 'Needs you' ? 'bg-[var(--alc-wait-bg)] text-[var(--alc-wait)]' : 'bg-[var(--alc-chip)] text-[var(--alc-sub)]',
                          )}
                        >
                          {shown}
                        </Badge>
                      </span>
                    </span>
                    {a.model && (
                      <span className="flex items-center">
                        <span className="overflow-hidden text-xs leading-4 text-ellipsis whitespace-nowrap text-[var(--alc-mute)]">{a.model}</span>
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="alc-track relative" style={{ height: h }}>
            {/* time grid */}
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
              {ticks.map((t) => (
                <span key={t.label} className="absolute top-0 bottom-0 border-l-[0.5px] border-dashed border-[var(--alc-line)]" style={{ left: `${t.pct}%` }}>
                  <span className="absolute -top-5 left-0 -translate-x-1/2 text-[11px] leading-[14px] whitespace-nowrap text-[var(--alc-faint)]">{t.label}</span>
                </span>
              ))}
            </div>
            <span className="absolute -top-5 right-0 rounded-[4px] bg-[var(--alc-run-bg)] px-[5px] text-[10px] leading-[14px] font-medium text-[var(--alc-run)]" aria-hidden="true">now</span>

            <div className="alc-clip absolute inset-0 overflow-hidden">
              <svg className="alc-curves absolute inset-0 size-full" viewBox={`0 0 1000 ${h}`} preserveAspectRatio="none" aria-hidden="true">
                {curves.map((c) => <path key={c.id} d={c.d} vectorEffect="non-scaling-stroke" data-live={c.live ? '' : undefined} />)}
              </svg>
              {agents.map((a, lane) => (
                <ul key={a.id} className="absolute inset-x-0" style={{ top: lane * LANE, height: LANE }} aria-label={`${a.name}'s tasks`}>
                  {placed.filter((p) => p.lane === lane).map((p) => {
                    const isOpen = open === p.id;
                    const label = `${a.name}: ${p.title} – ${p.status === 'done' ? `Done, took ${mins(p.dur)}m` : `${STATUS_WORD[p.status]}, ${mins(p.dur)}m`}`;
                    return (
                      <li key={p.id} className="absolute" style={{ top: BLOCK_TOP, height: BLOCK_H, left: `${p.from}%`, width: `max(16px, ${p.to - p.from}%)` }}>
                        <button
                          type="button"
                          ref={(el) => { if (el) blockRefs.current.set(p.id, el); else blockRefs.current.delete(p.id); }}
                          data-alc-block=""
                          data-status={p.status}
                          className={cn(
                            'alc-block relative flex size-full cursor-pointer items-center overflow-hidden rounded-md px-2 text-left text-xs leading-4 font-medium outline-none',
                            p.status === 'done' && 'bg-[var(--alc-done-bg)] text-[var(--alc-sub)]',
                            p.status === 'running' && 'bg-[var(--alc-run-bg)] text-[var(--alc-run)]',
                            p.status === 'failed' && 'bg-[var(--alc-fail-bg)] text-[var(--alc-fail)]',
                            p.status === 'waiting' && 'bg-[var(--alc-wait-bg)] text-[var(--alc-wait)]',
                          )}
                          title={p.title}
                          aria-label={label}
                          aria-expanded={isOpen}
                          aria-controls={isOpen ? `${uid}-pop-${p.id}` : undefined}
                          onClick={() => setOpen((o) => (o === p.id ? null : p.id))}
                        >
                          {!!p.tools?.length && (
                            <span className="mr-1.5 flex shrink-0 gap-1 text-[var(--alc-fg)]" aria-hidden="true">
                              {p.tools.slice(0, 3).map((tool, i) => <span key={i} className="grid size-3 place-items-center [&_svg]:size-3">{tool}</span>)}
                            </span>
                          )}
                          <span className="overflow-hidden whitespace-nowrap" dir="auto">{p.title}</span>
                          {p.status === 'waiting' && (
                            <Badge className="alc-flag absolute top-1/2 right-1 -translate-y-1/2 gap-1 rounded-[4px] border-0 bg-[var(--alc-card)] px-1.5 py-0 text-[11px] leading-[18px] font-medium text-[var(--alc-wait)] shadow-[var(--alc-shadow)] [&>svg]:size-3" aria-hidden="true">
                              <Warn />Needs you
                            </Badge>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ))}
            </div>

            {openTask && (() => {
              const p = openTask;
              const up = p.lane >= Math.ceil(agents.length / 2);
              const top = up ? p.lane * LANE + BLOCK_TOP - 4 : p.lane * LANE + BLOCK_TOP + BLOCK_H + 4;
              const agent = agents[p.lane]!;
              if (p.status === 'waiting') {
                return (
                  <div
                    key={`ask-${p.id}`}
                    id={`${uid}-pop-${p.id}`}
                    data-alc-pop=""
                    data-up={up ? '' : undefined}
                    role="dialog"
                    aria-label={`Decide: ${p.title}`}
                    className="alc-pop absolute z-[5] grid gap-0.5 rounded-[10px] bg-[var(--alc-card)] p-3 text-[var(--alc-sub)] shadow-[var(--alc-pop-shadow)]"
                    style={{ top, width: ASK_W, right: `clamp(0px, calc(100% - ${p.to}%), calc(100% - ${ASK_W}px))` }}
                  >
                    <span className="font-medium text-[var(--alc-fg)]" dir="auto">{p.title}</span>
                    {p.ask && <span className="text-xs leading-4" dir="auto">{p.ask}</span>}
                    <span className="mt-2 flex justify-end gap-1.5">
                      <Button type="button" variant="ghost" className="alc-btn alc-btn-plain h-7 rounded-md bg-[var(--alc-card)] px-2.5 text-[13px] leading-5 font-medium text-[var(--alc-fg)] hover:bg-[var(--alc-chip)] hover:text-[var(--alc-fg)] dark:hover:bg-[var(--alc-chip)]" onClick={() => decide(p, false)}>Reject</Button>
                      <Button ref={approveRef} type="button" className="alc-btn h-7 rounded-md bg-[var(--alc-primary)] px-2.5 text-[13px] leading-5 font-medium text-[var(--alc-primary-ink)] hover:bg-[var(--alc-primary)] hover:opacity-90" onClick={() => decide(p, true)}>Approve</Button>
                    </span>
                  </div>
                );
              }
              const center = (p.from + p.to) / 2;
              return (
                <div
                  key={`tip-${p.id}`}
                  id={`${uid}-pop-${p.id}`}
                  data-alc-pop=""
                  data-up={up ? '' : undefined}
                  role="tooltip"
                  className="alc-pop alc-tip absolute z-[5] flex flex-col gap-1 rounded-lg bg-[var(--alc-tip-bg)] px-2.5 py-2 text-xs leading-4 text-[var(--alc-tip-fg)] shadow-[var(--alc-tip-shadow)]"
                  style={{ top, width: 'max-content', maxWidth: 260, left: `clamp(0px, calc(${center}% - ${TIP_W / 2}px), calc(100% - ${TIP_W}px))` }}
                >
                  <span className="flex gap-1 text-[11px] text-[var(--alc-tip-head)]">
                    <span dir="auto">{agent.name}</span>
                    <span>· {STATUS_WORD[p.status]} · {mins(p.dur)}m</span>
                  </span>
                  {!!p.summary?.length && (
                    <ul className="flex flex-col gap-0.5">
                      {p.summary.map((s, i) => <li key={i} dir="auto">{s}</li>)}
                    </ul>
                  )}
                  {onOpen && (
                    <button type="button" className="alc-btn self-start rounded-sm text-[11px] font-medium underline-offset-2 hover:underline" onClick={() => onOpen(p)}>Open</button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      </div>
      <span className="sr-only text-[var(--alc-sub)]" role="status" aria-live="polite">{announce}</span>
    </div>
  );
}

