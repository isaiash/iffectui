import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { ChevronRight, Play, RotateCcw, Search, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Kbd } from '../../../components/ui/kbd';
import { Popover, PopoverAnchor, PopoverContent } from '../../../components/ui/popover';
import { ToggleGroup, ToggleGroupItem } from '../../../components/ui/toggle-group';
import './agent-flame-graph.css';

/* ------------------------------------------------------------------ types */

export type FlameKind = 'agent' | 'llm' | 'tool';
export type FlameStatus = 'running' | 'done' | 'failed';
export type FlameMetric = 'time' | 'tokens' | 'cost';

export type FlameNode = {
  id: string;
  name: string;
  kind: FlameKind;
  /** ms from the start of the run */
  start: number;
  /** ms from the start of the run; leave out while it runs */
  end?: number;
  status?: FlameStatus;
  /** the block's own tokens / cost – agents add their children on top */
  tokens?: number;
  cost?: number;
  /** agents: the model they run on (shown in the card) */
  model?: string;
  /** tool calls: the service ("GitHub") */
  tool?: string;
  detail?: string;
  error?: string;
  /** 12px logo of the model maker or the tool */
  icon?: ReactNode;
  /** 3x3 pixel pattern for agents, e.g. "101111010" */
  mark?: string;
  color?: string;
  children?: FlameNode[];
};

export type AgentFlameGraphProps = {
  root: FlameNode;
  /** clock in ms from the start of the run */
  now?: number;
  /** epoch ms when the run started – gives the graph a clock of its own */
  startedAt?: number;
  metric?: FlameMetric;
  defaultMetric?: FlameMetric;
  onMetricChange?: (metric: FlameMetric) => void;
  zoomId?: string | null;
  defaultZoomId?: string | null;
  onZoomChange?: (id: string | null) => void;
  query?: string;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  onRetry?: (block: FlameNode) => void;
  title?: string;
  rootLabel?: string;
  formatCost?: (amount: number) => string;
  className?: string;
};

/* ------------------------------------------------------------------ format */

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const pad2 = (n: number) => String(n).padStart(2, '0');

export function formatDuration(ms: number) {
  const v = Math.max(0, ms);
  if (v < 1000) return `${Math.round(v / 100) * 100}ms`;
  if (v < 9950) return `${(v / 1000).toFixed(1)}s`;
  const s = Math.round(v / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${pad2(s % 60)}s`;
}

export function formatTokens(n: number) {
  if (n < 1000) return String(Math.round(n));
  if (n < 1_000_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
}

const defaultCost = (n: number) => (n <= 0 ? '$0' : n < 0.01 ? `$${n.toFixed(3)}` : `$${n.toFixed(2)}`);

function tickLabel(metric: FlameMetric, v: number, fmtCost: (n: number) => string) {
  if (v <= 0) return '0';
  if (metric === 'tokens') return formatTokens(v);
  if (metric === 'cost') return v < 0.01 ? fmtCost(v) : `$${v.toFixed(2)}`;
  const s = Math.round(v / 100) / 10;
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  return r ? `${m}m ${r}s` : `${m}m`;
}

/* nice axis ends (1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8 × 10ⁿ) – the live edge always sits below 95 % */
const NICE = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
function niceAbove(v: number) {
  if (v <= 0) return 1;
  const need = v / 0.95;
  const p = Math.pow(10, Math.floor(Math.log10(need)));
  for (const n of NICE) if (n * p >= need - 1e-9) return n * p;
  return 10 * p;
}
const TIME_STEPS = [100, 200, 500, 1000, 2000, 5000, 10000, 15000, 30000, 60000, 120000, 300000, 600000, 900000, 1800000, 3600000];
function tickStep(metric: FlameMetric, span: number, width: number) {
  const scale = width / span;
  const min = 105;
  if (metric === 'time') return TIME_STEPS.find((s) => s * scale >= min) ?? span;
  let p = Math.pow(10, Math.floor(Math.log10(span)) - 3);
  for (let i = 0; i < 40; i++) { for (const m of [1, 2, 5]) if (m * p * scale >= min) return m * p; p *= 10; }
  return span;
}

/* ------------------------------------------------------------------ tree helpers */

type Info = { node: FlameNode; depth: number; parent?: string; s: number; e: number; running: boolean; failed: boolean; tokens: number; cost: number };

function isRunning(n: FlameNode) { return n.status === 'running' || (n.end === undefined && n.status !== 'failed' && n.status !== 'done'); }

function collect(root: FlameNode, now: number | undefined) {
  const map = new Map<string, Info>();
  const order: string[] = [];
  const walk = (n: FlameNode, depth: number, parent?: string): { tokens: number; cost: number } => {
    const running = isRunning(n);
    const s = num(n.start);
    const e = Math.max(s, n.end ?? (now ?? s));
    const info: Info = { node: n, depth, parent, s, e, running, failed: n.status === 'failed', tokens: num(n.tokens), cost: num(n.cost) };
    map.set(n.id, info);
    order.push(n.id);
    for (const c of n.children ?? []) {
      if (now !== undefined && num(c.start) > now) continue;
      const t = walk(c, depth + 1, n.id);
      info.tokens += t.tokens; info.cost += t.cost;
    }
    return { tokens: info.tokens, cost: info.cost };
  };
  walk(root, 0);
  return { map, order };
}

function union(intervals: [number, number][]) {
  const iv = intervals.filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  let total = 0, cs = -Infinity, ce = -Infinity;
  for (const [a, b] of iv) {
    if (a > ce) { if (ce > cs) total += ce - cs; cs = a; ce = b; } else ce = Math.max(ce, b);
  }
  if (ce > cs) total += ce - cs;
  return total;
}

function visibleChildren(info: Info, map: Map<string, Info>) {
  return (info.node.children ?? []).map((c) => map.get(c.id)).filter(Boolean) as Info[];
}

/* ------------------------------------------------------------------ marks & icons */

function PixelMark({ mark = '111101111', running, className }: { mark?: string; running?: boolean; className?: string }) {
  const bits = mark.padEnd(9, '0').slice(0, 9).split('');
  return (
    <span aria-hidden className={cn('afg-mark size-4', className)} data-running={running || undefined}>
      {bits.map((b, i) => (
        <i key={i} data-off={b === '1' ? undefined : ''} style={{ animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 0.12}s` }} />
      ))}
    </span>
  );
}

