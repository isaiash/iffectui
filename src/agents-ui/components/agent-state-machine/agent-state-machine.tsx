import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type HTMLAttributes, type MouseEvent as ReactMouseEvent, type ReactNode,
} from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from '../../../lib/utils';
import { Popover, PopoverAnchor } from '../../../components/ui/popover';
import { Button } from '../../../components/ui/button';
import './agent-state-machine.css';

export type MachineTool = {
  name: string;
  logo?: ReactNode;
  /** What the tool is used for in this state – shown after the name in the state's card. */
  note?: string;
};

export type MachineState = {
  id: string;
  label: string;
  /** waiting – amber, can be approved in its card; error – red; final – bullseye, green once reached. */
  kind?: 'normal' | 'waiting' | 'error' | 'final';
  description?: string;
  /** Colour of the state's icon. */
  color?: string;
  tools?: MachineTool[];
  /** ms spent in the state so far. */
  time?: number;
  /** How often the run entered the state. */
  visits?: number;
  /** Pin the state to a column / row (0-based). */
  col?: number;
  row?: number;
};

export type MachineTransition = {
  from: string;
  to: string;
  /** What triggers it – "needs data", "tool result". */
  label: string;
  count?: number;
  detail?: string;
  id?: string;
};

export type MachineAgent = { id?: string; name: string; model?: string; logo?: ReactNode };

export type MachineSelection = { state: MachineState } | { transition: MachineTransition } | null;

export type AgentStateMachineProps = Omit<HTMLAttributes<HTMLElement>, 'title' | 'onSelect'> & {
  states: MachineState[];
  transitions: MachineTransition[];
  /** The state the agent is in now. */
  current?: string;
  agent?: MachineAgent;
  onApprove?: (state: MachineState) => void;
  onReject?: (state: MachineState) => void;
  onSelect?: (selection: MachineSelection) => void;
  formatTime?: (ms: number) => string;
  /** Heading instead of the agent's name. */
  title?: string;
};

/* ---------- geometry (px) ---------- */
const CARD_W = 150;
const CARD_H = 58;
const ROW_GAP = 58;
const LEFT = 44; // room for the start dot
const RIGHT = 4;
const MIN_GAP = 30;
const LOOP_H = 20; // first lane above / below the cards
const LANE = 28; // every further lane
const PAD_TOP = 16;
const PAD_BOTTOM = 22;
const CORNER = 6;
const LIGHT_LAYERS = 8;

const defaultTime = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
};
const num = (n: number) => n.toLocaleString('en-US');
const short = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}K` : num(n));
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const times = (n: number) => (n === 0 ? 'never' : n === 1 ? '1 time' : `${num(n)} times`);
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

type Pt = [number, number];
type MNode = MachineState & { index: number; c: number; r: number; x: number; y: number };
type Edge = {
  key: string; t: MachineTransition; index: number; from: MNode; to: MNode; count: number;
  d: string; dot: Pt; head: string; chip: Pt; kind: 'self' | 'back' | 'forward';
};

/** A polyline with rounded corners. */
function pathOf(pts: Pt[]) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i - 1]; const [px, py] = pts[i]; const [bx, by] = pts[i + 1];
    const l1 = Math.hypot(px - ax, py - ay); const l2 = Math.hypot(bx - px, by - py);
    const r = Math.min(CORNER, l1 / 2, l2 / 2);
    const p1: Pt = [px - ((px - ax) / (l1 || 1)) * r, py - ((py - ay) / (l1 || 1)) * r];
    const p2: Pt = [px + ((bx - px) / (l2 || 1)) * r, py + ((by - py) / (l2 || 1)) * r];
    d += ` L${p1[0]} ${p1[1]} Q${px} ${py} ${p2[0]} ${p2[1]}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last[0]} ${last[1]}`;
}

/** Arrow head whose tip sits at (x, y), pointing r / l / d / u. */
function headAt(x: number, y: number, dir: 'r' | 'l' | 'd' | 'u') {
  if (dir === 'r') return `M${x - 7} ${y - 4}L${x} ${y}L${x - 7} ${y + 4}Z`;
  if (dir === 'l') return `M${x + 7} ${y - 4}L${x} ${y}L${x + 7} ${y + 4}Z`;
  if (dir === 'd') return `M${x - 4} ${y - 7}L${x} ${y}L${x + 4} ${y - 7}Z`;
  return `M${x - 4} ${y + 7}L${x} ${y}L${x + 4} ${y + 7}Z`;
}

/* ---------- small marks ---------- */
function PixelMark({ size, live }: { size: 'sm' | 'md'; live: boolean }) {
  const sm = size === 'sm';
  return (
    <span
      className={cn('asm-mark grid shrink-0 content-center justify-center', sm ? 'size-3 grid-cols-[2.5px_2.5px_2.5px] gap-px' : 'size-4 grid-cols-[3px_3px_3px] gap-[1.5px]')}
      data-live={live ? '' : undefined}
      aria-hidden="true"
    >
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} className={sm ? 'size-[2.5px]' : 'size-[3px]'} style={{ animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 120}ms` }} />
      ))}
    </span>
  );
}

