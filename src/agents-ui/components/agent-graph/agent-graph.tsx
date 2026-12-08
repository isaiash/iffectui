import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '../../../lib/utils';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import './agent-graph.css';

export type GraphNodeKind = 'agent' | 'tool' | 'user';
export type GraphNodeStatus = 'idle' | 'working' | 'waiting' | 'error' | 'done';
export type GraphNode = {
  id: string;
  name: string;
  kind: GraphNodeKind;
  /** Shorter label for narrow containers. */
  short?: string;
  /** Logo or mark; defaults to initials (a person for the user). */
  icon?: ReactNode;
  /** Model of an agent or what a tool is – under the name and in the card. */
  detail?: string;
  status?: GraphNodeStatus;
  /** What it is doing right now (in its card). */
  doing?: string;
  /** What it has cost so far. */
  cost?: number;
  /** The agent in the middle – defaults to the first agent. */
  lead?: boolean;
};
export type GraphCallStatus = 'pending' | 'ok' | 'error';
export type GraphCall = {
  id: string;
  from: string;
  to: string;
  /** Epoch ms when the call was made. */
  at: number;
  status?: GraphCallStatus;
  label?: string;
  /** How long it took. */
  ms?: number;
};

export type AgentGraphProps = {
  nodes: GraphNode[];
  calls?: GraphCall[];
  edges?: [string, string][];
  now?: number;
  /** Kept for API parity; every link is the same light line here. */
  heatWindow?: number;
  onSelect?: (node: GraphNode | null) => void;
  height?: number;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
  style?: CSSProperties;
};

/* ------------------------------------------------------------------ helpers */

const STATUS_WORD: Record<GraphNodeStatus, string> = { idle: 'idle', working: 'working', waiting: 'needs you', error: 'error', done: 'done' };
const PILL: Record<GraphNodeStatus, string> = { idle: 'Idle', working: 'Working', waiting: 'Needs you', error: 'Error', done: 'Done' };
const PILL_TONE: Record<GraphNodeStatus, string> = {
  idle: 'bg-[var(--agr-fill)] text-[var(--agr-muted)]',
  working: 'bg-[var(--agr-brand-bg)] text-[var(--agr-brand-fg)]',
  waiting: 'bg-[var(--agr-warn-bg)] text-[var(--agr-warn-fg)]',
  error: 'bg-[var(--agr-danger-bg)] text-[var(--agr-danger-fg)]',
  done: 'bg-[var(--agr-ok-bg)] text-[var(--agr-ok-fg)]',
};
const MINUTE = 60_000;
const PULSE_MS = 700;
const RIPPLE_MS = 700;
const TAIL = 42;
const LEAVE_MS = 420;
const GAP = 8;

const defaultCost = (a: number) => (a <= 0 ? '$0.00' : a < 0.005 ? '<$0.01' : `$${a.toFixed(2)}`);
const fmtMs = (ms: number) => (ms < 1000 ? `${Math.round(ms / 100) * 100}ms` : `${(ms / 1000).toFixed(1)}s`);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const linkKey = (a: string, b: string) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);

type Rank = 'lead' | 'agent' | 'outer';
type Place = { x: number; y: number; size: number; rank: Rank; above: boolean };
type Pt = [number, number];

/* ------------------------------------------------------------------ layout */

function computeLayout(nodes: GraphNode[], links: [string, string][], W: number, H: number, prev: Map<string, { x: number; y: number }>) {
  const narrow = W < 520;
  const cx = W / 2, cy = H / 2;
  const agents = nodes.filter((n) => n.kind === 'agent');
  const lead = agents.find((a) => a.lead) ?? agents[0];
  const others = agents.filter((a) => a !== lead);
  const size = { lead: narrow ? 44 : 56, agent: narrow ? 38 : 46, outer: narrow ? 30 : 34 };
  const out = new Map<string, Place>();
  if (lead) out.set(lead.id, { x: cx, y: cy, size: size.lead, rank: 'lead', above: false });
  const rxI = W * (narrow ? 0.26 : 0.1796), ryI = H * (narrow ? 0.17 : 0.2068);
  others.forEach((a, i) => {
    const n = others.length;
    const ang = ((-90 + 180 / n + (i * 360) / n) * Math.PI) / 180;
    out.set(a.id, { x: cx + rxI * Math.cos(ang), y: cy + ryI * Math.sin(ang), size: size.agent, rank: 'agent', above: false });
  });

  const A = W * (narrow ? 0.4 : 0.374), B = H * (narrow ? 0.4 : 0.388);
  const adj = new Map<string, string[]>();
  for (const [p, q] of links) {
    if (!adj.has(p)) adj.set(p, []);
    if (!adj.has(q)) adj.set(q, []);
    adj.get(p)!.push(q);
    adj.get(q)!.push(p);
  }
  const groups = new Map<string, GraphNode[]>();
  for (const o of nodes.filter((n) => n.kind !== 'agent')) {
    const nb = adj.get(o.id) ?? [];
    const home = nb.find((id) => others.some((a) => a.id === id)) ?? lead?.id ?? '';
    if (!groups.has(home)) groups.set(home, []);
    groups.get(home)!.push(o);
  }
  const onEllipse = (t: number): Pt => [cx + A * Math.cos(t), cy + B * Math.sin(t)];
  for (const [home, list] of groups) {
    const h = out.get(home);
    let slots: { k: string; p: Pt }[];
    if (!h || h.rank === 'lead') {
      slots = [Math.PI, 0, -Math.PI / 2, Math.PI / 2, (-3 * Math.PI) / 4, -Math.PI / 4, Math.PI / 4, (3 * Math.PI) / 4].map((t, i) => ({ k: `l${i}`, p: onEllipse(t) }));
    } else {
      const dx = h.x - cx, dy = h.y - cy;
      const sx = Math.sign(dx) || 1, sy = Math.sign(dy) || 1;
      const Hs: Pt = [cx + sx * A * Math.sqrt(Math.max(0, 1 - (dy / B) ** 2)), h.y];
      const Vs: Pt = [h.x, cy + sy * B * Math.sqrt(Math.max(0, 1 - (dx / A) ** 2))];
      const tD = Math.atan2(sy * 0.81, sx * 0.586);
      const D: Pt = onEllipse(tD);
      const hasUser = list.some((n) => n.kind === 'user');
      const base = list.length === 1 ? [{ k: 'D', p: D }] : list.length === 2 ? (hasUser ? [{ k: 'H', p: Hs }, { k: 'D', p: D }] : [{ k: 'H', p: Hs }, { k: 'V', p: Vs }]) : [{ k: 'H', p: Hs }, { k: 'V', p: Vs }, { k: 'D', p: D }];
      for (let i = 3; i < list.length; i++) base.push({ k: `x${i}`, p: onEllipse(tD + (i % 2 ? 1 : -1) * Math.ceil((i - 2) / 2) * 0.24) });
      slots = base;
    }
    const free = [...slots];
    const take = (n: GraphNode, k?: string) => {
      let idx = k ? free.findIndex((s) => s.k === k) : -1;
      const p = prev.get(n.id);
      if (idx < 0 && p) idx = free.reduce((best, s, i) => (best < 0 || Math.hypot(s.p[0] - p.x, s.p[1] - p.y) < Math.hypot(free[best].p[0] - p.x, free[best].p[1] - p.y) ? i : best), -1);
      if (idx < 0) idx = 0;
      const s = free.splice(idx, 1)[0] ?? { p: onEllipse(Math.PI / 2) };
      out.set(n.id, { x: s.p[0], y: s.p[1], size: size.outer, rank: 'outer', above: s.p[1] < cy - H * 0.2 });
    };
    const user = list.find((n) => n.kind === 'user');
    if (user && free.some((s) => s.k === 'D')) take(user, 'D');
    for (const n of list) if (n !== user && prev.has(n.id)) take(n);
    for (const n of list) if (!out.has(n.id)) take(n);
  }
  return out;
}

