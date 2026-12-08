import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { cn } from '../../../lib/utils';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Collapsible, CollapsibleContent } from '../../../components/ui/collapsible';
import { Popover, PopoverAnchor, PopoverContent } from '../../../components/ui/popover';
import './agent-handoff.css';

/* ------------------------------------------------------------------ types */

export type HandoffAgent = {
  id: string;
  name: string;
  model?: string;
  avatar?: ReactNode;
  /** What the agent is for – two lines on its card. */
  description?: string;
  /** What it has spent so far; shimmers while it works. */
  cost?: number;
};
export type HandoffItemKind = 'file' | 'source' | 'fact' | 'decision' | 'note';
export type HandoffItem = {
  id: string;
  label: string;
  kind?: HandoffItemKind;
  /** Didn't make it to the next agent – struck through, opens to say why. */
  lost?: boolean;
  why?: string;
};
export type Handoff = {
  id: string;
  /** Agent ids – the card lands in the column between them. */
  from: string;
  to: string;
  /** Task title – matched against tasks for the logo and where the task is now. */
  task: string;
  items: HandoffItem[];
};
export type HandoffTaskStatus = 'todo' | 'working' | 'done' | 'warning';
export type HandoffTask = {
  id: string;
  title: string;
  logo?: ReactNode;
  status: HandoffTaskStatus;
  /** Agent id working on it; a working task without an agent is on its way to the next one. */
  agent?: string;
  /** Shown beside the task while it runs, or as the outcome once it is done / has a warning. */
  note?: string;
};

export type AgentHandoffProps = {
  agents: HandoffAgent[];
  handoffs: Handoff[];
  tasks?: HandoffTask[];
  /** A handoff card was dropped on (or given to) an agent to the right of its column. */
  onAssign?: (task: HandoffTask, agent: HandoffAgent) => void;
  /** Adds "Add back" to a lost item's reason. */
  onRestore?: (handoff: Handoff, item: HandoffItem) => void;
  formatCost?: (amount: number) => string;
  className?: string;
};

/* ------------------------------------------------------------------ layout constants (measured) */

const PAD_TOP = 8;
const AGENT_H = 144;
const GAP = 72;
const COL_H = 228;
const LIGHT_AT = 900; // the card drops in when the light reaches the column
const LIGHT_OUT = 850; // …and the light runs on to the next agent
const STREAK = 1000;
const MOUNT_LEAD = 170; // on first render the light is already under way, as on the reference

const defaultCost = (n: number) => `$${n.toFixed(2)}`;

/* ------------------------------------------------------------------ glyphs */