function NodeIcon({ info, size = 12 }: { info: Info; size?: number }) {
  const n = info.node;
  if (n.kind === 'agent' && !n.icon) return <PixelMark mark={n.mark} running={info.running} className="-mx-0.5" />;
  return <span aria-hidden className="grid shrink-0 place-items-center [&>svg]:size-full" style={{ width: size, height: size }}>{n.icon}</span>;
}

/* ------------------------------------------------------------------ the graph */

const ROW = 22;
const ROWS = 10;

export function AgentFlameGraph({
  root, now: nowProp, startedAt, metric: metricProp, defaultMetric = 'time', onMetricChange,
  zoomId: zoomProp, defaultZoomId = null, onZoomChange, query: queryProp, defaultQuery = '', onQueryChange,
  onRetry, title, rootLabel = 'Run', formatCost = defaultCost, className,
}: AgentFlameGraphProps) {
  const wrapRef = useRef<HTMLElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(732);
  const [dark, setDark] = useState(false);
  useLayoutEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth || 732);
    measure();
    setDark(Boolean(wrapRef.current?.closest('.dark, [data-theme=dark]')));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---- own clock when only startedAt is given */
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined || startedAt === undefined) return;
    const t = setInterval(() => setTick(Date.now()), 250);
    return () => clearInterval(t);
  }, [nowProp, startedAt]);
  const now = nowProp ?? (startedAt !== undefined ? Math.max(0, tick - startedAt) : undefined);

  /* ---- controlled / uncontrolled state */
  const [metricState, setMetricState] = useState<FlameMetric>(defaultMetric);
  const metric = metricProp ?? metricState;
  const setMetric = (m: FlameMetric) => { if (metricProp === undefined) setMetricState(m); onMetricChange?.(m); };
  const [zoomState, setZoomState] = useState<string | null>(defaultZoomId);
  const zoomRaw = zoomProp !== undefined ? zoomProp : zoomState;
  const setZoom = useCallback((id: string | null) => { if (zoomProp === undefined) setZoomState(id); onZoomChange?.(id); }, [zoomProp, onZoomChange]);
  const [queryState, setQueryState] = useState(defaultQuery);
  const query = queryProp ?? queryState;
  const setQuery = (q: string) => { if (queryProp === undefined) setQueryState(q); onQueryChange?.(q); };

  /* ---- data */
  const { map, order } = useMemo(() => collect(root, now), [root, now]);
  const rootInfo = map.get(root.id)!;
  const live = order.some((id) => map.get(id)!.running);
  const zoomId = zoomRaw && map.has(zoomRaw) ? zoomRaw : null;
  const zoomInfo = zoomId ? map.get(zoomId)! : rootInfo;
  /* the header follows the clock; blocks and the live edge follow the data, which may report in coarser steps */
  const elapsed = (live && now !== undefined ? Math.max(now, rootInfo.e) : rootInfo.e) - rootInfo.s;
  const edge = rootInfo.e;
  /* a running block whose data trails the clock by a moment reads the clock's value */
  const dur = (i: Info) => (i.running && now !== undefined && now >= i.e && now - i.e < 1500 ? now : i.e) - i.s;

  /* ---- layout in domain units */
  const placed = useMemo(() => {
    const pos = new Map<string, [number, number]>();
    if (metric === 'time') {
      for (const id of order) { const i = map.get(id)!; pos.set(id, [i.s, i.e]); }
    } else {
      const val = (i: Info) => (metric === 'tokens' ? i.tokens : i.cost);
      const place = (i: Info, x: number) => {
        pos.set(i.node.id, [x, x + val(i)]);
        let cur = x;
        for (const c of visibleChildren(i, map).sort((a, b) => a.s - b.s)) { place(c, cur); cur += val(c); }
      };
      place(rootInfo, 0);
    }
    return pos;
  }, [metric, map, order, rootInfo]);

  const ancestors = useMemo(() => {
    const list: string[] = [];
    let p = zoomInfo.parent;
    while (p) { list.unshift(p); p = map.get(p)?.parent; }
    return list;
  }, [zoomInfo, map]);

  const [d0, d1] = useMemo(() => {
    const [a, b] = placed.get(zoomInfo.node.id)!;
    const reach = metric === 'time' && live && now !== undefined && zoomInfo.running ? Math.max(b, now) : b;
    const span = Math.max(reach - a, metric === 'time' ? 1000 : metric === 'tokens' ? 1 : 0.01);
    return [a, a + (zoomInfo.running && live ? niceAbove(span) : span)];
  }, [placed, zoomInfo, metric, live, now]);
  const scale = width / (d1 - d0);

  /* ---- glide on zoom / metric / axis change */
  const sceneKey = `${metric}|${zoomId}|${d0}|${d1}`;
  const [glide, setGlide] = useState(false);
  const lastKey = useRef(sceneKey);
  useEffect(() => {
    if (lastKey.current === sceneKey) return;
    lastKey.current = sceneKey;
    setGlide(true);
    const t = setTimeout(() => setGlide(false), 480);
    return () => clearTimeout(t);
  }, [sceneKey]);

  /* ---- visible blocks */
  const blocks = useMemo(() => {
    const inZoom = new Set<string>();
    const mark = (id: string) => { inZoom.add(id); for (const c of visibleChildren(map.get(id)!, map)) mark(c.node.id); };
    mark(zoomInfo.node.id);
    const out: { info: Info; left: number; w: number; row: number; ancestor: boolean }[] = [];
    for (const id of [...ancestors, ...order.filter((i) => inZoom.has(i))]) {
      const info = map.get(id)!;
      const [a, b] = placed.get(id)!;
      const anc = !inZoom.has(id);
      const x0 = Math.max(a, d0), x1 = Math.min(b, d1);
      const left = (x0 - d0) * scale;
      const w = Math.max(0, (x1 - x0) * scale - 1);
      out.push({ info, left, w, row: info.depth, ancestor: anc });
    }
    return out;
  }, [ancestors, order, map, placed, zoomInfo, d0, d1, scale]);

  /* ---- search */
  const q = query.trim().toLowerCase();
  const matches = useMemo(() => {
    const set = new Set<string>();
    if (!q) return set;
    for (const id of order) {
      const n = map.get(id)!.node;
      const hay = n.kind === 'agent' ? [n.name] : [n.name, n.model, n.tool, n.detail];
      if (hay.some((h) => h && h.toLowerCase().includes(q))) set.add(id);
    }
    return set;
  }, [q, order, map]);
  const matchShare = useMemo(() => {
    if (!matches.size) return 0;
    if (metric === 'time') return elapsed > 0 ? union([...matches].map((id) => [map.get(id)!.s, map.get(id)!.e] as [number, number])) / elapsed : 0;
    const total = metric === 'tokens' ? rootInfo.tokens : rootInfo.cost;
    let sum = 0;
    for (const id of matches) {
      let p = map.get(id)!.parent, covered = false;
      while (p) { if (matches.has(p)) { covered = true; break; } p = map.get(p)?.parent; }
      if (!covered) sum += metric === 'tokens' ? map.get(id)!.tokens : map.get(id)!.cost;
    }
    return total > 0 ? sum / total : 0;
  }, [matches, metric, elapsed, map, rootInfo]);

  /* ---- focus, hover and the card */
  const blockEls = useRef(new Map<string, HTMLDivElement>());
  const [focusId, setFocusId] = useState<string>(root.id);
  const [focusVisible, setFocusVisible] = useState(false);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const retryRef = useRef<HTMLButtonElement>(null);
  const tabId = blocks.some((b) => b.info.node.id === focusId) ? focusId : zoomInfo.node.id;
  const cardId = hoverId ?? (focusVisible ? tabId : null);
  const cardBlock = cardId ? blocks.find((b) => b.info.node.id === cardId) : undefined;

  const enter = (id: string) => { clearTimeout(hoverTimer.current); setHoverId(id); };
  const leave = () => { clearTimeout(hoverTimer.current); hoverTimer.current = setTimeout(() => setHoverId(null), 120); };
  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  const focusBlock = (id: string) => { setFocusId(id); requestAnimationFrame(() => blockEls.current.get(id)?.focus()); };

  const toggleZoom = (info: Info) => {
    if (info.node.id === zoomInfo.node.id) setZoom(info.parent && info.parent !== root.id ? info.parent : null);
    else if (info.node.id === root.id) setZoom(null);
    else setZoom(info.node.id);
  };
  const zoomOut = () => { if (!zoomId) return; const p = map.get(zoomId)?.parent; setZoom(p && p !== root.id ? p : null); };

  const onBlockKey = (e: ReactKeyboardEvent<HTMLDivElement>, b: (typeof blocks)[number]) => {
    const id = b.info.node.id;
    const sameRow = blocks.filter((x) => x.row === b.row && x.w > 0).sort((x, y) => x.left - y.left);
    const i = sameRow.findIndex((x) => x.info.node.id === id);
    let next: string | undefined;
    if (e.key === 'ArrowRight') next = sameRow[i + 1]?.info.node.id;
    else if (e.key === 'ArrowLeft') next = sameRow[i - 1]?.info.node.id;
    else if (e.key === 'ArrowUp') next = b.info.parent;
    else if (e.key === 'ArrowDown') next = visibleChildren(b.info, map).sort((x, y) => x.s - y.s)[0]?.node.id;
    else if (e.key === 'Home') next = zoomInfo.node.id;
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleZoom(b.info); return; }
    else if (e.key === 'Escape' || e.key === 'Backspace') { if (zoomId) { e.preventDefault(); zoomOut(); } return; }
    else if ((e.key === 'r' || e.key === 'R') && b.info.failed && onRetry) { e.preventDefault(); onRetry(b.info.node); return; }
    else if (e.key === 'Tab' && !e.shiftKey && b.info.failed && onRetry && retryRef.current) { e.preventDefault(); retryRef.current.focus(); return; }
    if (!next || !blocks.some((x) => x.info.node.id === next)) return;
    e.preventDefault();
    focusBlock(next);
  };

  /* Esc / Backspace zoom out from anywhere but the search */
  const onRootKey = (e: ReactKeyboardEvent<HTMLElement>) => {
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT' || t.closest('[role=tree]')) return;
    if ((e.key === 'Escape' || e.key === 'Backspace') && zoomId) { e.preventDefault(); zoomOut(); }
  };

  /* ---- labels */
  const kindLabel = (n: FlameNode) => (n.kind === 'agent' ? 'Agent' : n.kind === 'llm' ? 'LLM call' : 'Tool call');
  const ariaFor = (i: Info) => {
    const parts = [i.node.name, kindLabel(i.node)];
    if (i.running) parts.push('running');
    if (i.failed) parts.push('failed');
    parts.push(formatDuration(dur(i)));
    if (i.tokens > 0) parts.push(`${formatTokens(i.tokens)} tokens`);
    if (i.cost > 0) parts.push(formatCost(i.cost));
    return parts.join(', ');
  };
  const valueOf = (i: Info) => (metric === 'time' ? formatDuration(dur(i)) : metric === 'tokens' ? formatTokens(i.tokens) : formatCost(i.cost));

  const ticks = useMemo(() => {
    const step = tickStep(metric, d1 - d0, width);
    const out: number[] = [];
    for (let k = 0; k < 60; k++) { const v = d0 + k * step; if (v >= d1 - step * 1e-6) break; out.push(v); }
    return { step, values: out };
  }, [metric, d0, d1, width]);

  const showNow = live && metric === 'time' && edge >= d0 && edge <= d1;
  const titleText = title ?? root.name;
  const crumbs = zoomId ? [...ancestors.filter((id) => id !== root.id), zoomId] : [];
  const metricWord = metric === 'time' ? 'time' : metric;

  return (
    <section
      ref={wrapRef}
      aria-label={titleText}
      onKeyDown={onRootKey}
      data-glide={glide || undefined}
      className={cn('aui-agent-flame-graph relative w-full rounded-[14px] bg-[var(--afg-card)] text-[13px] text-[var(--afg-ink)] shadow-[var(--afg-shadow)]', className)}
    >
      {/* header */}
      <div className="grid grid-cols-[minmax(0,1fr)_200px] items-center gap-x-4 px-4 pt-3.5">
        <div className="grid min-w-0">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-[13px]/5 font-medium text-[var(--afg-ink)]">{titleText}</span>
            {live && (
              <Badge className="h-[18px] gap-[5px] rounded-[4px] border-0 bg-[var(--afg-live-bg)] px-1.5 py-0 text-[12px]/4 font-medium text-[var(--afg-live-ink)]">
                <span aria-hidden className="afg-pulse size-1.5 rounded-full bg-current" />Live
              </Badge>
            )}
          </span>
          <span className="afg-total truncate text-[12px]/4 text-[var(--afg-mute)] tabular-nums" data-live={live || undefined}>
            {formatDuration(elapsed)} · {formatTokens(rootInfo.tokens)} tokens · {formatCost(rootInfo.cost)}
          </span>
        </div>
        <ToggleGroup
          type="single"
          role="radiogroup"
          aria-label="Size blocks by"
          value={metric}
          onValueChange={(v) => v && setMetric(v as FlameMetric)}
          onKeyDown={(e) => {
            const opts: FlameMetric[] = ['time', 'tokens', 'cost'];
            const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
            if (!d) return;
            e.preventDefault();
            const next = opts[(opts.indexOf(metric) + d + 3) % 3];
            setMetric(next);
            requestAnimationFrame(() => (e.currentTarget.querySelector(`[data-value=${next}]`) as HTMLElement | null)?.focus());
          }}
          className="relative grid h-7 w-[200px] grid-cols-3 gap-0 rounded-[8px] bg-[var(--afg-switch)] p-0.5"
        >
          <span
            aria-hidden
            className="absolute top-0.5 left-0.5 h-6 w-[calc((100%-4px)/3)] rounded-[6px] bg-[var(--afg-card)] shadow-[var(--afg-thumb-shadow)] transition-transform duration-[320ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ transform: `translateX(${['time', 'tokens', 'cost'].indexOf(metric) * 100}%)` }}
          />
          {(['time', 'tokens', 'cost'] as const).map((m) => (
            <ToggleGroupItem
              key={m}
              value={m}
              data-value={m}
              className="relative z-[1] h-6 min-w-0 rounded-[6px] px-3 text-[12px]/4 font-medium text-[var(--afg-sub)] transition-colors duration-[160ms] hover:bg-transparent hover:text-[var(--afg-ink-2)] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-[var(--afg-focus)] data-[state=on]:bg-transparent data-[state=on]:text-[var(--afg-ink-2)] data-[spacing=0]:rounded-[6px] data-[spacing=0]:first:rounded-[6px] data-[spacing=0]:last:rounded-[6px]"
            >
              {m === 'time' ? 'Time' : m === 'tokens' ? 'Tokens' : 'Cost'}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <span aria-hidden className="col-span-2 -mx-4 mt-[14px] -mb-[0.5px] h-px origin-top scale-y-50 bg-[var(--afg-rule)]" />

        {/* breadcrumb */}
        <nav aria-label="Zoom path" className="flex h-11 min-w-0 items-center overflow-hidden">
          <span className="afg-crumb-item -ml-1.5 flex shrink-0 items-center">
            <button
              type="button"
              aria-current={zoomId ? undefined : 'page'}
              onClick={() => setZoom(null)}
              className={cn('flex h-6 items-center gap-1.5 rounded-[6px] px-1.5 transition-[background-color,color] duration-[140ms] outline-none focus-visible:outline-2 focus-visible:outline-[var(--afg-focus)]',
                zoomId ? 'text-[var(--afg-sub)] hover:bg-[var(--afg-hover)] hover:text-[var(--afg-ink-2)]' : 'cursor-default text-[var(--afg-ink)]')}
            >
              <span className="grid size-3.5 place-items-center text-[var(--afg-mute)]"><Play className="size-3" strokeWidth={2} /></span>
              <span className="truncate text-[13px]/5 font-medium">{rootLabel}</span>
            </button>
          </span>
          {crumbs.map((id, k) => {
            const info = map.get(id)!;
            const current = k === crumbs.length - 1;
            return (
              <span key={id} className="afg-crumb-item flex min-w-0 items-center">
                <ChevronRight aria-hidden className="mx-0.5 size-3.5 shrink-0 text-[var(--afg-faint)]" />
                <button
                  type="button"
                  aria-current={current ? 'page' : undefined}
                  onClick={() => !current && setZoom(id)}
                  className={cn('flex h-6 min-w-0 items-center gap-1.5 rounded-[6px] px-1.5 transition-[background-color,color] duration-[140ms] outline-none focus-visible:outline-2 focus-visible:outline-[var(--afg-focus)]',
                    current ? 'cursor-default text-[var(--afg-ink)]' : 'text-[var(--afg-sub)] hover:bg-[var(--afg-hover)] hover:text-[var(--afg-ink-2)]')}
                >
                  <span className="grid size-3.5 shrink-0 place-items-center"><NodeIcon info={info} /></span>
                  <span className="truncate text-[13px]/5 font-medium">{info.node.name}</span>
                </button>
              </span>
            );
          })}
          {!zoomId && <span className="afg-crumb-item ml-2 truncate text-[12px]/4 text-[var(--afg-faint)]">Click a block to zoom in</span>}
        </nav>

        {/* search */}
        <div className="flex h-11 min-w-0 items-center justify-end gap-2.5">
          {q && (
            <span role="status" aria-live="polite" className="shrink-0 text-[12px]/4 whitespace-nowrap text-[var(--afg-mute)] tabular-nums">
              {matches.size ? `${matches.size} ${matches.size === 1 ? 'match' : 'matches'} · ${Math.round(matchShare * 100)}% of ${metricWord}` : 'No matches'}
            </span>
          )}
          <label className="flex h-7 w-[200px] shrink-0 items-center gap-[7px] rounded-[6px] bg-[var(--afg-field)] pr-1 pl-[9px] shadow-[inset_0_0_0_0.5px_transparent] transition-[box-shadow,background-color] duration-[160ms] focus-within:bg-[var(--afg-card)] focus-within:shadow-[inset_0_0_0_1px_var(--afg-field-edge)]">
            <Search aria-hidden className="size-3.5 shrink-0 text-[var(--afg-mute)]" strokeWidth={2} />
            <input
              aria-label="Search blocks"
              placeholder="Search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape' && query) { e.preventDefault(); e.stopPropagation(); setQuery(''); } }}
              className="h-7 min-w-0 flex-1 bg-transparent text-[13px] text-[var(--afg-ink-2)] caret-[var(--afg-ink-2)] outline-none placeholder:text-[var(--afg-mute)]"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={(e) => { setQuery(''); (e.currentTarget.parentElement?.querySelector('input') as HTMLInputElement | null)?.focus(); }}
                className="grid size-5 shrink-0 place-items-center rounded-[4px] text-[var(--afg-mute)] outline-none hover:bg-[var(--afg-hover)] hover:text-[var(--afg-ink-2)] focus-visible:outline-2 focus-visible:outline-[var(--afg-focus)]"
              >
                <X className="size-3.5" strokeWidth={2} />
              </button>
            )}
          </label>
        </div>
      </div>

      {/* chart */}
      <div className="relative px-3 pt-6 pb-3.5">
        <div aria-hidden className="pointer-events-none absolute top-0 right-3 bottom-3.5 left-3 overflow-hidden">
          {ticks.values.map((v, k) => (
            <span
              key={`${metric}-${ticks.step}-${v - d0}`}
              className="afg-tick absolute top-0 left-0 h-full w-0"
              style={{ transform: `translateX(${(v - d0) * scale}px)` }}
            >
              <span className="absolute inset-y-0 left-0 w-px origin-left scale-x-50" style={{ background: k === 0 ? 'var(--afg-tick0)' : 'var(--afg-tick)' }} />
              <span className="absolute top-0.5 left-[5px] text-[12px]/4 whitespace-nowrap text-[var(--afg-mute)] tabular-nums">
                {tickLabel(metric, v - d0, formatCost)}
              </span>
            </span>
          ))}
          {showNow && (
            <span className="afg-now absolute top-0 left-[-0.5px] h-full w-px bg-[var(--afg-now)]" style={{ transform: `translateX(${(edge - d0) * scale}px)` }} />
          )}
        </div>

        <div ref={viewRef} className="afg-view relative overflow-x-hidden overflow-y-auto" style={{ height: ROW * ROWS }}>
          <Popover open={Boolean(cardBlock)}>
            <div role="tree" aria-label={`${titleText} – ${rootLabel}`} className="relative" style={{ height: Math.max(ROWS, rootDepth(blocks) + 1) * ROW }}>
              {blocks.map((b) => {
                const i = b.info;
                const id = i.node.id;
                const showIn = b.w >= 40;
                const pill = b.w >= 150;
                const isMatch = matches.has(id);
                return (
                  <div
                    key={id}
                    ref={(el) => { if (el) blockEls.current.set(id, el); else blockEls.current.delete(id); }}
                    role="treeitem"
                    aria-label={ariaFor(i)}
                    aria-level={i.depth + 1}
                    aria-expanded={i.node.children?.length ? id === zoomInfo.node.id || b.ancestor : undefined}
                    aria-selected={id === zoomInfo.node.id}
                    tabIndex={id === tabId ? 0 : -1}
                    data-kind={i.node.kind}
                    data-failed={i.failed || undefined}
                    data-running={i.running || undefined}
                    data-match={(q && isMatch) || undefined}
                    data-dim={(q && !isMatch) || undefined}
                    data-ancestor={b.ancestor || undefined}
                    data-zoomed={(zoomId && id === zoomId) || undefined}
                    className="afg-block"
                    style={{ transform: `translate(${b.left}px, ${b.row * ROW}px)`, width: b.w, ...(i.node.color ? { ['--k-bg' as string]: i.node.color } : null) }}
                    onClick={() => { setFocusId(id); setFocusVisible(false); toggleZoom(i); }}
                    onMouseEnter={() => enter(id)}
                    onMouseLeave={leave}
                    onFocus={(e) => { setFocusId(id); setFocusVisible(e.currentTarget.matches(':focus-visible')); }}
                    onBlur={(e) => { if (!e.relatedTarget || !(e.relatedTarget as HTMLElement).closest('.afg-tip')) setFocusVisible(false); }}
                    onKeyDown={(e) => { setFocusVisible(true); onBlockKey(e, b); }}
                  >
                    <span className={cn('afg-in relative flex h-5 items-center gap-[5px] pr-0.5 pl-1.5', !showIn && 'opacity-0')}>
                      <NodeIcon info={i} />
                      <span className={cn('min-w-0 truncate text-[12px]/4', !pill && 'pr-1', i.node.kind === 'agent' && !i.failed ? 'font-medium text-[var(--afg-name)]' : 'text-[var(--k-ink)]')}>{i.node.name}</span>
                      {pill && <span className="ml-auto shrink-0 rounded-[2px] bg-[var(--afg-card)] px-1 text-[12px]/4 text-[var(--afg-sub)] tabular-nums">{valueOf(i)}</span>}
                    </span>
                  </div>
                );
              })}
              {cardBlock && (
                <PopoverAnchor asChild>
                  <span aria-hidden className="pointer-events-none absolute top-px left-0 h-5" style={{ transform: `translate(${cardBlock.left}px, ${cardBlock.row * ROW}px)`, width: Math.max(1, cardBlock.w) }} />
                </PopoverAnchor>
              )}
            </div>
            {cardBlock && (
              <PopoverContent
                side="bottom"
                align="center"
                sideOffset={7}
                collisionPadding={8}
                onOpenAutoFocus={(e) => e.preventDefault()}
                onCloseAutoFocus={(e) => e.preventDefault()}
                onMouseEnter={() => clearTimeout(hoverTimer.current)}
                onMouseLeave={leave}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' || (e.key === 'Tab' && e.shiftKey)) { e.preventDefault(); blockEls.current.get(cardBlock.info.node.id)?.focus(); }
                }}
                className={cn('aui-agent-flame-graph afg-tip w-[274px] rounded-[12px] border-0 bg-[var(--afg-card)] p-3 text-[13px] text-[var(--afg-ink)] shadow-[var(--afg-tip-shadow)]', dark && 'dark')}
              >
                <FlameCard info={cardBlock.info} total={dur(cardBlock.info)} map={map} kindLabel={kindLabel} formatCost={formatCost} onRetry={onRetry} retryRef={retryRef} />
              </PopoverContent>
            )}
          </Popover>
        </div>
      </div>
    </section>
  );
}

