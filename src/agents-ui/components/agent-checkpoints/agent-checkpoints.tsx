import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../../../lib/utils';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { ScrollArea } from '../../../components/ui/scroll-area';
import './agent-checkpoints.css';

export type CheckpointStatus = 'running' | 'done' | 'failed' | 'stopped';

export type Checkpoint = {
  id: string;
  title: string;
  /** Small mark before the title, e.g. the logo of the tool the step used. */
  icon?: ReactNode;
  /** The checkpoint this one follows. Left out for the first one. */
  parent?: string;
  status?: CheckpointStatus;
  /** Milliseconds since the run started. */
  at?: number;
  files?: number;
  cost?: number;
};

export type AgentCheckpointsProps = {
  checkpoints: Checkpoint[];
  /** The checkpoint the agent stands on; defaults to the last one. */
  head?: string;
  onRewind?: (checkpoint: Checkpoint) => void;
  task?: string;
  formatTime?: (ms: number) => string;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
  style?: CSSProperties;
};

const ROW = 30;
const LANE = 14;
const DOT_X = 22;
const PAD = 24;
const MAX_ROWS = 14;

const defaultTime = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const defaultCost = (n: number) => `$${n.toFixed(2)}`;

type Laid = { cp: Checkpoint; index: number; lane: number; attempt: number; startsLane: boolean; parentIndex: number; onPath: boolean };

