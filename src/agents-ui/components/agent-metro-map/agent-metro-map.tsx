import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type FocusEvent, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode,
} from 'react';
import { X } from 'lucide-react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import { Popover, PopoverAnchor } from '../../../components/ui/popover';
import './agent-metro-map.css';

export type MetroTool = { label: string; icon?: ReactNode };

export type MetroStation = {
  id: string;
  label: string;
  /** Grid column (0 = left). */
  col: number;
  /** Grid row (0 = top). */
  row: number;
  /** Preferred spot for the name; it moves to the next free spot when a line or another name is in the way. */
  labelSide?: 'below' | 'above' | 'left' | 'right';
  /** waiting turns amber and offers Approve / Reject in its card; failed turns red. */
  status?: 'waiting' | 'failed';
  detail?: string;
  tools?: MetroTool[];
  /** How long the station took, e.g. "1m 05s" – shown in its card once passed. */
  duration?: string;
};

export type MetroLine = {
  id: string;
  /** The agent, e.g. "Coder". */
  name: string;
  /** Station ids in order. */
  stations: string[];
  /** The station its train is at. */
  at?: string;
  status?: 'running' | 'done' | 'idle';
  color?: string;
  model?: string;
  logo?: ReactNode;
  /** 3×3 pixel mark as 9 characters ("#" on, "." off), row by row. */
  mark?: string;
};

export type MetroSelection = { station: MetroStation } | { line: MetroLine } | null;

export type AgentMetroMapProps = Omit<HTMLAttributes<HTMLElement>, 'title' | 'onSelect'> & {
  stations: MetroStation[];
  lines: MetroLine[];
  title?: string;
  onApprove?: (station: MetroStation) => void;
  onReject?: (station: MetroStation) => void;
  onSelect?: (selection: MetroSelection) => void;
};

/* ---------- constants (measured on the reference preview) ---------- */
const PAD_X = 34;
const PAD_Y = 52;
const ROW = 88;
const MIN_COL = 58;
const MAX_COL = 120;
const CORNER = 10;
const GLIDE_MS = 1300;
const PALETTE = ['var(--amm-blue)', '#a651f0', '#14b3a0', '#f28a2e', '#ee3e9e', '#5e6ad2'];
const MARKS = ['...######', '#.##.#.#.', '###...###', '###.#.#.#', '.#..#.###', '######...', '#.#.#.#.#', '.#.###.#.'];

/* cubic-bezier(0.45, 0, 0.3, 1) – the glide and the light share it */
function bezier(p1x: number, p1y: number, p2x: number, p2y: number) {
  const cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
  const cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dsx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    let t = x;
    for (let i = 0; i < 8; i++) { const e = sx(t) - x; const d = dsx(t); if (Math.abs(e) < 1e-5 || !d) break; t -= e / d; }
    return sy(Math.min(1, Math.max(0, t)));
  };
}
const glideEase = bezier(0.45, 0, 0.3, 1);
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

type Pt = { x: number; y: number };
type Seg = { d: string; samples: Pt[] };

/** One hop between two stations: straight when it can be, else a 45° run then straight, with a rounded bend. */
function hop(a: Pt, b: Pt, straight: boolean): Seg {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (straight || !dx || !dy) return { d: `L${b.x} ${b.y}`, samples: [a, b] };
  const sx = Math.sign(dx), sy = Math.sign(dy);
  const run = Math.min(Math.abs(dx), Math.abs(dy));
  const c = { x: a.x + sx * run, y: a.y + sy * run };
  const k = CORNER / Math.SQRT2;
  const pre = { x: c.x - sx * k, y: c.y - sy * k };
  const restX = b.x - c.x, restY = b.y - c.y;
  const len = Math.hypot(restX, restY) || 1;
  const post = { x: c.x + (restX / len) * CORNER, y: c.y + (restY / len) * CORNER };
  return { d: `L${pre.x} ${pre.y}Q${c.x} ${c.y} ${post.x} ${post.y}L${b.x} ${b.y}`, samples: [a, pre, post, b] };
}

type StationState = 'done' | 'now' | 'ahead' | 'waiting' | 'failed';
type LineInfo = {
  line: MetroLine;
  index: number;
  color: string;
  mark: string;
  stops: MetroStation[];
  at: number;
  status: 'running' | 'done' | 'idle';
  hops: Seg[];
  full: string;
  behind: string | null;
  grow: string | null;
};

