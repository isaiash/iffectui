import {
  useEffect, useRef, useState,
  type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode,
} from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../../../components/ui/collapsible';
import './agent-trail.css';

export type TrailState = 'done' | 'running' | 'pending' | 'waiting' | 'failed' | 'declined';

export type TrailSubstep = {
  id?: string;
  title: string;
  /** done (default), running or pending. */
  state?: 'done' | 'running' | 'pending';
  /** A short fact on the right – a file, a diff, a count. Long ones keep their end. */
  detail?: string;
};

export type TrailStep = {
  id: string;
  title?: string;
  state: TrailState;
  /** How long a done step took: ms (formatted 12s, 1m 4s, 1h 2m, 3d 4h) or your own text. */
  duration?: number | string;
  /** What a running step is doing right now, one word – "Testing". */
  status?: string;
  /** When the running step started (Date.now()) – drives the live timer. */
  startedAt?: number;
  /** Needs approval before it runs: a dashed ring and "Approval" until it is reached. */
  gate?: boolean;
  /** The tool or system the step works in; its logo sits before the title. */
  tool?: { logo: ReactNode; name: string };
  substeps?: TrailSubstep[];
  /** What a waiting step asks you to approve. */
  ask?: string;
};

export type AgentTrailLabels = {
  title: string; running: string; approval: string; waiting: string; failed: string; declined: string;
  done: string; pending: string; empty: string; untitled: string; earlier: string; more: string; fewer: string;
  approve: string; decline: string;
};

const DEFAULT_LABELS: AgentTrailLabels = {
  title: 'Steps', running: 'Running', approval: 'Approval', waiting: 'Needs you', failed: 'Failed', declined: 'Declined',
  done: 'Done', pending: 'Up next', empty: 'No steps yet', untitled: 'Untitled step',
  earlier: 'earlier', more: 'more', fewer: 'Show fewer', approve: 'Approve', decline: 'Decline',
};

export type AgentTrailProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  steps: TrailStep[];
  /** The task – shown in a header with the done count. Leave out for no header. */
  title?: string;
  agent?: { name: string; logo?: ReactNode };
  /** Ids of the steps whose sub-steps show. Leave out and the running step opens by itself. */
  expanded?: string[];
  onExpandedChange?: (ids: string[]) => void;
  onApprove?: (step: TrailStep) => void;
  onDecline?: (step: TrailStep) => void;
  labels?: Partial<AgentTrailLabels>;
};

/* ---------- geometry (px) ---------- */
const SUB = 24; // sub-step row
const SUB_PAD = 2; // spacer above and below the sub-step list
const CURVE = 20; // length of the bend from the mark into the branch
const TAIL = 28; // length of the light's tail
const SLICES = 14;
const FOLD_AT = 6;
const FOLD_TO = 5;

export function formatDuration(ms: number) {
  if (!Number.isFinite(ms) || ms < 1000) return '<1s';
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}
const durText = (d: TrailStep['duration']) => (typeof d === 'number' ? formatDuration(d) : d);
const keepEnd = (s: string, max = 26) => (s.length > max ? `…${s.slice(-(max - 1))}` : s);

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/** Folds a long sub-step list to five rows around the running one. */
function foldSubs(subs: TrailSubstep[], showAll: boolean) {
  if (subs.length <= FOLD_AT || showAll) return { rows: subs.map((s, i) => ({ s, i })), before: 0, after: 0 };
  let at = subs.findIndex((s) => s.state === 'running');
  if (at < 0) at = subs.length - 1;
  let start = Math.max(0, at - 2);
  start = Math.min(start, subs.length - FOLD_TO);
  const rows = subs.slice(start, start + FOLD_TO).map((s, k) => ({ s, i: start + k }));
  return { rows, before: start, after: subs.length - start - FOLD_TO };
}