export function AgentCheckpoints({
  checkpoints, head, onRewind, task, formatTime = defaultTime, formatCost = defaultCost, title = 'Checkpoints', className, style,
}: AgentCheckpointsProps) {
  // Lanes come from parent links: the first child stays on its parent's lane, later children open a new one.
  const { rows, lanes, headId } = useMemo(() => {
    const byId = new Map<string, number>();
    const childCount = new Map<string, number>();
    const laneOf = new Map<string, number>();
    let lanes = 0;
    const rows: Laid[] = checkpoints.map((cp, index) => {
      byId.set(cp.id, index);
      const parentIndex = cp.parent !== undefined && byId.has(cp.parent) ? byId.get(cp.parent)! : -1;
      let lane: number;
      let startsLane = false;
      if (parentIndex < 0) {
        lane = index === 0 || lanes === 0 ? 0 : lanes;
        if (lane >= lanes) { lanes = lane + 1; startsLane = index > 0; }
      } else {
        const n = childCount.get(cp.parent!) ?? 0;
        childCount.set(cp.parent!, n + 1);
        if (n === 0) lane = laneOf.get(cp.parent!)!;
        else { lane = lanes++; startsLane = true; }
      }
      if (lanes === 0) lanes = 1;
      laneOf.set(cp.id, lane);
      return { cp, index, lane, attempt: lane + 1, startsLane, parentIndex, onPath: false };
    });
    const headId = head ?? checkpoints.at(-1)?.id;
    let i = headId !== undefined ? byId.get(headId) ?? -1 : -1;
    while (i >= 0) { rows[i].onPath = true; i = rows[i].parentIndex; }
    return { rows, lanes: Math.max(1, lanes), headId };
  }, [checkpoints, head]);

  // Rows present at mount appear as they are; later ones animate in.
  const seen = useRef<Set<string> | null>(null);
  if (!seen.current) seen.current = new Set(checkpoints.map((c) => c.id));
  const fresh = (id: string) => !seen.current!.has(id);
  useEffect(() => { checkpoints.forEach((c) => seen.current!.add(c.id)); });

  const total = checkpoints.reduce((s, c) => s + (c.cost ?? 0), 0);
  const attempts = lanes;
  const summary = `${checkpoints.length} ${checkpoints.length === 1 ? 'checkpoint' : 'checkpoints'}${attempts > 1 ? ` · ${attempts} attempts` : ''} · ${formatCost(total)}`;

  const laneX = (lane: number) => DOT_X + lane * LANE;
  const dotY = (i: number) => i * ROW + ROW / 2;
  const gutter = PAD + lanes * LANE;

  // Roving focus over rows.
  const [focus, setFocus] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);
  const focusRow = useCallback((i: number) => {
    const n = Math.max(0, Math.min(rows.length - 1, i));
    setFocus(n);
    listRef.current?.querySelectorAll<HTMLElement>('[data-row]')[n]?.focus();
  }, [rows.length]);
  const onKey = (e: KeyboardEvent<HTMLLIElement>, r: Laid) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); focusRow(r.index + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusRow(r.index - 1); }
    else if (e.key === 'Home') { e.preventDefault(); focusRow(0); }
    else if (e.key === 'End') { e.preventDefault(); focusRow(rows.length - 1); }
    else if ((e.key === 'Enter' || e.key === ' ') && onRewind && r.cp.id !== headId) { e.preventDefault(); onRewind(r.cp); }
  };
  const tabRow = Math.min(focus, Math.max(0, rows.length - 1));

  // Keep the head in view once the list scrolls.
  const scrollRef = useRef<HTMLDivElement>(null);
  const headIndex = rows.findIndex((r) => r.cp.id === headId);
  useEffect(() => {
    const vp = scrollRef.current?.querySelector<HTMLElement>('[data-slot=scroll-area-viewport]');
    if (!vp || headIndex < 0) return;
    const y = headIndex * ROW;
    if (y < vp.scrollTop || y + ROW > vp.scrollTop + vp.clientHeight) {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      vp.scrollTo({ top: y - vp.clientHeight / 2, behavior: reduce ? 'auto' : 'smooth' });
    }
  }, [headIndex, rows.length]);

  const height = rows.length * ROW;
  const uid = 'ackc' + useId().replace(/[^a-zA-Z0-9]/g, '');

  return (
    <div
      className={cn('aui-agent-checkpoints w-full max-w-[480px] rounded-[12px] bg-[var(--ackc-card)] text-[var(--ackc-ink)] shadow-[var(--ackc-shadow)]', className)}
      style={{ ['--ackc-max' as string]: `${MAX_ROWS * ROW + 10}px`, ...style }}
    >
      <div className="flex h-[38px] items-center gap-2 pt-3 pr-4 pb-1.5 pl-3.5">
        <svg className="size-4 shrink-0 text-[var(--ackc-mute)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M5 2.5v11M5 8c0 1.3 1 1.6 4 1.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
          <circle cx="5" cy="5" r="2.25" fill="currentColor" />
          <circle cx="11.25" cy="10.6" r="2.25" fill="currentColor" />
        </svg>
        <h3 className="shrink-0 text-[13px] leading-5 font-medium whitespace-nowrap text-[var(--ackc-title)]">{title}</h3>
        {task && <span className="ackc-task min-w-0 flex-1 overflow-hidden text-[13px] leading-5 text-ellipsis whitespace-nowrap text-[var(--ackc-mute)]">{task}</span>}
        <span aria-live="polite" className="ml-auto shrink-0 text-right text-[12px] leading-4 whitespace-nowrap text-[var(--ackc-mute)] tabular-nums">{summary}</span>
      </div>
      <ScrollArea ref={scrollRef} className="ackc-scroll [&_[data-slot=scroll-area-scrollbar]]:w-[7px] [&_[data-slot=scroll-area-thumb]]:bg-black/25 dark:[&_[data-slot=scroll-area-thumb]]:bg-white/25">
        <div className="ackc-list relative pb-[10px]" style={{ height: height + 10 }}>
          <svg className="pointer-events-none absolute top-0 left-0 overflow-visible" width={gutter} height={height} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}-glint`} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.5" stopColor="#fff" stopOpacity="0.9" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
            </defs>
            {rows.map((r) => {
              if (r.parentIndex < 0) return null;
              const p = rows[r.parentIndex];
              const x0 = laneX(p.lane), y0 = dotY(p.index), x1 = laneX(r.lane), y1 = dotY(r.index);
              const d = x0 === x1 ? `M${x0} ${y0}V${y1}` : `M${x0} ${y0}C${x0} ${y0 + 14} ${x1} ${y0 + 8} ${x1} ${y0 + 22}V${y1}`;
              return (
                <path
                  key={`l-${r.cp.id}`}
                  className="ackc-line"
                  d={d}
                  pathLength={1}
                  data-off={!r.onPath || undefined}
                  data-new={fresh(r.cp.id) || undefined}
                  data-branch={x0 !== x1 || undefined}
                />
              );
            })}
            {rows.map((r) => {
              const isHead = r.cp.id === headId;
              return (
                <g
                  key={`d-${r.cp.id}`}
                  className="ackc-dot"
                  data-off={!r.onPath || undefined}
                  data-head={isHead || undefined}
                  data-failed={r.cp.status === 'failed' || undefined}
                  data-new={fresh(r.cp.id) || undefined}
                >
                  <circle cx={laneX(r.lane)} cy={dotY(r.index)} r={isHead ? 4.5 : 3.5} />
                  {fresh(r.cp.id) && (
                    <g clipPath={`url(#${uid}-clip-${r.cp.id})`}>
                      <clipPath id={`${uid}-clip-${r.cp.id}`}><circle cx={laneX(r.lane)} cy={dotY(r.index)} r={isHead ? 4.5 : 3.5} /></clipPath>
                      <rect className="ackc-glint" x={laneX(r.lane) - 3} y={dotY(r.index) - 9} width={6} height={18} fill={`url(#${uid}-glint)`} />
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
          <ol ref={listRef} role="list" aria-label={task ? `${title} – ${task}` : title} className="relative">
            {rows.map((r) => {
              const { cp } = r;
              const isHead = cp.id === headId;
              const status = cp.status ?? 'done';
              const canRewind = !!onRewind && !isHead;
              const label = [
                cp.title,
                r.lane > 0 ? `attempt ${r.attempt}` : null,
                status !== 'done' ? status : null,
                isHead ? 'current' : !r.onPath ? 'left behind' : null,
              ].filter(Boolean).join(', ') + (canRewind ? ' – press Enter to rewind here' : '');
              return (
                <li
                  key={cp.id}
                  data-row=""
                  data-status={status}
                  data-off={!r.onPath || undefined}
                  data-new={fresh(cp.id) || undefined}
                  tabIndex={r.index === tabRow ? 0 : -1}
                  aria-label={label}
                  aria-current={isHead ? 'step' : undefined}
                  onFocus={() => setFocus(r.index)}
                  onKeyDown={(e) => onKey(e, r)}
                  data-rewind={canRewind || undefined}
                  className="ackc-row group/row relative flex h-[30px] items-center gap-2 pr-3.5 outline-none transition-[padding-left] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)]"
                  style={{ paddingLeft: gutter }}
                >
                  <span className="ackc-icon relative -mr-px grid size-[18px] shrink-0 place-items-center rounded-[5px] bg-[var(--ackc-card)] shadow-[var(--ackc-shadow)] [&>svg]:size-[11px]" aria-hidden="true">
                    {cp.icon}
                  </span>
                  <span className="ackc-name relative flex min-w-0 flex-1 items-center gap-2" aria-hidden="true">
                    <span className="ackc-title overflow-hidden text-[13px] leading-5 text-ellipsis whitespace-nowrap" data-running={status === 'running' || undefined} data-text={cp.title}>{cp.title}</span>
                    {status === 'failed' && (
                      <Badge variant="secondary" className="ackc-badge h-[18px] shrink-0 rounded-[5px] border-0 bg-[rgba(240,68,56,0.08)] px-1.5 py-0 text-[11px] leading-[18px] font-medium text-[rgb(196,50,10)] dark:bg-[rgba(255,107,95,0.14)] dark:text-[rgb(255,138,122)]">Failed</Badge>
                    )}
                    {r.startsLane && (
                      <Badge variant="secondary" className="ackc-badge h-[18px] shrink-0 rounded-[5px] border-0 bg-black/5 px-1.5 py-0 text-[11px] leading-[18px] font-medium text-[var(--ackc-sub)] dark:bg-white/7">Attempt {r.attempt}</Badge>
                    )}
                  </span>
                  <span className={cn('ackc-meta relative flex shrink-0 items-center gap-2.5 transition-opacity duration-150', canRewind && 'group-hover/row:opacity-0 group-focus-visible/row:opacity-0')} aria-hidden="true">
                    {status === 'stopped' && (
                      <span className="ackc-stopped text-[12px] leading-4 whitespace-nowrap text-[var(--ackc-faint)]">Stopped</span>
                    )}
                    <span className="ackc-files flex w-[58px] items-center gap-1 text-[12px] leading-4 whitespace-nowrap text-[var(--ackc-faint)]">
                      {cp.files !== undefined && cp.files > 0 && (
                        <>
                          <svg className="size-3 shrink-0 text-[var(--ackc-mute)]" viewBox="0 0 12 12" aria-hidden="true">
                            <path d="M1.4 3.2c0-.6.5-1.1 1.1-1.1h2.1l1.1 1.2h3.6c.6 0 1.1.5 1.1 1.1V6H1.4z" fill="currentColor" />
                            <path d="M1 5.7h10v3.6c0 .6-.5 1.1-1.1 1.1H2.1c-.6 0-1.1-.5-1.1-1.1z" fill="currentColor" opacity="0.45" />
                          </svg>
                          {cp.files} {cp.files === 1 ? 'file' : 'files'}
                        </>
                      )}
                    </span>
                    <span className="w-[30px] text-right text-[12px] leading-4 whitespace-nowrap tabular-nums text-[var(--ackc-mute)]">{cp.at !== undefined ? formatTime(cp.at) : ''}</span>
                  </span>
                  {canRewind && (
                    <Button
                      type="button"
                      tabIndex={-1}
                      size="xs"
                      variant="secondary"
                      onClick={() => onRewind!(cp)}
                      className="ackc-rewind absolute top-1/2 right-2 h-[22px] -translate-y-1/2 scale-[0.96] gap-[5px] rounded-[6px] bg-[var(--ackc-card)] pr-[9px] pl-[7px] has-[>svg]:pr-[9px] has-[>svg]:pl-[7px] text-[12px] leading-4 font-medium text-[var(--ackc-ink)] opacity-0 shadow-[var(--ackc-shadow)] transition-[opacity,transform] duration-150 group-hover/row:scale-100 group-hover/row:opacity-100 group-focus-visible/row:scale-100 group-focus-visible/row:opacity-100 hover:bg-[var(--ackc-card)] [&_svg]:size-3 [&_svg]:text-[var(--ackc-mute)]"
                    >
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                        <path d="M2.7 3.5A4 4 0 1 1 2 6.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                        <path d="M2.3 1.7v2.2h2.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      Rewind
                    </Button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </ScrollArea>
    </div>
  );
}