const Spinner = ({ size = 12, className }: { size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true" className={cn('ah-spin shrink-0', className)}>
    <circle cx="6" cy="6" r="4.25" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
    <path d="M6 1.75A4.25 4.25 0 0 1 10.25 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

function StateGlyph({ status }: { status: 'moving' | 'with' | 'todo' | 'done' | 'warning' }) {
  if (status === 'moving' || status === 'with') return <Spinner size={11} className="text-[var(--ah-spin)] [&_*]:[stroke-width:1.6]" />;
  if (status === 'done') return <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true" className="text-[var(--ah-ok)]"><circle cx="6" cy="6" r="3.1" fill="currentColor" /></svg>;
  if (status === 'warning') return <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true" className="text-[var(--ah-warn)]"><path d="M6 1.7 10.9 10.2H1.1Z" fill="currentColor" strokeLinejoin="round" /></svg>;
  return <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true" className="text-[var(--ah-faint)]"><circle cx="6" cy="6" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg>;
}

const KIND: Record<HandoffItemKind | 'lost', ReactNode> = {
  file: <><path d="M3 1.6h4.1l2.4 2.5v6.3H3Z" /><path d="M7 1.6v2.6h2.5" /></>,
  source: <><path d="M5.3 6.7 6.7 5.3" /><path d="M4.7 8.4 4 9.1a1.7 1.7 0 0 1-2.4-2.4l1.4-1.4a1.7 1.7 0 0 1 2.4 0" /><path d="M7.3 3.6 8 2.9a1.7 1.7 0 0 1 2.4 2.4L9 6.7a1.7 1.7 0 0 1-2.4 0" /></>,
  fact: <path d="M2.5 10V7M5 10V3.4M7.5 10V5.4M10 10V2.4" />,
  decision: <path d="m2.9 6.3 2 2 4.3-4.5" />,
  note: <path d="M2.4 3.1h7.2M2.4 6h7.2M2.4 8.9h4.4" />,
  lost: <><circle cx="6" cy="6" r="4" /><path d="m3.2 8.8 5.6-5.6" /></>,
};
const KindIcon = ({ kind }: { kind: HandoffItemKind | 'lost' }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{KIND[kind]}</svg>
);

const Arrow = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-[var(--ah-faint)]">
    <path d="M2 6h7.4M7 3.6 9.4 6 7 8.4" />
  </svg>
);

const tile = 'grid shrink-0 place-items-center text-[var(--ah-ink)] bg-[var(--ah-card)] shadow-[var(--ah-tile-shadow)]';
const Face = ({ agent, size = 26 }: { agent?: HandoffAgent; size?: 26 | 16 }) => (
  <span className={cn(tile, size === 26 ? 'size-[26px] rounded-[7px] [&_svg]:size-3.5' : 'size-4 rounded-[4px] [&_svg]:size-2.5')} aria-hidden="true">
    {agent?.avatar ?? <span className="text-[9px] leading-none font-semibold text-[var(--ah-sub)]">{agent?.name[0]}</span>}
  </span>
);
const Logo = ({ task }: { task?: HandoffTask }) => (
  <span className={cn(tile, 'size-4 rounded-[4px] [&_svg]:size-2.5')} aria-hidden="true">{task?.logo}</span>
);

/* ------------------------------------------------------------------ swap: old content leaves upwards, new content rises in */

type Layer = { k: string; node: ReactNode; st: 'still' | 'in' | 'out' };
function Swap({ k, children, className, layerClassName }: { k: string; children: ReactNode; className?: string; layerClassName?: string }) {
  const [layers, setLayers] = useState<Layer[]>(() => [{ k, node: children, st: 'still' }]);
  const last = useRef<ReactNode>(children);
  const top = layers[layers.length - 1];
  if (top.k === k) last.current = children;
  useLayoutEffect(() => {
    setLayers((ls) => {
      const cur = ls[ls.length - 1];
      if (cur.k === k) return ls;
      return [...ls.filter((l) => l.st !== 'out' && l.k !== k).map((l) => ({ ...l, node: l === cur ? last.current : l.node, st: 'out' as const })), { k, node: null, st: 'in' }];
    });
  }, [k]);
  const outs = layers.some((l) => l.st === 'out');
  useEffect(() => {
    if (!outs) return;
    const t = window.setTimeout(() => setLayers((ls) => ls.filter((l) => l.st !== 'out')), 380);
    return () => clearTimeout(t);
  }, [outs, layers.length]);
  return (
    <span className={cn('ah-swap grid min-w-0 items-center overflow-hidden', className)}>
      {layers.map((l, i) => (
        <span key={l.k} aria-hidden={l.st === 'out' || undefined} className={cn(layerClassName, l.st === 'in' && 'ah-swap-in', l.st === 'out' && 'ah-swap-out')}>
          {i === layers.length - 1 && l.k === k ? children : l.node}
        </span>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ agent card */

type AgentView = { agent: HandoffAgent; index: number; working?: HandoffTask; next?: HandoffTask; more: number };

function AgentCard({ view, compact, formatCost, target, passed, picked, open, onOpenChange, onChoose, registerRef }: {
  view: AgentView; compact: boolean; formatCost: (n: number) => string;
  target: 'none' | 'eligible' | 'over'; passed: boolean; picked: boolean;
  open: boolean; onOpenChange: (o: boolean) => void; onChoose: () => void;
  registerRef: (el: HTMLDivElement | null) => void;
}) {
  const { agent, working, next, more, index } = view;
  const shown = working ?? next;
  const status = working ? 'working' : 'idle';
  const label = shown ? `${agent.name} – ${shown.title}` : agent.name;
  const activate = () => { if (picked) { if (target !== 'none') onChoose(); return; } if (shown) onOpenChange(!open); };
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
    if (e.key === 'Escape' && open) onOpenChange(false);
  };
  const nowKey = working ? `w:${working.id}` : next ? `n:${next.id}:${more}` : 'idle';
  return (
    <Popover open={open && !!shown} onOpenChange={onOpenChange}>
      <PopoverAnchor asChild>
        <div
          ref={registerRef}
          data-ah-agent={index}
          data-status={status}
          data-target={target !== 'none' ? target : undefined}
          role="button"
          tabIndex={picked && target === 'none' ? -1 : 0}
          aria-label={label}
          aria-expanded={open && !!shown}
          onClick={activate}
          onKeyDown={onKey}
          style={{ gridColumn: `${index * 2 + 1} / span 2` }}
          className={cn(
            'relative mx-2 grid h-[144px] cursor-pointer grid-rows-[30px_36px_32px] gap-2.5 rounded-[14px] bg-[var(--ah-card)] px-3.5 pt-3.5 pb-3 text-left outline-none shadow-[var(--ah-agent-shadow)]',
            'transition-[box-shadow,transform,opacity] duration-200 [transition-timing-function:ease,var(--ah-ease),ease]',
            target !== 'none' && '-translate-y-0.5 shadow-[0_0_0_2px_var(--ah-target),0_12px_24px_-10px_rgba(0,96,226,0.35)]',
            target === 'over' && '-translate-y-1',
            passed && 'scale-[0.98] opacity-50',
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Face agent={agent} />
            <span className="grid min-w-0 flex-1">
              <span className="truncate text-[13px] leading-4 font-medium text-[var(--ah-ink)]" title={agent.name}>{agent.name}</span>
              {agent.model && <span className="truncate text-[11px] leading-[14px] text-[var(--ah-mute)]">{agent.model}</span>}
            </span>
            {agent.cost !== undefined && (
              <span className={cn('shrink-0 text-[11px] leading-[14px] tabular-nums text-[var(--ah-mute)]', working && 'ah-shine ah-shine-cost')}>{formatCost(agent.cost)}</span>
            )}
            <Badge
              data-status={status}
              aria-label={status === 'working' ? 'Working' : 'Idle'}
              className={cn(
                'h-[18px] gap-1 rounded-[4px] border-0 px-1.5 py-0 text-[11px] leading-5 font-medium transition-[background-color,color] duration-300',
                working ? 'bg-[var(--ah-run-bg)] text-[var(--ah-run-ink)]' : 'bg-[var(--ah-chip)] text-[var(--ah-mute)]',
              )}
            >
              {working && <Spinner size={10} className="!size-2.5" />}
              {!compact && <Swap k={status} layerClassName="block">{working ? 'Working' : 'Idle'}</Swap>}
            </Badge>
          </span>
          <span className="line-clamp-2 text-[12.5px] leading-[18px] text-[var(--ah-sub)]">{agent.description}</span>
          <span className="grid h-8 items-center overflow-hidden rounded-[8px] bg-[var(--ah-well)] px-[9px]">
            <Swap k={nowKey} layerClassName="flex min-w-0 items-center gap-1.5 text-[12px] leading-5">
              {working ? (
                <>
                  <Logo task={working} />
                  <span className="min-w-0 truncate font-medium text-[var(--ah-ink-2)]">{working.title}</span>
                  {working.note && <span className="ah-shine ah-shine-note min-w-0 truncate">{working.note}</span>}
                </>
              ) : next ? (
                <>
                  <span className="shrink-0 text-[var(--ah-faint)]">Up next</span>
                  <Logo task={next} />
                  <span className="min-w-0 truncate font-medium text-[var(--ah-ink-2)]">{next.title}</span>
                  {more > 0 && <span className="shrink-0 text-[var(--ah-sub)]">+{more}</span>}
                </>
              ) : (
                <span className="truncate text-[var(--ah-faint)]">Ready for a task</span>
              )}
            </Swap>
          </span>
        </div>
      </PopoverAnchor>
      {shown && (
        <PopoverContent align="start" sideOffset={8} className="aui-agent-handoff w-64 rounded-[12px] border-0 bg-[var(--ah-card)] p-3 text-[12px] leading-[17px] text-[var(--ah-sub)] shadow-aui-pop" onOpenAutoFocus={(e) => e.preventDefault()}>
          <span className="flex items-center gap-1.5"><Logo task={shown} /><span className="truncate text-[13px] font-medium text-[var(--ah-ink)]">{shown.title}</span></span>
          <span className="mt-1.5 block">{working ? `${agent.name} is on it${working.note ? ` – ${working.note.toLowerCase()}` : ''}.` : `Waiting for ${agent.name}${more ? `, with ${more} more after it` : ''}.`}</span>
        </PopoverContent>
      )}
    </Popover>
  );
}

/* ------------------------------------------------------------------ handoff card */

type CardState = { kind: 'moving' | 'with' | 'todo' | 'done' | 'warning'; word: string };
function cardState(task: HandoffTask | undefined, agents: HandoffAgent[]): CardState {
  if (!task) return { kind: 'todo', word: 'Waiting' };
  if (task.status === 'working') {
    const a = agents.find((x) => x.id === task.agent);
    return a ? { kind: 'with', word: `With ${a.name}` } : { kind: 'moving', word: 'Handing on' };
  }
  if (task.status === 'done') return { kind: 'done', word: task.note ?? 'Done' };
  if (task.status === 'warning') return { kind: 'warning', word: task.note ?? 'Needs a look' };
  return { kind: 'todo', word: 'Waiting' };
}

function HandoffCard({ handoff, task, state, open, onToggle, picked, dragging, canMove, onPick, onDragStart, onRestore, liRef }: {
  handoff: Handoff; task?: HandoffTask; state: CardState; open: boolean; onToggle: () => void;
  picked: boolean; dragging: boolean; canMove: boolean; onPick: () => void;
  onDragStart: (e: ReactPointerEvent<HTMLButtonElement>, li: HTMLLIElement) => void;
  onRestore?: (handoff: Handoff, item: HandoffItem) => void;
  liRef: (el: HTMLLIElement | null) => void;
}) {
  const [why, setWhy] = useState<string | null>(null);
  const li = useRef<HTMLLIElement | null>(null);
  const id = useId();
  const kept = handoff.items.filter((i) => !i.lost).map((i) => i.label).join(', ');
  useEffect(() => { if (!open) setWhy(null); }, [open]);
  return (
    <li
      ref={(el) => { li.current = el; liRef(el); }}
      data-status={task?.status}
      data-open={open || undefined}
      className={cn(
        'ah-drop rounded-[10px] bg-[var(--ah-card)] shadow-[var(--ah-card-shadow)] transition-shadow duration-200 hover:shadow-[var(--ah-card-shadow-hover)]',
        (open || picked) && 'shadow-[var(--ah-card-shadow-hover)]',
        picked && 'ring-2 ring-[var(--ah-target)]',
        dragging && 'opacity-40',
      )}
    >
      <Collapsible open={open} onOpenChange={onToggle}>
        <button
          type="button"
          aria-expanded={open}
          aria-pressed={picked}
          aria-controls={`${id}-items`}
          data-movable={canMove ? '' : undefined}
          onClick={onToggle}
          onDoubleClick={canMove ? onPick : undefined}
          onPointerDown={(e) => { if (canMove && li.current) onDragStart(e, li.current); }}
          className={cn('grid w-full gap-[3px] rounded-[10px] py-[9px] pr-3 pl-2.5 text-left outline-none select-none', canMove && 'cursor-grab active:cursor-grabbing')}
        >
          <span className="flex h-[18px] min-w-0 items-center gap-2">
            <span className="grid w-3.5 shrink-0 place-items-center text-[var(--ah-ink)] [&_svg]:size-3" aria-hidden="true">{task?.logo}</span>
            <span dir="auto" title={handoff.task} className="min-w-0 truncate text-[13px] leading-[18px] font-medium text-[var(--ah-title)]">{handoff.task}</span>
          </span>
          <span dir="auto" title={kept} className="truncate pl-[22px] text-[12px] leading-[17px] text-[var(--ah-desc)]">{kept || 'Nothing went along'}</span>
          <span className="mt-[3px] flex h-5 items-center pl-[22px]">
            <Swap k={state.word} layerClassName="flex min-w-0 items-center gap-1.5">
              <span className="grid size-[11px] shrink-0 place-items-center" data-status={state.kind}><StateGlyph status={state.kind} /></span>
              <span dir="auto" className="truncate text-[12px] leading-5 text-[var(--ah-desc)]">{state.word}</span>
            </Swap>
          </span>
        </button>
        <CollapsibleContent forceMount className="ah-fold" data-state={open ? 'open' : 'closed'}>
          <div className="min-h-0 overflow-hidden" inert={!open || undefined}>
            <ul id={`${id}-items`} aria-label={`What went along with ${handoff.task}`} className="mx-2.5 mb-2.5 grid gap-1 border-t-[0.5px] border-[var(--ah-card-ring)] pt-2">
              {handoff.items.map((item, i) => {
                const lostOpen = why === item.id;
                return (
                  <li key={item.id} className="ah-row grid gap-1" style={{ '--i': i } as CSSProperties}>
                    <button
                      type="button"
                      data-lost={item.lost ? '' : undefined}
                      aria-expanded={item.lost ? lostOpen : undefined}
                      aria-controls={item.lost ? `${id}-${item.id}` : undefined}
                      onClick={item.lost ? () => setWhy(lostOpen ? null : item.id) : undefined}
                      className={cn(
                        'flex h-6 min-w-0 items-center gap-1.5 rounded-[6px] px-2 text-left text-[12px] leading-5 font-medium outline-none',
                        item.lost
                          ? 'cursor-pointer bg-[var(--ah-lost-bg)] text-[var(--ah-sub)] shadow-[inset_0_0_0_0.5px_var(--ah-lost-ring)]'
                          : 'cursor-default bg-[var(--ah-chip)] text-[var(--ah-ink-2)]',
                      )}
                    >
                      <span className={cn('grid size-3 shrink-0 place-items-center', item.lost ? 'text-[var(--ah-lost)]' : 'text-[var(--ah-mute)]')}>
                        <KindIcon kind={item.lost ? 'lost' : item.kind ?? 'note'} />
                      </span>
                      <span dir="auto" title={item.label} className={cn('min-w-0 truncate', item.lost && 'line-through decoration-[var(--ah-mute)]')}>{item.label}</span>
                    </button>
                    {item.lost && lostOpen && (
                      <span id={`${id}-${item.id}`} className="ah-why grid gap-2 rounded-[8px] bg-[var(--ah-why-bg)] px-2.5 py-[9px] text-[12px] leading-[17px] text-[var(--ah-why-ink)]">
                        <span>{item.why ?? 'It did not make it into the handoff.'}</span>
                        {onRestore && (
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => { onRestore(handoff, item); setWhy(null); }}
                            className="h-6 w-fit rounded-[6px] bg-[var(--ah-why-btn)] px-[9px] text-[12px] leading-[17px] font-medium text-[var(--ah-why-ink)] hover:bg-[var(--ah-why-btn)] hover:text-[var(--ah-why-ink)] hover:brightness-110"
                          >
                            Add back
                          </Button>
                        )}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

/* ------------------------------------------------------------------ column of handoffs between two agents */

function Column({ index, from, to, list, tasks, agents, open, setOpen, picked, setPicked, drag, canMove, onDragStart, onRestore, stacked }: {
  index: number; from: HandoffAgent; to: HandoffAgent; list: Handoff[]; tasks: HandoffTask[]; agents: HandoffAgent[];
  open: string | null; setOpen: (id: string | null) => void; picked: string | null; setPicked: (id: string | null) => void;
  drag: string | null; canMove: boolean; onDragStart: (h: Handoff, e: ReactPointerEvent<HTMLButtonElement>, li: HTMLLIElement) => void;
  onRestore?: (handoff: Handoff, item: HandoffItem) => void; stacked: boolean;
}) {
  const els = useRef(new Map<string, HTMLLIElement>());
  const tops = useRef(new Map<string, number>());
  // FLIP: cards already in the column glide down when a new one drops in on top
  useLayoutEffect(() => {
    const next = new Map<string, number>();
    els.current.forEach((el, id) => {
      const top = el.offsetTop;
      next.set(id, top);
      const before = tops.current.get(id);
      if (before !== undefined && before !== top && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.32, 0.72, 0.24, 1)' });
      }
    });
    tops.current = next;
  }, [list.map((h) => h.id).join('|')]);
  const label = `Handed from ${from.name} to ${to.name}`;
  return (
    <section
      aria-label={label}
      style={stacked ? undefined : { gridColumn: `${index * 2 + 2} / span 2`, gridRow: 2 }}
      className={cn('ah-col overflow-hidden rounded-[14px] bg-[var(--ah-well)] p-1', stacked ? 'mx-0 h-[228px]' : 'mx-2 h-[228px]')}
    >
      <span className="flex h-[30px] items-center justify-between gap-2 pr-1.5 pl-2">
        <span className="flex min-w-0 items-center gap-[5px] text-[11.5px] leading-5 font-medium text-[var(--ah-mute)]">
          <Face agent={from} size={16} />
          <span className="truncate">{from.name}</span>
          <span className="grid size-3 shrink-0 place-items-center"><Arrow /></span>
          <Face agent={to} size={16} />
          <span className="truncate">{to.name}</span>
        </span>
        <span aria-label={`${list.length} handoffs`} className="grid h-[18px] min-w-5 place-items-center rounded-[6px] bg-[var(--ah-count-bg)] px-[5px] text-[11px] leading-5 font-medium tabular-nums text-[var(--ah-sub)]">{list.length}</span>
      </span>
      <ul aria-label={label} className="grid gap-1">
        {list.map((h) => {
          const task = tasks.find((t) => t.title === h.task);
          return (
            <HandoffCard
              key={h.id}
              handoff={h}
              task={task}
              state={cardState(task, agents)}
              open={open === h.id}
              onToggle={() => setOpen(open === h.id ? null : h.id)}
              picked={picked === h.id}
              dragging={drag === h.id}
              canMove={canMove && !!task}
              onPick={() => setPicked(picked === h.id ? null : h.id)}
              onDragStart={(e, li) => onDragStart(h, e, li)}
              onRestore={onRestore}
              liRef={(el) => { if (el) els.current.set(h.id, el); else els.current.delete(h.id); }}
            />
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ relay lines and light */

type Pulse = { key: number; group: number; lead?: number };
const STREAK_STEPS = Array.from({ length: 16 }, (_, i) => ({ shift: i * 3, o: [0.06, 0.13, 0.27, 0.4, 0.53, 0.67, 0.8, 0.93][i < 8 ? i : 15 - i] }));

function Lines({ width, groups, pulses, passed }: { width: number; groups: number; pulses: Pulse[]; passed: Set<number> }) {
  const n = groups + 1;
  const cw = width / (2 * n);
  const y0 = PAD_TOP + AGENT_H, y1 = y0 + GAP, ym = y0 + GAP / 2;
  const geo = Array.from({ length: groups }, (_, j) => {
    const ax = cw * (2 * j + 1), bx = cw * (2 * j + 3);
    const cc = cw * (2 * j + 2);
    const ein = cc - 14, eout = cc + 14;
    const din = `M${ax} ${y0}V${ym - 10}Q${ax} ${ym} ${ax + 10} ${ym}H${ein - 10}Q${ein} ${ym} ${ein} ${ym + 10}V${y1}`;
    const dout = `M${eout} ${y1}V${ym + 10}Q${eout} ${ym} ${eout + 10} ${ym}H${bx - 10}Q${bx} ${ym} ${bx} ${ym - 10}V${y0}`;
    const len = Math.ceil(((GAP - 20) + Math.abs(ein - ax) - 20 + Math.PI * 10) / 16) * 16;
    return { din, dout, len, dots: [[ax, y0], [ein, y1], [eout, y1], [bx, y0]] as const };
  });
  return (
    <>
      <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
        {geo.map((g, j) => (
          <g key={j}>
            <path className="ah-line" d={g.din} data-off={passed.has(j) || undefined} />
            <path className="ah-line" d={g.dout} data-off={passed.has(j) || undefined} />
            <g className="ah-light">
              {pulses.filter((p) => p.group === j).map((p) => (
                [g.din, g.dout].map((d, side) => STREAK_STEPS.map((s, i) => (
                  <path key={`${p.key}-${side}-${i}`} className="ah-streak" d={d} style={{ '--len': `${g.len}px`, '--shift': `${s.shift}px`, '--o': s.o, animationDelay: `${(side ? LIGHT_OUT : 0) - (p.lead ?? 0)}ms` } as CSSProperties} />
                )))
              ))}
            </g>
          </g>
        ))}
      </svg>
      <svg className="pointer-events-none absolute inset-0 z-[2] size-full overflow-visible" aria-hidden="true">
        {geo.flatMap((g, j) => g.dots.map(([x, y], i) => <circle key={`${j}-${i}`} className="ah-dot" cx={x} cy={y} r={3.25} />))}
      </svg>
    </>
  );
}

/* ------------------------------------------------------------------ root */

type Drag = { id: string; minIndex: number; x0: number; y0: number; dx: number; dy: number; rect: { x: number; y: number; w: number; h: number }; html: string; started: boolean; over: number | null };

export function AgentHandoff({ agents, handoffs, tasks = [], onAssign, onRestore, formatCost = defaultCost, className }: AgentHandoffProps) {
  const root = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(804);
  const [open, setOpen] = useState<string | null>(null);
  const [agentOpen, setAgentOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [pulses, setPulses] = useState<Pulse[]>([]);
  const [shownIds, setShownIds] = useState<Set<string>>(() => new Set(handoffs.map((h) => h.id)));
  const known = useRef<Set<string> | null>(null);
  const pulseKey = useRef(0);
  const timers = useRef<number[]>([]);
  const agentEls = useRef(new Map<number, HTMLDivElement>());

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const idx = useMemo(() => new Map(agents.map((a, i) => [a.id, i])), [agents]);
  const groups = Math.max(0, agents.length - 1);

  const pulse = useCallback((group: number, lead = 0) => {
    const key = ++pulseKey.current;
    setPulses((p) => [...p, { key, group, lead }]);
    timers.current.push(window.setTimeout(() => setPulses((p) => p.filter((x) => x.key !== key)), STREAK + LIGHT_OUT + 100));
  }, []);

  // a new handoff sends light down its line; the card drops in when the light arrives
  useLayoutEffect(() => {
    const ids = handoffs.map((h) => h.id);
    if (!known.current) {
      known.current = new Set(ids);
      for (let g = 0; g < groups; g++) pulse(g, MOUNT_LEAD);
      return;
    }
    const seen = known.current;
    const fresh = handoffs.filter((h) => !seen.has(h.id));
    fresh.forEach((h) => {
      seen.add(h.id);
      const g = idx.get(h.from);
      if (g !== undefined && g < groups) pulse(g);
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const show = () => setShownIds((s) => new Set(s).add(h.id));
      if (reduce) show(); else timers.current.push(window.setTimeout(show, LIGHT_AT));
    });
    const live = new Set(ids);
    seen.forEach((id) => { if (!live.has(id)) seen.delete(id); });
  }, [handoffs, groups, idx, pulse]);

  const views: AgentView[] = useMemo(() => agents.map((agent, index) => {
    const working = tasks.find((t) => t.status === 'working' && t.agent === agent.id);
    const todo = index === 0 ? tasks.filter((t) => t.status === 'todo') : [];
    return { agent, index, working, next: working ? undefined : todo[0], more: Math.max(0, todo.length - 1) };
  }), [agents, tasks]);

  const columns = useMemo(() => Array.from({ length: groups }, (_, j) => ({
    j,
    from: agents[j],
    to: agents[j + 1],
    list: handoffs.filter((h) => h.from === agents[j].id && h.to === agents[j + 1].id && shownIds.has(h.id)).reverse(),
  })), [agents, handoffs, groups, shownIds]);

  // which handoff is being moved, and which agents may take it
  const moving = drag?.started ? drag.id : picked;
  const movingHandoff = moving ? handoffs.find((h) => h.id === moving) : undefined;
  const minIndex = movingHandoff ? idx.get(movingHandoff.to) ?? Infinity : Infinity;
  const passed = useMemo(() => {
    const s = new Set<number>();
    if (movingHandoff) for (let g = 0; g < Math.min(groups, idx.get(movingHandoff.from) ?? 0); g++) s.add(g);
    return s;
  }, [movingHandoff, groups, idx]);

  const assign = useCallback((handoffId: string, agentIndex: number) => {
    const h = handoffs.find((x) => x.id === handoffId);
    const task = h && tasks.find((t) => t.title === h.task);
    const agent = agents[agentIndex];
    setPicked(null);
    if (task && agent && agentIndex >= (idx.get(h!.to) ?? Infinity)) onAssign?.(task, agent);
  }, [handoffs, tasks, agents, idx, onAssign]);

  // Esc drops a picked-up card
  useEffect(() => {
    if (!picked) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPicked(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picked]);

  const startDrag = useCallback((h: Handoff, e: ReactPointerEvent<HTMLButtonElement>, li: HTMLLIElement) => {
    if (e.button !== 0 || !root.current) return;
    const r = root.current.getBoundingClientRect();
    const b = li.getBoundingClientRect();
    const d: Drag = { id: h.id, minIndex: idx.get(h.to) ?? Infinity, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, rect: { x: b.left - r.left, y: b.top - r.top, w: b.width, h: Math.min(b.height, 82) }, html: li.querySelector('button')?.outerHTML ?? '', started: false, over: null };
    let cur = d;
    const hit = (x: number, y: number) => {
      for (const [i, el] of agentEls.current) { const a = el.getBoundingClientRect(); if (x >= a.left && x <= a.right && y >= a.top && y <= a.bottom) return i; }
      return null;
    };
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - d.x0, dy = ev.clientY - d.y0;
      if (!cur.started && Math.hypot(dx, dy) < 5) return;
      const over = hit(ev.clientX, ev.clientY);
      cur = { ...cur, dx, dy, started: true, over: over !== null && over >= cur.minIndex ? over : null };
      setDrag(cur);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (cur.started) {
        if (cur.over !== null) assign(cur.id, cur.over);
        // swallow the click that follows a drag
        const stop = (ev: MouseEvent) => { ev.stopPropagation(); ev.preventDefault(); };
        window.addEventListener('click', stop, { capture: true, once: true });
        window.setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
      }
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    setDrag(d);
  }, [idx, assign]);

  const stacked = width < 620;
  const compact = width < 760;
  const canMove = !!onAssign;

  const agentCard = (v: AgentView) => (
    <AgentCard
      key={v.agent.id}
      view={v}
      compact={compact}
      formatCost={formatCost}
      target={moving && v.index >= minIndex ? (drag?.over === v.index ? 'over' : 'eligible') : 'none'}
      passed={!!moving && v.index < minIndex}
      picked={!!picked}
      open={agentOpen === v.agent.id}
      onOpenChange={(o) => setAgentOpen(o ? v.agent.id : null)}
      onChoose={() => picked && assign(picked, v.index)}
      registerRef={(el) => { if (el) agentEls.current.set(v.index, el); else agentEls.current.delete(v.index); }}
    />
  );
  const column = (c: (typeof columns)[number]) => (
    <Column
      key={`col-${c.j}`}
      index={c.j}
      from={c.from}
      to={c.to}
      list={c.list}
      tasks={tasks}
      agents={agents}
      open={open}
      setOpen={setOpen}
      picked={picked}
      setPicked={setPicked}
      drag={drag?.started ? drag.id : null}
      canMove={canMove}
      onDragStart={startDrag}
      onRestore={onRestore}
      stacked={stacked}
    />
  );

  return (
    <div ref={root} className={cn('aui-agent-handoff relative w-full pt-2 text-[13px] leading-5 text-[var(--ah-sub)]', className)} style={{ '--n': agents.length } as CSSProperties}>
      {!stacked && <Lines width={width} groups={groups} pulses={pulses} passed={passed} />}
      {stacked ? (
        <div className="relative grid gap-3 [&>[role=button]]:mx-0">
          {views.map((v, i) => [agentCard(v), columns[i] && column(columns[i])])}
        </div>
      ) : (
        <div className="relative z-[1] grid" style={{ gridTemplateColumns: `repeat(${agents.length * 2}, minmax(0, 1fr))`, gridTemplateRows: `${AGENT_H}px ${COL_H}px`, rowGap: GAP }}>
          {views.map(agentCard)}
          {columns.map(column)}
        </div>
      )}
      {drag?.started && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-[3] overflow-hidden rounded-[10px] bg-[var(--ah-card)] shadow-[var(--ah-card-shadow-hover),0_16px_32px_-12px_rgba(0,0,0,0.35)]"
          style={{ left: drag.rect.x, top: drag.rect.y, width: drag.rect.w, height: drag.rect.h, transform: `translate(${drag.dx}px, ${drag.dy}px) rotate(-1.5deg)` }}
          dangerouslySetInnerHTML={{ __html: drag.html }}
        />
      )}
    </div>
  );
}