/* ------------------------------------------------------------------ routing */

type Route = { pts: Pt[]; d: string };
function route(links: [string, string][], pos: Map<string, { x: number; y: number }>, places: Map<string, Place>) {
  type Plan = { key: string; s: string; t: string; mode: 'v' | 'h' | 'vh' | 'hv' };
  const box = (id: string) => { const p = pos.get(id)!; const h = (places.get(id)?.size ?? 34) / 2 + 4; return [p.x - h, p.y - h, p.x + h, p.y + h]; };
  const hits = (a: Pt, b: Pt, skip: string[]) => {
    for (const id of pos.keys()) {
      if (skip.includes(id) || !places.has(id)) continue;
      const [x0, y0, x1, y1] = box(id);
      const lx = Math.min(a[0], b[0]), hx = Math.max(a[0], b[0]), ly = Math.min(a[1], b[1]), hy = Math.max(a[1], b[1]);
      if (hx >= x0 && lx <= x1 && hy >= y0 && ly <= y1) return true;
    }
    return false;
  };
  const plans: Plan[] = [];
  for (const [s, t] of links) {
    const S = pos.get(s), T = pos.get(t);
    if (!S || !T) continue;
    const dx = T.x - S.x, dy = T.y - S.y;
    let mode: Plan['mode'];
    if (Math.abs(dx) < 0.5) mode = 'v';
    else if (Math.abs(dy) < 0.5) mode = 'h';
    else {
      const cross = (m: 'vh' | 'hv') => { const c: Pt = m === 'vh' ? [S.x, T.y] : [T.x, S.y]; return hits([S.x, S.y], c, [s, t]) || hits(c, [T.x, T.y], [s, t]); };
      const def = places.get(s)?.rank === 'lead' ? 'vh' : 'hv';
      const alt = def === 'vh' ? 'hv' : 'vh';
      mode = cross(def) && !cross(alt) ? alt : def;
    }
    plans.push({ key: linkKey(s, t), s, t, mode });
  }
  // attachments per node side, ordered so links never cross, spread GAP apart
  type Att = { plan: Plan; end: 's' | 't'; dir: number; dist: number };
  const sides = new Map<string, Att[]>();
  const add = (id: string, side: string, a: Att) => { const k = `${id}|${side}`; if (!sides.has(k)) sides.set(k, []); sides.get(k)!.push(a); };
  for (const p of plans) {
    const S = pos.get(p.s)!, T = pos.get(p.t)!;
    const dx = T.x - S.x, dy = T.y - S.y;
    if (p.mode === 'v') { add(p.s, dy < 0 ? 'top' : 'bottom', { plan: p, end: 's', dir: 0, dist: 0 }); add(p.t, dy < 0 ? 'bottom' : 'top', { plan: p, end: 't', dir: 0, dist: 0 }); }
    else if (p.mode === 'h') { add(p.s, dx < 0 ? 'left' : 'right', { plan: p, end: 's', dir: 0, dist: 0 }); add(p.t, dx < 0 ? 'right' : 'left', { plan: p, end: 't', dir: 0, dist: 0 }); }
    else if (p.mode === 'vh') { add(p.s, dy < 0 ? 'top' : 'bottom', { plan: p, end: 's', dir: Math.sign(dx), dist: Math.abs(dy) }); add(p.t, dx > 0 ? 'left' : 'right', { plan: p, end: 't', dir: Math.sign(S.y - T.y), dist: Math.abs(dx) }); }
    else { add(p.s, dx < 0 ? 'left' : 'right', { plan: p, end: 's', dir: Math.sign(dy), dist: Math.abs(dx) }); add(p.t, dy > 0 ? 'top' : 'bottom', { plan: p, end: 't', dir: Math.sign(S.x - T.x), dist: Math.abs(dy) }); }
  }
  const off = new Map<string, number>();
  for (const list of sides.values()) {
    const key = (a: Att) => (a.dir < 0 ? -1e6 + a.dist : a.dir > 0 ? 1e6 - a.dist : 0);
    list.sort((a, b) => key(a) - key(b));
    list.forEach((a, i) => off.set(`${a.plan.key}|${a.end}`, (i - (list.length - 1) / 2) * GAP));
  }
  const out = new Map<string, Route>();
  const r1 = (v: number) => Math.round(v * 10) / 10;
  for (const p of plans) {
    const S = pos.get(p.s)!, T = pos.get(p.t)!;
    const oS = off.get(`${p.key}|s`) ?? 0, oT = off.get(`${p.key}|t`) ?? 0;
    let a: Pt, c: Pt | null = null, b: Pt;
    if (p.mode === 'v') { const x = S.x + (oS || oT); a = [x, S.y]; b = [x, T.y]; }
    else if (p.mode === 'h') { const y = S.y + (oS || oT); a = [S.x, y]; b = [T.x, y]; }
    else if (p.mode === 'vh') { a = [S.x + oS, S.y]; c = [S.x + oS, T.y + oT]; b = [T.x, T.y + oT]; }
    else { a = [S.x, S.y + oS]; c = [T.x + oT, S.y + oS]; b = [T.x + oT, T.y]; }
    if (!c) { out.set(p.key, { pts: [a, b], d: `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}` }); continue; }
    const l1 = Math.hypot(c[0] - a[0], c[1] - a[1]), l2 = Math.hypot(b[0] - c[0], b[1] - c[1]);
    const r = Math.min(8, l1 / 2, l2 / 2);
    const u1: Pt = l1 ? [(c[0] - a[0]) / l1, (c[1] - a[1]) / l1] : [0, 0];
    const u2: Pt = l2 ? [(b[0] - c[0]) / l2, (b[1] - c[1]) / l2] : [0, 0];
    const p1: Pt = [c[0] - u1[0] * r, c[1] - u1[1] * r], p2: Pt = [c[0] + u2[0] * r, c[1] + u2[1] * r];
    const pts: Pt[] = [a, p1];
    for (let i = 1; i < 6; i++) { const t = i / 6; const m = 1 - t; pts.push([m * m * p1[0] + 2 * m * t * c[0] + t * t * p2[0], m * m * p1[1] + 2 * m * t * c[1] + t * t * p2[1]]); }
    pts.push(p2, b);
    out.set(p.key, { pts, d: `M${r1(a[0])} ${r1(a[1])}L${r1(p1[0])} ${r1(p1[1])}Q${r1(c[0])} ${r1(c[1])} ${r1(p2[0])} ${r1(p2[1])}L${r1(b[0])} ${r1(b[1])}` });
  }
  return out;
}

