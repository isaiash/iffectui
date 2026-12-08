import {
  Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode,
} from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from '../../../lib/utils';
import { Popover, PopoverAnchor } from '../../../components/ui/popover';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import './agent-tree.css';

export type TreeStatus = 'queued' | 'running' | 'waiting' | 'done' | 'failed' | 'stopped';

export type TreeTool = { name: string; icon: ReactNode };

export type TreeAgent = {
  id: string;
  name: string;
  task: string;
  model?: string;
  /** A small mark (usually the model's logo) in the card's corner tile. */
  avatar?: ReactNode;
  /** Small marks shown as overlapping tiles before the task. */
  tools?: TreeTool[];
  status: TreeStatus;
  /** What a waiting agent needs you to decide. */
  ask?: string;
  /** What went wrong for a failed agent. */
  error?: string;
  /** The agent's own spend – branches are summed by the component. */
  cost?: number;
  /** ms timestamps (same clock as `now`). */
  started?: number;
  ended?: number;
  children?: TreeAgent[];
};

export type TreeAction = 'approve' | 'reject' | 'retry' | 'dismiss';

export type AgentTreeProps = Omit<HTMLAttributes<HTMLElement>, 'title' | 'onSelect'> & {
  root: TreeAgent;
  collapsed?: string[];
  defaultCollapsed?: string[];
  onCollapsedChange?: (collapsed: string[]) => void;
  onResolve?: (agent: TreeAgent, action: TreeAction) => void;
  onSelect?: (agent: TreeAgent) => void;
  now?: number;
  formatCost?: (amount: number) => string;
  title?: string;
};

/* ---------- geometry (px), measured on the reference ---------- */
const CARD = 216;
const INDENT = 32; // a deeper level hangs this far right of its parent
const GAP_X = 8; // between first-level columns
const ELBOW = 20; // root connector turns this far below the root
const HANG_X = 21; // hanging connectors leave a card this far from its left edge
const HANG_Y = 20; // …and enter a child this far below its top
const NARROW = 560;
const STAGGER = 60;
const LEAVE_MS = 280;
const GLIDE_MS = 420;

const defaultCost = (n: number) => (n > 0 && n < 0.005 ? '<$0.01' : `$${n.toFixed(2)}`);
const fmtSpan = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const STATUS_LABEL: Record<TreeStatus, string> = {
  queued: 'Queued', running: 'Running', waiting: 'Needs you', done: 'Done', failed: 'Failed', stopped: 'Stopped',
};

/* ---------- icons (drawn for this component) ---------- */
function StatusGlyph({ status }: { status: TreeStatus }) {
  const p = { stroke: 'currentColor', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn('shrink-0', status === 'running' && 'agt-spin')}>
      {status === 'running' && (
        <>
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
          <path d="M12 3.5A8.5 8.5 0 0 1 20.5 12" {...p} strokeWidth="2.5" />
        </>
      )}
      {status === 'done' && <path d="M5 14l3.5 3.5L19 6.5" {...p} strokeWidth="2.4" />}
      {status === 'failed' && (
        <>
          <path d="M10.3 4.2 2.9 17.3A2 2 0 0 0 4.6 20.3h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" {...p} strokeWidth="2" />
          <path d="M12 9.5v4" {...p} strokeWidth="2.2" />
          <path d="M12 17h.01" {...p} strokeWidth="2.6" />
        </>
      )}
      {status === 'waiting' && (
        <>
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2.2" />
          <path d="M12 7.5V12l3 2" {...p} strokeWidth="2.2" />
        </>
      )}
      {status === 'stopped' && <rect x="6" y="6" width="12" height="12" rx="2.5" stroke="currentColor" strokeWidth="2.2" />}
      {status === 'queued' && <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2.2" strokeDasharray="3 3.3" />}
    </svg>
  );
}

