import {
  useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type HTMLAttributes, type RefObject, type KeyboardEvent, type MouseEvent, type ReactNode,
} from 'react';
import { ArrowRight, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Popover, PopoverAnchor, PopoverContent } from '../../../components/ui/popover';
import './agent-loop.css';

export type LoopStatus = 'queued' | 'running' | 'done' | 'failed';

export type LoopTool = { name: string; logo?: ReactNode };

export type LoopAgent = {
  /** Seeds the pixel mark (defaults to the step id). */
  id?: string;
  /** Shown in the step's card next to its mark. */
  name?: string;
  /** Colour of the mark – defaults to a quiet palette, one colour per step. */
  color?: string;
  /** Explicit 3×3 mark, nine 0/1 characters row by row (e.g. "111010101"). Overrides the id-derived one. */
  mark?: string;
};

export type LoopStep = {
  id: string;
  /** One word – Plan, Build, QA. */
  label: string;
  status: LoopStatus;
  agent?: LoopAgent;
  /** Model name, e.g. "Opus 5.5". */
  model?: string;
  /** The model maker's logo, shown before the model. */
  logo?: ReactNode;
  /** One short line on what it is doing or did. */
  summary?: string;
  /** Time spent on the step so far, in ms. */
  time?: number;
  /** Tokens used by the step so far. */
  tokens?: number;
  /** 0–1 on the running step; left out, its bar sweeps. */
  progress?: number;
  /** How many times the step ran. */
  runs?: number;
  tools?: LoopTool[];
};

export type LoopBack = {
  /** Step id the run went back from (a later step, or the same one). */
  from: string;
  /** Step id the run went back to. */
  to: string;
  /** How often it happened – 0 draws the possible path dashed. */
  count: number;
  /** The trigger, e.g. "checks failed". */
  label?: string;
  /** One reason per time it happened. */
  reasons?: string[];
  id?: string;
};

export type LoopArtifact = {
  id: string;
  title: string;
  kind: 'screenshot' | 'log';
  /** Id of the step that made it. */
  step?: string;
  status?: 'pending' | 'passed' | 'failed';
  /** Image url for a screenshot. */
  src?: string;
  /** Custom preview drawn at the 142×89 thumbnail size (scaled up in its card). */
  preview?: ReactNode;
  /** Log lines; lines starting with ✓ show in green in the card. */
  lines?: string[];
  /** Grey line in the card, e.g. "QA · Desktop · Chrome". */
  meta?: string;
  /** Logo of the source, before the title. */
  logo?: ReactNode;
};

export type LoopSelection = { step: LoopStep } | { loop: LoopBack } | { artifact: LoopArtifact } | null;

export type AgentLoopProps = Omit<HTMLAttributes<HTMLElement>, 'title' | 'onSelect'> & {
  steps: LoopStep[];
  loops?: LoopBack[];
  artifacts?: LoopArtifact[];
  title?: string;
  subtitle?: string;
  /** Logo before the subtitle, e.g. GitHub for the repo. */
  logo?: ReactNode;
  /** Shown in the header – by default 1 + every time the run went back. */
  iteration?: number;
  onSelect?: (selection: LoopSelection) => void;
  /** Formats times – 12s, 2m 05s by default. */
  formatTime?: (ms: number) => string;
  /** Slot under the artifacts. */
  children?: ReactNode;
};

/* ------------------------------------------------------------------ helpers */

export function formatLoopTime(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}