function rootDepth(blocks: { row: number }[]) { return blocks.reduce((m, b) => Math.max(m, b.row), 0); }

/* ------------------------------------------------------------------ the card */

function FlameCard({ info, total, map, kindLabel, formatCost, onRetry, retryRef }: {
  info: Info; total: number; map: Map<string, Info>; kindLabel: (n: FlameNode) => string; formatCost: (n: number) => string;
  onRetry?: (n: FlameNode) => void; retryRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const n = info.node;
  const self = Math.max(0, (info.e - info.s) - union(visibleChildren(info, map).map((c) => [Math.max(c.s, info.s), Math.min(c.e, info.e)] as [number, number])));
  const pct = total > 0 ? Math.round((self / total) * 100) : 100;
  const sub = n.kind === 'agent' ? (n.model ? `Agent · ${n.model}` : 'Agent') : n.kind === 'tool' ? (n.tool ? `Tool call · ${n.tool}` : 'Tool call') : kindLabel(n);
  return (
    <div data-kind={n.kind} data-failed={info.failed || undefined} className="grid">
      <div className="flex items-center gap-2.5 pb-0">
        <span className="grid size-7 shrink-0 place-items-center rounded-[7px] bg-[var(--k-bg)] shadow-[inset_0_0_0_0.5px_var(--k-ring)]">
          <NodeIcon info={info} size={14} />
        </span>
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-[13px]/5 font-medium text-[var(--afg-ink)]">{n.name}</span>
          <span className="truncate text-[12px]/4 text-[var(--afg-mute)]">{sub}</span>
        </span>
        {(info.failed || info.running) && (
          <Badge className={cn('h-[18px] shrink-0 rounded-[4px] border-0 px-1.5 py-0 text-[12px]/4 font-medium',
            info.failed ? 'bg-[var(--afg-fail-bg)] text-[var(--afg-fail-ink)]' : 'bg-[var(--afg-live-bg)] text-[var(--afg-live-ink)]')}>
            {info.failed ? 'Failed' : 'Running'}
          </Badge>
        )}
      </div>
      <dl className="mt-0 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t-[0.5px] border-[var(--afg-rule)] pt-2.5 [&_dd]:text-[13px]/5 [&_dd]:font-medium [&_dd]:text-[var(--afg-ink-2)] [&_dd]:tabular-nums [&_dt]:text-[12px]/4 [&_dt]:text-[var(--afg-mute)]" style={{ marginTop: 0 }}>
        <div className="grid"><dt>Total</dt><dd>{formatDuration(total)}</dd></div>
        <div className="grid"><dt>Self</dt><dd>{formatDuration(self)}{pct < 100 && <span className="font-normal text-[var(--afg-mute)]"> · {pct}%</span>}</dd></div>
        <div className="grid"><dt>Tokens</dt><dd>{info.tokens > 0 ? formatTokens(info.tokens) : '–'}</dd></div>
        <div className="grid"><dt>Cost</dt><dd>{info.cost > 0 ? formatCost(info.cost) : '–'}</dd></div>
      </dl>
      {info.failed && n.error && <p className="rounded-[6px] bg-[var(--afg-fail-bg)] px-2 py-1.5 text-[12px]/4 text-[var(--afg-fail-ink)]">{n.error}</p>}
      {n.detail && <p className="text-[12px]/4 break-words text-[var(--afg-sub)]">{n.detail}</p>}
      {info.failed && onRetry && (
        <div className="mt-[11px] flex items-center gap-2.5">
          <Button
            ref={retryRef}
            type="button"
            size="sm"
            onClick={() => onRetry(n)}
            className="h-[27px] gap-1.5 rounded-[6px] bg-[var(--afg-card)] pr-2.5 pl-2 text-[13px]/5 font-medium text-[var(--afg-ink-2)] shadow-[var(--afg-thumb-shadow)] transition-[background-color,box-shadow] duration-[140ms] hover:bg-[var(--afg-hover)] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-[var(--afg-focus)] has-[>svg]:pl-2"
          >
            <RotateCcw className="size-3.5" strokeWidth={2} />Retry
          </Button>
          <span className="flex items-center gap-1.5 text-[12px]/4 text-[var(--afg-mute)]">or press <Kbd className="h-[18px] min-w-[18px] rounded-[4px] bg-[var(--afg-hover)] px-1 text-[12px]/4 text-[var(--afg-sub)]">R</Kbd></span>
        </div>
      )}
    </div>
  );
}