const SIDES = {
  below: (w: number) => ({ x: -w / 2, y: 12 }),
  above: (w: number) => ({ x: -w / 2, y: -28 }),
  right: () => ({ x: 14, y: -8 }),
  left: (w: number) => ({ x: -w - 14, y: -8 }),
  'below-right': () => ({ x: 6, y: 8 }),
  'below-left': (w: number) => ({ x: -w - 6, y: 8 }),
  'above-right': () => ({ x: 6, y: -24 }),
  'above-left': (w: number) => ({ x: -w - 6, y: -24 }),
} as const;
type Side = keyof typeof SIDES;
const ORDER: Side[] = ['below', 'above', 'right', 'left', 'below-right', 'below-left', 'above-right', 'above-left'];

type Rect = { x: number; y: number; w: number; h: number };
const hits = (r: Rect, s: Rect, mx: number, my = mx) => r.x - mx < s.x + s.w && r.x + r.w + mx > s.x && r.y - my < s.y + s.h && r.y + r.h + my > s.y;
function segHitsRect(a: Pt, b: Pt, r: Rect) {
  // Liang–Barsky clip of segment ab against r
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  const p = [-dx, dx, -dy, dy];
  const q = [a.x - r.x, r.x + r.w - a.x, a.y - r.y, r.y + r.h - a.y];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return false; continue; }
    const t = q[i] / p[i];
    if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}

const STATE_TEXT: Record<StationState, string> = { done: 'passed', now: 'a train is here', ahead: 'not reached yet', waiting: 'waiting for you', failed: 'failed' };
const CHIP_TEXT: Record<StationState, string> = { done: 'Passed', now: 'Train here', ahead: 'Not reached', waiting: 'Waiting for you', failed: 'Failed' };
const joinAnd = (xs: string[]) => xs.join(' and ');

/** 3×3 pixel mark – twinkles while its train runs. */
function Mark({ pattern, color, twinkle, className }: { pattern: string; color: string; twinkle?: boolean; className?: string }) {
  return (
    <span className={cn('amm-mark', className)} aria-hidden="true" style={{ '--amm-c': color } as CSSProperties}>
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} data-on={pattern[i] === '#' ? '' : undefined} data-twinkle={twinkle ? '' : undefined} style={{ animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 120}ms` }} />
      ))}
    </span>
  );
}

/** A train: sits on its station, glides along the last hop when it moves on, and leaves once its line is done. */
function Train({ info, pos, seq, moved, dim }: { info: LineInfo; pos: Pt; seq: number; moved: boolean; dim: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const probe = useRef<SVGPathElement>(null);
  const done = info.status === 'done';
  const [gone, setGone] = useState(done && !moved);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = (p: Pt) => { el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`; };
    const path = probe.current;
    if (!moved || !path || reducedMotion()) {
      place(pos);
      setGone(done);
      return;
    }
    setGone(false);
    const len = path.getTotalLength();
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / GLIDE_MS);
      const p = path.getPointAtLength(len * glideEase(k));
      place(p);
      if (k < 1) raf = requestAnimationFrame(tick);
      else if (done) setGone(true);
    };
    place(path.getPointAtLength(0));
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq, pos.x, pos.y]);

  return (
    <>
      {info.grow && <svg className="amm-probe" aria-hidden="true"><path ref={probe} d={info.grow} /></svg>}
      <span
        ref={ref}
        className="amm-train"
        aria-hidden="true"
        data-gone={gone ? '' : undefined}
        data-dim={dim ? '' : undefined}
        style={{ '--amm-c': info.color } as CSSProperties}
      >
        <Mark pattern={done ? info.mark : '#########'} color={info.color} twinkle={!done} />
      </span>
    </>
  );
}

/** A short light that runs ahead along the hop a train has just taken. */
function Light({ d }: { d: string }) {
  const g = useRef<SVGGElement>(null);
  useEffect(() => {
    const paths = g.current ? [...g.current.querySelectorAll('path')] : [];
    if (!paths.length || reducedMotion()) return;
    const len = paths[0].getTotalLength();
    const anims = paths.map((p, i) => {
      const dash = (i + 1) * 8;
      p.style.strokeDasharray = `${dash}, ${len + 128}`;
      return p.animate([{ strokeDashoffset: dash }, { strokeDashoffset: dash - (len + 64) }], { duration: GLIDE_MS, easing: 'cubic-bezier(0.45, 0, 0.3, 1)', fill: 'both' });
    });
    return () => anims.forEach((a) => a.cancel());
  }, [d]);
  return (
    <g ref={g} className="amm-light">
      {Array.from({ length: 8 }, (_, i) => <path key={i} d={d} style={{ strokeDasharray: `0, ${9999}` }} />)}
    </g>
  );
}