/** Points of the stretch [from, to] (in px along the polyline). */
function slice(pts: Pt[], from: number, to: number, n = 16): Pt[] {
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); total += l; }
  const at = (d: number): Pt => {
    d = Math.max(0, Math.min(total, d));
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i] || i === seg.length - 1) { const t = seg[i] ? d / seg[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; }
      d -= seg[i];
    }
    return pts[pts.length - 1];
  };
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) out.push(at(from + ((to - from) * i) / n));
  return out;
}
const polyLen = (pts: Pt[]) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

/* ------------------------------------------------------------------ glyphs */

const ico = { width: 12, height: 12, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true } as const;
const Mark = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M8 8.4 3.2 4M8 8.4l5-4.2M8 8.4l4.4 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.5" />
    <circle cx="8" cy="8.4" r="2.4" fill="currentColor" />
    <circle cx="3.2" cy="4" r="1.6" fill="currentColor" />
    <circle cx="13" cy="4.2" r="1.6" fill="currentColor" />
    <circle cx="12.4" cy="12.4" r="1.6" fill="currentColor" />
  </svg>
);
const Person = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="2" /><path d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
);
const ClockGlyph = ({ w = 2.8 }: { w?: number }) => <svg {...ico} width="100%" height="100%"><path d="M12 6.5V12l3 2.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={w} /></svg>;
const BangGlyph = () => <svg {...ico} width="100%" height="100%"><path d="M12 6v7.5M12 18v.01" stroke="currentColor" strokeLinecap="round" strokeWidth="3" /></svg>;
const CheckGlyph = () => <svg {...ico} width="100%" height="100%"><path d="M5 14l3.5 3.5L19 6.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" /></svg>;
const Spinner = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="agr-spin"><circle cx="12" cy="12" r="8" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" /><path d="M12 4a8 8 0 0 1 8 8" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" /></svg>
);
const Arrow = ({ back }: { back?: boolean }) => (
  <svg {...ico}><path d={back ? 'M19 12H5m0 0 5-5m-5 5 5 5' : 'M5 12h14m0 0-5-5m5 5-5 5'} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>
);
const Close = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" /></svg>;

function NodeIcon({ node, px }: { node: GraphNode; px: number }) {
  if (node.icon) return <span className="grid place-items-center [&>svg]:size-full" style={{ width: px, height: px }}>{node.icon}</span>;
  if (node.kind === 'user') return <span className="grid place-items-center [&>svg]:size-full" style={{ width: px, height: px }}><Person /></span>;
  return <span className="font-medium text-[var(--agr-ink)]" style={{ fontSize: Math.round(px * 0.55) }}>{initials(node.name)}</span>;
}

/* ------------------------------------------------------------------ component */

type Pulse = { key: string; forward: boolean; kind: 'req' | 'res' | 'ask' | 'err'; start: number; to: string; g?: SVGGElement; landed?: boolean };
type Ripple = { id: string; kind: Pulse['kind']; start: number; el?: SVGRectElement };
type Body = { x: number; y: number; vx: number; vy: number };