export function formatTokens(n: number) {
  if (n < 1000) return String(Math.round(n));
  if (n < 10_000) return `${+(n / 1000).toFixed(1)}K`;
  if (n < 1_000_000) return `${Math.round(n / 1000)}K`;
  return `${+(n / 1_000_000).toFixed(1)}M`;
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const PALETTE = ['rgb(166, 81, 240)', 'rgb(63, 184, 115)', 'rgb(242, 138, 46)', 'rgb(1, 144, 254)', 'rgb(238, 62, 158)', 'rgb(229, 72, 77)', 'rgb(0, 162, 168)'];
const STATUS_WORD: Record<LoopStatus, string> = { queued: 'Queued', running: 'Running', done: 'Done', failed: 'Failed' };

/** A 3×3 mark from an id: symmetric left-right, never empty. */
function markFor(seed: string, explicit?: string) {
  if (explicit && /^[01]{9}$/.test(explicit)) return [...explicit].map((c) => c === '1');
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const cells: boolean[] = [];
  for (let r = 0; r < 3; r++) {
    const a = ((h >>> (r * 2)) & 1) === 1;
    const b = ((h >>> (r * 2 + 1)) & 1) === 1 || r === 1;
    cells.push(a, b, a);
  }
  return cells;
}

function PixelMark({ color, cells, live, size = 14 }: { color: string; cells: boolean[]; live?: boolean; size?: number }) {
  const gap = size === 14 ? 1 : 1.5;
  return (
    <span
      aria-hidden="true"
      data-live={live ? '' : undefined}
      className="alp-mark alp-dim grid shrink-0 content-center justify-center"
      style={{ width: size, height: size, gridTemplateColumns: 'repeat(3, 3px)', gap }}
    >
      {cells.map((on, i) => (
        <i
          key={i}
          className="block size-[3px]"
          style={{ background: color, opacity: on ? 1 : 0, animationDelay: live ? `${(Math.floor(i / 3) + (i % 3)) * 0.12}s` : undefined }}
        />
      ))}
    </span>
  );
}

function Tile({ children, className, style, title }: { children?: ReactNode; className?: string; style?: CSSProperties; title?: string }) {
  return (
    <span
      title={title}
      className={cn('grid size-4 shrink-0 place-items-center rounded-[4px] bg-[var(--alp-card)] shadow-[var(--alp-tile-shadow)] [&_svg]:size-[10px] [&_svg]:text-[var(--alp-ink)]', className)}
      style={style}
    >
      {children}
    </span>
  );
}

function StatusIcon({ status }: { status: LoopStatus }) {
  if (status === 'running') return null;
  return (
    <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true" className="ml-auto shrink-0 pl-[2px] box-content" fill="none">
      {status === 'done' && (
        <>
          <circle cx="8" cy="6" r="5" fill="var(--alp-mute)" />
          <path d="M5.8 6.1 7.3 7.5 10.2 4.6" stroke="var(--alp-card)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {status === 'queued' && <circle cx="8" cy="6" r="4.5" stroke="var(--alp-faint)" strokeWidth="1.4" strokeDasharray="2.4 2.2" />}
      {status === 'failed' && (
        <>
          <circle cx="8" cy="6" r="5" fill="var(--alp-red-ink)" />
          <path d="M6.2 4.2 9.8 7.8M9.8 4.2 6.2 7.8" stroke="var(--alp-card)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

type Pill = 'blue' | 'green' | 'red' | 'grey';
function StatusPill({ tone, children, className, pulse, style }: { tone: Pill; children: ReactNode; className?: string; pulse?: boolean; style?: CSSProperties }) {
  const tones: Record<Pill, string> = {
    blue: 'bg-[var(--alp-blue-bg)] text-[var(--alp-blue-ink)]',
    green: 'bg-[var(--alp-green-bg)] text-[var(--alp-green-ink)]',
    red: 'bg-[var(--alp-red-bg)] text-[var(--alp-red-ink)]',
    grey: 'bg-[var(--alp-chip)] text-[var(--alp-sub)] font-normal',
  };
  return (
    <Badge variant="secondary" style={style} className={cn('h-[18px] gap-[5px] rounded-[5px] border-0 px-[6px] py-0 text-[11px] leading-[18px] font-medium tracking-[-0.15px]', tones[tone], className)}>
      {pulse && <span aria-hidden="true" className="alp-pulse size-1.5 rounded-full bg-current" />}
      {children}
    </Badge>
  );
}

const artStatusTone = (s?: LoopArtifact['status']): Pill => (s === 'passed' ? 'green' : s === 'failed' ? 'red' : 'grey');
const artStatusWord = (s?: LoopArtifact['status']) => (s === 'passed' ? 'Pass' : s === 'failed' ? 'Fail' : 'Pending');
const kindWord = (k: LoopArtifact['kind']) => (k === 'log' ? 'Log' : 'Screenshot');

/* ------------------------------------------------------------------ geometry */

const CARD_H = 92;
const GAP = 18;
const MIN_W = 124;
const MAX_W = 260;

type Geo = {
  stacked: boolean;
  cw: number;
  gap: number;
  scale: number;
  height: number;
  width: number;
  cards: { x: number; y: number }[];
  links: { x: number; y: number; on: boolean; i: number }[];
  arcs: { loop: LoopBack; key: string; d: string; head: string; cx: number; cy: number; fromI: number; toI: number; level: number }[];
};

function layout(width: number, steps: LoopStep[], loops: LoopBack[]): Geo {
  const n = Math.max(1, steps.length);
  const index = new Map(steps.map((s, i) => [s.id, i]));
  const seen = new Set<string>();
  const valid = loops
    .map((l, i) => ({ loop: l, key: l.id ?? `${l.from}>${l.to}#${i}`, fromI: index.get(l.from) ?? -1, toI: index.get(l.to) ?? -1 }))
    .filter((v) => {
      if (v.fromI < 0 || v.toI < 0 || v.toI > v.fromI) return false;
      if (seen.has(v.key)) return false;
      seen.add(v.key);
      return true;
    })
    .sort((a, b) => (a.fromI - a.toI) - (b.fromI - b.toI));

  const stacked = width < 548;
  if (stacked) {
    const gutter = 28 + 14 * valid.length;
    const cw = Math.max(120, width - gutter);
    const cards = steps.map((_, i) => ({ x: 0, y: i * (CARD_H + GAP) }));
    const right = cw;
    const outIdx = new Map<number, number>(); const inIdx = new Map<number, number>();
    const arcs = valid.map((v, level) => {
      const o = outIdx.get(v.fromI) ?? 0; outIdx.set(v.fromI, o + 1);
      const k = inIdx.get(v.toI) ?? 0; inIdx.set(v.toI, k + 1);
      const sy = cards[v.fromI].y + CARD_H / 2 + 14 + o * 8;
      const ty = cards[v.toI].y + CARD_H / 2 - 14 - k * 8;
      const xL = right + 26 + level * 14;
      const d = `M${right + 6} ${sy}H${xL - 5}Q${xL} ${sy} ${xL} ${sy - 5}V${ty + 5}Q${xL} ${ty} ${xL - 5} ${ty}H${right + 12}`;
      const head = `M${right + 12} ${ty - 3.5}L${right + 6} ${ty}L${right + 12} ${ty + 3.5}Z`;
      return { ...v, level, d, head, cx: xL, cy: (sy + ty) / 2 };
    });
    const links = steps.slice(0, -1).map((s, i) => ({ x: cw / 2, y: cards[i].y + CARD_H + (GAP - 5.5) / 2, on: s.status === 'done', i }));
    return { stacked, cw, gap: GAP, scale: 1, height: n * CARD_H + (n - 1) * GAP, width, cards, links, arcs };
  }

  let gap = GAP;
  let cw = (width - gap * (n - 1)) / n;
  if (cw < MIN_W) { gap = Math.max(8, (width - MIN_W * n) / Math.max(1, n - 1)); cw = Math.max(MIN_W, (width - gap * (n - 1)) / n); }
  cw = Math.min(MAX_W, cw);
  const rowW = cw * n + gap * (n - 1);
  const scale = rowW > width ? width / rowW : 1;
  const cards = steps.map((_, i) => ({ x: i * (cw + gap), y: 0 }));
  const links = steps.slice(0, -1).map((s, i) => ({ x: cards[i].x + cw + (gap - 5.5) / 2 + 0.25, y: CARD_H / 2, on: s.status === 'done', i }));
  const outIdx = new Map<number, number>(); const inIdx = new Map<number, number>();
  const base = CARD_H + 30;
  const arcs = valid.map((v, level) => {
    const o = outIdx.get(v.fromI) ?? 0; outIdx.set(v.fromI, o + 1);
    const k = inIdx.get(v.toI) ?? 0; inIdx.set(v.toI, k + 1);
    const y = base + level * 26;
    let sx = cards[v.fromI].x + cw / 2 + 14 + o * 10;
    const tx = cards[v.toI].x + cw / 2 - 14 - k * 10;
    if (v.fromI === v.toI) sx = Math.max(sx, tx + 28);
    const top = CARD_H + 6;
    const d = `M${sx} ${top}V${y - 5}Q${sx} ${y} ${sx - 5} ${y}H${tx + 5}Q${tx} ${y} ${tx} ${y - 5}V${top + 6}`;
    const head = `M${tx - 3.5} ${top + 6}L${tx} ${top}L${tx + 3.5} ${top + 6}Z`;
    return { ...v, level, d, head, cx: (sx + tx) / 2, cy: y };
  });
  const height = valid.length ? base + (valid.length - 1) * 26 + 14 : CARD_H;
  return { stacked, cw, gap, scale, height, width: rowW, cards, links, arcs };
}

/* ------------------------------------------------------------------ sparks */

type SparkJob = { key: string; start: number; dur: number };

function Sparks({ arcs, fire, gradId }: { arcs: Geo['arcs']; fire: SparkJob[]; gradId: string }) {
  const refs = useRef<(SVGPathElement | null)[]>([]);
  const grads = useRef<(SVGLinearGradientElement | null)[]>([]);
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const jobs = useRef<SparkJob[]>([]);
  jobs.current = fire;
  const arcsRef = useRef(arcs);
  arcsRef.current = arcs;
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const tick = () => {
      const now = performance.now();
      const live = jobs.current.filter((j) => now >= j.start && now < j.start + j.dur).slice(0, 5);
      for (let slot = 0; slot < 5; slot++) {
        const el = refs.current[slot]; const g = grads.current[slot];
        const job = live[slot];
        const arcI = job ? arcsRef.current.findIndex((a) => a.key === job.key) : -1;
        const src = arcI >= 0 ? paths.current[arcI] : null;
        if (!el || !g) continue;
        if (!job || !src) { el.style.opacity = '0'; continue; }
        const total = src.getTotalLength();
        const p = (now - job.start) / job.dur;
        const eased = 1 - Math.pow(1 - p, 2);
        const head = Math.min(total, eased * (total + 46));
        const tail = Math.max(0, head - 46);
        const pts: string[] = [];
        for (let k = 0; k <= 9; k++) { const pt = src.getPointAtLength(tail + ((head - tail) * k) / 9); pts.push(`${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`); }
        el.setAttribute('d', `M${pts.join(' L')}`);
        const a = src.getPointAtLength(tail); const b = src.getPointAtLength(head);
        g.setAttribute('x1', String(a.x)); g.setAttribute('y1', String(a.y)); g.setAttribute('x2', String(b.x)); g.setAttribute('y2', String(b.y + 0.01));
        el.style.opacity = p > 0.85 ? String((1 - p) / 0.15) : '1';
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <g className="alp-sparks" aria-hidden="true">
      {/* invisible copies of the arcs, sampled for the sparks */}
      {arcs.map((a, i) => <path key={a.key} ref={(el) => { paths.current[i] = el; }} d={a.d} fill="none" stroke="none" />)}
      <defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <linearGradient key={i} id={`${gradId}-${i}`} ref={(el) => { grads.current[i] = el; }} gradientUnits="userSpaceOnUse">
            <stop offset="0" style={{ stopColor: 'var(--alp-spark)', stopOpacity: 0 }} />
            <stop offset="1" style={{ stopColor: 'var(--alp-spark)', stopOpacity: 1 }} />
          </linearGradient>
        ))}
      </defs>
      {[0, 1, 2, 3, 4].map((i) => <path key={i} ref={(el) => { refs.current[i] = el; }} className="alp-spark" stroke={`url(#${gradId}-${i})`} style={{ opacity: 0 }} />)}
    </g>
  );
}

/* ------------------------------------------------------------------ thumbnails */

function LogLines({ lines, big }: { lines: string[]; big?: boolean }) {
  const shown = big ? lines : lines.slice(-4);
  return (
    <span
      className={cn(
        'alp-win flex min-w-0 flex-1 flex-col justify-end gap-px overflow-hidden rounded-t-[6px] px-2 py-[7px] font-mono',
        big ? 'text-[11px] leading-4' : 'text-[8.5px] leading-3',
      )}
    >
      {shown.map((l, i) => (
        <span
          key={i}
          className={cn('block truncate whitespace-pre', big ? (l.startsWith('✓') ? 'text-[var(--alp-green-ink)]' : 'text-[var(--alp-sub)]') : 'text-[var(--alp-mute)]')}
        >
          {l}
        </span>
      ))}
    </span>
  );
}

function Thumb({ art, big }: { art: LoopArtifact; big?: boolean }) {
  const pending = !art.status || art.status === 'pending';
  const scale = 340 / 142;
  return (
    <span
      data-pending={pending ? '' : undefined}
      className={cn('alp-thumb relative block overflow-hidden rounded-[8px]', big ? (art.kind === 'log' ? 'h-[110px]' : 'h-[212.5px]') : 'aspect-[16/10]')}
    >
      {!pending && art.kind === 'log' && art.lines && <span className="absolute inset-x-3 top-3 bottom-0 flex"><LogLines lines={art.lines} big={big} /></span>}
      {!pending && art.kind === 'screenshot' && (art.src
        ? <img src={art.src} alt="" className="absolute inset-0 size-full object-cover" />
        : art.preview && (big
          ? <span className="absolute top-0 left-0 h-[88.75px] w-[142px] origin-top-left" style={{ transform: `scale(${scale})` }}>{art.preview}</span>
          : art.preview))}
    </span>
  );
}

/* ------------------------------------------------------------------ cards */

function CardTop({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="flex h-5 items-center gap-1.5">
      {children}
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label="Close"
        onClick={onClose}
        className="ml-auto size-[22px] rounded-[5px] text-[var(--alp-mute)] hover:bg-[var(--alp-chip)] hover:text-[var(--alp-ink)] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-0 focus-visible:outline-[var(--alp-focus)] [&_svg]:size-3"
      >
        <X strokeWidth={2} />
      </Button>
    </div>
  );
}

const muted = 'text-[12px] leading-4 text-[var(--alp-mute)]';
const strong = 'text-[12px] leading-4 text-[var(--alp-strong)]';
const sep = 'shadow-[inset_0_0.5px_0_0_var(--alp-line)] pt-2';

function Route({ from, to, bold }: { from: string; to: string; bold?: boolean }) {
  return (
    <>
      <span className={cn(strong, bold && 'font-medium')}>{from}</span>
      <ArrowRight aria-hidden="true" className="size-3 shrink-0 text-[var(--alp-mute)]" strokeWidth={2} />
      <span className={cn(strong, bold && 'font-medium')}>{to}</span>
    </>
  );
}

/* ------------------------------------------------------------------ component */

type Open = { kind: 'step' | 'loop' | 'artifact'; id: string } | null;
type Point = { step?: string; loop?: string } | null;

export function AgentLoop({
  steps, loops = [], artifacts = [], title = 'Agent loop', subtitle, logo, iteration, onSelect,
  formatTime = formatLoopTime, children, className, ...rest
}: AgentLoopProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(790);
  const [dark, setDark] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const [point, setPoint] = useState<Point>(null);
  const anchorEl = useRef<HTMLElement | null>(null);
  const viaKeyboard = useRef(false);
  const closeReason = useRef<'escape' | 'button' | 'outside' | null>(null);
  const stepRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useLayoutEffect(() => {
    const el = trackRef.current; if (!el) return;
    const measure = () => setWidth(Math.max(0, el.clientWidth - 12));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    setDark(!!rootRef.current?.closest('.dark, [data-theme=dark]'));
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => layout(width, steps, loops), [width, steps, loops]);
  const index = useMemo(() => new Map(steps.map((s, i) => [s.id, i])), [steps]);
  const label = (id?: string) => (id ? steps[index.get(id) ?? -1]?.label ?? id : '');

  const totalTime = steps.reduce((a, s) => a + (num(s.time) ? s.time : 0), 0);
  const totalTokens = steps.reduce((a, s) => a + (num(s.tokens) ? s.tokens : 0), 0);
  const wentBack = geo.arcs.reduce((a, v) => a + Math.max(0, v.loop.count), 0);
  const iter = iteration ?? 1 + wentBack;
  const running = steps.find((s) => s.status === 'running');
  const runState = running ? `Running · ${running.label}` : steps.some((s) => s.status === 'failed') ? 'Failed' : steps.length && steps.every((s) => s.status === 'done') ? 'Done' : 'Queued';
  const tone: Pill = running ? 'blue' : runState === 'Done' ? 'green' : runState === 'Failed' ? 'red' : 'grey';

  /* sparks: one runs back at once when a count goes up, and now and then along every taken arc */
  const [sparks, setSparks] = useState<SparkJob[]>([]);
  const prevCounts = useRef<Map<string, number> | null>(null);
  useEffect(() => {
    const now = performance.now();
    const prev = prevCounts.current;
    const next = new Map(geo.arcs.map((a) => [a.key, a.loop.count]));
    if (prev) {
      const fresh = geo.arcs.filter((a) => a.loop.count > (prev.get(a.key) ?? 0)).map((a) => ({ key: a.key, start: now + 60, dur: 760 }));
      if (fresh.length) setSparks((s) => [...s.filter((j) => j.start + j.dur > now), ...fresh]);
    }
    prevCounts.current = next;
  }, [geo.arcs]);
  const takenKeys = geo.arcs.filter((a) => a.loop.count > 0).map((a) => a.key).join('|');
  useEffect(() => {
    if (!takenKeys) return;
    const keys = takenKeys.split('|');
    let n = 0;
    const id = window.setInterval(() => {
      const key = keys[n++ % keys.length];
      const now = performance.now();
      setSparks((s) => [...s.filter((j) => j.start + j.dur > now), { key, start: now, dur: 900 }]);
    }, 2600 / Math.max(1, Math.min(keys.length, 2)));
    return () => clearInterval(id);
  }, [takenKeys]);

  /* selection */
  const select = useCallback((next: Open, el?: HTMLElement | null) => {
    setOpen(next);
    if (el) anchorEl.current = el;
    if (!onSelect) return;
    if (!next) onSelect(null);
    else if (next.kind === 'step') { const s = steps.find((x) => x.id === next.id); if (s) onSelect({ step: s }); }
    else if (next.kind === 'loop') { const l = geo.arcs.find((x) => x.key === next.id)?.loop; if (l) onSelect({ loop: l }); }
    else { const a = artifacts.find((x) => x.id === next.id); if (a) onSelect({ artifact: a }); }
  }, [onSelect, steps, geo.arcs, artifacts]);

  const toggle = (kind: NonNullable<Open>['kind'], id: string) => (e: MouseEvent<HTMLButtonElement>) => {
    viaKeyboard.current = e.detail === 0;
    if (open && open.kind === kind && open.id === id) select(null);
    else select({ kind, id }, e.currentTarget);
  };
  const isOpen = (kind: NonNullable<Open>['kind'], id: string) => !!open && open.kind === kind && open.id === id;

  const onStepKey = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const prevKey = geo.stacked ? 'ArrowUp' : 'ArrowLeft';
    const nextKey = geo.stacked ? 'ArrowDown' : 'ArrowRight';
    let to = -1;
    if (e.key === nextKey) to = Math.min(steps.length - 1, i + 1);
    else if (e.key === prevKey) to = Math.max(0, i - 1);
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = steps.length - 1;
    if (to < 0) return;
    e.preventDefault();
    stepRefs.current[to]?.focus();
  };

  /* pointing: a step lifts its loops and artifacts, a count lifts its two steps */
  const pointLoop = point?.loop ? geo.arcs.find((a) => a.key === point.loop) : undefined;
  const stepDim = (id: string) => (pointLoop ? id !== pointLoop.loop.from && id !== pointLoop.loop.to : false);
  const arcDim = (a: Geo['arcs'][number]) => (point?.step ? a.loop.from !== point.step && a.loop.to !== point.step : pointLoop ? a.key !== pointLoop.key : false);
  const artDim = (a: LoopArtifact) => (point?.step ? a.step !== point.step : pointLoop ? a.step !== pointLoop.loop.from && a.step !== pointLoop.loop.to : false);

  const stepAria = (s: LoopStep, i: number) => {
    let t = `${s.label}, step ${i + 1} of ${steps.length}: ${STATUS_WORD[s.status]}${s.model ? `, ${s.model}` : ''}.`;
    if (s.summary) t += ` ${s.summary}.`;
    const bits: string[] = [];
    if (num(s.time) && (s.time > 0 || (num(s.tokens) && s.tokens > 0))) bits.push(formatTime(s.time));
    if (num(s.tokens) && s.tokens > 0) bits.push(`${formatTokens(s.tokens)} tokens`);
    if (bits.length) t += ` ${bits.join(', ')}${(s.runs ?? 0) > 1 ? `, ran ${s.runs} times` : ''}.`;
    if (s.tools?.length) t += ` Tools: ${s.tools.map((x) => x.name).join(', ')}`;
    return t;
  };
  const times = (n: number) => (n <= 0 ? 'never' : n === 1 ? '1 time' : `${n} times`);

  /* the open card */
  const openStep = open?.kind === 'step' ? steps.find((s) => s.id === open.id) : undefined;
  const openArc = open?.kind === 'loop' ? geo.arcs.find((a) => a.key === open.id) : undefined;
  const openArt = open?.kind === 'artifact' ? artifacts.find((a) => a.id === open.id) : undefined;
  const close = (why: 'escape' | 'button' | 'outside') => { closeReason.current = why; select(null); };

  const stepColor = (s: LoopStep, i: number) => s.agent?.color ?? PALETTE[i % PALETTE.length];
  const stepCells = (s: LoopStep) => markFor(s.agent?.id ?? s.id, s.agent?.mark);

  const renderCard = () => {
    if (openStep) {
      const i = index.get(openStep.id) ?? 0;
      const related = geo.arcs.filter((a) => a.loop.from === openStep.id || a.loop.to === openStep.id);
      const ran = openStep.runs ?? (openStep.status === 'queued' && !num(openStep.time) ? 0 : 1);
      return (
        <>
          <CardTop onClose={() => close('button')}>
            <StatusPill tone={openStep.status === 'running' ? 'blue' : openStep.status === 'done' ? 'green' : openStep.status === 'failed' ? 'red' : 'grey'}>{STATUS_WORD[openStep.status]}</StatusPill>
            <span className={muted}>Step {i + 1} of {steps.length}</span>
          </CardTop>
          <p className="text-[13px] leading-[18px] font-medium text-[var(--alp-ink)]">{openStep.label}</p>
          <p className="flex items-center gap-1.5">
            <PixelMark color={stepColor(openStep, i)} cells={stepCells(openStep)} size={16} />
            {openStep.agent?.name && <span className={strong}>{openStep.agent.name}</span>}
            {openStep.logo && <Tile>{openStep.logo}</Tile>}
            {openStep.model && <span className={muted}>{openStep.model}</span>}
          </p>
          {openStep.summary && <p className="text-[12px] leading-4 text-[var(--alp-sub)]">{openStep.summary}</p>}
          {!!openStep.tools?.length && (
            <ul aria-label="Tools" className="grid gap-1">
              {openStep.tools.map((t) => <li key={t.name} className="flex items-center gap-1.5"><Tile>{t.logo}</Tile><span className={strong}>{t.name}</span></li>)}
            </ul>
          )}
          <dl className={cn('grid grid-cols-3 gap-1.5', sep)}>
            <div><dt className="text-[11px] leading-[14px] text-[var(--alp-mute)]">Time</dt><dd className={cn(strong, 'font-medium')}>{num(openStep.time) && ran ? formatTime(openStep.time) : '–'}</dd></div>
            <div><dt className="text-[11px] leading-[14px] text-[var(--alp-mute)]">Tokens</dt><dd className={cn(strong, 'font-medium')}>{num(openStep.tokens) && ran ? Math.round(openStep.tokens).toLocaleString('en-US') : '–'}</dd></div>
            <div><dt className="text-[11px] leading-[14px] text-[var(--alp-mute)]">Ran</dt><dd className={cn(strong, 'font-medium')}>{ran ? `${ran}×` : 'Not yet'}</dd></div>
          </dl>
          {!!related.length && (
            <ul aria-label="Loops" className={cn('grid gap-1', sep)}>
              {related.map((a) => (
                <li key={a.key} className="flex items-center gap-[5px]">
                  <Route from={label(a.loop.from)} to={label(a.loop.to)} />
                  <span className={cn(muted, 'ml-auto')}>{a.loop.count}×</span>
                </li>
              ))}
            </ul>
          )}
        </>
      );
    }
    if (openArc) {
      const l = openArc.loop;
      const reasons = (l.reasons ?? []).slice(0, Math.max(0, l.count));
      return (
        <>
          <CardTop onClose={() => close('button')}>
            <StatusPill tone="grey" className="leading-4 py-px">Went back</StatusPill>
            <span className={muted}>{l.count > 0 ? `${l.count}×` : 'Never'}</span>
          </CardTop>
          <p className="text-[13px] leading-[18px] font-medium text-[var(--alp-ink)]">{l.label ?? `${label(l.from)} back to ${label(l.to)}`}</p>
          <p className="flex items-center gap-[5px]"><Route from={label(l.from)} to={label(l.to)} bold /></p>
          {!!reasons.length && (
            <ol className={cn('grid gap-1', sep)}>
              {reasons.map((r, k) => (
                <li key={k} className="flex gap-2"><span className={muted}>#{k + 1}</span><span className={strong}>{r}</span></li>
              ))}
            </ol>
          )}
        </>
      );
    }
    if (openArt) {
      return (
        <>
          <CardTop onClose={() => close('button')}>
            <StatusPill tone="grey" className="leading-4 py-px">{kindWord(openArt.kind)}</StatusPill>
            <StatusPill tone={artStatusTone(openArt.status)}>{artStatusWord(openArt.status)}</StatusPill>
          </CardTop>
          <p className="text-[13px] leading-[18px] font-medium text-[var(--alp-ink)]">{openArt.title}</p>
          {openArt.meta && <p className={muted}>{openArt.meta}</p>}
          <Thumb art={openArt} big />
        </>
      );
    }
    return null;
  };

  const canvasStyle: CSSProperties = geo.scale < 1
    ? { width: geo.width, height: geo.height, transform: `scale(${geo.scale})`, transformOrigin: '0 0' }
    : { height: geo.height };

  return (
    <section
      ref={rootRef}
      aria-label={title}
      className={cn('aui-agent-loop relative grid gap-6 rounded-[14px] bg-[var(--alp-panel)] px-6 pt-[22px] pb-6 text-[var(--alp-ink)] shadow-[var(--alp-shadow)] [font-family:var(--font-sans)]', className)}
      {...rest}
    >
      {/* header */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <b className="truncate text-[13px] leading-5 font-medium text-[var(--alp-ink)]">{title}</b>
          {(subtitle || logo) && (
            <span className="flex min-w-0 items-center gap-1.5">
              {logo && <Tile>{logo}</Tile>}
              {subtitle && <span className="truncate text-[12px] leading-5 text-[var(--alp-mute)]">{subtitle}</span>}
            </span>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex gap-2.5 text-[12px] leading-4 text-[var(--alp-mute)] tabular-nums">
            <span>Iteration {iter}</span>
            {totalTime > 0 && <span>{formatTime(totalTime)}</span>}
            {totalTokens > 0 && <span>{formatTokens(totalTokens)} tokens</span>}
          </span>
          <span role="status" aria-live="polite" className="flex">
            <StatusPill tone={tone} pulse={!!running} className="h-5 px-[7px] text-[12px] leading-4">{runState}</StatusPill>
          </span>
        </span>
      </div>

      {/* the row */}
      <div ref={trackRef} className="-m-1.5 overflow-hidden p-1.5">
        <div className="relative" style={canvasStyle}>
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible" width="100%" height="100%">
            {geo.links.map((l) => (
              <g key={`link-${l.i}`} className="alp-link" data-on={l.on ? '' : undefined}>
                <path
                  className="alp-head"
                  style={{ animationDelay: `${0.56 + l.i * 0.05}s` }}
                  d={geo.stacked ? `M${l.x - 4} ${l.y}L${l.x} ${l.y + 5.5}L${l.x + 4} ${l.y}Z` : `M${l.x} ${l.y - 4}L${l.x + 5.5} ${l.y}L${l.x} ${l.y + 4}Z`}
                />
              </g>
            ))}
            {geo.arcs.map((a) => (
              <g key={a.key} className="alp-arc" data-on={a.loop.count > 0 ? '' : undefined} style={{ opacity: arcDim(a) ? 0.3 : 1 }}>
                <path key={a.loop.count > 0 ? 'on' : 'off'} className={a.loop.count > 0 ? 'alp-draw' : undefined} pathLength={1} d={a.d} />
                <path className="alp-head" style={{ animationDelay: `${0.76 + a.level * 0.05}s` }} d={a.head} />
              </g>
            ))}
            <Sparks arcs={geo.arcs} fire={sparks} gradId={`alp-sp-${uid}`} />
          </svg>

          {steps.map((s, i) => {
            const c = geo.cards[i];
            const live = s.status === 'running';
            const tokens = num(s.tokens) && s.tokens > 0 ? `${formatTokens(s.tokens)} tokens` : '–';
            const summary = s.summary ?? (s.status === 'queued' ? 'Waiting for its turn' : '');
            return (
              <button
                key={s.id}
                ref={(el) => { stepRefs.current[i] = el; }}
                type="button"
                data-alp-trigger=""
                data-status={s.status}
                aria-label={stepAria(s, i)}
                aria-expanded={isOpen('step', s.id)}
                onClick={toggle('step', s.id)}
                onKeyDown={onStepKey(i)}
                onPointerEnter={() => setPoint({ step: s.id })}
                onPointerLeave={() => setPoint(null)}
                className="alp-step absolute grid h-[92px] cursor-pointer content-start gap-1 overflow-hidden rounded-[10px] px-3 pt-[11px] text-left"
                style={{ left: c.x, top: c.y, width: geo.cw, animationDelay: `${0.06 * (i + 1)}s`, opacity: stepDim(s.id) ? 0.45 : undefined }}
              >
                <span className="flex h-5 min-w-0 items-center gap-[7px]">
                  <PixelMark color={stepColor(s, i)} cells={stepCells(s)} live={live} />
                  <span className={cn('truncate text-[13px] leading-[18px] font-medium', s.status === 'queued' ? 'text-[var(--alp-mute)]' : 'text-[var(--alp-ink)]')}>{s.label}</span>
                  {s.logo && <span className="-mx-[3px] flex shrink-0 p-[3px]"><Tile className="alp-dim" title={s.model}>{s.logo}</Tile></span>}
                  <StatusIcon status={s.status} />
                </span>
                <span className="block truncate text-[12px] leading-[18px] text-[var(--alp-mute)]">{summary}</span>
                <span className="flex h-[18px] min-w-0 items-center gap-1.5">
                  <span className="truncate text-[11px] leading-4 text-[var(--alp-mute)] tabular-nums">{tokens}</span>
                  {!!s.tools?.length && (
                    <span className="ml-auto flex min-w-0 justify-end overflow-hidden py-1 pr-[3px] pl-1">
                      {s.tools.slice(0, 3).map((t, k) => (
                        <Tile
                          key={t.name}
                          className="alp-dim"
                          style={k ? { marginLeft: -4, transform: `rotate(${k % 2 ? 4 : -4}deg) translateY(-0.5px)` } : undefined}
                        >
                          {t.logo}
                        </Tile>
                      ))}
                    </span>
                  )}
                </span>
                {live && (
                  <span className="alp-bar absolute top-20 left-[11px] h-1 overflow-hidden rounded-[2px]" style={{ width: geo.cw - 22 }} data-sweep={num(s.progress) ? undefined : ''}>
                    <i className="absolute inset-y-0 left-0 block rounded-[2px]" style={{ width: `${Math.max(0, Math.min(1, s.progress ?? 0)) * 100}%` }} />
                  </span>
                )}
              </button>
            );
          })}

          {geo.arcs.map((a) => {
            const on = a.loop.count > 0;
            const dim = point?.step ? a.loop.from !== point.step && a.loop.to !== point.step : pointLoop ? a.key !== pointLoop.key : false;
            const name = a.loop.label ?? `${label(a.loop.from)} back`;
            return (
              <button
                key={a.key}
                type="button"
                data-alp-trigger=""
                data-on={on ? '' : undefined}
                aria-label={`${name}: ${label(a.loop.from)} back to ${label(a.loop.to)}, ${times(a.loop.count)}`}
                aria-expanded={isOpen('loop', a.key)}
                onClick={toggle('loop', a.key)}
                onPointerEnter={() => setPoint({ loop: a.key })}
                onPointerLeave={() => setPoint(null)}
                className="alp-count absolute flex h-5 cursor-pointer items-center gap-[5px] rounded-[10px] px-[7px] whitespace-nowrap"
                style={{ left: a.cx, top: a.cy, transform: 'translate(-50%, -50%)', opacity: dim ? 0.35 : undefined }}
              >
                <span className="alp-count-label text-[11px] leading-4">{name}</span>
                <span key={a.loop.count} className="alp-count-n text-[11px] leading-4 font-medium tabular-nums">{a.loop.count}×</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* artifacts */}
      {!!artifacts.length && (
        <div className="grid gap-3 pt-[22px] shadow-[inset_0_0.5px_0_0_var(--alp-line)]">
          <p className="flex items-center gap-1.5 text-[12px] leading-4">
            <span className="font-medium text-[var(--alp-strong)]">Artifacts</span>
            <span className="text-[var(--alp-mute)]">{artifacts.length}</span>
          </p>
          <ul className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(118px, 150px))' }}>
            {artifacts.map((a, k) => {
              const from = label(a.step);
              const pending = !a.status || a.status === 'pending';
              return (
                <li key={a.id} className="alp-art-li" style={{ animationDelay: `${0.3 + k * 0.05}s` }}>
                  <button
                    type="button"
                    data-alp-trigger=""
                    aria-label={`${a.title}${from ? `, from ${from}` : ''}, ${a.status ?? 'pending'}`}
                    aria-expanded={isOpen('artifact', a.id)}
                    onClick={toggle('artifact', a.id)}
                    className="alp-art grid w-full cursor-pointer gap-0.5 rounded-[10px] px-1 pt-1 pb-[7px] text-left"
                    style={{ opacity: artDim(a) ? 0.4 : undefined }}
                  >
                    <span className="relative block">
                      <Thumb art={a} />
                      {!pending && (
                        <StatusPill tone={artStatusTone(a.status)} className="alp-badge absolute top-1.5 right-1.5" style={{ backgroundImage: `linear-gradient(var(--alp-${a.status === 'passed' ? 'green' : 'red'}-bg), var(--alp-${a.status === 'passed' ? 'green' : 'red'}-bg))` }}>
                          {artStatusWord(a.status)}
                        </StatusPill>
                      )}
                    </span>
                    <span className="mt-2 flex h-[18px] min-w-0 items-center gap-1.5 px-0.5">
                      {a.logo && <Tile>{a.logo}</Tile>}
                      <span className="min-w-0 flex-1 truncate text-[12px] leading-[18px] font-medium text-[var(--alp-strong)]">{a.title}</span>
                    </span>
                    <span className="block truncate px-0.5 text-[11px] leading-4 text-[var(--alp-mute)]">
                      {pending ? 'Pending' : kindWord(a.kind)}{from ? ` · ${from}` : ''}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {children}

      <Popover open={!!open && !!(openStep || openArc || openArt)} onOpenChange={(o) => { if (!o) close(closeReason.current ?? 'outside'); }}>
        <PopoverAnchor virtualRef={anchorEl as RefObject<HTMLElement>} />
        <PopoverContent
          side={openArt ? 'top' : 'bottom'}
          align="center"
          sideOffset={8}
          collisionPadding={8}
          aria-label={openStep?.label ?? openArc?.loop.label ?? openArt?.title}
          className={cn(
            'aui-agent-loop alp-card grid gap-2 rounded-[8px] border-0 p-[10px] pb-[11px] tracking-[-0.15px] outline-none data-[state=closed]:animate-none data-[state=open]:animate-none',
            openArt ? 'w-[360px]' : 'w-[264px]',
            'max-w-[calc(100vw-16px)]',
            dark && 'dark',
          )}
          onOpenAutoFocus={(e) => { if (!viaKeyboard.current) e.preventDefault(); }}
          onEscapeKeyDown={() => { closeReason.current = 'escape'; }}
          onInteractOutside={(e) => {
            const t = e.target as HTMLElement | null;
            if (t && rootRef.current?.contains(t) && t.closest('[data-alp-trigger]')) e.preventDefault();
            else closeReason.current = 'outside';
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            const why = closeReason.current;
            closeReason.current = null;
            if (why === 'escape' || why === 'button') anchorEl.current?.focus();
          }}
        >
          {renderCard()}
        </PopoverContent>
      </Popover>
    </section>
  );
}