type Point = { kind: 'line' | 'station'; id: string } | null;

export function AgentMetroMap({ stations, lines, title = 'Metro map', onApprove, onReject, onSelect, className, ...rest }: AgentMetroMapProps) {
  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(760);
  const [point, setPoint] = useState<Point>(null);
  const [open, setOpen] = useState<Point>(null);
  const [portal, setPortal] = useState<HTMLElement | null>(null);
  const viaKeys = useRef(false);
  const triggers = useRef(new Map<string, HTMLElement | null>());

  useLayoutEffect(() => {
    setPortal(rootRef.current);
    const el = trackRef.current;
    if (!el) return;
    setWidth(el.clientWidth || 760);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 760));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---------- stations on the grid ---------- */
  const stationMap = useMemo(() => {
    const m = new Map<string, MetroStation>();
    for (const s of stations) if (!m.has(s.id) && Number.isFinite(s.col) && Number.isFinite(s.row) && s.col >= 0 && s.row >= 0) m.set(s.id, s);
    return m;
  }, [stations]);
  const placed = useMemo(() => [...stationMap.values()], [stationMap]);
  const maxCol = Math.max(1, ...placed.map((s) => s.col));
  const maxRow = Math.max(0, ...placed.map((s) => s.row));

  const natural = (width - 2 * PAD_X) / maxCol;
  const colStep = Math.min(MAX_COL, Math.max(MIN_COL, natural));
  const layoutW = Math.max(width, 2 * PAD_X + maxCol * colStep);
  const scale = width / layoutW;
  const offX = Math.max(0, (layoutW - 2 * PAD_X - maxCol * colStep) / 2);
  const height = 2 * PAD_Y + maxRow * ROW;
  const at = useCallback((s: MetroStation): Pt => ({ x: Math.round(offX + PAD_X + s.col * colStep), y: PAD_Y + s.row * ROW }), [offX, colStep]);

  /* ---------- lines ---------- */
  const infos: LineInfo[] = useMemo(() => {
    const seen = new Set<string>();
    return lines.filter((l) => !seen.has(l.id) && seen.add(l.id)).map((line, index) => {
      const stops = [...new Set(line.stations)].map((id) => stationMap.get(id)).filter(Boolean) as MetroStation[];
      const status = line.status ?? 'running';
      let i = line.at ? stops.findIndex((s) => s.id === line.at) : 0;
      if (i < 0) i = 0;
      if (status === 'done') i = Math.max(0, stops.length - 1);
      const pts = stops.map(at);
      const hops = pts.slice(1).map((p, k) => {
        const a = stops[k], b = stops[k + 1];
        return hop(pts[k], p, Math.abs(b.col - a.col) === Math.abs(b.row - a.row));
      });
      const head = pts.length ? `M${pts[0].x} ${pts[0].y}` : '';
      const full = head + hops.map((h) => h.d).join('');
      const behind = status === 'idle' || i < 1 ? null : head + hops.slice(0, i - 1).map((h) => h.d).join('');
      const grow = status === 'idle' || i < 1 ? null : `M${pts[i - 1].x} ${pts[i - 1].y}${hops[i - 1].d}`;
      return {
        line, index, stops, at: i, status, hops, full, behind, grow,
        color: line.color ?? PALETTE[index % PALETTE.length],
        mark: line.mark ?? MARKS[index % MARKS.length],
      };
    });
  }, [lines, stationMap, at]);

  /* remember where each train was, to know when it has just moved on (idempotent per render) */
  const memory = useRef(new Map<string, { at: number; status: string; seq: number; moved: boolean }>());
  const moves = infos.map((info) => {
    const m = memory.current.get(info.line.id);
    if (!m) { const v = { at: info.at, status: info.status, seq: 0, moved: false }; memory.current.set(info.line.id, v); return v; }
    if (m.at !== info.at || m.status !== info.status) {
      const moved = info.status !== 'idle' && info.at === m.at + 1;
      const v = { at: info.at, status: info.status, seq: m.seq + 1, moved };
      memory.current.set(info.line.id, v);
      return v;
    }
    return m;
  });

  /* ---------- station states ---------- */
  const linesAt = useMemo(() => {
    const m = new Map<string, LineInfo[]>();
    for (const info of infos) for (const s of info.stops) m.set(s.id, [...(m.get(s.id) ?? []), info]);
    return m;
  }, [infos]);
  const stateOf = useCallback((s: MetroStation): StationState => {
    if (s.status === 'waiting' || s.status === 'failed') return s.status;
    let st: StationState = 'ahead';
    for (const info of linesAt.get(s.id) ?? []) {
      const k = info.stops.indexOf(s);
      if (info.status === 'done') { if (st === 'ahead') st = 'done'; continue; }
      if (info.status === 'idle') continue;
      if (k === info.at) return 'now';
      if (k < info.at) st = 'done';
    }
    return st;
  }, [linesAt]);

  /* ---------- names: measured, then placed where no line leaves and no other name sits ---------- */
  const nameRefs = useRef(new Map<string, HTMLSpanElement | null>());
  const [sides, setSides] = useState<Record<string, { side: Side; x: number; y: number }>>({});
  const layoutKey = placed.map((s) => `${s.id}:${s.col}:${s.row}:${s.label}:${s.labelSide ?? ''}`).join('|') + `#${colStep}#${offX}#` + infos.map((i) => i.full).join('|');
  useLayoutEffect(() => {
    const segs: [Pt, Pt][] = [];
    for (const info of infos) {
      const pts = info.stops.map(at);
      info.hops.forEach((h, k) => { const s = [pts[k], ...h.samples.slice(1)]; for (let j = 1; j < s.length; j++) segs.push([s[j - 1], s[j]]); });
    }
    const taken: Rect[] = [];
    const next: Record<string, { side: Side; x: number; y: number }> = {};
    for (const s of placed) {
      const p = at(s);
      const w = nameRefs.current.get(s.id)?.offsetWidth ?? s.label.length * 7 + 6;
      const order = [...new Set([s.labelSide ?? 'below', ...ORDER])] as Side[];
      let chosen: { side: Side; x: number; y: number } | null = null;
      for (const side of order) {
        const o = SIDES[side](w);
        const r = { x: p.x + o.x, y: p.y + o.y, w, h: 16 };
        if (r.x < 0 || r.x + w > layoutW || r.y < 0 || r.y + 16 > height) continue;
        const pad = { x: r.x - 2, y: r.y - 2, w: w + 4, h: 20 };
        if (segs.some(([a, b]) => segHitsRect(a, b, pad))) continue;
        if (taken.some((t) => hits(r, t, 16, 4))) continue;
        if (placed.some((o2) => o2 !== s && hits(r, { x: at(o2).x - 7, y: at(o2).y - 7, w: 14, h: 14 }, 1))) continue;
        chosen = { side, x: o.x, y: o.y };
        break;
      }
      if (!chosen) { const o = SIDES[s.labelSide ?? 'below'](w); chosen = { side: s.labelSide ?? 'below', x: o.x, y: o.y }; }
      taken.push({ x: p.x + chosen.x, y: p.y + chosen.y, w, h: 16 });
      next[s.id] = chosen;
    }
    setSides(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey]);

  /* ---------- pointing ---------- */
  const focus = point ?? open;
  const hlLines = useMemo(() => {
    if (!focus) return null;
    if (focus.kind === 'line') return new Set([focus.id]);
    return new Set((linesAt.get(focus.id) ?? []).map((i) => i.line.id));
  }, [focus, linesAt]);
  const hlStations = useMemo(() => {
    if (!focus) return null;
    if (focus.kind === 'station') return new Set([focus.id]);
    const info = infos.find((i) => i.line.id === focus.id);
    return new Set(info?.stops.map((s) => s.id) ?? []);
  }, [focus, infos]);

  const select = useCallback((next: Point, keys: boolean) => {
    viaKeys.current = keys;
    setOpen((cur) => {
      const v = cur && next && cur.kind === next.kind && cur.id === next.id ? null : next;
      if (onSelect) {
        if (!v) onSelect(null);
        else if (v.kind === 'station') { const s = stationMap.get(v.id); if (s) onSelect({ station: s }); }
        else { const l = infos.find((i) => i.line.id === v.id); if (l) onSelect({ line: l.line }); }
      }
      return v;
    });
  }, [onSelect, stationMap, infos]);
  const close = useCallback(() => { setOpen(null); onSelect?.(null); }, [onSelect]);

  const keyOf = (p: Point) => (p ? `${p.kind}:${p.id}` : '');
  const openStation = open?.kind === 'station' ? stationMap.get(open.id) : undefined;
  const openLine = open?.kind === 'line' ? infos.find((i) => i.line.id === open.id) : undefined;
  if (open && !openStation && !openLine) queueMicrotask(() => setOpen(null));

  const triggerProps = (p: NonNullable<Point>) => ({
    ref: (el: HTMLElement | null) => { triggers.current.set(keyOf(p), el); },
    'data-amm-trigger': keyOf(p),
    'aria-expanded': open?.kind === p.kind && open.id === p.id,
    onPointerEnter: () => setPoint(p),
    onPointerLeave: () => setPoint((c) => (c && c.kind === p.kind && c.id === p.id ? null : c)),
    onFocus: (e: FocusEvent<HTMLElement>) => { if (e.currentTarget.matches(':focus-visible')) setPoint(p); },
    onBlur: () => setPoint((c) => (c && c.kind === p.kind && c.id === p.id ? null : c)),
    onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(p, true); } },
    onClick: (e: MouseEvent) => { if (e.detail !== 0) select(p, false); },
  });

  const anchorPos: Pt | null = openStation ? at(openStation) : null;
  const legendAnchor = openLine ? triggers.current.get(keyOf(open)) : null;

  return (
    <section
      ref={rootRef}
      aria-label={title}
      className={cn('aui-agent-metro-map amm-root relative grid gap-4 rounded-[14px] bg-[var(--amm-card)] px-[22px] pt-5 pb-[18px] shadow-[var(--amm-shadow)]', className)}
      data-pointing={focus ? '' : undefined}
      {...rest}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <b className="block w-full truncate text-[13px] leading-5 font-medium tracking-[-0.15px] text-[var(--amm-title)]">{title}</b>
        <ul aria-label="Lines" className="flex flex-wrap gap-1.5">
          {infos.map((info) => {
            const p = { kind: 'line' as const, id: info.line.id };
            const where = info.status === 'done'
              ? `arrived, ${info.stops.length} of ${info.stops.length} stations`
              : `at ${info.stops[info.at]?.label ?? '–'}, ${info.status === 'idle' ? 0 : info.at} of ${info.stops.length} stations`;
            return (
              <li key={info.line.id}>
                <Button
                  type="button"
                  variant="ghost"
                  {...triggerProps(p)}
                  aria-label={`${info.line.name} line${info.line.model ? `, ${info.line.model}` : ''} – ${where}`}
                  data-hl={hlLines?.has(info.line.id) ? '' : undefined}
                  className="amm-legend h-7 gap-[7px] rounded-[7px] pr-2 pl-[9px] text-[12px] font-medium"
                  style={{ '--amm-c': info.color } as CSSProperties}
                >
                  <span className="amm-swatch" aria-hidden="true" />
                  <span className="truncate leading-5 tracking-[-0.15px] text-[var(--amm-strong)]">{info.line.name}</span>
                  {info.line.logo && <span className="amm-tile" aria-hidden="true">{info.line.logo}</span>}
                </Button>
              </li>
            );
          })}
        </ul>
      </div>

      <div ref={trackRef} className="overflow-hidden" style={{ height: height * scale }}>
        <div className="amm-canvas relative" style={{ width: layoutW, height, transform: scale < 1 ? `scale(${scale})` : undefined, transformOrigin: '0 0' }}>
          <svg className="absolute inset-0 overflow-visible" width={layoutW} height={height} viewBox={`0 0 ${layoutW} ${height}`} aria-hidden="true">
            {infos.map((info, n) => {
              const mv = moves[n];
              return (
                <g
                  key={info.line.id}
                  className="amm-line"
                  data-hl={hlLines?.has(info.line.id) ? '' : undefined}
                  style={{ '--amm-c': info.color, '--amm-i': info.index } as CSSProperties}
                >
                  <path className="amm-rail amm-rail--ahead" d={info.full} />
                  {info.behind && info.at > 1 && <path className="amm-rail" d={info.behind} />}
                  {info.grow && <path key={`g${mv.seq}`} className="amm-rail" data-grow={mv.moved ? '' : undefined} pathLength={1} d={info.grow} />}
                  {info.grow && mv.moved && <Light key={`l${mv.seq}`} d={info.grow} />}
                </g>
              );
            })}
            {placed.map((s) => {
              const p = at(s);
              const through = linesAt.get(s.id) ?? [];
              const big = through.length > 1;
              const st = stateOf(s);
              return (
                <circle
                  key={s.id}
                  className="amm-ring"
                  cx={p.x}
                  cy={p.y}
                  r={5}
                  data-state={st}
                  data-big={big ? '' : undefined}
                  data-hl={hlStations?.has(s.id) ? '' : undefined}
                  data-point={point?.kind === 'station' && point.id === s.id ? '' : undefined}
                  style={{ '--amm-c': big ? 'var(--amm-hub)' : through[0]?.color ?? 'var(--amm-hub)' } as CSSProperties}
                />
              );
            })}
          </svg>

          {placed.map((s) => {
            const p = at(s);
            const through = linesAt.get(s.id) ?? [];
            const st = stateOf(s);
            const pos = sides[s.id];
            const names = through.map((i) => i.line.name);
            const label = `${s.label}${through.length > 1 ? ' – interchange' : ''}, ${joinAnd(names)} ${names.length > 1 ? 'lines' : 'line'}, ${STATE_TEXT[st]}`;
            return (
              <button
                key={s.id}
                type="button"
                className="amm-station"
                {...triggerProps({ kind: 'station', id: s.id })}
                aria-label={label}
                data-state={st}
                data-hl={hlStations?.has(s.id) ? '' : undefined}
                style={{ left: p.x, top: p.y }}
              >
                <span className="amm-dot" />
                <span
                  ref={(el) => { nameRefs.current.set(s.id, el); }}
                  className="amm-name"
                  dir="auto"
                  style={{ transform: pos ? `translate(${pos.x}px, ${pos.y}px)` : 'translate(-50%, 12px)', visibility: pos ? undefined : 'hidden' }}
                >
                  {s.label}
                </span>
              </button>
            );
          })}

          {infos.map((info, n) => {
            if (info.status === 'idle' || !info.stops.length) return null;
            return (
              <Train
                key={info.line.id}
                info={info}
                pos={at(info.stops[info.at])}
                seq={moves[n].seq}
                moved={moves[n].moved}
                dim={!!hlLines && !hlLines.has(info.line.id)}
              />
            );
          })}

          {anchorPos && (
            <Popover open onOpenChange={(o) => { if (!o) close(); }}>
              <PopoverAnchor asChild><span className="pointer-events-none absolute size-0" style={{ left: anchorPos.x, top: anchorPos.y }} /></PopoverAnchor>
              {openStation && portal && (
                <StationCard
                  station={openStation}
                  state={stateOf(openStation)}
                  through={linesAt.get(openStation.id) ?? []}
                  portal={portal}
                  viaKeys={viaKeys.current}
                  onClose={close}
                  trigger={() => triggers.current.get(keyOf(open))}
                  onApprove={onApprove}
                  onReject={onReject}
                />
              )}
            </Popover>
          )}
        </div>
      </div>

      {openLine && legendAnchor && portal && (
        <Popover open onOpenChange={(o) => { if (!o) close(); }}>
          <PopoverAnchor virtualRef={{ current: legendAnchor }} />
          <LineCard info={openLine} portal={portal} viaKeys={viaKeys.current} onClose={close} trigger={() => triggers.current.get(keyOf(open))} />
        </Popover>
      )}
    </section>
  );
}