export function AgentGraph({
  nodes, calls = [], edges = [], now, heatWindow: _heat = 20000, onSelect, height, formatCost = defaultCost, title = 'Agent graph', className, style,
}: AgentGraphProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(756);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    setW(Math.round(el.getBoundingClientRect().width) || 756);
    return () => ro.disconnect();
  }, []);
  const narrow = W < 520;
  const H = height ?? (narrow ? Math.round(Math.min(560, Math.max(380, W * 1.2))) : Math.round(Math.min(520, Math.max(360, W * 0.6)) + 32));

  // clock
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => { if (now !== undefined) return; const t = window.setInterval(() => setTick(Date.now()), 1000); return () => window.clearInterval(t); }, [now]);
  const clock = now ?? Math.max(tick, Date.now());

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const live = useMemo(() => calls.filter((c) => byId.has(c.from) && byId.has(c.to)), [calls, byId]);

  // links: edges + every call, oriented from the inner node to the outer one
  const rankOf = useCallback((id: string) => { const n = byId.get(id); if (!n) return 3; if (n.kind !== 'agent') return 2; const lead = nodes.find((x) => x.kind === 'agent' && x.lead) ?? nodes.find((x) => x.kind === 'agent'); return lead?.id === id ? 0 : 1; }, [byId, nodes]);
  const links = useMemo(() => {
    const seen = new Map<string, [string, string]>();
    for (const [a, b] of [...edges, ...live.map((c) => [c.from, c.to] as [string, string])]) {
      if (!byId.has(a) || !byId.has(b) || a === b) continue;
      const k = linkKey(a, b);
      if (!seen.has(k)) seen.set(k, rankOf(a) <= rankOf(b) ? [a, b] : [b, a]);
    }
    return [...seen.values()];
  }, [edges, live, byId, rankOf]);

  // layout + gliding bodies
  const bodies = useRef(new Map<string, Body>());
  const prevTargets = useRef(new Map<string, { x: number; y: number }>());
  const places = useMemo(() => computeLayout(nodes, links, W, H, prevTargets.current), [nodes, links, W, H]);
  const firstDraw = useRef(true);
  const delays = useMemo(() => {
    const d = new Map<string, number>();
    if (!firstDraw.current) return d;
    let ai = 0;
    const outer: [string, number][] = [];
    for (const n of nodes) {
      const p = places.get(n.id);
      if (!p) continue;
      if (p.rank === 'lead') d.set(n.id, 0);
      else if (p.rank === 'agent') d.set(n.id, 0.4 + 0.09 * ai++);
      else outer.push([n.id, (Math.atan2(p.y - H / 2, p.x - W / 2) * 180) / Math.PI + 90]);
    }
    outer.map(([id, a]) => [id, (a + 360) % 360] as const).sort((a, b) => a[1] - b[1]).forEach(([id], i) => d.set(id, 0.88 + 0.07 * i));
    return d;
    // only the very first layout staggers in
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places]);
  useEffect(() => { if (places.size) firstDraw.current = false; }, [places]);

  // nodes that just left shrink away
  const [leaving, setLeaving] = useState<{ node: GraphNode; place: Place }[]>([]);
  const lastNodes = useRef<Map<string, { node: GraphNode; place: Place }>>(new Map());
  useEffect(() => {
    const gone = [...lastNodes.current.values()].filter((e) => !byId.has(e.node.id));
    if (gone.length) {
      setLeaving((l) => [...l, ...gone.map((g) => { const b = bodies.current.get(g.node.id); return { ...g, place: { ...g.place, x: b?.x ?? g.place.x, y: b?.y ?? g.place.y } }; })]);
      const t = window.setTimeout(() => setLeaving((l) => l.filter((e) => !gone.some((g) => g.node.id === e.node.id))), LEAVE_MS);
      gone.forEach((g) => bodies.current.delete(g.node.id));
      lastNodes.current = new Map(nodes.flatMap((n) => (places.get(n.id) ? [[n.id, { node: n, place: places.get(n.id)! }]] : [])));
      return () => window.clearTimeout(t);
    }
    lastNodes.current = new Map(nodes.flatMap((n) => (places.get(n.id) ? [[n.id, { node: n, place: places.get(n.id)! }]] : [])));
  }, [nodes, places, byId]);

  // seed bodies: new nodes slide out of the first agent they are linked to
  for (const n of nodes) {
    const p = places.get(n.id);
    if (!p || bodies.current.has(n.id)) continue;
    let from = { x: p.x, y: p.y };
    if (prevTargets.current.size) {
      const nb = links.find(([a, b]) => a === n.id || b === n.id);
      const other = nb ? (nb[0] === n.id ? nb[1] : nb[0]) : undefined;
      const ob = other ? bodies.current.get(other) : undefined;
      if (ob) from = { x: ob.x, y: ob.y };
    }
    bodies.current.set(n.id, { ...from, vx: 0, vy: 0 });
  }
  useEffect(() => { prevTargets.current = new Map([...places].map(([id, p]) => [id, { x: p.x, y: p.y }])); }, [places]);
  const curPos = () => new Map([...bodies.current].map(([id, b]) => [id, { x: b.x, y: b.y }]));
  const renderRoutes = route(links, curPos(), places);

  // DOM refs written by the frame loop
  const nodeEls = useRef(new Map<string, HTMLDivElement>());
  const edgeEls = useRef(new Map<string, SVGPathElement>());
  const fxRef = useRef<SVGGElement>(null);
  const routesRef = useRef(renderRoutes);
  routesRef.current = renderRoutes;
  const placesRef = useRef(places);
  placesRef.current = places;
  const linksRef = useRef(links);
  linksRef.current = links;
  const pulses = useRef<Pulse[]>([]);
  const ripples = useRef<Ripple[]>([]);
  const reduced = useRef(false);
  useEffect(() => { reduced.current = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false; }, []);

  // link state: waiting on you (amber) or a failed answer (red flash)
  const [flash, setFlash] = useState<Map<string, number>>(new Map());
  const flashTimers = useRef<number[]>([]);

  // new calls send pulses; answers come back
  const seen = useRef<Map<string, GraphCallStatus> | null>(null);
  useEffect(() => {
    if (!seen.current) { seen.current = new Map(live.map((c) => [c.id, c.status ?? 'pending'])); return; }
    const t = performance.now();
    const wall = Date.now();
    const userIds = new Set(nodes.filter((n) => n.kind === 'user').map((n) => n.id));
    const push = (c: GraphCall, back: boolean, kind: Pulse['kind']) => {
      const key = linkKey(c.from, c.to);
      const l = linksRef.current.find((x) => linkKey(x[0], x[1]) === key);
      if (!l) return;
      const src = back ? c.to : c.from;
      if (reduced.current) { ripples.current.push({ id: back ? c.from : c.to, kind, start: t }); return; }
      pulses.current.push({ key, forward: l[0] === src, kind, start: t, to: back ? c.from : c.to });
    };
    const flashes: string[] = [];
    for (const c of live) {
      const st = c.status ?? 'pending';
      const was = seen.current!.get(c.id);
      const involvesUser = userIds.has(c.from) || userIds.has(c.to);
      if (was === undefined && wall - c.at < 4000) push(c, false, involvesUser ? 'ask' : 'req');
      if (was !== undefined && was !== st && st !== 'pending') {
        push(c, true, st === 'ok' ? 'res' : 'err');
        if (st === 'error') flashes.push(linkKey(c.from, c.to));
      }
      seen.current!.set(c.id, st);
    }
    if (flashes.length) {
      setFlash((m) => { const n = new Map(m); flashes.forEach((k) => n.set(k, wall)); return n; });
      flashTimers.current.push(window.setTimeout(() => setFlash((m) => { const n = new Map(m); flashes.forEach((k) => { if ((n.get(k) ?? 0) <= wall) n.delete(k); }); return n; }), 1600));
    }
  }, [live, nodes]);
  useEffect(() => () => flashTimers.current.forEach((t) => window.clearTimeout(t)), []);

  // frame loop: glide bodies, re-route links, move pulses and ripples
  useEffect(() => {
    let raf = 0, last = performance.now(), visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    if (rootRef.current) io.observe(rootRef.current);
    const ns = 'http://www.w3.org/2000/svg';
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(1 / 30, (t - last) / 1000);
      last = t;
      if (!visible || document.hidden) return;
      let moving = false;
      for (const [id, b] of bodies.current) {
        const p = placesRef.current.get(id);
        if (!p) continue;
        if (reduced.current) { b.x = p.x; b.y = p.y; b.vx = b.vy = 0; }
        const ax = 170 * (p.x - b.x) - 24 * b.vx, ay = 170 * (p.y - b.y) - 24 * b.vy;
        b.vx += ax * dt; b.vy += ay * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (Math.abs(p.x - b.x) + Math.abs(p.y - b.y) < 0.05 && Math.abs(b.vx) + Math.abs(b.vy) < 0.05) { b.x = p.x; b.y = p.y; b.vx = b.vy = 0; }
        else moving = true;
        const el = nodeEls.current.get(id);
        if (el) el.style.transform = `translate(${b.x}px, ${b.y}px)`;
      }
      if (moving) {
        const r = route(linksRef.current, new Map([...bodies.current].map(([id, b]) => [id, { x: b.x, y: b.y }])), placesRef.current);
        routesRef.current = r;
        for (const [k, rt] of r) edgeEls.current.get(k)?.setAttribute('d', rt.d);
      }
      const fx = fxRef.current;
      if (!fx) return;
      pulses.current = pulses.current.filter((p) => {
        const rt = routesRef.current.get(p.key);
        const age = (t - p.start) / PULSE_MS;
        if (!rt || age >= 1) { p.g?.remove(); return false; }
        if (!p.g) {
          const g = document.createElementNS(ns, 'g');
          g.setAttribute('data-kind', p.kind);
          const gid = `${uid}-p${Math.round(p.start)}${Math.random().toString(36).slice(2, 6)}`;
          g.innerHTML = `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-opacity="0" class="agr-stop"/><stop offset="1" stop-opacity="1" class="agr-stop"/></linearGradient><path class="agr-streak-glow" stroke="url(#${gid})" filter="url(#${uid}-blur)"/><path class="agr-streak" stroke="url(#${gid})"/>`;
          fx.appendChild(g);
          p.g = g;
        }
        const pts = p.forward ? rt.pts : [...rt.pts].reverse();
        const L = polyLen(pts);
        const e = 1 - (1 - Math.min(1, age / 0.85)) ** 3;
        const head = e * L, tail = Math.max(0, head - TAIL);
        const s = slice(pts, tail, head);
        const d = s.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('');
        const lg = p.g.firstElementChild as SVGLinearGradientElement;
        lg.setAttribute('x1', s[0][0].toFixed(1)); lg.setAttribute('y1', s[0][1].toFixed(1));
        lg.setAttribute('x2', (s[16][0] + (s[16][0] === s[0][0] && s[16][1] === s[0][1] ? 0.1 : 0)).toFixed(1)); lg.setAttribute('y2', s[16][1].toFixed(1));
        p.g.children[1].setAttribute('d', d); p.g.children[2].setAttribute('d', d);
        p.g.style.opacity = String(age < 0.7 ? 1 : Math.max(0, 1 - (age - 0.7) / 0.3));
        if (!p.landed && e > 0.97) { p.landed = true; ripples.current.push({ id: p.to, kind: p.kind, start: t }); }
        return true;
      });
      ripples.current = ripples.current.filter((r) => {
        const age = (t - r.start) / RIPPLE_MS;
        const b = bodies.current.get(r.id), pl = placesRef.current.get(r.id);
        if (age >= 1 || !b || !pl) { r.el?.remove(); return false; }
        if (!r.el) { r.el = document.createElementNS(ns, 'rect'); r.el.setAttribute('class', 'agr-ripple'); r.el.setAttribute('data-kind', r.kind); fx.prepend(r.el); }
        const sz = pl.size + 28 * (1 - (1 - age) ** 2);
        r.el.setAttribute('x', (b.x - sz / 2).toFixed(1)); r.el.setAttribute('y', (b.y - sz / 2).toFixed(1));
        r.el.setAttribute('width', sz.toFixed(1)); r.el.setAttribute('height', sz.toFixed(1)); r.el.setAttribute('rx', (sz * 0.27).toFixed(1));
        r.el.style.opacity = String(0.55 * (1 - age));
        return true;
      });
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); io.disconnect(); pulses.current.forEach((p) => p.g?.remove()); ripples.current.forEach((r) => r.el?.remove()); pulses.current = []; ripples.current = []; };
  }, [uid]);

  // hover / focus neighbourhood and the open card
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const openNode = open ? byId.get(open) : undefined;
  useEffect(() => { if (open && !byId.has(open)) setOpen(null); }, [open, byId]);
  const hot = openNode ? openNode.id : hover;
  const near = useMemo(() => {
    if (!hot) return null;
    const s = new Set([hot]);
    for (const [a, b] of links) { if (a === hot) s.add(b); if (b === hot) s.add(a); }
    return s;
  }, [hot, links]);
  const discEls = useRef(new Map<string, HTMLButtonElement>());
  const closeRef = useRef<HTMLButtonElement>(null);
  const setCard = useCallback((id: string | null, focusBack = false) => {
    setOpen((cur) => {
      if (focusBack && cur) requestAnimationFrame(() => discEls.current.get(cur)?.focus());
      return id;
    });
    onSelect?.(id ? byId.get(id) ?? null : null);
  }, [byId, onSelect]);
  useEffect(() => { if (open) requestAnimationFrame(() => closeRef.current?.focus({ preventScroll: true })); }, [open]);

  // counts
  const minute = live.filter((c) => c.at > clock - MINUTE);
  const callsOf = (id: string) => minute.filter((c) => c.from === id || c.to === id).length;
  const agentsN = nodes.filter((n) => n.kind === 'agent').length;
  const toolsN = nodes.filter((n) => n.kind === 'tool').length;
  const total = nodes.reduce((s, n) => s + (n.cost ?? 0), 0);
  const alerts = nodes.filter((n) => n.kind === 'agent' && (n.status === 'waiting' || n.status === 'error'));
  const userIds = new Set(nodes.filter((n) => n.kind === 'user').map((n) => n.id));
  const linkState = (k: string) => (flash.has(k) ? 'error' : live.some((c) => (c.status ?? 'pending') === 'pending' && linkKey(c.from, c.to) === k && (userIds.has(c.from) || userIds.has(c.to)) && byId.get(c.from)?.status === 'waiting') ? 'ask' : undefined);

  const ariaOf = (n: GraphNode) => {
    const k = callsOf(n.id);
    const st = n.kind === 'agent' && n.status ? `, ${STATUS_WORD[n.status]}` : '';
    return `${n.name}, ${n.kind === 'user' ? 'you' : n.kind}${st}${n.doing ? `: ${n.doing}` : ''}. ${plural(k, 'call')} in the last minute`;
  };
  const srTail = (n: GraphNode) => {
    const out = new Map<string, number>();
    for (const c of minute) if (c.from === n.id) { const nm = byId.get(c.to)?.name ?? c.to; out.set(nm, (out.get(nm) ?? 0) + 1); }
    let s = '.';
    if (out.size) s += ` Calls in the last minute: ${[...out].map(([k, v]) => `${k} ${v}`).join(', ')}.`;
    if (n.kind === 'agent') s += ` Cost ${formatCost(n.cost ?? 0)}.`;
    return s;
  };

  const renderNode = (n: GraphNode, p: Place, leavingNow = false) => {
    const sz = p.size;
    const radius = sz * 0.27;
    const iconPx = p.rank === 'outer' ? Math.round(sz * 0.46) : Math.round(sz * 0.44);
    const status = n.kind === 'agent' ? n.status ?? 'idle' : undefined;
    const b = bodies.current.get(n.id) ?? p;
    const label = narrow ? n.short ?? n.name : n.name;
    const second = status === 'waiting' ? 'Needs you' : status === 'error' ? 'Error' : n.kind === 'agent' && !narrow ? n.detail : undefined;
    const box = { left: -sz / 2, top: -sz / 2, width: sz, height: sz, borderRadius: radius } as CSSProperties;
    return (
      <div
        key={n.id}
        ref={(el) => { if (el && !leavingNow) nodeEls.current.set(n.id, el); else if (!leavingNow) nodeEls.current.delete(n.id); }}
        className="agr-node"
        data-rank={p.rank}
        data-kind={n.kind}
        data-status={status}
        data-near={near?.has(n.id) ? '' : undefined}
        data-leaving={leavingNow ? '' : undefined}
        style={{ transform: `translate(${b.x}px, ${b.y}px)` }}
      >
        <div className="agr-body" style={{ animationDelay: `${delays.get(n.id) ?? 0}s` }}>
          {n.kind === 'agent' && <span className="agr-ring" style={box} />}
          <button
            ref={(el) => { if (el) discEls.current.set(n.id, el); else discEls.current.delete(n.id); }}
            type="button"
            className="agr-disc"
            style={box}
            aria-label={ariaOf(n)}
            aria-expanded={open === n.id}
            tabIndex={leavingNow ? -1 : 0}
            onClick={() => setCard(open === n.id ? null : n.id)}
            onPointerEnter={() => setHover(n.id)}
            onPointerLeave={() => setHover((h) => (h === n.id ? null : h))}
            onFocus={() => setHover(n.id)}
            onBlur={() => setHover((h) => (h === n.id ? null : h))}
          >
            <NodeIcon node={n} px={n.kind === 'user' ? Math.round(sz * 0.38) : iconPx} />
          </button>
          {n.kind !== 'user' && <span className="agr-stroke" style={box} />}
          {status === 'waiting' || status === 'error' || status === 'done' ? (
            <span className="agr-badge" data-tone={status} style={{ left: sz / 2 - 9, top: -sz / 2 - 6 }}>
              <span className="size-[10px]">{status === 'waiting' ? <ClockGlyph /> : status === 'error' ? <BangGlyph /> : <CheckGlyph />}</span>
            </span>
          ) : null}
          <span className="agr-label" style={p.above ? { bottom: sz / 2 + 5 } : { top: sz / 2 + (p.rank === 'outer' ? 5 : 6) }}>
            <span className={cn('overflow-hidden text-[12px] leading-4', n.kind === 'agent' ? 'font-medium text-[var(--agr-strong)]' : 'text-[var(--agr-text)]')}>{label}</span>
            {second && (
              <span className={cn('overflow-hidden text-[11px] leading-[14px]', status === 'waiting' ? 'font-medium text-[var(--agr-warn-fg)]' : status === 'error' ? 'font-medium text-[var(--agr-danger-fg)]' : 'text-[var(--agr-muted)]')}>{second}</span>
            )}
          </span>
        </div>
      </div>
    );
  };

  // card placement beside the node, vertically centred, inside the graph
  const cardEl = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(240);
  useLayoutEffect(() => { if (cardEl.current) setCardH(cardEl.current.offsetHeight); });
  let cardStyle: CSSProperties | undefined;
  if (openNode) {
    const p = places.get(openNode.id)!;
    const CW = 260;
    if (narrow) cardStyle = { left: 8, right: 8, bottom: 8 };
    else {
      const left = p.x > W / 2 ? p.x - p.size / 2 - 18 - CW : p.x + p.size / 2 + 18;
      cardStyle = { width: CW, left: Math.max(8, Math.min(W - CW - 8, left)), top: Math.max(8, Math.min(H - cardH - 8, p.y - cardH / 2)) };
    }
  }
  const cardCalls = openNode ? live.filter((c) => c.from === openNode.id || c.to === openNode.id).sort((a, b) => b.at - a.at).slice(0, 4) : [];

  return (
    <div
      ref={rootRef}
      className={cn('aui-agent-graph w-full', className)}
      style={style}
      data-hot={near ? '' : undefined}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setCard(null, true); } }}
    >
      <header className="flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="grid size-4 place-items-center text-[var(--agr-pulse)]"><Mark /></span>
        <span className="overflow-hidden text-[13px] leading-5 font-medium text-[var(--agr-strong)]">{title}</span>
        <div className="flex items-center gap-1.5" aria-live="polite">
          {alerts.map((a) => (
            <Button
              key={a.id}
              type="button"
              variant="ghost"
              className={cn(
                'agr-chip h-[22px] gap-1 rounded-[5px] py-0 pr-[7px] pl-[5px] text-[12px] leading-[22px] font-medium focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-[var(--agr-focus)] has-[>svg]:px-[5px] [&_svg:not([class*=size-])]:size-[13px]',
                a.status === 'waiting' ? 'bg-[var(--agr-warn-bg)] text-[var(--agr-warn-fg)] hover:bg-[var(--agr-warn-bg)] hover:text-[var(--agr-warn-fg)]' : 'bg-[var(--agr-danger-bg)] text-[var(--agr-danger-fg)] hover:bg-[var(--agr-danger-bg)] hover:text-[var(--agr-danger-fg)]',
              )}
              onClick={() => setCard(a.id)}
            >
              {a.status === 'waiting' ? <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 6.5V12l3 2.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.6" /></svg> : <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 6v7.5M12 18v.01" stroke="currentColor" strokeLinecap="round" strokeWidth="2.6" /></svg>}
              {a.name} {a.status === 'waiting' ? 'needs you' : 'failed'}
            </Button>
          ))}
        </div>
        <span className="ml-auto flex items-center justify-end gap-x-3 gap-y-0.5 text-[12px] leading-4 text-[var(--agr-muted)]">
          <span><b className="font-medium text-[var(--agr-ink)]">{agentsN}</b> agents</span>
          <span><b className="font-medium text-[var(--agr-ink)]">{toolsN}</b> tools</span>
          <span><b className="font-medium text-[var(--agr-ink)]">{minute.length}</b> calls/min</span>
          <span className="min-w-10 font-medium text-[var(--agr-ink)]">{formatCost(total)}</span>
        </span>
      </header>

      <div className="relative mt-4 overflow-hidden rounded-[10px] bg-[var(--agr-panel)] shadow-[var(--agr-shadow)]">
        <div className="relative" style={{ height: H }} role="group" aria-label={`Agent graph: ${plural(agentsN, 'agent')} and ${plural(toolsN, 'tool')}`} onClick={(e) => { if (open && e.target === e.currentTarget.firstChild) setCard(null); }}>
          <svg className="absolute inset-0" width={W} height={H} aria-hidden="true">
            <defs>
              <radialGradient id={`${uid}-glow`}><stop offset="0" style={{ stopColor: 'var(--agr-glow)' }} /><stop offset="1" style={{ stopColor: 'var(--agr-glow)', stopOpacity: 0 }} /></radialGradient>
              <filter id={`${uid}-blur`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.5" /></filter>
            </defs>
            <ellipse className="agr-halo" cx={W / 2} cy={H / 2} rx={W * 0.1863} ry={H / 6} fill={`url(#${uid}-glow)`} />
            <g>
              {links.map(([a, b]) => {
                const k = linkKey(a, b);
                const rt = renderRoutes.get(k);
                if (!rt) return null;
                const delay = Math.max(delays.get(a) ?? 0, delays.get(b) ?? 0) - 0.26;
                return (
                  <path
                    key={k}
                    ref={(el) => { if (el) edgeEls.current.set(k, el); else edgeEls.current.delete(k); }}
                    className="agr-edge"
                    d={rt.d}
                    pathLength={1}
                    data-state={linkState(k)}
                    data-near={near && near.has(a) && near.has(b) && (a === hot || b === hot) ? '' : undefined}
                    style={{ animationDelay: `${Math.max(0, delay)}s` }}
                  />
                );
              })}
            </g>
            <g ref={fxRef} />
          </svg>
          <div className="absolute inset-0">
            {nodes.map((n) => { const p = places.get(n.id); return p ? renderNode(n, p) : null; })}
            {leaving.filter((e) => !byId.has(e.node.id)).map((e) => renderNode(e.node, e.place, true))}
          </div>

          {openNode && (
            <div
              ref={cardEl}
              role="dialog"
              aria-label={openNode.name}
              className="agr-card absolute z-10 rounded-[10px] bg-[var(--agr-card)] p-2.5 text-[var(--agr-text)] shadow-[var(--agr-pop)]"
              style={cardStyle}
            >
              <div className="flex items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-[8px] bg-[var(--agr-card)] text-[10px] font-medium shadow-[var(--agr-shadow)]" style={openNode.kind === 'user' ? { background: 'var(--agr-user-bg)', color: 'var(--agr-user-fg)' } : undefined}>
                  <NodeIcon node={openNode} px={14} />
                </span>
                <span className="grid min-w-0 flex-1">
                  <span className="truncate text-[13px] leading-4 font-medium text-[var(--agr-strong)]">{openNode.name}</span>
                  {openNode.detail && <span className="truncate text-[11px] leading-[14px] text-[var(--agr-muted)]">{openNode.detail}</span>}
                </span>
                {openNode.kind === 'agent' && (
                  <Badge className={cn('h-[18px] rounded-[4px] border-0 px-1.5 py-0 text-[11px] leading-[18px] font-medium', PILL_TONE[openNode.status ?? 'idle'])}>{PILL[openNode.status ?? 'idle']}</Badge>
                )}
                <Button
                  ref={closeRef}
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Close"
                  className="size-6 rounded-[6px] text-[var(--agr-muted)] transition-[background-color,color] duration-150 hover:bg-[var(--agr-fill)] hover:text-[var(--agr-ink)] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-[var(--agr-focus)] [&_svg:not([class*=size-])]:size-3.5"
                  onClick={() => setCard(null, true)}
                >
                  <Close />
                </Button>
              </div>
              {openNode.doing && <p className="mt-2.5 text-[12px] leading-4 text-[var(--agr-text)]">{openNode.doing}</p>}
              {cardCalls.length > 0 && (
                <ul className="mt-2.5 border-t border-[var(--agr-line)]" aria-label="Latest calls">
                  {cardCalls.map((c) => {
                    const out = c.from === openNode.id;
                    const other = byId.get(out ? c.to : c.from)!;
                    const st = c.status ?? 'pending';
                    return (
                      <li key={c.id} className="agr-call flex h-7 items-center gap-1.5 text-[12px] leading-4">
                        <span className="relative size-3 shrink-0 text-[var(--agr-faint)]"><Arrow back={!out} /><span className="agr-sr">{out ? 'To' : 'From'}</span></span>
                        <span className="grid size-4 shrink-0 place-items-center text-[var(--agr-text)]" style={other.kind === 'user' ? { color: 'var(--agr-strong)' } : undefined}><NodeIcon node={other} px={13} /></span>
                        <span className="min-w-0 flex-1 truncate text-[var(--agr-muted)]"><span className="font-medium text-[var(--agr-ink)]">{other.name}</span>{c.label ? <span> · {c.label}</span> : null}</span>
                        <span className={cn('shrink-0 text-[11px]', st === 'pending' ? 'text-[var(--agr-brand-fg)]' : st === 'error' ? 'text-[var(--agr-danger-fg)]' : 'text-[var(--agr-muted)]')}>
                          {st === 'pending' ? <Spinner /> : st === 'error' ? 'Failed' : c.ms !== undefined ? fmtMs(c.ms) : null}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-2.5 flex items-center gap-2 text-[12px] leading-4 text-[var(--agr-muted)]">
                {openNode.kind === 'agent' && <span className="font-medium text-[var(--agr-ink)]">{formatCost(openNode.cost ?? 0)}</span>}
                <span>{plural(callsOf(openNode.id), 'call')} in the last minute</span>
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap justify-center gap-x-3.5 gap-y-1 px-2.5 pb-2.5" aria-hidden="true">
          {([['Call', 'pulse'], ['Answer', 'ok'], ['Needs you', 'warn'], ['Failed', 'danger']] as const).map(([t, c]) => (
            <span key={t} className="flex items-center gap-1.5 text-[11px] leading-4 text-[var(--agr-muted)]">
              <svg width="20" height="8" viewBox="0 0 20 8">
                <defs><linearGradient id={`${uid}-lg-${c}`} x1="2" x2="18" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopOpacity="0" style={{ stopColor: `var(--agr-${c})` }} /><stop offset="1" style={{ stopColor: `var(--agr-${c})` }} /></linearGradient></defs>
                <path d="M2 4h16" stroke={`url(#${uid}-lg-${c})`} strokeWidth="2" strokeLinecap="round" />
              </svg>
              {t}
            </span>
          ))}
        </div>
      </div>

      <ul className="agr-sr" style={{ left: 0, top: '100%' }}>
        {nodes.map((n) => (
          <li key={n.id}>
            {n.name}{' ('}{n.kind === 'user' ? 'you' : n.kind}{n.kind === 'agent' && n.status ? <>{', '}{STATUS_WORD[n.status]}</> : null}{')'}{n.doing ? <>{': '}{n.doing}</> : null}{srTail(n)}
          </li>
        ))}
      </ul>
    </div>
  );
}