function Glyph({ kind }: { kind: MachineState['kind'] }) {
  return (
    <svg className="asm-glyph size-3 shrink-0" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {kind === 'waiting' ? (
        <>
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
          <path d="M12 7.5V12l3 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : kind === 'error' ? (
        <>
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
          <path d="m9.5 9.5 5 5m0-5-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : kind === 'final' ? (
        <>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="4" fill="currentColor" />
        </>
      ) : (
        <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="2.2" />
      )}
    </svg>
  );
}

function Tile({ children, title }: { children?: ReactNode; title?: string }) {
  return (
    <span className="asm-tile grid size-[18px] shrink-0 place-items-center rounded-[5px] text-[9px] leading-none font-medium" title={title} aria-hidden="true">
      {children}
    </span>
  );
}

function ArrowIcon() {
  return (
    <svg className="size-3 shrink-0 text-[color:var(--asm-mute)]" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h13m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- component ---------- */
export function AgentStateMachine({
  states, transitions, current, agent, onApprove, onReject, onSelect, formatTime = defaultTime, title, className, ...rest
}: AgentStateMachineProps) {
  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(760);
  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const read = () => setWidth(Math.max(1, el.clientWidth));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---------- clean input ---------- */
  const list = useMemo(() => {
    const seen = new Set<string>();
    return states.filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
  }, [states]);
  const byId = useMemo(() => new Map(list.map((s) => [s.id, s])), [list]);
  const links = useMemo(() => {
    const seen = new Set<string>();
    return transitions.filter((t) => {
      if (!byId.has(t.from) || !byId.has(t.to)) return false;
      const key = t.id ?? `${t.from}>${t.to}:${t.label}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [transitions, byId]);

  /* ---------- layout ---------- */
  const layout = useMemo(() => {
    // Columns: pinned, else the distance from the first state; unreachable states go after the rest.
    const depth = new Map<string, number>();
    if (list[0]) {
      depth.set(list[0].id, 0);
      const queue = [list[0].id];
      while (queue.length) {
        const id = queue.shift()!;
        for (const t of links) if (t.from === id && !depth.has(t.to)) { depth.set(t.to, depth.get(id)! + 1); queue.push(t.to); }
      }
    }
    const maxDepth = Math.max(0, ...depth.values(), ...list.map((s) => (isNum(s.col) ? s.col : 0)));
    const taken = new Set<string>();
    const cells = list.map((s) => {
      const c = isNum(s.col) ? Math.max(0, Math.floor(s.col)) : depth.get(s.id) ?? maxDepth + 1;
      let r = isNum(s.row) ? Math.max(0, Math.floor(s.row)) : 0;
      if (!isNum(s.row)) while (taken.has(`${c}:${r}`)) r += 1;
      taken.add(`${c}:${r}`);
      return { c, r };
    });
    const cols = Math.max(1, ...cells.map((p) => p.c + 1));
    const rows = Math.max(1, ...cells.map((p) => p.r + 1));

    // Spare room widens the column gaps; short of room the whole diagram scales down.
    const natural = LEFT + RIGHT + cols * CARD_W + (cols - 1) * MIN_GAP;
    const scale = width >= natural ? 1 : width / natural;
    const inner = scale === 1 ? width : natural;
    const gap = cols > 1 ? (inner - LEFT - RIGHT - cols * CARD_W) / (cols - 1) : 0;
    const colX = (c: number) => LEFT + c * (CARD_W + gap);

    // Lanes above (self loops first, then lines back over the top) and below the cards.
    type Lane = { lo: number; hi: number }[];
    const top: Lane[] = []; const bottom: Lane[] = [];
    const place = (lanes: Lane[], lo: number, hi: number, from = 0) => {
      for (let l = from; ; l++) {
        if (!lanes[l]) lanes[l] = [];
        if (lanes[l].every((s) => hi + 6 < s.lo || lo - 6 > s.hi)) { lanes[l].push({ lo, hi }); return l; }
      }
    };
    const nodesPre = list.map((s, index) => ({ ...s, index, c: cells[index].c, r: cells[index].r, x: colX(cells[index].c) }));
    const nodeOf = new Map(nodesPre.map((n) => [n.id, n]));
    const laneOf = new Map<number, { side: 'top' | 'bottom'; level: number }>();
    links.forEach((t, i) => {
      const a = nodeOf.get(t.from)!; const b = nodeOf.get(t.to)!;
      if (a.id === b.id && a.r === 0) laneOf.set(i, { side: 'top', level: place(top, a.x + 48, a.x + 102) });
    });
    const backs = links.map((t, i) => ({ t, i, a: nodeOf.get(t.from)!, b: nodeOf.get(t.to)! }))
      .filter(({ a, b }) => b.c < a.c)
      .sort((p, q) => (p.a.x - p.b.x) - (q.a.x - q.b.x));
    backs.forEach(({ i, a, b }) => {
      const lo = b.x + 89; const hi = a.x + 61;
      if (a.r === 0 && b.r === 0) laneOf.set(i, { side: 'top', level: place(top, lo, hi, 1) });
      else laneOf.set(i, { side: 'bottom', level: place(bottom, lo, hi) });
    });
    links.forEach((t, i) => {
      const a = nodeOf.get(t.from)!;
      if (a.id === t.to && a.r !== 0) laneOf.set(i, { side: 'top', level: -1 });
    });
    const topLanes = top.length; const bottomLanes = bottom.length;
    const padTop = PAD_TOP + (topLanes ? LOOP_H + LANE * (topLanes - 1) : 0);
    const rowsBottom = padTop + rows * CARD_H + (rows - 1) * ROW_GAP;
    const height = rowsBottom + PAD_BOTTOM + (bottomLanes ? LOOP_H + LANE * (bottomLanes - 1) : 0);

    const nodes: MNode[] = nodesPre.map((n) => ({ ...n, y: padTop + n.r * (CARD_H + ROW_GAP) }));
    const node = new Map(nodes.map((n) => [n.id, n]));

    const edges: Edge[] = links.map((t, i) => {
      const a = node.get(t.from)!; const b = node.get(t.to)!;
      const key = t.id ?? `${t.from}>${t.to}:${t.label}`;
      const count = isNum(t.count) ? Math.max(0, t.count) : 0;
      const lane = laneOf.get(i);
      let pts: Pt[]; let head: string; let chip: Pt; let kind: Edge['kind'] = 'forward';
      if (a.id === b.id) {
        kind = 'self';
        const ly = a.y - LOOP_H - LANE * Math.max(0, (lane?.level ?? 0));
        pts = [[a.x + 102, a.y], [a.x + 102, ly], [a.x + 48, ly], [a.x + 48, a.y - 7]];
        head = headAt(a.x + 48, a.y - 1, 'd');
        chip = [a.x + 75, ly];
      } else if (b.c === a.c) {
        if (b.r > a.r) {
          const x = a.x + 93;
          pts = [[x, a.y + CARD_H], [x, b.y - 7]]; head = headAt(x, b.y - 1, 'd');
          chip = [x, (a.y + CARD_H + b.y) / 2];
        } else {
          const x = a.x + 57;
          pts = [[x, a.y], [x, b.y + CARD_H + 7]]; head = headAt(x, b.y + CARD_H + 1, 'u');
          chip = [x, (a.y + b.y + CARD_H) / 2];
        }
      } else if (b.c > a.c) {
        const sy = a.y + CARD_H / 2; const ty = b.y + CARD_H / 2;
        if (sy === ty) {
          pts = [[a.x + CARD_W, sy], [b.x - 7, ty]];
          chip = [(a.x + CARD_W + b.x) / 2, sy];
        } else {
          const xm = a.x + CARD_W + gap / 2;
          pts = [[a.x + CARD_W, sy], [xm, sy], [xm, ty], [b.x - 7, ty]];
          chip = [xm, (sy + ty) / 2];
        }
        head = headAt(b.x - 1, ty, 'r');
      } else {
        kind = 'back';
        const x1 = a.x + 61; const x2 = b.x + 89;
        if (lane?.side === 'top') {
          const ly = a.y - LOOP_H - LANE * lane.level;
          pts = [[x1, a.y], [x1, ly], [x2, ly], [x2, b.y - 7]]; head = headAt(x2, b.y - 1, 'd');
          chip = [(x1 + x2) / 2, ly];
        } else {
          const ly = rowsBottom + LOOP_H + LANE * (lane?.level ?? 0);
          pts = [[x1, a.y + CARD_H], [x1, ly], [x2, ly], [x2, b.y + CARD_H + 7]]; head = headAt(x2, b.y + CARD_H + 1, 'u');
          chip = [(x1 + x2) / 2, ly];
        }
      }
      return { key, t, index: i, from: a, to: b, count, d: pathOf(pts), dot: pts[0], head, chip, kind };
    });

    const first = nodes[0];
    const start = first ? { y: first.y + CARD_H / 2, x: first.x } : null;
    return { nodes, node, edges, inner, scale, height, start };
  }, [list, links, width]);
  const { nodes, node, edges, inner, scale, height, start } = layout;

  /* ---------- which transition was just taken ---------- */
  const prevCounts = useRef<Map<string, number> | null>(null);
  const prevCurrent = useRef<string | undefined>(current);
  const [last, setLast] = useState<{ key: string; n: number } | null>(null);
  useLayoutEffect(() => {
    const before = prevCounts.current;
    const now = new Map(edges.map((e) => [e.key, e.count]));
    prevCounts.current = now;
    const was = prevCurrent.current;
    prevCurrent.current = current;
    if (!before) return;
    const grew = edges.filter((e) => e.count > (before.get(e.key) ?? 0));
    const shrank = edges.some((e) => e.count < (before.get(e.key) ?? 0));
    let hit = grew.find((e) => e.to.id === current) ?? grew[0];
    if (!hit && was !== current && !shrank) hit = edges.find((e) => e.from.id === was && e.to.id === current);
    if (hit) setLast((l) => ({ key: hit!.key, n: (l?.n ?? 0) + 1 }));
    else if (shrank || (was !== current && !edges.some((e) => e.from.id === was && e.to.id === current))) setLast(null);
  }, [edges, current]);
  const lastEdge = last ? edges.find((e) => e.key === last.key && e.to.id === current) : undefined;

  /* the light running along the transition */
  const lightRef = useRef<SVGGElement>(null);
  const [lightOn, setLightOn] = useState<number | null>(null);
  useEffect(() => { if (last && !reduced()) setLightOn(last.n); }, [last]);
  useLayoutEffect(() => {
    const g = lightRef.current;
    if (!g || lightOn === null) return;
    const paths = [...g.querySelectorAll('path')];
    const L = paths[0]?.getTotalLength() ?? 0;
    const tail = LIGHT_LAYERS * 7;
    const anims = paths.map((p, k) => {
      const dash = (k + 1) * 7;
      p.style.strokeDasharray = `${dash} ${L + tail * 2}`;
      return p.animate([{ strokeDashoffset: dash }, { strokeDashoffset: dash - (L + tail) }], { duration: 520, easing: 'cubic-bezier(0.45, 0, 0.3, 1)', fill: 'forwards' });
    });
    anims[0]?.finished.then(() => setLightOn((n) => (n === lightOn ? null : n))).catch(() => {});
    return () => anims.forEach((a) => a.cancel());
  }, [lightOn]);

  /* ---------- hover / focus / open ---------- */
  type Target = { type: 'state'; id: string } | { type: 'edge'; key: string };
  const [hover, setHover] = useState<Target | null>(null);
  const [open, setOpen] = useState<Target | null>(null);
  const [kbd, setKbd] = useState(false);
  const triggers = useRef(new Map<string, HTMLButtonElement>());
  const anchor = useRef<HTMLButtonElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const focusT = hover ?? open;
  const lit = useMemo(() => {
    if (!focusT) return null;
    const st = new Set<string>(); const ed = new Set<string>();
    if (focusT.type === 'state') {
      st.add(focusT.id);
      edges.forEach((e) => { if (e.from.id === focusT.id || e.to.id === focusT.id) { ed.add(e.key); st.add(e.from.id); st.add(e.to.id); } });
      if (nodes[0]?.id === focusT.id) ed.add('start');
    } else {
      const e = edges.find((x) => x.key === focusT.key);
      if (e) { ed.add(e.key); st.add(e.from.id); st.add(e.to.id); }
    }
    return { st, ed };
  }, [focusT, edges, nodes]);

  const openState = open?.type === 'state' ? node.get(open.id) : undefined;
  const openEdge = open?.type === 'edge' ? edges.find((e) => e.key === open.key) : undefined;
  useEffect(() => {
    if (open && !openState && !openEdge) setOpen(null);
  }, [open, openState, openEdge]);

  const select = useCallback((t: Target | null) => {
    if (!onSelect) return;
    if (!t) onSelect(null);
    else if (t.type === 'state') { const s = byId.get(t.id); if (s) onSelect({ state: s }); }
    else { const e = edges.find((x) => x.key === t.key); if (e) onSelect({ transition: e.t }); }
  }, [onSelect, byId, edges]);

  const close = useCallback((returnFocus: boolean) => {
    const el = anchor.current;
    setOpen(null);
    select(null);
    if (returnFocus && el) requestAnimationFrame(() => el.focus());
  }, [select]);

  const toggle = (t: Target, key: string, e: ReactMouseEvent) => {
    const same = open && (open.type === t.type) && (t.type === 'state' ? (open as { id: string }).id === t.id : (open as { key: string }).key === t.key);
    if (same) { close(false); return; }
    anchor.current = triggers.current.get(key) ?? null;
    setKbd(e.detail === 0);
    setOpen(t);
    select(t);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); close(true); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  /* ---------- header ---------- */
  const cur = current ? node.get(current) : undefined;
  const total = edges.reduce((s, e) => s + e.count, 0);
  const curKind = cur?.kind ?? 'normal';
  const badge = !cur ? null : curKind === 'waiting' ? cur.label : curKind === 'error' ? 'Failed' : curKind === 'final' ? 'Done' : `Running · ${cur.label}`;
  const heading = title ?? agent?.name ?? 'Agent';

  const stateLabel = (n: MNode) => {
    const visits = isNum(n.visits) ? n.visits : 0;
    const isNow = n.id === current;
    if (!visits && !isNow) return `${n.label}, not reached yet`;
    const parts = [`${n.label}${isNow ? ' – current state' : ''}`, `entered ${times(visits)}`];
    if (isNum(n.time)) parts.push(formatTime(n.time));
    return parts.join(', ');
  };
  const metaOf = (n: MNode) => {
    const visits = isNum(n.visits) ? n.visits : 0;
    if (!visits) return n.id === current ? (isNum(n.time) ? formatTime(n.time) : 'Now') : 'Not reached';
    return isNum(n.time) ? `${formatTime(n.time)} · ${short(visits)}×` : `${short(visits)}×`;
  };

  const dimState = (id: string) => (lit && !lit.st.has(id) ? '' : undefined);
  const dimEdge = (key: string) => (lit && !lit.ed.has(key) ? '' : undefined);
  const hotEdge = (key: string) => (lit && lit.ed.has(key) ? '' : undefined);

  const outOf = (id: string) => edges.filter((e) => e.from.id === id);
  const share = (e: Edge) => {
    const sum = outOf(e.from.id).reduce((s, x) => s + x.count, 0);
    return sum ? `${Math.round((e.count / sum) * 100)}%` : '–';
  };

  const canApprove = !!(openState && openState.kind === 'waiting' && openState.id === current && (onApprove || onReject));

  return (
    <section
      {...rest}
      ref={rootRef}
      aria-label={`${heading} – states`}
      className={cn('aui-agent-state-machine relative grid w-full gap-[18px] rounded-[14px] bg-card px-[22px] pt-5 pb-[18px] text-[13px] leading-5 tracking-[-0.15px] shadow-aui-card', className)}
    >
      <Popover open={!!open} onOpenChange={(o) => { if (!o) close(false); }}>
        <PopoverAnchor virtualRef={anchor as React.RefObject<HTMLElement>} />

        {/* header */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <PixelMark size="md" live={curKind !== 'final'} />
            <b className="truncate text-[13px] leading-5 font-medium text-[color:var(--asm-title)]">{heading}</b>
            {agent?.model && (
              <span className="flex min-w-0 items-center gap-[5px]">
                {agent.logo && <Tile>{agent.logo}</Tile>}
                <span className="truncate text-xs leading-5 text-[color:var(--asm-mute)]">{agent.model}</span>
              </span>
            )}
          </span>
          <span className="flex shrink-0 items-center gap-2.5">
            <span className="text-xs leading-4 text-[color:var(--asm-mute)] tabular-nums">{`${num(total)} transition${total === 1 ? '' : 's'}`}</span>
            {badge && (
              <span className="asm-badge flex h-5 items-center gap-[5px] overflow-hidden rounded-[5px] px-[7px] text-xs leading-4 font-medium" data-state={curKind} role="status">
                {curKind === 'normal' && <span className="asm-pulse size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />}
                {badge}
              </span>
            )}
          </span>
        </div>

        {/* diagram */}
        <div ref={trackRef} className="overflow-hidden" style={{ height: height * scale }}>
          <div className="relative origin-top-left" style={{ width: inner, height, transform: scale === 1 ? undefined : `scale(${scale})` }}>
            <svg className="absolute inset-0 overflow-visible" width={inner} height={height} aria-hidden="true">
              {start && (
                <g className="asm-edge asm-edge-start" data-taken="" data-dim={dimEdge('start')} data-hot={hotEdge('start')}>
                  <circle className="asm-start" cx={start.x - 36} cy={start.y} r={6} />
                  <path className="asm-line" d={`M${start.x - 30} ${start.y}H${start.x - 7}`} style={{ animationDelay: '0ms' }} />
                  <path className="asm-head" d={headAt(start.x - 1, start.y, 'r')} style={{ animationDelay: '560ms' }} />
                </g>
              )}
              {edges.map((e, k) => {
                const isLast = lastEdge?.key === e.key;
                return (
                  <g key={e.key} className="asm-edge" data-taken={e.count > 0 ? '' : undefined} data-last={isLast ? '' : undefined} data-hot={!isLast ? hotEdge(e.key) : undefined} data-dim={dimEdge(e.key)}>
                    <path
                      className="asm-line"
                      d={e.d}
                      style={{ animationDelay: `${k * 10}ms` }}
                    />
                    <path className="asm-head" d={e.head} style={{ animationDelay: `${560 + k * 50}ms` }} />
                    {isLast && lightOn !== null && (
                      <g ref={lightRef} key={lightOn} className="asm-light">
                        {Array.from({ length: LIGHT_LAYERS }, (_, i) => <path key={i} d={e.d} style={{ strokeDasharray: '0 10000' }} />)}
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {nodes.map((n) => {
              const isNow = n.id === current;
              const kind = n.kind ?? 'normal';
              const visits = isNum(n.visits) ? n.visits : 0;
              const tools = n.tools ?? [];
              const shown = tools.length > 3 ? tools.slice(0, 2) : tools;
              const isOpen = open?.type === 'state' && open.id === n.id;
              const key = `s:${n.id}`;
              return (
                <button
                  key={n.id}
                  ref={(el) => { if (el) triggers.current.set(key, el); else triggers.current.delete(key); }}
                  type="button"
                  className="asm-state absolute grid h-[58px] w-[150px] content-center gap-1 rounded-[9px] pr-2.5 pl-[11px] text-left"
                  style={{ left: n.x, top: n.y, animationDelay: `${(n.index + 1) * 60}ms`, '--asm-sc': n.color ?? 'var(--asm-mute)' } as CSSProperties}
                  data-kind={kind}
                  data-now={isNow ? '' : undefined}
                  data-seen={visits > 0 ? '' : undefined}
                  data-dim={dimState(n.id)}
                  aria-label={stateLabel(n)}
                  aria-haspopup="dialog"
                  aria-expanded={isOpen}
                  onClick={(ev) => toggle({ type: 'state', id: n.id }, key, ev)}
                  onPointerEnter={() => setHover({ type: 'state', id: n.id })}
                  onPointerLeave={() => setHover(null)}
                  onFocus={(ev) => { if (ev.currentTarget.matches(':focus-visible')) setHover({ type: 'state', id: n.id }); }}
                  onBlur={() => setHover(null)}
                >
                  <span className="flex h-[18px] min-w-0 items-center gap-1.5">
                    {isNow && kind === 'normal' ? <PixelMark size="sm" live /> : <Glyph kind={kind} />}
                    <span className="asm-name truncate text-[13px] leading-[18px] font-medium" title={n.label}>{n.label}</span>
                  </span>
                  <span className="flex h-[18px] min-w-0 items-center gap-1.5 pl-[18px]">
                    <span className="asm-meta shrink-0 truncate text-[11px] leading-[14px] tabular-nums">{metaOf(n)}</span>
                    {shown.length > 0 && (
                      <span className="asm-tiles ml-auto flex min-w-0 overflow-hidden pt-0.5 pr-px pb-0.5 pl-0.5">
                        {shown.map((t) => <Tile key={t.name} title={t.name}>{t.logo ?? t.name.slice(0, 1)}</Tile>)}
                        {tools.length > 3 && <Tile>+{tools.length - 2}</Tile>}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}

            <svg className="pointer-events-none absolute inset-0 overflow-visible" width={inner} height={height} aria-hidden="true">
              {edges.map((e) => (
                <circle
                  key={e.key}
                  className="asm-dot"
                  cx={e.dot[0]}
                  cy={e.dot[1]}
                  r={3.25}
                  data-taken={e.count > 0 ? '' : undefined}
                  data-last={lastEdge?.key === e.key ? '' : undefined}
                  data-hot={lastEdge?.key !== e.key ? hotEdge(e.key) : undefined}
                  data-dim={dimEdge(e.key)}
                />
              ))}
            </svg>
            {edges.map((e) => {
              const key = `e:${e.key}`;
              const isOpen = open?.type === 'edge' && open.key === e.key;
              return (
                <button
                  key={e.key}
                  ref={(el) => { if (el) triggers.current.set(key, el); else triggers.current.delete(key); }}
                  type="button"
                  className="asm-count absolute flex h-[18px] min-w-6 items-center justify-center rounded-[9px] px-[5px] text-[11px] leading-4 font-medium tabular-nums"
                  style={{ left: e.chip[0], top: e.chip[1] }}
                  data-taken={e.count > 0 ? '' : undefined}
                  data-dim={lit && !lit.ed.has(e.key) ? '' : undefined}
                  aria-label={`${e.t.label}: ${e.from.label} to ${e.to.label}, ${times(e.count)}`}
                  aria-haspopup="dialog"
                  aria-expanded={isOpen}
                  onClick={(ev) => toggle({ type: 'edge', key: e.key }, key, ev)}
                  onPointerEnter={() => setHover({ type: 'edge', key: e.key })}
                  onPointerLeave={() => setHover(null)}
                  onFocus={(ev) => { if (ev.currentTarget.matches(':focus-visible')) setHover({ type: 'edge', key: e.key }); }}
                  onBlur={() => setHover(null)}
                >
                  <span key={e.count} className="asm-count-n">{num(e.count)}{'×'}</span>
                </button>
              );
            })}
          </div>
        </div>

        <PopoverPrimitive.Content
          ref={cardRef}
          role="dialog"
          aria-label={openState ? openState.label : openEdge?.t.label}
          className="asm-card z-50 grid w-64 max-w-[calc(100vw-16px)] gap-2 rounded-[8px] px-2.5 pt-2.5 pb-[11px] text-xs leading-4 tracking-[-0.15px] outline-none"
          side="bottom"
          align="center"
          sideOffset={8}
          collisionPadding={8}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (!kbd) return;
            const el = cardRef.current;
            requestAnimationFrame(() => (el?.querySelector<HTMLElement>('[data-autofocus]') ?? el?.querySelector<HTMLElement>('button'))?.focus());
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => { e.preventDefault(); close(true); }}
          onPointerDownOutside={(e) => { if (anchor.current?.contains(e.target as Node)) e.preventDefault(); }}
        >
          {openState && (
            <StateCard
              n={openState}
              now={openState.id === current}
              exits={outOf(openState.id)}
              formatTime={formatTime}
              actions={canApprove ? {
                approve: onApprove ? () => { const s = byId.get(openState.id)!; close(true); onApprove(s); } : undefined,
                reject: onReject ? () => { const s = byId.get(openState.id)!; close(true); onReject(s); } : undefined,
              } : undefined}
              onClose={() => close(true)}
            />
          )}
          {openEdge && <EdgeCard e={openEdge} share={share(openEdge)} onClose={() => close(true)} />}
        </PopoverPrimitive.Content>
      </Popover>
    </section>
  );
}

/* ---------- cards ---------- */
function CardTop({ tags, onClose }: { tags: { text: string; tone?: string }[]; onClose: () => void }) {
  return (
    <div className="flex h-5 items-center gap-1">
      {tags.map((t) => (
        <span key={t.text} className="asm-chip-tag truncate rounded-[5px] px-1.5 py-px text-[11px] leading-4" data-tone={t.tone}>{t.text}</span>
      ))}
      <button type="button" className="asm-close -mr-1 ml-auto grid size-[22px] shrink-0 place-items-center rounded-[5px]" aria-label="Close" onClick={onClose}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      </button>
    </div>
  );
}

function Stats({ items }: { items: [string, string][] }) {
  return (
    <dl className="asm-sep m-0 grid grid-cols-2 gap-1.5 pt-2">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-[11px] leading-[14px] text-[color:var(--asm-mute)]">{k}</dt>
          <dd className="m-0 truncate text-xs leading-4 font-medium text-[color:var(--asm-name)] tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function StateCard({ n, now, exits, formatTime, actions, onClose }: {
  n: MNode; now: boolean; exits: Edge[]; formatTime: (ms: number) => string;
  actions?: { approve?: () => void; reject?: () => void }; onClose: () => void;
}) {
  const kind = n.kind ?? 'normal';
  const visits = isNum(n.visits) ? n.visits : 0;
  const tag = kind === 'waiting' ? { text: 'Waits for a person', tone: 'waiting' } : kind === 'error' ? { text: 'Error', tone: 'error' } : kind === 'final' ? { text: 'Final state', tone: 'final' } : { text: 'State' };
  const tags = now ? [tag, { text: 'Now', tone: 'now' }] : [tag];
  return (
    <>
      <CardTop tags={tags} onClose={onClose} />
      <p className="m-0 text-[13px] leading-[18px] font-medium text-[color:var(--asm-title)]">{n.label}</p>
      {n.description && <p className="m-0 text-xs leading-4 text-[color:var(--asm-sub)]">{n.description}</p>}
      {n.tools && n.tools.length > 0 && (
        <ul className="m-0 grid list-none gap-1 p-0" aria-label="Tools">
          {n.tools.map((t) => (
            <li key={t.name} className="flex min-w-0 items-center gap-1.5">
              <Tile>{t.logo ?? t.name.slice(0, 1)}</Tile>
              <span className="truncate text-xs leading-4">{t.note ? `${t.name} – ${t.note}` : t.name}</span>
            </li>
          ))}
        </ul>
      )}
      <Stats items={[['Time here', visits && isNum(n.time) ? formatTime(n.time) : '–'], ['Entered', visits ? `${num(visits)}×` : 'Not yet']]} />
      {exits.length > 0 ? (
        <ul className="asm-sep m-0 grid list-none gap-1 p-0 pt-2" aria-label="Leaves to">
          {exits.map((e) => (
            <li key={e.key} className="flex min-w-0 items-center gap-[5px]">
              <span className="truncate text-[color:var(--asm-sub)]">{e.t.label}</span>
              <ArrowIcon />
              <span className="truncate font-medium">{e.to.label}</span>
              <span className="ml-auto shrink-0 pl-1 text-[color:var(--asm-mute)] tabular-nums">{num(e.count)}{'×'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="asm-sep m-0 pt-2 text-[color:var(--asm-mute)]">The run ends here</p>
      )}
      {actions && (actions.approve || actions.reject) && (
        <div className="asm-sep flex justify-end gap-1.5 pt-2">
          {actions.reject && (
            <Button type="button" variant="ghost" className="asm-btn h-7 rounded-[6px] px-2.5 text-[13px] leading-4 font-medium hover:bg-[var(--asm-state)]" onClick={actions.reject}>Reject</Button>
          )}
          {actions.approve && (
            <Button type="button" variant="ghost" data-primary="" data-autofocus="" className="asm-btn h-7 rounded-[6px] px-2.5 text-[13px] leading-4 font-medium hover:bg-[var(--asm-primary)] hover:text-[color:var(--asm-primary-ink)]" onClick={actions.approve}>Approve</Button>
          )}
        </div>
      )}
    </>
  );
}

function EdgeCard({ e, share, onClose }: { e: Edge; share: string; onClose: () => void }) {
  const tag = e.kind === 'self' ? 'Retry' : e.kind === 'back' ? 'Back' : 'Transition';
  return (
    <>
      <CardTop tags={[{ text: tag }]} onClose={onClose} />
      <p className="m-0 text-[13px] leading-[18px] font-medium text-[color:var(--asm-title)]">{e.t.label}</p>
      <p className="m-0 flex min-w-0 items-center gap-[5px] text-xs leading-4 font-medium">
        <span className="truncate">{e.from.label}</span>
        <ArrowIcon />
        <span className="truncate">{e.to.label}</span>
      </p>
      {e.t.detail && <p className="m-0 text-xs leading-4 text-[color:var(--asm-sub)]">{e.t.detail}</p>}
      <Stats items={[['Taken', e.count ? `${num(e.count)}×` : 'Never'], ['Share of exits', share]]} />
    </>
  );
}