/* ---------- cards ---------- */
type CardShell = { portal: HTMLElement; viaKeys: boolean; onClose: () => void; trigger: () => HTMLElement | null | undefined; label: string; focusSel: string; children: ReactNode };
function Card({ portal, viaKeys, onClose, trigger, label, focusSel, children }: CardShell) {
  return (
    <PopoverPrimitive.Portal container={portal}>
      <PopoverPrimitive.Content
        role="dialog"
        aria-label={label}
        side="bottom"
        align="center"
        sideOffset={10}
        collisionPadding={8}
        className="amm-card"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          if (viaKeys) (e.currentTarget as HTMLElement).querySelector<HTMLElement>(focusSel)?.focus();
        }}
        onCloseAutoFocus={(e) => { e.preventDefault(); trigger()?.focus({ preventScroll: true }); }}
        onPointerDownOutside={(e) => {
          const t = e.target as HTMLElement | null;
          const tr = trigger();
          if (tr && t && tr.contains(t)) e.preventDefault();
        }}
        onEscapeKeyDown={() => onClose()}
      >
        {children}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <Button type="button" variant="ghost" size="icon-xs" aria-label="Close" className="amm-close" onClick={onClose}>
      <X strokeWidth={2} />
    </Button>
  );
}

function StationCard({ station, state, through, portal, viaKeys, onClose, trigger, onApprove, onReject }: {
  station: MetroStation; state: StationState; through: LineInfo[]; portal: HTMLElement; viaKeys: boolean;
  onClose: () => void; trigger: () => HTMLElement | null | undefined;
  onApprove?: (s: MetroStation) => void; onReject?: (s: MetroStation) => void;
}) {
  const showTime = station.duration && (state === 'done' || state === 'waiting' || state === 'failed');
  const ask = state === 'waiting' && (onApprove || onReject);
  return (
    <Card portal={portal} viaKeys={viaKeys} onClose={onClose} trigger={trigger} label={station.label} focusSel={ask ? '.amm-btn--primary' : '.amm-close'}>
      <div className="amm-card-top">
        <span className="amm-chip">{through.length > 1 ? 'Interchange' : 'Station'}</span>
        <span className="amm-chip" data-state={state}>{CHIP_TEXT[state]}</span>
        {showTime && <span className="amm-card-time">{station.duration}</span>}
        <CloseButton onClose={onClose} />
      </div>
      <p className="amm-card-title" dir="auto">{station.label}</p>
      {station.detail && <p className="amm-card-text" dir="auto">{station.detail}</p>}
      <ul className="amm-card-list" aria-label="Lines">
        {through.map((info) => (
          <li key={info.line.id} style={{ '--amm-c': info.color } as CSSProperties}>
            <span className="amm-swatch" aria-hidden="true" />
            <span className="amm-card-who" dir="auto">{info.line.name}</span>
            <span className="amm-card-muted">stop {info.stops.indexOf(station) + 1} of {info.stops.length}</span>
          </li>
        ))}
      </ul>
      {!!station.tools?.length && (
        <ul className="amm-card-tools" aria-label="Tools">
          {station.tools.map((t) => (
            <li key={t.label}>
              {t.icon && <span className="amm-tile" aria-hidden="true">{t.icon}</span>}
              <span dir="auto">{t.label}</span>
            </li>
          ))}
        </ul>
      )}
      {ask && (
        <div className="amm-card-actions">
          {onReject && <Button type="button" variant="ghost" className="amm-btn" onClick={() => { onReject(station); onClose(); }}>Reject</Button>}
          {onApprove && <Button type="button" variant="ghost" className="amm-btn amm-btn--primary" onClick={() => { onApprove(station); onClose(); }}>Approve</Button>}
        </div>
      )}
    </Card>
  );
}

