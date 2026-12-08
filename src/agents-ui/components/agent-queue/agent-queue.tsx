import {
  useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode,
} from 'react';
import { ArrowUp, ArrowUpToLine, Bot, Minus, Pause, Play, Plus, RotateCw, Sparkles, User, Wrench, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import './agent-queue.css';

/* ---------------------------------------------------------------- types */

export type QueueJobKind = 'llm' | 'tool' | 'agent' | 'human';
export type QueueJobStatus = 'queued' | 'running' | 'done' | 'failed';
export type QueuePriority = 'high' | 'normal' | 'low';

export type QueueJob = {
  /** Stable id – the job keeps its element (and glides) while its status changes. */
  id: string;
  name: string;
  kind: QueueJobKind;
  status: QueueJobStatus;
  /** When it joined the queue (same clock as `now`). A retry gets a new one. */
  enqueuedAt: number;
  priority?: QueuePriority;
  startedAt?: number;
  endedAt?: number;
  /** Worker id while running (and for the finished flash). */
  worker?: string;
  /** 0–1 while it runs. */
  progress?: number;
  /** Expected run time in ms, used when no progress is passed. */
  estimate?: number;
  attempt?: number;
  maxAttempts?: number;
  /** Where it runs or what it touches, e.g. "Gmail". */
  detail?: string;
  /** A mark for the job (brand logo or glyph). Without one the kind glyph is shown. */
  icon?: ReactNode;
  error?: string;
};

export type QueueWorker = { id: string; name: string; detail?: string; icon?: ReactNode };
export type QueueRateLimit = { from: number; until: number; label?: string };

export type AgentQueueProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  jobs: QueueJob[];
  workers: QueueWorker[];
  /** Clock on the same scale as the job times. Without it the component keeps its own (Date.now). */
  now?: number;
  rateLimits?: QueueRateLimit[];
  paused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  onConcurrencyChange?: (workers: number) => void;
  minConcurrency?: number;
  maxConcurrency?: number;
  /** Depth that means trouble: dashed line on the chart, Waiting turns amber above it. */
  backpressure?: number;
  /** How far back the depth chart looks (ms). */
  window?: number;
  /** Counts since the start, when `jobs` only holds the recent ones. */
  totals?: { done?: number; failed?: number };
  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null, job?: QueueJob) => void;
  onPromote?: (job: QueueJob) => void;
  onCancel?: (job: QueueJob) => void;
  title?: string;
  name?: string;
};

/* ---------------------------------------------------------------- helpers */

const KIND_LABEL: Record<QueueJobKind, string> = { llm: 'LLM call', tool: 'Tool call', agent: 'Sub-agent', human: 'Human review' };
const FLASH_DONE = 200;
const FLASH_FAIL = 500;
const GONE_FOR = 950;

