import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from 'react';
import { ArrowUp, Check, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '../../../components/ui/popover';
import './agent-crew.css';

export type CrewStatus = 'active' | 'idle' | 'paused' | 'waiting' | 'done' | 'failed';
export type CrewTool = { logo?: ReactNode; name: string };
export type CrewAgent = {
  id: string;
  name: string;
  status: CrewStatus;
  /** One short line: what it does now, or what it did last. */
  activity?: string;
  /** How full the context window is, 0–1. */
  context?: number;
  /** Context window size in tokens, for "136k / 200k". */
  contextLimit?: number;
  model?: string;
  modelLogo?: ReactNode;
  tools?: CrewTool[];
  /** The last thing it was handed. */
  last?: { from: string; text: string };
  /** What it was asked to do (details). */
  task?: string;
  /** Start / end as epoch ms (details: time, counting while it works). */
  started?: number;
  ended?: number;
  cost?: number;
  /** A mark instead of the pixel pattern. */
  logo?: ReactNode;
  /** Optional 9-character 0/1 pixel pattern; otherwise derived from the id. */
  mark?: string;
  /** Overrides the palette colour for this agent (and its helpers). */
  color?: string;
  children?: CrewAgent[];
};
export type CrewHandoff = { id: string; from: string; to: string; label?: string };
export type CrewProject = { id: string; name: string; working?: number; needsYou?: number };
export type CrewSteerAction = 'message' | 'pause' | 'stop' | 'resume' | 'approve' | 'decline' | 'retry';

export type AgentCrewProps = {
  root: CrewAgent;
  handoffs?: CrewHandoff[];
  title?: string;
  projects?: CrewProject[];
  project?: string;
  onProjectChange?: (id: string) => void;
  onSteer?: (agent: CrewAgent, action: CrewSteerAction, message?: string) => void;
  onSelect?: (agent: CrewAgent) => void;
  formatCost?: (amount: number) => string;
  className?: string;
  style?: CSSProperties;
};

/* ------------------------------------------------------------------ helpers */

const PALETTE = ['var(--acr-purple)', 'var(--acr-cyan)', 'var(--acr-green)', 'var(--acr-pink)', 'var(--acr-amber)'];
const LEAD_COLOR = 'var(--acr-blue)';
const STATUS_LABEL: Record<CrewStatus, string> = { active: 'Working', idle: 'Idle', paused: 'Paused', waiting: 'Needs you', done: 'Done', failed: 'Failed' };

const CARD_W = 208;
const INDENT = 28;
const COL_GAP = 8;
const LEVEL_Y = 155;
const MAIN_H = 115;
const HELPER_H = 83;
const ROW_GAP = 10;

const clamp01 = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const fmtTokens = (n: number) => (n < 1000 ? String(Math.round(n)) : `${Math.round(n / 1000)}k`);
const defaultCost = (a: number) => (a < 0.01 ? '<$0.01' : `$${a.toFixed(2)}`);
function fmtDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

/** Deterministic 3×3 pixel mark from an id (at least five pixels lit). */
function markFromId(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let bits = '';
  for (let i = 0; i < 9; i++) bits += (h >>> (i * 3)) & 1 ? '1' : '0';
  while (bits.split('').filter((b) => b === '1').length < 5) bits = bits.replace('0', '1');
  return bits;
}

type Placed = {
  agent: CrewAgent;
  parent?: string;
  depth: number;
  color: string;
  /** colour of the link that leads into this card (the parent's colour) */
  linkColor: string;
  x: number; y: number; w: number; h: number;
  main: boolean;
};
type Link = { child: string; d: string; len: number; color: string; enter: 'top' | 'left'; active: boolean };
type Layout = { nodes: Placed[]; byId: Map<string, Placed>; links: Link[]; dots: { x: number; y: number; color: string }[]; height: number; wide: boolean };

function elbowDown(x1: number, y1: number, x2: number, y2: number) {
  // vertical out of the parent's bottom, a 3.5px corner, then right into the child's left edge
  const r = 3.5;
  return { d: `M${x1} ${y1}V${y2 - r}Q${x1} ${y2} ${x1 + r} ${y2}H${x2}`, len: y2 - r - y1 + 5.5 + (x2 - x1 - r) };
}
function bracket(x1: number, y1: number, x2: number, y2: number) {
  if (Math.abs(x1 - x2) < 0.5) return { d: `M${x1} ${y1}V${y2}`, len: y2 - y1 };
  const r = 8, mid = y1 + 20, s = x2 > x1 ? 1 : -1;
  return {
    d: `M${x1} ${y1}V${mid - r}Q${x1} ${mid} ${x1 + s * r} ${mid}H${x2 - s * r}Q${x2} ${mid} ${x2} ${mid + r}V${y2}`,
    len: (mid - r - y1) + 12.6 + Math.abs(x2 - x1) - 2 * r + 12.6 + (y2 - mid - r),
  };
}

function layoutCrew(root: CrewAgent, width: number): Layout {
  const kids = root.children ?? [];
  const nodes: Placed[] = [];
  const links: Link[] = [];
  const dots: Layout['dots'] = [];
  const span = kids.length * (CARD_W + INDENT) + Math.max(0, kids.length - 1) * COL_GAP;
  const wide = kids.length <= 3 && span <= width;
  const colorOf = (i: number, a: CrewAgent) => a.color ?? PALETTE[i % PALETTE.length];
  const rootColor = root.color ?? LEAD_COLOR;
  let height = MAIN_H;

  if (wide) {
    const x0 = (width - span) / 2;
    const cx = kids.map((_, i) => x0 + i * (CARD_W + INDENT + COL_GAP) + CARD_W / 2);
    const rx = kids.length ? cx.reduce((s, v) => s + v, 0) / kids.length : width / 2;
    nodes.push({ agent: root, depth: 0, color: rootColor, linkColor: rootColor, x: rx - CARD_W / 2, y: 0, w: CARD_W, h: MAIN_H, main: true });
    if (kids.length) dots.push({ x: rx, y: MAIN_H, color: rootColor });
    kids.forEach((k, i) => {
      const color = colorOf(i, k);
      const x = cx[i] - CARD_W / 2;
      nodes.push({ agent: k, parent: root.id, depth: 1, color, linkColor: rootColor, x, y: LEVEL_Y, w: CARD_W, h: MAIN_H, main: true });
      const b = bracket(rx, MAIN_H, cx[i], LEVEL_Y);
      links.push({ child: k.id, ...b, color: rootColor, enter: 'top', active: k.status === 'active' });
      const helpers = k.children ?? [];
      if (helpers.length) dots.push({ x: x + 21, y: LEVEL_Y + MAIN_H, color });
      helpers.forEach((hp, j) => {
        const hy = LEVEL_Y + MAIN_H + ROW_GAP + j * (HELPER_H + ROW_GAP);
        nodes.push({ agent: hp, parent: k.id, depth: 2, color: hp.color ?? color, linkColor: color, x: x + INDENT, y: hy, w: CARD_W, h: HELPER_H, main: false });
        const e = elbowDown(x + 21, LEVEL_Y + MAIN_H, x + INDENT, hy + 21);
        links.push({ child: hp.id, ...e, color, enter: 'left', active: hp.status === 'active' });
        height = Math.max(height, hy + HELPER_H);
      });
      height = Math.max(height, LEVEL_Y + MAIN_H);
    });
  } else {
    // Narrow: every level indented, the cards as wide as there is room
    let y = 0;
    const walk = (a: CrewAgent, depth: number, color: string, parent?: Placed) => {
      const main = depth <= 1;
      const x = depth * INDENT;
      const p: Placed = { agent: a, parent: parent?.agent.id, depth, color, linkColor: parent?.color ?? color, x, y, w: Math.max(160, width - x), h: main ? MAIN_H : HELPER_H, main };
      nodes.push(p);
      if (parent) {
        const e = elbowDown(parent.x + 21, parent.y + parent.h, x, y + 21);
        links.push({ child: a.id, ...e, color: parent.color, enter: 'left', active: a.status === 'active' });
      }
      y += p.h + ROW_GAP;
      if (a.children?.length) dots.push({ x: x + 21, y: p.y + p.h, color });
      a.children?.forEach((c, i) => walk(c, depth + 1, c.color ?? (depth === 0 ? colorOf(i, c) : color), p));
    };
    walk(root, 0, rootColor);
    height = Math.max(MAIN_H, y - ROW_GAP);
  }
  return { nodes, byId: new Map(nodes.map((n) => [n.agent.id, n])), links, dots, height, wide };
}

function findAgent(a: CrewAgent, id: string): CrewAgent | undefined {
  if (a.id === id) return a;
  for (const c of a.children ?? []) { const f = findAgent(c, id); if (f) return f; }
  return undefined;
}

/* ------------------------------------------------------------------ small pieces */

function PixelMark({ pattern, color, active }: { pattern: string; color: string; active: boolean }) {
  return (
    <span className="acr-mark grid grid-cols-[3px_3px_3px] justify-center gap-[1.5px]" data-active={active ? '' : undefined} aria-hidden="true">
      {pattern.split('').slice(0, 9).map((b, i) => (
        <i
          key={i}
          className="acr-px block size-[3px] rounded-[0.75px]"
          data-off={b === '1' ? undefined : ''}
          style={{ background: color, animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 120}ms` }}
        />
      ))}
    </span>
  );
}

const Spinner = ({ className }: { className?: string }) => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn('acr-spin', className)}>
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
    <path d="M12 3.5A8.5 8.5 0 0 1 20.5 12" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" />
  </svg>
);

function StatusIcon({ status }: { status: CrewStatus }) {
  switch (status) {
    case 'active': return <Spinner />;
    case 'done': return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 14L8.5 17.5L19 6.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" /></svg>;
    case 'waiting': return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" /><path d="M12 7.5V12L14.5 14.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>;
    case 'failed': return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 7L17 17M17 7L7 17" stroke="currentColor" strokeLinecap="round" strokeWidth="2.4" /></svg>;
    case 'paused': return <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="6" width="3.2" height="12" rx="1" fill="currentColor" /><rect x="13.8" y="6" width="3.2" height="12" rx="1" fill="currentColor" /></svg>;
    default: return <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5" fill="currentColor" /></svg>;
  }
}

const STATUS_TONE: Record<CrewStatus, string> = {
  active: 'bg-[var(--acr-run-bg)] text-[var(--acr-run-ink)]',
  done: 'bg-[var(--acr-done-bg)] text-[var(--acr-done-ink)]',
  waiting: 'bg-[var(--acr-orange-bg)] text-[var(--acr-orange-ink)]',
  failed: 'bg-[var(--acr-red-bg)] text-[var(--acr-red-ink)]',
  idle: 'bg-[var(--acr-rest-bg)] text-[var(--acr-sub)]',
  paused: 'bg-[var(--acr-rest-bg)] text-[var(--acr-sub)]',
};

function StatusChip({ status, compact }: { status: CrewStatus; compact?: boolean }) {
  return (
    <span
      data-status={status}
      title={compact ? STATUS_LABEL[status] : undefined}
      className={cn(
        'inline-flex h-[18px] shrink-0 items-center gap-1 rounded-[4px] text-[11px] leading-4 font-medium',
        compact ? 'w-[18px] justify-center' : 'pr-1.5 pl-1',
        STATUS_TONE[status],
      )}
    >
      <StatusIcon status={status} />
      {compact ? <span className="sr-only">{STATUS_LABEL[status]}</span> : STATUS_LABEL[status]}
    </span>
  );
}

const ArrowLast = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-[var(--acr-mute)]">
    <path d="M5 5V10.5C5 12.433 6.567 14 8.5 14H19M19 14L15 10M19 14L15 18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
  </svg>
);

const FolderIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-[var(--acr-mute)]">
    <path d="M2.5 7.5C2.5 6.1 3.6 5 5 5h3.9c.6 0 1.2.3 1.5.7l1.2 1.5c.4.5.9.7 1.5.7H19c1.4 0 2.5 1.1 2.5 2.5v6.1c0 1.4-1.1 2.5-2.5 2.5H5c-1.4 0-2.5-1.1-2.5-2.5V7.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

/* ------------------------------------------------------------------ handoff light */

type Comet = { key: string; d: string; len: number; color: string; reverse: boolean; delay: number; dur: number };
const COMET_LEN = 44;
const COMET_STEPS = 8;

function CometPath({ c, onDone }: { c: Comet; onDone: (key: string) => void }) {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    const paths = [...g.querySelectorAll('path')];
    const anims = paths.map((p, k) => {
      const l = COMET_LEN - k * (COMET_LEN / COMET_STEPS);
      const startS = -COMET_LEN / 2, endS = c.len + COMET_LEN / 2;
      const off = (s: number) => l / 2 - s;
      const [a, b] = c.reverse ? [off(endS), off(startS)] : [off(startS), off(endS)];
      return p.animate([{ strokeDashoffset: a }, { strokeDashoffset: b }], { duration: c.dur, delay: c.delay, easing: 'cubic-bezier(0.45, 0, 0.3, 1)', fill: 'both' });
    });
    let alive = true;
    anims[0]?.finished.then(() => alive && onDone(c.key)).catch(() => {});
    return () => { alive = false; anims.forEach((a) => a.cancel()); };
  }, [c, onDone]);
  return (
    <g ref={ref} className="acr-comet" style={{ filter: `drop-shadow(0 0 1.5px color-mix(in srgb, ${c.color} 30%, transparent))` }}>
      {Array.from({ length: COMET_STEPS }, (_, k) => {
        const l = COMET_LEN - k * (COMET_LEN / COMET_STEPS);
        return <path key={k} d={c.d} stroke={c.color} strokeOpacity={0.3} strokeDasharray={`${l} ${c.len + COMET_LEN * 3}`} strokeDashoffset={l / 2 + COMET_LEN} />;
      })}
    </g>
  );
}

/* ------------------------------------------------------------------ card */

type CardProps = {
  p: Placed;
  focusable: boolean;
  selected: boolean;
  floor?: { key: string; edge: 'top' | 'left' | 'bottom' };
  register: (id: string, el: HTMLDivElement | null) => void;
  onActivate: (id: string) => void;
  onKey: (e: ReactKeyboardEvent<HTMLDivElement>, id: string) => void;
  onFocusCard: (id: string) => void;
};

function Card({ p, focusable, selected, floor, register, onActivate, onKey, onFocusCard }: CardProps) {
  const a = p.agent;
  const ctx = clamp01(a.context);
  const limit = typeof a.contextLimit === 'number' && Number.isFinite(a.contextLimit) && a.contextLimit > 0 ? a.contextLimit : 0;
  const warn = ctx >= 0.95 ? 'red' : ctx >= 0.8 ? 'orange' : undefined;
  const barColor = warn === 'red' ? 'var(--acr-red)' : warn === 'orange' ? 'var(--acr-orange)' : p.color;
  const active = a.status === 'active';
  const tools = a.tools ?? [];
  const shownTools = tools.length > 4 ? tools.slice(0, 3) : tools;
  const label = `${a.name}: ${STATUS_LABEL[a.status]}${a.activity ? `, ${a.activity}` : ''}, context ${Math.round(ctx * 100)}%`;
  return (
    <div
      ref={(el) => register(a.id, el)}
      role="treeitem"
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={selected}
      aria-level={p.depth + 1}
      tabIndex={focusable ? 0 : -1}
      onClick={() => onActivate(a.id)}
      onKeyDown={(e) => onKey(e, a.id)}
      onFocus={() => onFocusCard(a.id)}
      className={cn(
        'acr-in absolute grid grid-cols-[minmax(0,1fr)] cursor-pointer content-start gap-1.5 rounded-[8px] bg-[var(--acr-card)] px-2.5 pt-2.5 pb-[9px] shadow-[var(--acr-shadow)] outline-none transition-shadow duration-200',
        'hover:shadow-[var(--acr-shadow-hover)] focus-visible:shadow-[0_0_0_2px_var(--acr-focus)]',
      )}
      style={{ left: p.x, top: p.y, width: p.w, height: p.h }}
    >
      {floor && (
        <span key={floor.key} className="acr-floor" data-edge={floor.edge} style={{ '--acr-fc': p.color } as CSSProperties}>
          <span className="acr-floor__blob" />
          <span className="acr-floor__light" />
        </span>
      )}
      <div className={cn('relative flex items-center gap-2', p.main ? 'h-[30px]' : 'h-[22px]')}>
        <span className="grid size-[22px] shrink-0 place-items-center rounded-[6px] bg-[var(--acr-card)] shadow-[var(--acr-shadow)]">
          {a.logo ?? <PixelMark pattern={a.mark ?? markFromId(a.id)} color={p.color} active={active} />}
        </span>
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-[13px] leading-4 font-medium text-[var(--acr-ink)]" title={a.name}>{a.name}</span>
          {p.main && a.model && <span className="truncate text-[11px] leading-[14px] text-[var(--acr-mute)]">{a.model}</span>}
        </span>
        <span className={cn('flex', p.main && 'self-start')}><StatusChip status={a.status} compact={!p.main} /></span>
      </div>
      <p
        className={cn(
          'relative m-0 truncate text-[12px] leading-4',
          a.status === 'waiting' ? 'text-[var(--acr-orange-ink)]' : 'text-[var(--acr-sub)]',
          active && 'acr-shine',
        )}
        title={a.activity}
      >
        {a.activity || ' '}
      </p>
      <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <span className="h-[3px] overflow-hidden rounded-[2px] bg-[var(--acr-track)]">
          <i className="acr-meter-fill block h-full rounded-[2px]" style={{ width: `${ctx * 100}%`, background: barColor }} />
        </span>
        <span className={cn('text-[11px] leading-[14px] tabular-nums', warn === 'red' ? 'text-[var(--acr-red-ink)]' : warn ? 'text-[var(--acr-orange-ink)]' : 'text-[var(--acr-mute)]')}>
          {limit ? `${fmtTokens(ctx * limit)} / ${fmtTokens(limit)}` : `${Math.round(ctx * 100)}%`}
        </span>
      </div>
      {p.main && (
        <div className="relative flex h-[18px] items-center gap-2 pt-0.5">
          {tools.length > 0 && (
            <span className="flex shrink-0">
              {shownTools.map((t, i) => (
                <span key={t.name + i} title={t.name} className={cn('grid size-4 place-items-center rounded-[4px] bg-[var(--acr-card)] shadow-[var(--acr-shadow)] [&_svg]:size-2.5', i > 0 && '-ml-1')}>
                  {t.logo ?? <span className="text-[8px] leading-none font-semibold text-[var(--acr-sub)]">{t.name[0]}</span>}
                </span>
              ))}
              {tools.length > 4 && <span className="-ml-1 grid h-4 min-w-4 place-items-center rounded-[4px] bg-[var(--acr-card)] px-0.5 text-[9px] font-medium text-[var(--acr-sub)] shadow-[var(--acr-shadow)]">+{tools.length - 3}</span>}
            </span>
          )}
          {a.last && (
            <span className="flex min-w-0 flex-1 items-center gap-1 text-[11px] leading-[14px]" title={`${a.last.from}: ${a.last.text}`}>
              <ArrowLast />
              <b className="max-w-[45%] shrink-0 truncate font-medium text-[var(--acr-sub)]">{a.last.from}</b>
              <span className="min-w-0 truncate text-[var(--acr-mute)]">{a.last.text}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ details panel */

function Details({ agent, formatCost, onSteer, onClose, messageOpen, setMessageOpen }: {
  agent: CrewAgent; formatCost: (n: number) => string;
  onSteer?: AgentCrewProps['onSteer']; onClose: () => void; messageOpen: boolean; setMessageOpen: (v: boolean) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (agent.status !== 'active' || agent.ended) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [agent.status, agent.ended]);
  const ctx = clamp01(agent.context);
  const tokens = agent.contextLimit ? fmtTokens(ctx * agent.contextLimit) : `${Math.round(ctx * 100)}%`;
  const time = typeof agent.started === 'number' && Number.isFinite(agent.started) ? fmtDuration((agent.ended ?? now) - Math.min(agent.started, agent.ended ?? now)) : undefined;
  const cost = typeof agent.cost === 'number' && Number.isFinite(agent.cost) ? formatCost(agent.cost) : undefined;
  const send = () => { const m = msg.trim(); if (!m) return; onSteer?.(agent, 'message', m); setMsg(''); setMessageOpen(false); };
  // tone: card (raised, like Message), soft (filled grey) or primary (filled ink)
  const acts: { a: CrewSteerAction; label: string; tone: 'card' | 'soft' | 'primary' }[] = [];
  if (agent.status === 'active') acts.push({ a: 'pause', label: 'Pause', tone: 'card' }, { a: 'stop', label: 'Stop', tone: 'card' });
  if (agent.status === 'paused') acts.push({ a: 'stop', label: 'Stop', tone: 'soft' }, { a: 'resume', label: 'Resume', tone: 'primary' });
  if (agent.status === 'waiting') acts.push({ a: 'decline', label: 'Decline', tone: 'card' }, { a: 'approve', label: 'Approve', tone: 'primary' });
  if (agent.status === 'failed') acts.push({ a: 'retry', label: 'Retry', tone: 'primary' });
  const chip = 'inline-flex h-[22px] max-w-full items-center gap-[5px] rounded-[6px] bg-[var(--acr-chip)] pr-[7px] pl-[5px] text-[12px] leading-4 text-[var(--acr-sub)] [&_svg]:size-3';
  const btn = 'h-[26px] flex-1 gap-[5px] rounded-[6px] px-2 text-[12px] font-medium transition-[background-color,opacity] duration-[140ms] focus-visible:ring-2 focus-visible:ring-[var(--acr-focus)]';
  const tones = {
    card: 'bg-[var(--acr-card)] text-[var(--acr-ink-2)] shadow-[var(--acr-shadow)] hover:bg-[var(--acr-soft)] hover:text-[var(--acr-ink-2)] dark:hover:bg-[var(--acr-soft)]',
    soft: 'bg-[var(--acr-soft)] text-[var(--acr-ink-2)] shadow-[var(--acr-shadow)] hover:bg-[var(--acr-soft-2)] hover:text-[var(--acr-ink-2)] dark:hover:bg-[var(--acr-soft-2)]',
    primary: 'bg-[var(--acr-primary)] text-[var(--acr-primary-ink)] shadow-none hover:bg-[var(--acr-primary)] hover:text-[var(--acr-primary-ink)] hover:opacity-85 dark:hover:bg-[var(--acr-primary)]',
  };
  return (
    <>
      <div className="flex h-4 items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[12px] leading-4 font-medium text-[var(--acr-ink)]">{agent.name}</span>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 grid size-5 place-items-center rounded-[5px] text-[var(--acr-mute)] outline-none hover:bg-[var(--acr-hover)] hover:text-[var(--acr-ink)] focus-visible:ring-2 focus-visible:ring-[var(--acr-focus)] [&_svg]:size-3"><X /></button>
      </div>
      {agent.task && <p className="m-0 line-clamp-2 text-[12px] leading-4 text-[var(--acr-sub)]" title={agent.task}>{agent.task}</p>}
      {agent.model && (
        <div className="flex flex-wrap gap-1">
          <span className={chip}>{agent.modelLogo && <span className="grid size-3 shrink-0 place-items-center">{agent.modelLogo}</span>}<span className="truncate">{agent.model}</span></span>
        </div>
      )}
      <dl className="m-0 grid grid-cols-3 gap-2 border-t-[0.5px] border-[var(--acr-line)] py-2">
        {[[agent.status === 'active' ? 'Running' : 'Time', time], ['Cost', cost], ['Tokens', tokens]].filter(([, v]) => v !== undefined).map(([k, v]) => (
          <div key={k} className="grid gap-px">
            <dt className="text-[11px] leading-[14px] text-[var(--acr-mute)]">{k}</dt>
            <dd className="m-0 text-[12px] leading-4 font-medium text-[var(--acr-ink-2)] tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {(agent.tools?.length ?? 0) > 0 && (
        <div className="flex flex-wrap gap-1">
          {agent.tools!.map((t, i) => <span key={t.name + i} className={chip}>{t.logo && <span className="grid size-3 shrink-0 place-items-center">{t.logo}</span>}<span className="truncate">{t.name}</span></span>)}
        </div>
      )}
      {agent.last && (
        <p className="m-0 flex min-w-0 items-center gap-[5px] text-[12px] leading-4 text-[var(--acr-mute)]" title={`${agent.last.from}: ${agent.last.text}`}>
          <ArrowLast />
          <span className="truncate"><b className="font-medium text-[var(--acr-sub)]">{agent.last.from}</b> {agent.last.text}</span>
        </p>
      )}
      {onSteer && (messageOpen ? (
        <form className="flex gap-1.5 pt-0.5" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <Input
            autoFocus
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setMessageOpen(false); } }}
            placeholder={`Tell ${agent.name}…`}
            aria-label={`Message to ${agent.name}`}
            className="h-[26px] min-w-0 flex-1 rounded-[6px] border-[var(--acr-line)] bg-transparent px-2 text-[12px] shadow-none focus-visible:border-[var(--acr-mute)] focus-visible:ring-0 md:text-[12px]"
          />
          <Button type="submit" size="icon-xs" aria-label="Send" disabled={!msg.trim()} className="size-[26px] rounded-[6px] bg-[var(--acr-primary)] text-[var(--acr-primary-ink)] transition-[background-color,opacity] duration-[140ms] hover:bg-[var(--acr-primary)] hover:opacity-85 disabled:opacity-40"><ArrowUp /></Button>
        </form>
      ) : (
        <div className="flex gap-1.5 pt-0.5">
          <Button type="button" variant="ghost" className={cn(btn, tones.card)} onClick={() => setMessageOpen(true)}>Message</Button>
          {acts.map((x) => <Button key={x.a} type="button" variant="ghost" className={cn(btn, tones[x.tone])} onClick={() => onSteer(agent, x.a)}>{x.label}</Button>)}
        </div>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ project switcher */

function ProjectSwitcher({ projects, project, title, live, onChange, dark }: { projects: CrewProject[]; project?: string; title: string; live: { working: number; needs: number }; onChange?: (id: string) => void; dark: boolean }) {
  const [open, setOpen] = useState(false);
  const cur = Math.max(0, projects.findIndex((p) => p.id === project));
  const [hi, setHi] = useState(cur);
  const listId = useId();
  useEffect(() => { if (open) setHi(cur); }, [open, cur]);
  const pick = (i: number) => { const p = projects[i]; if (p) onChange?.(p.id); setOpen(false); };
  const meta = (p: CrewProject, i: number) => {
    const w = i === cur ? live.working : p.working ?? 0;
    const n = i === cur ? live.needs : p.needsYou ?? 0;
    return n ? <span className="text-[var(--acr-orange-ink)]">{n} needs you</span> : w ? `${w} working` : '';
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-haspopup="listbox" aria-expanded={open} className="-ml-2 inline-flex h-7 max-w-[60%] items-center gap-1.5 rounded-[6px] pr-1.5 pl-2 outline-none transition-colors duration-150 hover:bg-[var(--acr-press)] focus-visible:ring-2 focus-visible:ring-[var(--acr-focus)] data-[state=open]:bg-[var(--acr-press)]">
          <FolderIcon />
          <span className="truncate text-[13px] leading-5 font-medium text-[var(--acr-ink)]">{projects[cur]?.name ?? title}</span>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="acr-chev shrink-0 text-[var(--acr-mute)]" style={{ transform: open ? 'rotate(180deg)' : undefined }}>
            <path d="M18 9C18 9 13.6 15 12 15C10.4 15 6 9 6 9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
          </svg>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        className={cn('aui-agent-crew acr-pop w-[300px] max-w-[calc(100vw-16px)] rounded-[10px] border-0 bg-[var(--acr-card)] p-1 text-[var(--acr-ink)] shadow-[var(--acr-pop)]', dark && 'dark')}
        onOpenAutoFocus={(e) => { e.preventDefault(); (document.getElementById(listId) as HTMLElement | null)?.focus(); }}
      >
        <div
          id={listId}
          role="listbox"
          tabIndex={0}
          aria-label="Projects"
          aria-activedescendant={`${listId}-${hi}`}
          className="grid gap-px outline-none"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => (h + 1) % projects.length); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => (h - 1 + projects.length) % projects.length); }
            else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(hi); }
          }}
        >
          {projects.map((p, i) => (
            <div
              key={p.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === cur}
              onClick={() => pick(i)}
              onMouseEnter={() => setHi(i)}
              className={cn('flex h-8 cursor-pointer items-center gap-2 rounded-[6px] px-2 pointer-coarse:h-10', (i === hi || i === cur) && 'bg-[var(--acr-press)]')}
            >
              <FolderIcon />
              <span className="min-w-0 flex-1 truncate text-[13px] leading-5 text-[var(--acr-ink-2)]">{p.name}</span>
              <span className="shrink-0 text-[11px] leading-5 text-[var(--acr-mute)] tabular-nums">{meta(p, i)}</span>
              <span className="grid w-3 shrink-0 place-items-center text-[var(--acr-ink-2)] [&_svg]:size-3">{i === cur && <Check />}</span>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ------------------------------------------------------------------ the crew */

export function AgentCrew({ root, handoffs = [], title, projects, project, onProjectChange, onSteer, onSelect, formatCost = defaultCost, className, style }: AgentCrewProps) {
  const wrapRef = useRef<HTMLElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(760);
  const [dark, setDark] = useState(false);
  useLayoutEffect(() => {
    const el = treeRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth || 760);
    measure();
    setDark(Boolean(wrapRef.current?.closest('.dark, [data-theme=dark]')));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(() => layoutCrew(root, width), [root, width]);
  const order = layout.nodes.map((n) => n.agent.id);
  const sceneKey = project ?? root.id;

  /* ---- counts */
  const counts = useMemo(() => {
    let working = 0, needs = 0;
    for (const n of layout.nodes) { if (n.agent.status === 'active') working++; if (n.agent.status === 'waiting') needs++; }
    return { working, needs, total: layout.nodes.length };
  }, [layout]);

  /* ---- focus / selection */
  const cards = useRef(new Map<string, HTMLDivElement>());
  const register = useCallback((id: string, el: HTMLDivElement | null) => { if (el) cards.current.set(id, el); else cards.current.delete(id); }, []);
  const [focusId, setFocusId] = useState<string>(root.id);
  const [openId, setOpenId] = useState<string | null>(null);
  const [messageOpen, setMessageOpen] = useState(false);
  useEffect(() => { setOpenId(null); setFocusId(root.id); }, [sceneKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const tabId = order.includes(focusId) ? focusId : order[0];
  const openAgent = openId ? findAgent(root, openId) : undefined;
  const openPlaced = openId ? layout.byId.get(openId) : undefined;

  const activate = useCallback((id: string) => {
    setFocusId(id);
    setMessageOpen(false);
    setOpenId((cur) => (cur === id ? null : id));
    const a = findAgent(root, id);
    if (a) onSelect?.(a);
  }, [root, onSelect]);

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>, id: string) => {
    const i = order.indexOf(id);
    let next = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = Math.min(order.length - 1, i + 1);
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = Math.max(0, i - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = order.length - 1;
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(id); return; }
    else if (e.key === 'Escape' && openId) { e.preventDefault(); setOpenId(null); return; }
    if (next < 0) return;
    e.preventDefault();
    setFocusId(order[next]);
    cards.current.get(order[next])?.focus();
  };

  const anchorRef = useMemo(() => ({ current: (openId && cards.current.get(openId)) || null }), [openId, layout]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- handoffs: lights along the connectors, then a Gradient Floor on the card they reach */
  const seen = useRef<Set<string> | null>(null);
  const seenScene = useRef(sceneKey);
  const [comets, setComets] = useState<Comet[]>([]);
  const [floors, setFloors] = useState<Record<string, { key: string; edge: 'top' | 'left' | 'bottom' }>>({});
  const [announce, setAnnounce] = useState('');
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const dropComet = useCallback((key: string) => setComets((l) => l.filter((c) => c.key !== key)), []);

  useEffect(() => {
    if (!seen.current || seenScene.current !== sceneKey) {
      seen.current = new Set(handoffs.map((h) => h.id));
      seenScene.current = sceneKey;
      return;
    }
    const fresh = handoffs.filter((h) => !seen.current!.has(h.id));
    if (!fresh.length) return;
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const h of fresh) {
      seen.current.add(h.id);
      const from = layout.byId.get(h.from), to = layout.byId.get(h.to);
      if (!from || !to) continue;
      setAnnounce(`${from.agent.name} handed to ${to.agent.name}${h.label ? `: ${h.label}` : ''}`);
      if (reduce) continue;
      // route: up from the sender to the common ancestor, then down to the receiver
      const up: string[] = [];
      for (let n: Placed | undefined = from; n; n = n.parent ? layout.byId.get(n.parent) : undefined) up.push(n.agent.id);
      const down: string[] = [];
      let lca: string | undefined;
      for (let n: Placed | undefined = to; n; n = n.parent ? layout.byId.get(n.parent) : undefined) { if (up.includes(n.agent.id)) { lca = n.agent.id; break; } down.unshift(n.agent.id); }
      if (!lca) continue;
      const hops: { link: Link; reverse: boolean }[] = [];
      for (const id of up.slice(0, up.indexOf(lca))) { const l = layout.links.find((x) => x.child === id); if (l) hops.push({ link: l, reverse: true }); }
      for (const id of down) { const l = layout.links.find((x) => x.child === id); if (l) hops.push({ link: l, reverse: false }); }
      let t = 0;
      const batch: Comet[] = hops.map(({ link, reverse }, i) => {
        const dur = Math.round(Math.min(760, Math.max(380, 327 + link.len * 1.45)));
        const c = { key: `${h.id}-${i}`, d: link.d, len: link.len, color: link.color, reverse, delay: t, dur };
        t += dur * 0.85;
        return c;
      });
      setComets((l) => [...l, ...batch]);
      const lastHop = hops[hops.length - 1];
      const edge = !lastHop ? 'top' : lastHop.reverse ? 'bottom' : lastHop.link.enter;
      timers.current.push(window.setTimeout(() => setFloors((f) => ({ ...f, [h.to]: { key: h.id, edge } })), Math.max(0, t - 60)));
    }
  }, [handoffs, layout, sceneKey]);

  useEffect(() => { setComets([]); setFloors({}); }, [sceneKey]);

  const titleText = (projects?.find((p) => p.id === project)?.name) ?? title ?? root.name;

  return (
    <section ref={wrapRef} aria-label={titleText} className={cn('aui-agent-crew relative w-full text-[13px] text-[var(--acr-ink)]', className)} style={style}>
      <header className="flex h-7 items-center gap-2">
        {projects?.length ? (
          <ProjectSwitcher projects={projects} project={project} title={titleText} live={{ working: counts.working, needs: counts.needs }} onChange={onProjectChange} dark={dark} />
        ) : (
          <span className="flex min-w-0 items-center gap-1.5"><FolderIcon /><span className="truncate text-[13px] leading-5 font-medium">{titleText}</span></span>
        )}
        <span className="ml-auto flex shrink-0 flex-wrap justify-end gap-x-2.5 gap-y-1 text-[12px] leading-4">
          {counts.working > 0 && <span className="text-[var(--acr-run-ink)]">{counts.working} working</span>}
          {counts.needs > 0 && <span className="text-[var(--acr-orange-ink)]">{counts.needs} needs you</span>}
          <span className="text-[var(--acr-mute)]">{counts.total} agents</span>
        </span>
      </header>

      <div ref={treeRef} role="tree" aria-label={titleText} className="relative mt-4 w-full" style={{ height: layout.height }}>
        <div key={sceneKey} className="absolute inset-0">
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width="100%" height={layout.height} aria-hidden="true">
          {layout.links.map((l) => (
            <path key={l.child} d={l.d} pathLength={1} className="acr-link" style={{ stroke: `color-mix(in srgb, ${l.color} 50%, var(--acr-card))`, opacity: l.active ? 1 : 0.55 }} />
          ))}
          {comets.map((c) => <CometPath key={c.key} c={c} onDone={dropComet} />)}
        </svg>
        {layout.nodes.map((p) => (
          <Card
            key={p.agent.id}
            p={p}
            focusable={p.agent.id === tabId}
            selected={openId === p.agent.id}
            floor={floors[p.agent.id]}
            register={register}
            onActivate={activate}
            onKey={onKey}
            onFocusCard={setFocusId}
          />
        ))}
        <svg className="pointer-events-none absolute inset-0 z-[1] overflow-visible" width="100%" height={layout.height} aria-hidden="true">
          {layout.dots.map((d, i) => <circle key={i} className="acr-dot" cx={d.x} cy={d.y} r={3} style={{ stroke: `color-mix(in srgb, ${d.color} 50%, var(--acr-card))` }} />)}
        </svg>
        </div>
      </div>

      <Popover open={Boolean(openAgent && openPlaced)} onOpenChange={(o) => { if (!o) { setOpenId(null); setMessageOpen(false); } }}>
        <PopoverAnchor virtualRef={anchorRef as RefObject<HTMLDivElement>} />
        {openAgent && openPlaced && (
          <PopoverContent
            side="bottom"
            align="start"
            sideOffset={6}
            collisionPadding={4}
            aria-label={`${openAgent.name} – details`}
            className={cn('aui-agent-crew acr-pop grid gap-2 rounded-[8px] border-0 bg-[var(--acr-card)] px-2.5 pt-2.5 pb-[11px] text-[var(--acr-ink)] shadow-[var(--acr-pop)]', dark && 'dark')}
            style={{ width: openPlaced.w }}
            onOpenAutoFocus={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => { if (messageOpen) { e.preventDefault(); setMessageOpen(false); } }}
            onCloseAutoFocus={(e) => { e.preventDefault(); if (openId) cards.current.get(openId)?.focus(); }}
            onInteractOutside={(e) => { const t = e.target as Node; if (openId && cards.current.get(openId)?.contains(t)) e.preventDefault(); }}
          >
            <Details
              agent={openAgent}
              formatCost={formatCost}
              onSteer={onSteer ? (a, act, m) => { onSteer(a, act, m); if (act !== 'message') setAnnounce(`${STATUS_LABEL_ACTION[act]} ${a.name}`); else setAnnounce(`Sent to ${a.name}`); } : undefined}
              onClose={() => { setOpenId(null); setMessageOpen(false); }}
              messageOpen={messageOpen}
              setMessageOpen={setMessageOpen}
            />
          </PopoverContent>
        )}
      </Popover>

      <div className="sr-only" role="status" aria-live="polite">{announce}</div>
    </section>
  );
}

const STATUS_LABEL_ACTION: Record<CrewSteerAction, string> = { message: 'Messaged', pause: 'Paused', stop: 'Stopped', resume: 'Resumed', approve: 'Approved', decline: 'Declined', retry: 'Retried' };