function LineCard({ info, portal, viaKeys, onClose, trigger }: { info: LineInfo; portal: HTMLElement; viaKeys: boolean; onClose: () => void; trigger: () => HTMLElement | null | undefined }) {
  return (
    <Card portal={portal} viaKeys={viaKeys} onClose={onClose} trigger={trigger} label={`${info.line.name} line`} focusSel=".amm-close">
      <div className="amm-card-top">
        <Mark pattern={info.mark} color={info.color} className="amm-mark--card" />
        <p className="amm-card-name" dir="auto">{info.line.name}</p>
        <CloseButton onClose={onClose} />
      </div>
      {info.line.model && (
        <p className="amm-card-model">
          {info.line.logo && <span className="amm-tile" aria-hidden="true">{info.line.logo}</span>}
          <span dir="auto">{info.line.model}</span>
        </p>
      )}
      <ol className="amm-card-stops" style={{ '--amm-c': info.color } as CSSProperties}>
        {info.stops.map((s, k) => {
          const passed = info.status === 'done' || (info.status === 'running' && k <= info.at);
          const here = info.status !== 'done' && k === info.at;
          return (
            <li key={s.id} data-reached={passed || here ? '' : undefined} data-link={info.status === 'done' || (info.status === 'running' && k <= info.at) ? '' : undefined} data-here={here ? '' : undefined}>
              <span className="amm-stop-dot" aria-hidden="true" />
              <span dir="auto">{s.label}</span>
              {here && <span className="amm-chip" data-state="now">Now</span>}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