const fmt = (ms: number) => {
  const s = Math.max(0, ms) / 1000;
  if (s < 10) return `${s.toFixed(1)}s`;
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${String(Math.round(s % 60)).padStart(2, '0')}s`;
};
const fmtWhole = (ms: number) => fmt(ms).replace(/\.0s$/, 's');

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function useTween(target: number, ms = 420) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  const cur = useRef(target);
  useEffect(() => {
    if (cur.current === target) return;
    if (reduced()) { cur.current = target; setV(target); return; }
    from.current = cur.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      cur.current = from.current + (target - from.current) * e;
      setV(cur.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Num({ value, className }: { value: number; className?: string }) {
  const v = useTween(value);
  return <span className={cn('aui-aq__num', className)}>{Math.round(v)}</span>;
}

/** Monotone cubic (Fritsch–Carlson) through points sorted by x. */
function monotonePath(pts: [number, number][]) {
  const n = pts.length;
  if (!n) return '';
  if (n === 1) return `M${pts[0][0]},${pts[0][1]}`;
  const dx: number[] = []; const m: number[] = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = dx[i] ? (pts[i + 1][1] - pts[i][1]) / dx[i] : 0; }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) t[i] = 0;
    else { const w1 = 2 * dx[i] + dx[i - 1]; const w2 = dx[i] + 2 * dx[i - 1]; t[i] = (w1 + w2) / (w1 / m[i - 1] + w2 / m[i]); }
  }
  t[n - 1] = m[n - 2];
  const r = (v: number) => Math.round(v * 100) / 100;
  let d = `M${r(pts[0][0])},${r(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${r(pts[i][0] + h)},${r(pts[i][1] + t[i] * h)} ${r(pts[i + 1][0] - h)},${r(pts[i + 1][1] - t[i + 1] * h)} ${r(pts[i + 1][0])},${r(pts[i + 1][1])}`;
  }
  return d;
}

function QueueMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M2.7 4h10.6M2.7 6.7h10.6" />
      <path d="M2.7 9.6c0 1.4.6 2.4 1.9 2.4h6.8c1.3 0 1.9-1 1.9-2.4" strokeLinejoin="round" />
    </svg>
  );
}

const KindGlyph = ({ kind, size = 11 }: { kind: QueueJobKind; size?: number }) => {
  const p = { size, strokeWidth: 2, 'aria-hidden': true } as const;
  if (kind === 'llm') return <Sparkles {...p} />;
  if (kind === 'agent') return <Bot {...p} />;
  if (kind === 'human') return <User {...p} />;
  return <Wrench {...p} />;
};

/* ---------------------------------------------------------------- layout */

type Box = { x: number; y: number; w: number; h: number };
type Layout = {
  narrow: boolean; flowH: number;
  queueHead: { x: number; y: number; w: number }; workersHead: { x: number; y: number; w: number };
  chip: (i: number) => Box; square: (i: number) => Box; well: Box; maxChips: number;
  slot: (i: number) => Box; rail: (i: number) => Box; whoW: number;
  done: Box; failed: Box; empty: Box;
};

function computeLayout(W: number, nWorkers: number): Layout {
  const pad = 16;
  const rows = Math.max(4, nWorkers);
  if (W >= 600) {
    const queueW = Math.round(Math.min(240, Math.max(160, (W - 32) * 0.272)));
    const binsW = 92;
    const wx = pad + queueW + 24;
    const ww = W - pad - binsW - 24 - wx;
    const whoW = 155;
    const top = 40;
    const slotsEnd = top + rows * 46 - 6;
    const binH = (slotsEnd - top - 8) / 2;
    const bx = wx + ww + 24;
    return {
      narrow: false,
      flowH: slotsEnd + 18,
      queueHead: { x: pad, y: 14, w: queueW }, workersHead: { x: wx, y: 14, w: ww },
      chip: (i) => ({ x: pad, y: top + i * 32, w: queueW, h: 28 }),
      square: (i) => ({ x: pad + 10 + (i % 11) * 16.5, y: top + 3 * 32 + 12 + Math.floor(i / 11) * 16, w: 12, h: 12 }),
      well: { x: pad, y: top + 3 * 32 + 2, w: queueW, h: 80 },
      maxChips: 3,
      slot: (i) => ({ x: wx, y: top + i * 46, w: ww, h: 40 }),
      rail: (i) => ({ x: wx + whoW, y: top + i * 46 + 6, w: ww - whoW - 6, h: 28 }),
      whoW,
      done: { x: bx, y: top, w: binsW, h: binH },
      failed: { x: bx, y: top + binH + 8, w: binsW, h: binH },
      empty: { x: pad, y: top, w: queueW, h: slotsEnd - top },
    };
  }
  // Stacked: queue on top, workers (marks only) below, Done and Failed side by side.
  const fw = W - 2 * pad;
  const top = 40;
  const wellY = top + 3 * 32 + 2;
  const wellH = 48;
  const perRow = Math.max(4, Math.floor((fw - 20) / 16.5));
  const wHeadY = wellY + wellH + 16;
  const sTop = wHeadY + 26;
  const whoW = 40;
  const binsY = sTop + nWorkers * 46 + 2;
  const binW = (fw - 8) / 2;
  return {
    narrow: true,
    flowH: binsY + 85 + 18,
    queueHead: { x: pad, y: 14, w: fw }, workersHead: { x: pad, y: wHeadY, w: fw },
    chip: (i) => ({ x: pad, y: top + i * 32, w: fw, h: 28 }),
    square: (i) => ({ x: pad + 10 + (i % perRow) * 16.5, y: wellY + 10 + Math.floor(i / perRow) * 16, w: 12, h: 12 }),
    well: { x: pad, y: wellY, w: fw, h: wellH },
    maxChips: 3,
    slot: (i) => ({ x: pad, y: sTop + i * 46, w: fw, h: 40 }),
    rail: (i) => ({ x: pad + whoW, y: sTop + i * 46 + 6, w: fw - whoW - 6, h: 28 }),
    whoW,
    done: { x: pad, y: binsY, w: binW, h: 85 },
    failed: { x: pad + binW + 8, y: binsY, w: binW, h: 85 },
    empty: { x: pad, y: top, w: fw, h: wellY + wellH - top },
  };
}

/* ---------------------------------------------------------------- component */

type Shape = 'chip' | 'square' | 'bar' | 'gone';
type Phase = 'queued' | 'running' | 'done' | 'failed' | 'gone';
type Placed = { job: QueueJob; shape: Shape; box: Box; pos?: number; slot?: number; phase: Phase; halted: boolean; retrying?: boolean };

export function AgentQueue({
  jobs, workers, now: nowProp, rateLimits = [], paused = false, onPausedChange, onConcurrencyChange,
  minConcurrency = 1, maxConcurrency = 8, backpressure, window: windowMs = 120000, totals,
  openId: openIdProp, defaultOpenId = null, onOpenChange, onPromote, onCancel,
  title = 'Queue', name, className, ...rest
}: AgentQueueProps) {
  const uid = useId().replace(/:/g, '');

  /* clock */
  const [ownNow, setOwnNow] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined) return;
    const id = window.setInterval(() => setOwnNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [nowProp]);
  const now = nowProp ?? ownNow;

  /* width */
  const rootRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(756);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 756));
    ro.observe(el);
    setW(el.clientWidth || 756);
    return () => ro.disconnect();
  }, []);
  const L = useMemo(() => computeLayout(W, workers.length), [W, workers.length]);

  /* state of the queue */
  const limit = rateLimits.find((r) => r.from <= now && now < r.until);
  const limited = !!limit;
  const queued = useMemo(() => {
    // Priority first, then the order of `jobs` (the caller decides the line: a retry goes to the back, a promoted job to the front).
    const rank = (j: QueueJob) => (j.priority === 'high' ? 0 : j.priority === 'low' ? 2 : 1);
    return jobs.map((j, i) => [j, i] as const).filter(([j]) => j.status === 'queued')
      .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([j]) => j);
  }, [jobs]);
  const slotOf = (id?: string) => workers.findIndex((w) => w.id === id);
  const running = jobs.filter((j) => j.status === 'running' && slotOf(j.worker) >= 0);
  const busy = running.length;

  const state: 'paused' | 'limited' | 'idle' | 'live' = paused ? 'paused' : limited ? 'limited' : !running.length && !queued.length ? 'idle' : 'live';

  /* finished counts (a finished job joins its bin when it flies there) */
  const flashing = (j: QueueJob) => j.endedAt !== undefined && now - j.endedAt < (j.status === 'failed' ? FLASH_FAIL : FLASH_DONE);
  const doneCount = (totals?.done ?? jobs.filter((j) => j.status === 'done').length) - jobs.filter((j) => j.status === 'done' && flashing(j)).length;
  const failedCount = (totals?.failed ?? jobs.filter((j) => j.status === 'failed').length) - jobs.filter((j) => j.status === 'failed' && flashing(j)).length;

  const throughput = jobs.filter((j) => j.status === 'done' && j.endedAt !== undefined && j.endedAt <= now && now - j.endedAt < 60000).length;
  const waitP95 = useMemo(() => {
    const w = jobs.filter((j) => j.startedAt !== undefined && j.startedAt >= now - windowMs).map((j) => (j.startedAt as number) - j.enqueuedAt).sort((a, b) => a - b);
    return w.length ? w[Math.min(w.length - 1, Math.ceil(0.95 * w.length) - 1)] : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs, Math.floor(now / 1000), windowMs]);

  /* the slot each job last ran in – a retry flashes there before it rejoins the queue */
  const lastSlot = useRef(new Map<string, number>());
  for (const j of jobs) if (j.status === 'running') { const s = slotOf(j.worker); if (s >= 0) lastSlot.current.set(j.id, s); }

  /* placement of every visible job */
  const placed: Placed[] = [];
  let qi = 0;
  for (const j of queued) {
    const s = lastSlot.current.get(j.id);
    if ((j.attempt ?? 1) > 1 && s !== undefined && s < workers.length && now - j.enqueuedAt < FLASH_FAIL && now >= j.enqueuedAt) {
      placed.push({ job: j, shape: 'bar', box: L.rail(s), slot: s, phase: 'failed', halted: false, retrying: true });
      continue;
    }
    const i = qi++;
    const sq = i >= L.maxChips;
    placed.push({ job: j, shape: sq ? 'square' : 'chip', box: sq ? L.square(i - L.maxChips) : L.chip(i), pos: i, phase: 'queued', halted: false });
  }
  const waiting = qi;
  for (const j of jobs) {
    if (j.status === 'queued') continue;
    const s = slotOf(j.worker);
    if (j.status === 'running') {
      if (s < 0) continue;
      placed.push({ job: j, shape: 'bar', box: L.rail(s), slot: s, phase: 'running', halted: limited });
      continue;
    }
    if (j.endedAt === undefined) continue;
    const age = now - j.endedAt;
    if (age < 0) continue;
    const flash = j.status === 'failed' ? FLASH_FAIL : FLASH_DONE;
    if (age < flash && s >= 0) placed.push({ job: j, shape: 'bar', box: L.rail(s), slot: s, phase: j.status, halted: false });
    else if (age < flash + GONE_FOR) {
      const bin = j.status === 'failed' ? L.failed : L.done;
      placed.push({ job: j, shape: 'gone', box: { x: bin.x + 17, y: bin.y + 17, w: 10, h: 10 }, phase: 'gone', halted: false });
    }
  }

  /* pinned / hovered card */
  const [openInner, setOpenInner] = useState<string | null>(defaultOpenId);
  const openId = openIdProp !== undefined ? openIdProp : openInner;
  const setOpen = useCallback((id: string | null) => {
    if (openIdProp === undefined) setOpenInner(id);
    onOpenChange?.(id, id ? jobs.find((j) => j.id === id) : undefined);
  }, [openIdProp, onOpenChange, jobs]);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const hoverTimer = useRef(0);
  const jobEls = useRef(new Map<string, HTMLButtonElement>());
  const visibleIds = new Set(placed.filter((p) => p.shape !== 'gone').map((p) => p.job.id));
  useEffect(() => {
    if (openId && !visibleIds.has(openId)) setOpen(null);
    if (hoverId && !visibleIds.has(hoverId)) setHoverId(null);
  });
  const cardId = openId ?? hoverId;
  const cardPlaced = cardId ? placed.find((p) => p.job.id === cardId && p.shape !== 'gone') : undefined;

  /* roving focus: running jobs slot by slot, then the queue from the front */
  const orderKey = placed.map((p) => `${p.job.id}:${p.phase}:${p.slot ?? p.pos}`).join('|');
  const order = useMemo(() => {
    const run = placed.filter((p) => p.phase === 'running').sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
    const q = placed.filter((p) => p.phase === 'queued');
    return [...run, ...q].map((p) => p.job.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey]);
  const [focusId, setFocusId] = useState<string | null>(null);
  const tabStop = focusId && order.includes(focusId) ? focusId : order[0];
  const onJobKey = (e: KeyboardEvent<HTMLButtonElement>, id: string) => {
    const i = order.indexOf(id);
    let to: string | undefined;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') to = order[Math.min(order.length - 1, i + 1)];
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') to = order[Math.max(0, i - 1)];
    else if (e.key === 'Home') to = order[0];
    else if (e.key === 'End') to = order[order.length - 1];
    else if (e.key === 'Escape' && (openId || hoverId)) { e.preventDefault(); setHoverId(null); if (openId) setOpen(null); return; }
    if (to) { e.preventDefault(); setFocusId(to); jobEls.current.get(to)?.focus(); }
  };

  /* announcements */
  const [say, setSay] = useState('');
  const prevRef = useRef<{ limited: boolean; over: boolean; st: Map<string, string> } | null>(null);
  const over = backpressure !== undefined && waiting > backpressure;
  useEffect(() => {
    const st = new Map(jobs.map((j) => [j.id, `${j.status}:${j.attempt ?? 1}`]));
    const p = prevRef.current;
    prevRef.current = { limited, over, st };
    if (!p) return;
    if (limited && !p.limited && limit) setSay(`Rate limited – workers paused for ${Math.round((limit.until - now) / 1000)} seconds`);
    else if (!limited && p.limited) setSay('Rate limit lifted – workers resumed');
    if (over && !p.over) setSay(`${waiting} jobs waiting – above the backpressure line of ${backpressure}`);
    for (const j of jobs) {
      const before = p.st.get(j.id);
      if (!before || before === `${j.status}:${j.attempt ?? 1}`) continue;
      if (j.status === 'failed') setSay(`${j.name} failed${j.error ? `: ${j.error}` : ''}`);
      else if (j.status === 'queued' && before.startsWith('running') && (j.attempt ?? 1) > Number(before.split(':')[1])) setSay(`${j.name} failed – retrying, attempt ${j.attempt ?? 2} of ${j.maxAttempts ?? 3}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs, limited, over]);

  /* chart: depth computed from the jobs, one sample a second */
  const PW = Math.max(120, W - 32 - 26);
  const PH = 112;
  const from = now - windowMs;
  const depthAt = (t: number) => {
    let n = 0;
    for (const j of jobs) {
      if (j.enqueuedAt > t) continue;
      if (j.startedAt !== undefined && j.status !== 'queued') { if (j.startedAt > t) n++; }
      else if (j.status === 'queued') n++;
      else if ((j.endedAt ?? Infinity) > t) n++;
    }
    return n;
  };
  const series: { t: number; depth: number }[] = [];
  for (let t = Math.floor(from / 1000) * 1000; t < now; t += 1000) series.push({ t, depth: depthAt(t) });
  series.push({ t: now, depth: waiting });
  const peak = Math.max(...series.map((s) => s.depth));
  const ymax = Math.max(24, Math.ceil((Math.max(peak, backpressure ?? 0) * 1.2) / 8) * 8);
  const xOf = (t: number) => ((t - from) / windowMs) * PW;
  const pts = series.map((s) => [xOf(s.t), s.depth] as [number, number]).filter((p, i, a) => i === a.length - 1 || p[0] < a[a.length - 1][0] - 0.5);
  const line = monotonePath(pts);
  const area = pts.length ? `${line}L${pts[pts.length - 1][0]},0L${pts[0][0]},0Z` : '';
  const bands = rateLimits
    .filter((r) => r.from < now && r.until > from)
    .map((r) => ({ x: Math.max(0, xOf(r.from)), x2: Math.min(PW, xOf(Math.min(r.until, now))) }))
    .filter((b) => b.x2 > b.x);
  const avg = series.reduce((a, s) => a + s.depth, 0) / Math.max(1, series.length);
  const chartLabel = `Queue depth over the last ${Math.round(windowMs / 1000)}s: ${waiting} waiting now, peak ${peak}, average ${avg.toFixed(1)}${backpressure !== undefined ? `, backpressure line at ${backpressure}` : ''}${bands.length ? `, ${bands.length} rate-limited ${bands.length === 1 ? 'stretch' : 'stretches'}` : ''}`;
  const yScale = useTween(ymax, 560);

  /* bin hit flashes */
  const hitKey = useRef({ done: 0, failed: 0, lastDone: doneCount, lastFailed: failedCount });
  if (doneCount > hitKey.current.lastDone) hitKey.current.done++;
  if (failedCount > hitKey.current.lastFailed) hitKey.current.failed++;
  hitKey.current.lastDone = doneCount;
  hitKey.current.lastFailed = failedCount;

  /* new jobs drop in (not on first paint) */
  const seen = useRef<Set<string> | null>(null);
  const firstPaint = seen.current === null;
  if (seen.current === null) seen.current = new Set();
  const isNew = (id: string) => !firstPaint && !seen.current!.has(id);
  useEffect(() => { placed.forEach((p) => seen.current!.add(p.job.id)); });

  const pill = state === 'paused' ? 'Paused' : state === 'limited' ? 'Rate limited ·' : state === 'idle' ? 'Idle' : 'Live';

  const statusWord = (p: Placed) => (p.phase === 'queued' ? 'Waiting' : p.phase === 'running' ? (p.halted ? 'Paused' : 'Running') : p.phase === 'failed' ? 'Failed' : 'Done');
  const jobLabel = (p: Placed) => {
    const j = p.job;
    const parts = [j.name, KIND_LABEL[j.kind]];
    if (p.phase === 'queued') parts.push(`waiting ${fmt(now - j.enqueuedAt)}`, `position ${(p.pos ?? 0) + 1} of ${waiting}`);
    else if (p.phase === 'running') parts.push(p.halted ? 'paused by the rate limit' : `running ${fmt(now - (j.startedAt ?? now))}${j.progress !== undefined ? `, ${Math.round(j.progress * 100)}%` : ''}`);
    if (j.priority === 'high') parts.push('high priority');
    if ((j.attempt ?? 1) > 1) parts.push(`attempt ${j.attempt} of ${j.maxAttempts ?? 3}`);
    return parts.join(', ');
  };
  const progressOf = (p: Placed) => {
    const j = p.job;
    if (p.phase === 'done' || p.phase === 'failed' || p.phase === 'gone') return 1;
    if (p.phase === 'queued') return 0;
    if (j.progress !== undefined) return Math.max(0, Math.min(1, j.progress));
    if (j.estimate && j.startedAt !== undefined) return Math.min(0.95, (now - j.startedAt) / j.estimate);
    return 0;
  };

  return (
    <div
      {...rest}
      ref={rootRef}
      data-state={state}
      className={cn('aui-agent-queue relative w-full rounded-[12px] text-[13px] leading-5', className)}
      style={{ ...(rest.style ?? {}), ['--aq-ymax' as string]: yScale } as CSSProperties}
    >
      {/* header */}
      <header className="aui-aq__head flex items-center gap-2 py-3 pr-3 pl-4">
        <span className="aui-aq__mark grid size-4 shrink-0 place-items-center"><QueueMark /></span>
        <span className="aui-aq__title overflow-hidden font-medium whitespace-nowrap">{title}</span>
        {name && <span className="aui-aq__name overflow-hidden whitespace-nowrap">{name}</span>}
        <Badge data-status={state} role="status" className="aui-aq__pill h-5 gap-[5px] rounded-[5px] border-0 px-[7px] py-0 text-[12px] leading-4 font-medium">
          {(state === 'live' || state === 'limited') && <span className="aui-aq__pulse" aria-hidden="true" />}
          {pill}
          {state === 'limited' && limit && <span className="aui-aq__num -ml-[3px]">{`${Math.max(1, Math.ceil((limit.until - now) / 1000))}s`}</span>}
        </Badge>
        <span className="aui-aq__tools ml-auto flex items-center gap-2">
          {onPausedChange && (
            <Button
              type="button"
              variant="ghost"
              className="aui-aq__btn h-7 gap-1.5 rounded-[6px] py-0 pr-2.5 pl-1.5 text-[13px] leading-5 font-medium has-[>svg]:pr-2.5 has-[>svg]:pl-1.5"
              aria-pressed={paused}
              aria-label={paused ? 'Resume the queue' : 'Pause the queue'}
              onClick={() => onPausedChange(!paused)}
            >
              {paused ? <Play className="aui-aq__btn-icon size-4" strokeWidth={1.8} /> : <Pause className="aui-aq__btn-icon size-4" strokeWidth={1.8} />}
              <span className="aui-aq__btn-text">{paused ? 'Resume' : 'Pause'}</span>
            </Button>
          )}
          {onConcurrencyChange && (
            <span className="aui-aq__stepper flex h-7 items-center rounded-[6px] pr-0.5 pl-2.5" role="group" aria-label="Workers">
              <Button type="button" variant="ghost" size="icon-xs" className="aui-aq__step size-6 rounded-[4px]" aria-label="One worker less"
                disabled={workers.length <= minConcurrency} onClick={() => onConcurrencyChange(workers.length - 1)}>
                <Minus className="size-3.5" strokeWidth={1.8} />
              </Button>
              <output className="aui-aq__stepper-value w-[18px] text-center font-medium" aria-live="polite" aria-label={`${workers.length} workers`}>{workers.length}</output>
              <Button type="button" variant="ghost" size="icon-xs" className="aui-aq__step size-6 rounded-[4px]" aria-label="One worker more"
                disabled={workers.length >= maxConcurrency} onClick={() => onConcurrencyChange(workers.length + 1)}>
                <Plus className="size-3.5" strokeWidth={1.8} />
              </Button>
            </span>
          )}
        </span>
      </header>

      <div className="aui-aq__card relative">
        {/* numbers */}
        <dl className="aui-aq__stats m-0 grid grid-cols-4 py-3">
          <div className="aui-aq__stat grid gap-0.5 pr-4 pl-[22px]" data-warn={over ? '' : undefined}>
            <dt className="aui-aq__label">Waiting</dt>
            <dd className="aui-aq__dd m-0"><Num value={waiting} className="aui-aq__big" /></dd>
          </div>
          <div className="aui-aq__stat grid gap-0.5 px-4">
            <dt className="aui-aq__label">Running</dt>
            <dd className="aui-aq__dd m-0"><Num value={busy} className="aui-aq__big" /><span className="aui-aq__of">/{workers.length}</span></dd>
          </div>
          <div className="aui-aq__stat grid gap-0.5 px-4">
            <dt className="aui-aq__label">Throughput</dt>
            <dd className="aui-aq__dd m-0"><Num value={throughput} className="aui-aq__big" /><span className="aui-aq__of">/min</span></dd>
          </div>
          <div className="aui-aq__stat grid gap-0.5 pr-2.5 pl-4">
            <dt className="aui-aq__label">Wait p95</dt>
            <dd className="aui-aq__dd m-0"><span className="aui-aq__num aui-aq__big">{fmtWhole(waitP95)}</span></dd>
          </div>
        </dl>

        {/* flow: queue → workers → bins */}
        <div className="aui-aq__flow relative" style={{ height: L.flowH }} data-narrow={L.narrow ? '' : undefined}>
          <span className="aui-aq__col-head absolute flex items-center gap-1.5" style={{ left: L.queueHead.x, top: L.queueHead.y, width: L.queueHead.w }}>
            <span className="aui-aq__label">Queue</span>
            <b className="aui-aq__head-count"><Num value={waiting} /></b>
          </span>
          <span className="aui-aq__col-head absolute flex items-center gap-1.5" style={{ left: L.workersHead.x, top: L.workersHead.y, width: L.workersHead.w }}>
            <span className="aui-aq__label">Workers</span>
            <b className="aui-aq__head-count">{busy}/{workers.length}</b>
          </span>
          {!waiting && (
            <span className="aui-aq__empty absolute grid place-items-center" style={{ left: L.empty.x, top: L.empty.y, width: L.empty.w, height: L.empty.h }}>Nothing waiting</span>
          )}
          <span className="aui-aq__well absolute" data-on={waiting > L.maxChips ? '' : undefined}
            style={{ left: L.well.x, top: L.well.y, width: L.well.w, height: L.well.h }} aria-hidden="true" />

          {workers.map((w, i) => {
            const b = L.slot(i);
            const r = L.rail(i);
            const has = placed.some((p) => p.slot === i && p.shape === 'bar');
            return (
              <div key={w.id} className="aui-aq__slot absolute top-0 left-0" style={{ translate: `${b.x}px ${b.y}px`, width: b.w, height: b.h }}>
                <span className="aui-aq__who absolute top-0 left-2 flex h-10 items-center gap-2" style={{ width: L.whoW - 16 }}>
                  <span className="aui-aq__logo grid size-6 shrink-0 place-items-center rounded-[5px]" aria-hidden="true">{w.icon}</span>
                  {!L.narrow && (
                    <span className="aui-aq__who-text grid min-w-0">
                      <span className="aui-aq__who-name truncate">{w.name}</span>
                      {w.detail && <span className="aui-aq__who-detail truncate">{w.detail}</span>}
                    </span>
                  )}
                  {L.narrow && <span className="aui-aq__sr">{w.name}</span>}
                </span>
                <span className="aui-aq__rail absolute flex items-center pl-2.5" style={{ left: r.x - b.x, top: r.y - b.y, width: r.w, height: r.h }}>
                  {!has && <span className="aui-aq__rail-text">{paused ? 'Paused' : 'Idle'}</span>}
                </span>
              </div>
            );
          })}

          {(['done', 'failed'] as const).map((k) => {
            const b = k === 'done' ? L.done : L.failed;
            return (
              <div key={k} className="aui-aq__bin absolute top-0 left-0" data-kind={k} style={{ translate: `${b.x}px ${b.y}px`, width: b.w, height: b.h }}>
                <span className="aui-aq__bin-icon absolute top-3 left-3 grid size-5 place-items-center rounded-[5px]" aria-hidden="true">
                  {k === 'done'
                    ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 13.2 4 4L19 6.7" /></svg>
                    : <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>}
                </span>
                <span className="aui-aq__label absolute top-[14px] left-10">{k === 'done' ? 'Done' : 'Failed'}</span>
                <span className="aui-aq__bin-count absolute left-3" style={{ top: b.h - 38 }}><Num value={k === 'done' ? doneCount : failedCount} /></span>
                <span key={hitKey.current[k]} className="aui-aq__bin-hit absolute top-3 left-3 size-5 rounded-[5px]" data-on={hitKey.current[k] ? '' : undefined} aria-hidden="true" />
              </div>
            );
          })}

          <div className="aui-aq__jobs absolute inset-0" role="group" aria-label={`Jobs: ${busy} running, ${waiting} waiting`}>
            {placed.map((p) => {
              const j = p.job;
              const meta = p.phase === 'queued' ? fmt(now - j.enqueuedAt)
                : p.phase === 'running' ? (p.halted ? 'Paused' : fmt(now - (j.startedAt ?? now)))
                : p.phase === 'failed' ? 'Failed' : 'Done';
              const prog = progressOf(p);
              const retry = (j.attempt ?? 1) > 1 && (p.phase === 'queued' || p.phase === 'running' || !!p.retrying);
              const interactive = p.shape !== 'gone';
              return (
                <button
                  key={j.id}
                  ref={(el) => { if (el) jobEls.current.set(j.id, el); else jobEls.current.delete(j.id); }}
                  type="button"
                  className="aui-aq__job absolute top-0 left-0"
                  data-shape={p.shape}
                  data-kind={j.kind}
                  data-status={p.phase === 'gone' ? j.status : p.phase}
                  data-priority={j.priority === 'high' ? 'high' : undefined}
                  data-halted={p.halted ? '' : undefined}
                  data-new={isNew(j.id) ? '' : undefined}
                  tabIndex={interactive && j.id === tabStop ? 0 : -1}
                  aria-hidden={interactive ? undefined : true}
                  aria-label={jobLabel(p)}
                  aria-haspopup="dialog"
                  aria-expanded={openId === j.id}
                  style={{ translate: `${p.box.x}px ${p.box.y}px`, width: p.box.w, height: p.box.h, ['--p' as string]: prog } as CSSProperties}
                  onClick={() => { if (!interactive) return; setFocusId(j.id); setOpen(openId === j.id ? null : j.id); }}
                  onFocus={() => setFocusId(j.id)}
                  onKeyDown={(e) => onJobKey(e, j.id)}
                  onPointerEnter={() => { if (!interactive) return; clearTimeout(hoverTimer.current); hoverTimer.current = window.setTimeout(() => setHoverId(j.id), 120); }}
                  onPointerLeave={() => { clearTimeout(hoverTimer.current); hoverTimer.current = window.setTimeout(() => setHoverId((h) => (h === j.id ? null : h)), 80); }}
                >
                  <span className="aui-aq__fill absolute inset-0" aria-hidden="true" />
                  <span className="aui-aq__job-in absolute inset-0 flex items-center gap-1.5 pr-2 pl-1.5" aria-hidden="true">
                    <span className="aui-aq__job-icon grid size-[18px] shrink-0 place-items-center rounded-[4px]" data-logo={j.icon ? '' : undefined}>{j.icon ?? <KindGlyph kind={j.kind} />}</span>
                    <span className="aui-aq__job-name min-w-0 flex-1 truncate text-left" dir="auto">{j.name}</span>
                    {j.priority === 'high' && (
                      <span className="aui-aq__badge grid size-4 shrink-0 place-items-center rounded-[4px]" data-kind="high" title="High priority"><ArrowUp size={10} strokeWidth={2.4} aria-hidden="true" /></span>
                    )}
                    {retry && (
                      <span className="aui-aq__badge flex h-4 shrink-0 items-center gap-0.5 rounded-[4px] px-1" data-kind="retry" title={`Attempt ${j.attempt}`}><RotateCw size={10} strokeWidth={2.4} aria-hidden="true" />{j.attempt}</span>
                    )}
                    <span className="aui-aq__job-meta shrink-0">{meta}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {cardPlaced && (
            <JobCard
              key={cardPlaced.job.id}
              placed={cardPlaced}
              pinned={openId === cardPlaced.job.id}
              now={now}
              W={W}
              queuedCount={waiting}
              workerName={workers[slotOf(cardPlaced.job.worker)]?.name}
              status={statusWord(cardPlaced)}
              onClose={() => { const id = cardPlaced.job.id; setOpen(null); setHoverId(null); jobEls.current.get(id)?.focus(); }}
              onPromote={onPromote}
              onCancel={onCancel}
              onPointerEnter={() => clearTimeout(hoverTimer.current)}
              onPointerLeave={() => { if (openId !== cardPlaced.job.id) setHoverId(null); }}
            />
          )}
        </div>

        {/* depth chart */}
        <div className="aui-aq__chart px-4 py-3">
          <div className="aui-aq__chart-head flex h-4 items-center gap-2"><span className="aui-aq__label">Queue depth</span></div>
          <div className="aui-aq__plot relative mt-2.5 ml-[26px] h-[112px]" role="img" aria-label={chartLabel}>
            <span className="aui-aq__grid absolute" data-base="" style={{ left: -6, right: 0, top: PH - 0.5 }}><span className="aui-aq__tick">0</span></span>
            <span className="aui-aq__grid absolute" style={{ left: -6, right: 0, top: -0.5 }}><span className="aui-aq__tick">{ymax}</span></span>
            <svg className="aui-aq__svg absolute inset-0 overflow-hidden" width={PW} height={PH} viewBox={`0 0 ${PW} ${PH}`} aria-hidden="true">
              <defs>
                <linearGradient id={`aq-area-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" className="aui-aq__stop0" />
                  <stop offset="1" className="aui-aq__stop1" />
                </linearGradient>
              </defs>
              {bands.map((b, i) => <rect key={i} className="aui-aq__band" x={b.x} y={0} width={b.x2 - b.x} height={PH} />)}
              <g className="aui-aq__scaled" transform={`translate(0 ${PH}) scale(1 ${-PH / yScale})`}>
                <path className="aui-aq__area" d={area} fill={`url(#aq-area-${uid})`} />
                <path className="aui-aq__line" d={line} vectorEffect="non-scaling-stroke" />
                {backpressure !== undefined && <line className="aui-aq__bp" x1={0} x2={PW} y1={backpressure} y2={backpressure} vectorEffect="non-scaling-stroke" />}
              </g>
            </svg>
            {backpressure !== undefined && (
              <span className="aui-aq__tick aui-aq__bp-label absolute" style={{ top: PH - (backpressure / yScale) * PH - 8, right: 'calc(100% + 8px)' }}>{backpressure}</span>
            )}
            <span className="aui-aq__dot absolute size-1.5 rounded-full" style={{ left: PW - 3, top: PH - (waiting / yScale) * PH - 3 }} />
          </div>
          <div className="aui-aq__axis mt-1.5 ml-[26px] flex justify-between">
            <span>{`${Math.round(windowMs / 1000)}s ago`}</span><span>now</span>
          </div>
        </div>
      </div>
      <div className="aui-aq__sr" aria-live="polite">{say}</div>
    </div>
  );
}

/* ---------------------------------------------------------------- job card */

function JobCard({
  placed, pinned, now, W, queuedCount, workerName, status, onClose, onPromote, onCancel, onPointerEnter, onPointerLeave,
}: {
  placed: Placed; pinned: boolean; now: number; W: number; queuedCount: number; workerName?: string; status: string;
  onClose: () => void; onPromote?: (j: QueueJob) => void; onCancel?: (j: QueueJob) => void;
  onPointerEnter: () => void; onPointerLeave: () => void;
}) {
  const j = placed.job;
  const ref = useRef<HTMLDivElement>(null);
  const width = 280;
  const x = Math.max(8, Math.min(W - width - 8, placed.box.x));
  const y = placed.box.y + placed.box.h + 6;
  const rows: [string, string][] = placed.phase === 'queued'
    ? [['Waiting', fmt(now - j.enqueuedAt)], ['Position', `${(placed.pos ?? 0) + 1} of ${queuedCount}`]]
    : placed.phase === 'running'
      ? [['Waited', fmt((j.startedAt ?? now) - j.enqueuedAt)], ['Running', fmt(now - (j.startedAt ?? now))], ['Worker', workerName ?? '–']]
      : [['Waited', fmt((j.startedAt ?? now) - j.enqueuedAt)]];
  rows.push(['Priority', j.priority === 'high' ? 'High' : j.priority === 'low' ? 'Low' : 'Normal'], ['Attempt', `${j.attempt ?? 1} of ${j.maxAttempts ?? 3}`]);
  const live = placed.phase === 'queued' || placed.phase === 'running';
  useEffect(() => { if (pinned) ref.current?.querySelector<HTMLButtonElement>('.aui-aq__close')?.focus({ preventScroll: true }); }, [pinned]);
  const close = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
  const pillStatus = placed.phase === 'running' ? (placed.halted ? 'limited' : 'running') : placed.phase;
  return (
    <div
      ref={ref}
      className="aui-aq__pop absolute top-0 left-0 z-10 rounded-[10px] p-3"
      role={pinned ? 'dialog' : 'tooltip'}
      aria-label={`${j.name} details`}
      data-kind={j.kind}
      data-pinned={pinned ? '' : undefined}
      style={{ translate: `${x}px ${y}px`, width }}
      onKeyDown={close}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <div className="aui-aq__pop-head flex items-center">
        <span className="aui-aq__pop-icon grid size-7 shrink-0 place-items-center rounded-[6px]" data-logo={j.icon ? '' : undefined}>{j.icon ?? <KindGlyph kind={j.kind} size={15} />}</span>
        <span className="aui-aq__pop-who ml-2.5 grid min-w-0 flex-1">
          <span className="aui-aq__pop-name">{j.name}</span>
          <span className="aui-aq__pop-kind truncate">{KIND_LABEL[j.kind]}{j.detail ? ` · ${j.detail}` : ''}</span>
        </span>
        <Badge className="aui-aq__pill aui-aq__pill--sm ml-2 h-[18px] gap-[5px] rounded-[4px] border-0 px-1.5 py-0 text-[11px] leading-4 font-medium" data-status={pillStatus}>{status}</Badge>
        {pinned && (
          <Button type="button" variant="ghost" size="icon-xs" className="aui-aq__close -mr-1 ml-1 size-7 rounded-[6px]" aria-label="Close details" onClick={onClose}>
            <X className="size-3.5" strokeWidth={1.8} />
          </Button>
        )}
      </div>
      <dl className="aui-aq__pop-stats m-0 mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 rounded-[8px] px-2.5 py-2">
        {rows.map(([k, v]) => <div key={k}><dt className="aui-aq__label">{k}</dt><dd className="aui-aq__pop-dd m-0">{v}</dd></div>)}
      </dl>
      {j.error && placed.phase === 'failed' && <p className="aui-aq__pop-error m-0 mt-2.5">{j.error}</p>}
      {pinned && live && (onPromote || onCancel) && (
        <div className="aui-aq__pop-actions mt-2.5 flex gap-2">
          {onPromote && placed.phase === 'queued' && (placed.pos ?? 0) > 0 && (
            <Button type="button" variant="ghost" className="aui-aq__btn h-7 gap-1.5 rounded-[6px] py-0 pr-2.5 pl-1.5 text-[13px] leading-5 font-medium has-[>svg]:pr-2.5 has-[>svg]:pl-1.5" onClick={() => onPromote(j)}>
              <ArrowUpToLine className="aui-aq__btn-icon size-3" strokeWidth={2} />Move to front
            </Button>
          )}
          {onCancel && (
            <Button type="button" variant="ghost" className="aui-aq__btn h-7 gap-1.5 rounded-[6px] py-0 pr-2.5 pl-1.5 text-[13px] leading-5 font-medium has-[>svg]:pr-2.5 has-[>svg]:pl-1.5" data-kind="danger" onClick={() => { onCancel(j); onClose(); }}>
              <X className="aui-aq__btn-icon size-3" strokeWidth={2} />Cancel
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