function Chevron() {
  return (
    <svg className="agt-chev size-3 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M18 9s-4.4 6-6 6-6-6-6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Spark() {
  return (
    <span className="grid w-4 shrink-0 place-items-center text-[var(--agt-spark)]" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 14 14">
        <path d="M7 1.2C7.5 4.1 8.9 5.5 11.8 6 8.9 6.5 7.5 7.9 7 10.8 6.5 7.9 5.1 6.5 2.2 6 5.1 5.5 6.5 4.1 7 1.2Z" fill="currentColor" />
        <circle cx="11.6" cy="11.4" r="1.1" fill="currentColor" opacity="0.55" />
      </svg>
    </span>
  );
}

function StatusBadge({ status, bare }: { status: TreeStatus; bare?: boolean }) {
  return (
    <Badge
      data-tone={status}
      className={cn(
        'h-[18px] shrink-0 gap-1 rounded-[4px] border-0 bg-[var(--agt-cbg)] py-0 text-[11px] leading-4 font-medium text-[var(--agt-c)]',
        bare ? 'w-5 px-1' : 'pr-1.5 pl-1',
      )}
    >
      <StatusGlyph status={status} />
      {!bare && STATUS_LABEL[status]}
    </Badge>
  );
}

/* ---------- tree helpers ---------- */
type VNode = { agent: TreeAgent; depth: number; parent: string | null; children: VNode[]; leaving?: boolean };

const walk = (a: TreeAgent, fn: (a: TreeAgent) => void) => { fn(a); a.children?.forEach((c) => walk(c, fn)); };
const branchCost = (a: TreeAgent): number => (a.cost ?? 0) + (a.children ?? []).reduce((s, c) => s + branchCost(c), 0);
const branchLive = (a: TreeAgent): boolean => a.status === 'running' || (a.children ?? []).some(branchLive);
const descendants = (a: TreeAgent): number => (a.children ?? []).reduce((s, c) => s + 1 + descendants(c), 0);

function buildVisible(a: TreeAgent, folded: Set<string>, depth = 0, parent: string | null = null): VNode {
  return {
    agent: a, depth, parent,
    children: folded.has(a.id) ? [] : (a.children ?? []).map((c) => buildVisible(c, folded, depth + 1, a.id)),
  };
}
const flatten = (n: VNode, out: VNode[] = []) => { out.push(n); n.children.forEach((c) => flatten(c, out)); return out; };
const markLeaving = (n: VNode): VNode => ({ ...n, leaving: true, children: n.children.map(markLeaving) });

type Ghost = { node: VNode; parent: string; index: number; order: string[] };

/** Layout position of el relative to the tree (ignores transforms), plus its FLIP translate. */
function posOf(el: HTMLElement, tree: HTMLElement) {
  let x = 0; let y = 0; let e: HTMLElement | null = el;
  while (e && e !== tree) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
  const tr = getComputedStyle(el).translate;
  let tx = 0; let ty = 0;
  if (tr && tr !== 'none') { const [a, b] = tr.split(' ').map((v) => parseFloat(v) || 0); tx = a; ty = b ?? 0; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight, tx, ty };
}

export function AgentTree({
  root, collapsed, defaultCollapsed = [], onCollapsedChange, onResolve, onSelect, now: nowProp,
  formatCost = defaultCost, title = 'Agents', className, style, ...rest
}: AgentTreeProps) {
  const uid = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);

  /* ---------- folding (controlled or not) ---------- */
  const [ownFolded, setOwnFolded] = useState<string[]>(defaultCollapsed);
  const foldedList = collapsed ?? ownFolded;
  const folded = useMemo(() => new Set(foldedList), [foldedList]);
  const toggleFold = (id: string) => {
    const next = folded.has(id) ? foldedList.filter((x) => x !== id) : [...foldedList, id];
    if (!collapsed) setOwnFolded(next);
    onCollapsedChange?.(next);
  };

  /* ---------- clock ---------- */
  const anyRunning = useMemo(() => { let r = false; walk(root, (a) => { if (a.status === 'running') r = true; }); return r; }, [root]);
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined || !anyRunning) return;
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [nowProp, anyRunning]);
  const now = nowProp ?? tick;

  /* ---------- totals ---------- */
  const totals = useMemo(() => {
    const t = { agents: 0, running: 0, waiting: [] as TreeAgent[], failed: [] as TreeAgent[], cost: 0 };
    walk(root, (a) => {
      t.agents += 1; t.cost += a.cost ?? 0;
      if (a.status === 'running') t.running += 1;
      if (a.status === 'waiting') t.waiting.push(a);
      if (a.status === 'failed') t.failed.push(a);
    });
    return t;
  }, [root]);

  /* ---------- width → wide or indented layout ---------- */
  const [width, setWidth] = useState(760);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const narrow = width < NARROW;

  /* ---------- visible tree + agents that are leaving ---------- */
  const visible = useMemo(() => buildVisible(root, folded), [root, folded]);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const prevVisible = useRef<VNode | null>(null);
  useLayoutEffect(() => {
    const prev = prevVisible.current;
    prevVisible.current = visible;
    if (!prev || reduced()) return;
    const ids = new Set(flatten(visible).map((n) => n.agent.id));
    const leaving: Ghost[] = [];
    const scan = (n: VNode) => n.children.forEach((c, index) => {
      if (!ids.has(c.agent.id) && ids.has(n.agent.id)) {
        const order = flatten(c).map((x) => x.agent.id);
        leaving.push({ node: markLeaving(c), parent: n.agent.id, index, order });
      } else scan(c);
    });
    if (prev.agent.id === visible.agent.id) scan(prev);
    setGhosts((g) => {
      const keep = g.filter((x) => !x.order.some((id) => ids.has(id)));
      return leaving.length || keep.length !== g.length ? [...keep, ...leaving] : g;
    });
    if (leaving.length) {
      const total = leaving.reduce((s, l) => s + l.order.length, 0);
      const ms = LEAVE_MS + STAGGER * (total - 1) + 40;
      const gone = new Set(leaving.flatMap((l) => l.order));
      window.setTimeout(() => setGhosts((g) => g.filter((x) => !x.order.some((id) => gone.has(id)))), ms);
    }
  }, [visible]);

  /* merged = visible + ghosts in their old places */
  const merged = useMemo(() => {
    if (!ghosts.length) return visible;
    const byParent = new Map<string, Ghost[]>();
    ghosts.forEach((g) => byParent.set(g.parent, [...(byParent.get(g.parent) ?? []), g]));
    const merge = (n: VNode): VNode => {
      const kids = n.children.map(merge);
      (byParent.get(n.agent.id) ?? []).sort((a, b) => a.index - b.index).forEach((g) => {
        if (!kids.some((k) => k.agent.id === g.node.agent.id)) kids.splice(Math.min(g.index, kids.length), 0, g.node);
      });
      return { ...n, children: kids };
    };
    return merge(visible);
  }, [visible, ghosts]);

  /* leaving: bottom first, one beat apart */
  const leaveDelay = useMemo(() => {
    const m = new Map<string, number>();
    const all = flatten(merged).filter((n) => n.leaving).map((n) => n.agent.id).reverse();
    all.forEach((id, i) => m.set(id, i * STAGGER));
    return m;
  }, [merged]);

  /* entering: connector first, then the card, several one after another */
  const enter = useRef(new Map<string, { link: number; card: number }>());
  const rendered = useMemo(() => flatten(merged).filter((n) => !n.leaving).map((n) => n.agent.id), [merged]);
  const prevRendered = useRef<Set<string> | null>(null);
  {
    const before = prevRendered.current;
    let i = 0;
    rendered.forEach((id) => {
      if (!enter.current.has(id) && (!before || !before.has(id))) {
        const isRoot = id === merged.agent.id;
        enter.current.set(id, isRoot ? { link: 0, card: 0 } : { link: i * STAGGER, card: 160 + i * STAGGER });
        if (!isRoot) i += 1;
      }
    });
  }
  useLayoutEffect(() => {
    const set = new Set(rendered);
    prevRendered.current = set;
    // forget ids that left, so they animate in again when they come back
    [...enter.current.keys()].forEach((id) => { if (!set.has(id) && !leaveDelay.has(id)) enter.current.delete(id); });
  });

  /* ---------- deepest level → every card the same width ---------- */
  const maxDepth = useMemo(() => flatten(merged).reduce((d, n) => Math.max(d, n.depth), 0), [merged]);
  const level1 = merged.children.length;
  const hangDepth = Math.max(0, maxDepth - 1);
  let card = CARD;
  if (narrow) card = Math.max(120, Math.min(CARD, width - INDENT * maxDepth));
  else if (level1 > 0) card = Math.max(120, Math.min(CARD, (width - GAP_X * (level1 - 1)) / level1 - INDENT * hangDepth));
  const hangW = card + INDENT * hangDepth;

  /* ---------- connectors, measured from the cards ---------- */
  const cardEls = useRef(new Map<string, HTMLDivElement>());
  const linkEls = useRef(new Map<string, SVGPathElement>());
  const dotEls = useRef(new Map<string, SVGCircleElement>());
  const [box, setBox] = useState({ w: 0, h: 0 });
  const links = useMemo(() => flatten(merged).filter((n) => n.parent).map((n) => ({
    id: n.agent.id, parent: n.parent!, depth: n.depth, leaving: !!n.leaving,
    muted: n.agent.status === 'queued' || n.agent.status === 'stopped',
  })), [merged]);
  const dots = useMemo(() => flatten(merged).filter((n) => n.children.length).map((n) => ({
    id: n.agent.id, leaving: !!n.leaving || n.children.every((c) => c.leaving),
  })), [merged]);

  const measure = useCallback(() => {
    const tree = treeRef.current;
    if (!tree) return;
    const pos = new Map<string, ReturnType<typeof posOf>>();
    cardEls.current.forEach((el, id) => pos.set(id, posOf(el, tree)));
    const at = (id: string) => pos.get(id);
    const origin = (id: string, depth: number) => {
      const p = at(id)!;
      return !narrow && depth === 0
        ? { x: p.x + p.tx + p.w / 2, y: p.y + p.ty + p.h }
        : { x: p.x + p.tx + HANG_X, y: p.y + p.ty + p.h };
    };
    const depthOf = new Map(flatten(merged).map((n) => [n.agent.id, n.depth]));
    linkEls.current.forEach((path, id) => {
      const l = links.find((k) => k.id === id);
      if (!l || !at(id) || !at(l.parent)) return;
      const c = at(id)!;
      const o = origin(l.parent, depthOf.get(l.parent) ?? 0);
      let d: string;
      if (!narrow && (depthOf.get(l.parent) ?? 0) === 0) {
        const cx = c.x + c.tx + c.w / 2;
        const top = c.y + c.ty;
        const ey = o.y + ELBOW;
        const dx = cx - o.x;
        if (Math.abs(dx) < 0.5) d = `M${o.x} ${o.y}V${top}`;
        else {
          const r = Math.min(8, Math.abs(dx) / 2, ELBOW);
          const s = Math.sign(dx);
          d = `M${o.x} ${o.y}V${ey - r}Q${o.x} ${ey} ${o.x + s * r} ${ey}H${cx - s * r}Q${cx} ${ey} ${cx} ${ey + r}V${top}`;
        }
      } else {
        const ex = c.x + c.tx;
        const ey = c.y + c.ty + HANG_Y;
        const r = Math.min(5.5, Math.max(0, ex - o.x));
        d = `M${o.x} ${o.y}V${ey - r}Q${o.x} ${ey} ${o.x + r} ${ey}H${ex}`;
      }
      path.setAttribute('d', d);
    });
    dotEls.current.forEach((dot, id) => {
      if (!at(id)) return;
      const o = origin(id, depthOf.get(id) ?? 0);
      dot.setAttribute('cx', String(o.x));
      dot.setAttribute('cy', String(o.y));
    });
    setBox((b) => (b.w === tree.offsetWidth && b.h === tree.offsetHeight ? b : { w: tree.offsetWidth, h: tree.offsetHeight }));
  }, [links, merged, narrow]);

  /* ---------- FLIP: cards glide to their new place, connectors follow frame by frame ---------- */
  const lastPos = useRef(new Map<string, { x: number; y: number }>());
  const raf = useRef(0);
  useLayoutEffect(() => {
    const tree = treeRef.current;
    if (!tree) return;
    let moved = false;
    const next = new Map<string, { x: number; y: number }>();
    cardEls.current.forEach((el, id) => {
      const p = posOf(el, tree);
      next.set(id, { x: p.x, y: p.y });
      const was = lastPos.current.get(id);
      if (!was || reduced()) return;
      const fromX = was.x + p.tx - p.x;
      const fromY = was.y + p.ty - p.y;
      if (Math.abs(fromX) < 0.5 && Math.abs(fromY) < 0.5) return;
      el.getAnimations().filter((a) => (a as Animation & { id: string }).id === 'agt-glide').forEach((a) => a.cancel());
      const anim = el.animate([{ translate: `${fromX}px ${fromY}px` }, { translate: '0px 0px' }], { duration: GLIDE_MS, easing: 'cubic-bezier(0.32, 0.72, 0.24, 1)' });
      anim.id = 'agt-glide';
      moved = true;
    });
    lastPos.current = next;
    measure();
    if (moved) {
      cancelAnimationFrame(raf.current);
      const t0 = performance.now();
      const loop = () => { measure(); if (performance.now() - t0 < GLIDE_MS + 30) raf.current = requestAnimationFrame(loop); };
      raf.current = requestAnimationFrame(loop);
    }
  });
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  /* ---------- needs-you / failed window ---------- */
  const [open, setOpen] = useState<'waiting' | 'failed' | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const sumBtns = useRef(new Map<string, HTMLButtonElement>());
  const firstAnswer = useRef<HTMLButtonElement | null>(null);
  const items = open === 'waiting' ? totals.waiting : open === 'failed' ? totals.failed : [];
  const popOpen = !!open && items.length > 0;
  const toggle = (kind: 'waiting' | 'failed') => {
    opener.current = sumBtns.current.get(kind) ?? null;
    setOpen((o) => (o === kind ? null : kind));
  };
  const close = (refocus: boolean) => { const o = opener.current; setOpen(null); if (refocus) o?.focus(); };

  /* ---------- live summary for screen readers ---------- */
  const summary = [
    plural(totals.agents, 'agent'),
    totals.running ? `${totals.running} running` : '',
    totals.waiting.length ? `${totals.waiting.length} needs you` : '',
    totals.failed.length ? `${totals.failed.length} failed` : '',
  ].filter(Boolean).join(', ');
  const [said, setSaid] = useState(summary);
  useEffect(() => { const id = window.setTimeout(() => setSaid(summary), 600); return () => clearTimeout(id); }, [summary]);

  /* ---------- rendering ---------- */
  const renderCard = (n: VNode) => {
    const a = n.agent;
    const kids = a.children ?? [];
    const isFolded = folded.has(a.id);
    const cost = kids.length ? branchCost(a) : a.cost ?? 0;
    const live = kids.length ? branchLive(a) : a.status === 'running';
    const spent = a.started !== undefined ? (a.ended ?? (a.status === 'running' || a.status === 'waiting' ? now : a.started)) - a.started : undefined;
    const e = enter.current.get(a.id);
    const leaving = n.leaving;
    const selectable = !!onSelect && !leaving;
    return (
      <div
        ref={(el) => { if (el) cardEls.current.set(a.id, el); else cardEls.current.delete(a.id); }}
        className={cn('agt-node relative grid gap-1.5 rounded-[8px] bg-[var(--agt-card)] px-2.5 pt-2.5 pb-2 text-[var(--agt-text)] shadow-[var(--agt-shadow)]', selectable && 'cursor-pointer')}
        style={{ width: card, animationDelay: leaving ? `${leaveDelay.get(a.id) ?? 0}ms` : e ? `${e.card}ms` : undefined } as CSSProperties}
        data-status={a.status}
        data-enter={!leaving && e ? '' : undefined}
        data-leave={leaving ? '' : undefined}
        data-muted={a.status === 'queued' || a.status === 'stopped' ? '' : undefined}
        data-select={selectable ? '' : undefined}
        tabIndex={selectable ? 0 : undefined}
        onClick={selectable ? () => onSelect!(a) : undefined}
        onKeyDown={selectable ? (ev: KeyboardEvent) => { if (ev.key === 'Enter' && ev.target === ev.currentTarget) { ev.preventDefault(); onSelect!(a); } } : undefined}
      >
        <div className="flex h-[30px] min-w-0 items-center gap-2">
          {a.avatar && (
            <span className="grid size-[22px] shrink-0 place-items-center rounded-[6px] bg-[var(--agt-card)] text-[var(--agt-title)] shadow-[var(--agt-shadow)] [&>svg]:size-[13px]">{a.avatar}</span>
          )}
          <span className="grid min-w-0 flex-1">
            <span className="truncate text-[13px] leading-4 font-medium text-[var(--agt-title)]" dir="auto">{a.name}</span>
            {a.model && <span className="truncate text-[11px] leading-[14px] text-[var(--agt-mute)]" dir="auto">{a.model}</span>}
          </span>
          <span className="self-start"><StatusBadge status={a.status} /></span>
        </div>
        <p className="-mx-0.5 -mt-0.5 -mb-[3px] line-clamp-2 overflow-hidden px-0.5 pt-0.5 pb-[3px] text-xs leading-4 text-[var(--agt-text)]" dir="auto" title={a.task}>
          {a.tools && a.tools.length > 0 && (
            <span className="mr-1.5 inline-flex align-top" aria-label={`Tools: ${a.tools.map((t) => t.name).join(', ')}`} role="img">
              {a.tools.map((t) => (
                <span key={t.name} title={t.name} className="agt-tool grid size-4 place-items-center rounded-[4px] bg-[var(--agt-card)] text-[var(--agt-title)] shadow-[var(--agt-shadow)] [&>svg]:size-2.5">{t.icon}</span>
              ))}
            </span>
          )}
          {a.task}
        </p>
        <div className="flex h-5 min-w-0 items-center gap-1.5">
          <span className="min-w-0 flex-1 truncate text-[11px] leading-4 tabular-nums">
            <span className="agt-amount font-medium text-[var(--agt-strong)]" data-live={live ? '' : undefined}>{formatCost(cost)}</span>
            {spent !== undefined && <span className="text-[var(--agt-mute)]"> · {fmtSpan(spent)}</span>}
          </span>
          {kids.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              className="agt-fold h-5 gap-0.5 tabular-nums rounded-[5px] pr-1 pl-1.5 text-[11px] leading-5 font-medium text-[var(--agt-mute)] has-[>svg]:pr-1 has-[>svg]:pl-1.5 hover:bg-transparent hover:text-[var(--agt-mute)]"
              aria-expanded={!isFolded}
              aria-label={isFolded ? `Show ${descendants(a)} sub-agents of ${a.name}` : `Fold the sub-agents of ${a.name}`}
              tabIndex={leaving ? -1 : undefined}
              onClick={() => toggleFold(a.id)}
            >
              {isFolded ? `+${descendants(a)}` : kids.length}
              <Chevron />
            </Button>
          )}
        </div>
      </div>
    );
  };

  const treeitem = (n: VNode, inner: ReactNode, extra?: { className?: string; style?: CSSProperties; owns?: string }) => (
    <div
      key={n.agent.id}
      role="treeitem"
      aria-label={`${n.agent.name}: ${STATUS_LABEL[n.agent.status]}`}
      aria-expanded={(n.agent.children ?? []).length ? !folded.has(n.agent.id) : undefined}
      aria-owns={extra?.owns}
      aria-hidden={n.leaving || undefined}
      aria-level={n.depth + 1}
      className={extra?.className}
      style={extra?.style}
    >
      {inner}
    </div>
  );

  /* a card with its sub-agents hanging below it */
  const hang = (n: VNode, w?: number): ReactNode => treeitem(n, (
    <>
      {renderCard(n)}
      {n.children.length > 0 && (
        <div role="group" className="grid gap-3" style={{ paddingLeft: INDENT }}>
          {n.children.map((c) => hang(c))}
        </div>
      )}
    </>
  ), { className: 'grid content-start gap-3', style: w ? { width: w } : undefined });

  const levelId = `${uid}-level`;
  const rootNode = merged;

  return (
    <section
      {...rest}
      ref={rootRef}
      aria-label={title}
      className={cn('aui-agent-tree relative w-full max-w-[760px] text-[13px] leading-5', className)}
      style={style}
    >
      <Popover open={popOpen} onOpenChange={(o) => { if (!o) close(false); }}>
        <PopoverAnchor asChild>
          <header className="relative flex h-5 items-center gap-2">
            <Spark />
            <span className="min-w-0 flex-1 truncate text-[13px] leading-5 font-medium text-[var(--agt-title)]">{title}</span>
            <span className="flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1 text-xs leading-4 whitespace-nowrap tabular-nums">
              <span className="text-[var(--agt-mute)]">{plural(totals.agents, 'agent')}</span>
              {totals.running > 0 && <span className="text-[var(--agt-run)]">{totals.running} running</span>}
              {(['waiting', 'failed'] as const).map((k) => {
                const n = k === 'waiting' ? totals.waiting.length : totals.failed.length;
                if (!n) return null;
                return (
                  <Button
                    key={k}
                    ref={(el) => { if (el) sumBtns.current.set(k, el); else sumBtns.current.delete(k); }}
                    type="button"
                    variant="ghost"
                    data-tone={k}
                    className="agt-sum-btn -my-[3px] h-[22px] gap-0.5 rounded-[5px] bg-[var(--agt-cbg)] pr-1 pl-[7px] text-xs leading-4 font-medium text-[var(--agt-c)] has-[>svg]:pr-1 has-[>svg]:pl-[7px] hover:text-[var(--agt-c)]"
                    aria-haspopup="dialog"
                    aria-expanded={popOpen && open === k}
                    onClick={() => toggle(k)}
                  >
                    {k === 'waiting' ? `${n} needs you` : `${n} failed`}
                    <Chevron />
                  </Button>
                );
              })}
              <span className="min-w-[44px] text-right">
                <span className="agt-amount font-medium text-[var(--agt-strong)]" data-live={anyRunning ? '' : undefined}>{formatCost(totals.cost)}</span>
              </span>
            </span>
          </header>
        </PopoverAnchor>

        <PopoverPrimitive.Content
          role="dialog"
          aria-label={open === 'failed' ? 'Agents that failed' : 'Agents that need you'}
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={8}
          className="agt-pop z-50 grid w-[300px] max-w-[calc(100vw-16px)] gap-1 rounded-[10px] bg-[var(--agt-card)] p-1.5 text-[var(--agt-text)] shadow-[var(--agt-pop-shadow)] outline-none"
          onOpenAutoFocus={(e) => { e.preventDefault(); firstAnswer.current?.focus(); }}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => { e.preventDefault(); close(true); }}
          onPointerDownOutside={(e) => { if ([...sumBtns.current.values()].some((b) => b.contains(e.target as Node))) e.preventDefault(); }}
        >
          {items.map((a, i) => {
            const waiting = a.status === 'waiting';
            const answers: [TreeAction, string][] = waiting ? [['reject', 'Reject'], ['approve', 'Approve']] : [['dismiss', 'Dismiss'], ['retry', 'Retry']];
            return (
              <div key={a.id} className="grid gap-1 rounded-[7px] p-2">
                <span className="flex min-w-0 items-center gap-2">
                  <StatusBadge status={a.status} bare />
                  <span className="shrink-0 text-[13px] leading-5 font-medium text-[var(--agt-title)]" dir="auto">{a.name}</span>
                  <span className="min-w-0 truncate text-xs leading-5 text-[var(--agt-mute)]" dir="auto">{a.task}</span>
                </span>
                {(waiting ? a.ask : a.error) && (
                  <span className="pl-7 text-xs leading-4 text-[var(--agt-text)]" dir="auto">{waiting ? a.ask : a.error}</span>
                )}
                <span className="mt-1.5 flex justify-end gap-1.5">
                  {answers.map(([action, label], j) => (
                    <Button
                      key={action}
                      ref={i === 0 && j === 1 ? (el) => { firstAnswer.current = el; } : undefined}
                      type="button"
                      variant="ghost"
                      className={cn(
                        'agt-btn h-7 rounded-[6px] px-2.5 text-[13px] leading-5 font-medium',
                        j === 1
                          ? 'bg-[var(--agt-primary)] text-[var(--agt-primary-fg)] hover:bg-[var(--agt-primary)] hover:text-[var(--agt-primary-fg)]'
                          : 'bg-[var(--agt-card)] text-[var(--agt-strong)] shadow-[var(--agt-shadow)] hover:bg-[var(--agt-card)] hover:text-[var(--agt-strong)]',
                      )}
                      onClick={() => onResolve?.(a, action)}
                    >
                      {label}
                    </Button>
                  ))}
                </span>
              </div>
            );
          })}
        </PopoverPrimitive.Content>
      </Popover>

      <div ref={treeRef} role="tree" aria-label={title} className="relative mt-4 grid">
        <svg className="pointer-events-none absolute top-0 left-0 overflow-visible" width={box.w} height={box.h} aria-hidden="true">
          {links.map((l) => (
            <path
              key={l.id}
              ref={(el) => { if (el) linkEls.current.set(l.id, el); else linkEls.current.delete(l.id); }}
              className="agt-link"
              pathLength={1}
              data-enter={!l.leaving && enter.current.get(l.id) ? '' : undefined}
              data-leave={l.leaving ? '' : undefined}
              data-muted={l.muted ? '' : undefined}
              style={{ animationDelay: l.leaving ? `${leaveDelay.get(l.id) ?? 0}ms` : `${enter.current.get(l.id)?.link ?? 0}ms` }}
            />
          ))}
        </svg>

        {narrow ? (
          hang(rootNode)
        ) : (
          <>
            {treeitem(rootNode, renderCard(rootNode), { className: 'grid justify-self-center', style: { width: rootNode.children.length ? hangW : card }, owns: rootNode.children.length ? levelId : undefined })}
            {rootNode.children.length > 0 && (
              <div id={levelId} role="group" className="relative mt-10 flex items-start justify-center" style={{ gap: GAP_X }}>
                {rootNode.children.map((c) => <Fragment key={c.agent.id}>{hang(c, hangW)}</Fragment>)}
              </div>
            )}
          </>
        )}

        <svg className="pointer-events-none absolute top-0 left-0 overflow-visible" width={box.w} height={box.h} aria-hidden="true">
          {dots.map((d) => (
            <circle
              key={d.id}
              ref={(el) => { if (el) dotEls.current.set(d.id, el); else dotEls.current.delete(d.id); }}
              className="agt-dot"
              r={3.25}
              data-leave={d.leaving ? '' : undefined}
            />
          ))}
        </svg>
      </div>

      <p className="sr-only" role="status" aria-live="polite">{said}</p>
    </section>
  );
}