function Mark({ state, gate }: { state: TrailState; gate?: boolean }) {
  const kind = state === 'pending' && gate ? 'gate' : state;
  return (
    <span className="at-mark" data-state={kind} aria-hidden="true">
      {kind === 'done' && <svg viewBox="0 0 16 16"><path d="M5 8.3L7 10.2L11 6" pathLength={1} /></svg>}
      {kind === 'running' && (
        <svg viewBox="0 0 16 16"><circle className="at-track" cx="8" cy="8" r="6.25" /><circle className="at-arc" cx="8" cy="8" r="6.25" pathLength={40} /></svg>
      )}
      {kind === 'gate' && <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.25" /></svg>}
      {kind === 'waiting' && <svg viewBox="0 0 16 16"><path d="M6.4 5.6v4.8M9.6 5.6v4.8" /></svg>}
      {kind === 'failed' && <svg viewBox="0 0 16 16"><path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" /></svg>}
      {kind === 'declined' && <svg viewBox="0 0 16 16"><path d="M5.5 8h5" /></svg>}
    </span>
  );
}

const badge = 'h-5 rounded-[6px] border-0 px-[7px] py-0 text-[12px] leading-5 font-medium';

export function AgentTrail({
  steps, title, agent, expanded, onExpandedChange, onApprove, onDecline, labels: labelsIn, className, ...rest
}: AgentTrailProps) {
  const L = { ...DEFAULT_LABELS, ...labelsIn };
  const live = steps.some((s) => s.state === 'running' && typeof s.startedAt === 'number');
  const now = useNow(live);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [showAll, setShowAll] = useState<Record<string, boolean>>({});
  const [askOpen, setAskOpen] = useState<string | null>(null);
  const needsRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const approveRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const interactive = !!(onApprove || onDecline);

  const isOpen = (s: TrailStep) => {
    if (!s.substeps?.length) return false;
    if (expanded) return expanded.includes(s.id);
    return overrides[s.id] ?? s.state === 'running';
  };
  const setOpen = (s: TrailStep, open: boolean) => {
    if (expanded) {
      onExpandedChange?.(open ? [...expanded, s.id] : expanded.filter((id) => id !== s.id));
      return;
    }
    setOverrides((o) => ({ ...o, [s.id]: open }));
    onExpandedChange?.(steps.filter((x) => (x.id === s.id ? open : isOpen(x))).map((x) => x.id));
  };

  // Close the answer panel once its step is no longer waiting.
  useEffect(() => {
    if (askOpen && !steps.some((s) => s.id === askOpen && s.state === 'waiting')) setAskOpen(null);
  }, [steps, askOpen]);

  // Polite announcements when a step finishes, fails or waits.
  const prevStates = useRef<Record<string, TrailState> | null>(null);
  const [announce, setAnnounce] = useState('');
  useEffect(() => {
    const prev = prevStates.current;
    const next: Record<string, TrailState> = {};
    const said: string[] = [];
    for (const s of steps) {
      next[s.id] = s.state;
      if (prev && prev[s.id] !== s.state && ['done', 'failed', 'waiting', 'declined'].includes(s.state)) {
        const word = s.state === 'done' ? L.done : s.state === 'failed' ? L.failed : s.state === 'waiting' ? L.waiting : L.declined;
        said.push(`${s.title || L.untitled}: ${word.toLowerCase()}`);
      }
    }
    prevStates.current = next;
    if (said.length) setAnnounce(said.join('. '));
  }, [steps, L.done, L.failed, L.waiting, L.declined, L.untitled]);

  const doneCount = steps.filter((s) => s.state === 'done').length;
  const openFlags = steps.map((s) => isOpen(s));

  const stateWord = (s: TrailStep) => {
    switch (s.state) {
      case 'done': return `${L.done}${s.duration != null ? `, ${durText(s.duration)}` : ''}`;
      case 'running': return s.status || L.running;
      case 'pending': return s.gate ? L.approval : L.pending;
      case 'waiting': return L.waiting;
      case 'failed': return L.failed;
      case 'declined': return L.declined;
    }
  };

  const openAsk = (s: TrailStep) => {
    setAskOpen(s.id);
    requestAnimationFrame(() => approveRefs.current[s.id]?.focus());
  };
  const closeAsk = (s: TrailStep) => {
    setAskOpen(null);
    requestAnimationFrame(() => needsRefs.current[s.id]?.focus());
  };

  return (
    <div
      {...rest}
      className={cn(
        'aui-agent-trail w-full max-w-[360px] rounded-[12px] bg-[var(--at-card)] px-2 pt-1 pb-[10px] text-[13px] leading-5 shadow-[var(--at-shadow)]',
        className,
      )}
    >
      {title != null && (
        <div className="-mx-2 flex h-9 items-center gap-3 px-4">
          <span className="min-w-0 flex-1 truncate font-medium text-[var(--at-title)]" title={title}>{title}</span>
          {agent && (
            <span className="flex h-[22px] shrink-0 items-center gap-1.5 rounded-[5px] bg-[var(--at-chip)] pr-2 pl-[7px]">
              {agent.logo && <span className="grid size-3 place-items-center [&>svg]:size-3" aria-hidden="true">{agent.logo}</span>}
              <span className="truncate text-[12px] leading-4 text-[var(--at-sub)]">{agent.name}</span>
            </span>
          )}
          <span className="shrink-0 text-[12px] leading-4 text-[var(--at-mute)] tabular-nums" aria-label={`${doneCount} of ${steps.length} steps done`}>
            {doneCount}/{steps.length}
          </span>
        </div>
      )}

      {steps.length === 0 ? (
        <p className="px-2 py-[6px] text-[12px] leading-5 text-[var(--at-mute)]">{L.empty}</p>
      ) : (
        <ol aria-label={title ?? L.title} className="m-0 list-none p-0">
          {steps.map((s, idx) => {
            const subs = s.substeps ?? [];
            const open = openFlags[idx];
            const wire = open && subs.length > 0;
            const prevWire = idx > 0 && openFlags[idx - 1] && !!steps[idx - 1].substeps?.length;
            const last = idx === steps.length - 1;
            const name = s.title || L.untitled;
            const label = `${name}${s.tool ? ` (${s.tool.name})` : ''} – ${stateWord(s)}`;
            const fold = foldSubs(subs, !!showAll[s.id]);
            const foldRows = (fold.before ? 1 : 0) + (fold.after ? 1 : 0) + (subs.length > FOLD_AT && showAll[s.id] ? 1 : 0);
            const listH = (fold.rows.length + foldRows) * SUB + SUB_PAD * 2;
            const runIdx = fold.rows.findIndex((r) => r.s.state === 'running');
            const runRow = runIdx < 0 ? -1 : runIdx + (fold.before ? 1 : 0);
            const showSpark = wire && s.state === 'running' && runRow >= 0;
            const dotY = SUB_PAD + runRow * SUB + SUB / 2 + 8; // from the bottom of the mark (row y 24)
            const len = CURVE + (dotY - 14);
            const titleColor = s.state === 'running' || s.state === 'waiting'
              ? 'text-[var(--at-strong)]'
              : s.state === 'done' ? 'text-[var(--at-sub)]' : 'text-[var(--at-mute)]';
            const clock = s.state === 'running' && typeof s.startedAt === 'number' ? formatDuration(now - s.startedAt) : null;

            const rowInner = (
              <>
                <Mark state={s.state} gate={s.gate} />
                {s.tool && (
                  <span
                    className={cn(
                      'ml-[14px] grid size-5 shrink-0 place-items-center rounded-full bg-[var(--at-card)] text-[var(--at-title)] shadow-[var(--at-logo-shadow)] transition-opacity duration-300 [&>svg]:size-[11px] [&>svg]:fill-current',
                      s.state === 'pending' && 'opacity-55',
                    )}
                    aria-hidden="true"
                  >
                    {s.tool.logo}
                  </span>
                )}
                <span
                  className={cn('min-w-0 truncate text-left transition-colors duration-300', s.tool ? 'ml-1.5' : 'ml-3', titleColor,
                    s.state === 'declined' && 'text-[var(--at-mute)] line-through decoration-[var(--at-faint)]')}
                  title={name}
                >
                  {name}
                </span>
                {subs.length > 0 && (
                  <ChevronDown
                    className="at-chev ml-1 size-3 shrink-0 text-[var(--at-faint)] opacity-0 group-hover/row:opacity-100 group-focus-visible/row:opacity-100"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                )}
                <span key={`${s.state}-${s.gate ? 1 : 0}`} className="at-meta ml-auto flex max-w-[40%] shrink-0 justify-end pl-3">
                  {s.state === 'done' && s.duration != null && (
                    <span className="text-[12px] leading-4 text-[var(--at-faint)] tabular-nums">{durText(s.duration)}</span>
                  )}
                  {s.state === 'running' && (
                    <span className="flex items-center gap-1.5">
                      <span className="at-status truncate text-[12px] leading-4 font-medium">{s.status || L.running}</span>
                      {clock && <span className="text-[12px] leading-4 text-[var(--at-faint)] tabular-nums" dir="ltr">{clock}</span>}
                    </span>
                  )}
                  {s.state === 'pending' && s.gate && (
                    <Badge className={cn(badge, 'bg-[var(--at-gate-bg)] text-[var(--at-gate-ink)]')}>{L.approval}</Badge>
                  )}
                  {s.state === 'waiting' && (interactive && !subs.length ? (
                    <NeedsButton
                      ref={(el) => { needsRefs.current[s.id] = el; }}
                      label={L.waiting}
                      open={askOpen === s.id}
                      onToggle={() => (askOpen === s.id ? setAskOpen(null) : openAsk(s))}
                    />
                  ) : (
                    <Badge className={cn(badge, 'bg-[var(--at-gate-bg)] text-[var(--at-gate-ink)]')}>{L.waiting}</Badge>
                  ))}
                  {s.state === 'failed' && (
                    <Badge className={cn(badge, 'bg-[var(--at-red-bg)] text-[var(--at-red)]')}>{L.failed}</Badge>
                  )}
                  {s.state === 'declined' && (
                    <span className="text-[12px] leading-5 font-medium text-[var(--at-mute)]">{L.declined}</span>
                  )}
                </span>
              </>
            );

            const rowClass = 'at-row group/row relative flex h-8 w-full items-center rounded-[6px] px-2 text-[13px] leading-5';
            const rowData = {
              'data-in': prevWire ? 'wire' : idx > 0 && steps[idx - 1].state === 'done' ? 'done' : undefined,
              'data-out': wire ? 'wire' : s.state === 'done' ? 'done' : undefined,
              'data-first': idx === 0 ? '' : undefined,
              'data-last': last ? '' : undefined,
            };

            return (
              <li key={s.id} className="relative" aria-current={s.state === 'running' ? 'step' : undefined}>
                {subs.length > 0 ? (
                  <Collapsible open={open} onOpenChange={(o) => setOpen(s, o)}>
                    <CollapsibleTrigger asChild>
                      <button
                        type="button"
                        aria-label={label}
                        className={cn(rowClass, 'cursor-pointer border-0 bg-transparent text-inherit transition-colors duration-[140ms] hover:bg-[var(--at-hover)]')}
                        {...rowData}
                      >
                        {rowInner}
                      </button>
                    </CollapsibleTrigger>
                    <span className="at-wire" data-hidden={wire ? undefined : ''} style={{ height: listH + 16 }} aria-hidden="true">
                      <svg viewBox="0 0 28 14" style={{ top: 0 }}><path d="M9 0C9 8 21 6 21 14" /></svg>
                      <span className="at-spine" style={{ height: Math.max(0, listH + 16 - 28) }} />
                      {!last && <svg viewBox="0 0 28 14" style={{ top: listH + 2 }}><path d="M21 0C21 8 9 6 9 14" /></svg>}
                    </span>
                    {showSpark && (
                      <svg
                        className="at-spark"
                        viewBox={`0 0 28 ${dotY + 2}`}
                        style={{ height: dotY + 2, '--len': len, '--tail': TAIL } as CSSProperties}
                        aria-hidden="true"
                      >
                        {Array.from({ length: SLICES }, (_, n) => (
                          <path
                            key={`${runRow}-${n}`}
                            className="at-slice"
                            d={`M9 0C9 8 21 6 21 14L21 ${dotY}`}
                            style={{ '--k': TAIL - n * 2, opacity: (n + 1) / SLICES } as CSSProperties}
                          />
                        ))}
                      </svg>
                    )}
                    <CollapsibleContent forceMount className="at-subs" inert={!open}>
                      <ul className="at-sublist m-0 list-none p-0">
                        {fold.before > 0 && (
                          <FoldRow onClick={() => setShowAll((m) => ({ ...m, [s.id]: true }))}>+{fold.before} {L.earlier}</FoldRow>
                        )}
                        {fold.rows.map(({ s: sub, i }) => {
                          const st = sub.state ?? 'done';
                          return (
                            <li
                              key={sub.id ?? `${i}-${sub.title}`}
                              className="at-sub flex h-6 items-center gap-3 pr-2 pl-[26.5px]"
                              aria-current={st === 'running' ? 'step' : undefined}
                            >
                              <span className="at-dot mr-[2.5px]" data-state={st} data-ring={st === 'running' && showSpark ? '' : undefined} aria-hidden="true" />
                              <span
                                className={cn('min-w-0 truncate text-[12px] leading-4',
                                  st === 'running' ? 'text-[var(--at-sub)]' : st === 'pending' ? 'text-[var(--at-faint)]' : 'text-[var(--at-mute)]')}
                                title={sub.title}
                              >
                                {sub.title}
                              </span>
                              {sub.detail && (
                                <span className="ml-auto max-w-[40%] shrink-0 truncate text-[11px] leading-4 text-[var(--at-faint)] tabular-nums" title={sub.detail} dir="ltr">
                                  {keepEnd(sub.detail)}
                                </span>
                              )}
                            </li>
                          );
                        })}
                        {fold.after > 0 && (
                          <FoldRow onClick={() => setShowAll((m) => ({ ...m, [s.id]: true }))}>+{fold.after} {L.more}</FoldRow>
                        )}
                        {subs.length > FOLD_AT && showAll[s.id] && (
                          <FoldRow onClick={() => setShowAll((m) => ({ ...m, [s.id]: false }))}>{L.fewer}</FoldRow>
                        )}
                      </ul>
                    </CollapsibleContent>
                  </Collapsible>
                ) : (
                  <div role="group" aria-label={label} className={rowClass} {...rowData}>
                    {rowInner}
                  </div>
                )}
                {s.state === 'waiting' && interactive && !subs.length && (
                  <div className="at-ask" data-state={askOpen === s.id ? 'open' : 'closed'} inert={askOpen !== s.id}>
                    <div
                      className="at-ask-in pr-2 pl-10"
                      onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); closeAsk(s); } }}
                    >
                      {s.ask && <p className="m-0 text-[12px] leading-[17px] text-[var(--at-sub)]">{s.ask}</p>}
                      <div className="flex justify-end gap-1.5 py-2">
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-[26px] rounded-[7px] bg-[var(--at-card)] px-2.5 text-[12px] leading-5 font-medium text-[var(--at-strong)] shadow-[var(--at-btn-shadow)] transition-[box-shadow,opacity] duration-[140ms] ease-in-out hover:bg-[var(--at-card)] hover:text-[var(--at-strong)] hover:shadow-[var(--at-btn-shadow-hover)] focus-visible:ring-0 dark:hover:bg-[var(--at-card)]"
                          onClick={() => { setAskOpen(null); onDecline?.(s); }}
                        >
                          {L.decline}
                        </Button>
                        <Button
                          ref={(el) => { approveRefs.current[s.id] = el; }}
                          type="button"
                          className="h-[26px] rounded-[7px] bg-[var(--at-strong)] px-2.5 text-[12px] leading-5 font-medium text-[var(--at-card)] transition-[box-shadow,opacity] duration-[140ms] ease-in-out hover:bg-[var(--at-strong)] hover:opacity-[0.86] focus-visible:ring-0"
                          onClick={() => { setAskOpen(null); onApprove?.(s); }}
                        >
                          {L.approve}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <span role="status" aria-live="polite" className="sr-only">{announce}</span>
    </div>
  );
}

function FoldRow({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <li className="at-sub flex h-6 items-center pr-2 pl-[42px]">
      <button
        type="button"
        className="cursor-pointer rounded-[4px] border-0 bg-transparent p-0 text-[12px] leading-4 text-[var(--at-faint)] hover:text-[var(--at-mute)]"
        onClick={onClick}
      >
        {children}
      </button>
    </li>
  );
}

type NeedsProps = { label: string; open: boolean; onToggle: () => void; ref?: (el: HTMLButtonElement | null) => void };
function NeedsButton({ ref, label, open, onToggle }: NeedsProps) {
  return (
    <Badge asChild className={cn(badge, 'at-needs cursor-pointer gap-1 bg-[var(--at-gate-bg)] text-[var(--at-gate-ink)] [&>svg]:size-2.5')}>
        <button ref={ref} type="button" aria-expanded={open} onClick={onToggle}>
          {label}
          <ChevronDown strokeWidth={2.2} aria-hidden="true" />
        </button>
      </Badge>
  );
}

export default AgentTrail;
