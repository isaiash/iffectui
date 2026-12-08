import {
  useCallback, useId, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type HTMLAttributes, type KeyboardEvent,
} from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from '../../../lib/utils';
import { Popover, PopoverAnchor } from '../../../components/ui/popover';
import './agent-timing.css';

export type TimingParticipant = {
  id: string;
  name: string;
  /** person – the full pixel mark in ink; agent – its own mark, twinkling while it works. */
  kind?: 'person' | 'agent';
  /** Any CSS colour. Agents otherwise take blue, purple, cyan, green, pink … in order. */
  color?: string;
};

export type TimingSegment = {
  /** Participant id. */
  who: string;
  /** thinking – a low step; tool – a high step named after the tool; waiting – a dashed amber step. */
  state: 'thinking' | 'tool' | 'waiting';
  /** Seconds from the start of the run. */
  start: number;
  /** Seconds from the start. Leave out while it still runs – it then reaches to now. */
  end?: number;
  label?: string;
  id?: string;
};

export type TimingHandoff = {
  from: string;
  to: string;
  /** Seconds from the start. */
  at: number;
  label?: string;
  id?: string;
};

export type AgentTimingProps = Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  participants: TimingParticipant[];
  segments: TimingSegment[];
  handoffs?: TimingHandoff[];
  /** Seconds since the run started. Leave out for a finished run. */
  now?: number;
  /** Seconds the axis shows. Defaults to the run's length with a little room. */
  duration?: number;
  title?: string;
};

/* ---------- geometry (px) ---------- */
const ROW = 64;
const BASE = 52; // baseline inside a row
const LIFT = { thinking: 22, waiting: 22, tool: 39 } as const;
const R = 5; // corner radius of the signal line
const GLIDE = 0.25; // seconds of run time a step takes to glide to its level
const DRAW = 0.6; // seconds of run time a hand-off takes to draw
const LABEL_MIN = 40; // a step names itself when it is at least this wide
const TICK_EVERY = 90;

const PALETTE = ['var(--atg-blue)', 'var(--atg-purple)', 'var(--atg-cyan)', 'var(--atg-green)', 'var(--atg-pink)', 'var(--atg-orange)'];
/** Pixel marks (3×3, 1 = lit): the person, then one per agent in order. */
const PERSON = '111111111';
const PATTERNS = ['000111101', '101101010', '111111111', '101010101', '111010111', '010111010', '110011101'];
const STATE_NAME = { thinking: 'thinking', tool: 'tool call', waiting: 'waiting on you' } as const;
const STATE_TAG = { thinking: 'Thinking', tool: 'Tool call', waiting: 'Waiting on you' } as const;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => 1 - (1 - t) ** 3;
const fmt = (s: number, round = false) => {
  const v = Math.max(0, round ? Math.round(s) : Math.floor(s + 1e-6));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  const ss = String(v % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};
const span = (s: number) => {
  if (s < 10) return `${Math.round(s * 10) / 10}s`;
  if (s < 60) return `${Math.round(s)}s`;
  return `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, '0')}s`;
};
const NICE = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 18000, 36000];

type Part = TimingParticipant & { c: string; pattern: string; row: number };
type Seg = TimingSegment & { key: string; part: Part; x0: number; x1: number; running: boolean; level: number; base: number };
type Hand = TimingHandoff & { key: string; a: Part; b: Part };
type Item = { kind: 'seg'; s: Seg } | { kind: 'hand'; h: Hand };

function Mark({ p, working }: { p: Part; working: boolean }) {
  return (
    <span className="atg-mark grid size-4 shrink-0 grid-cols-[repeat(3,3px)] content-center justify-center gap-[1.5px] self-center" data-working={working ? '' : undefined} aria-hidden="true">
      {[...p.pattern].map((on, i) => (
        <i
          key={i}
          data-on={on === '1' ? '' : undefined}
          className="block size-[3px] rounded-[0.75px]"
          style={{ background: p.c, animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 120}ms` }}
        />
      ))}
    </span>
  );
}

export function AgentTiming({ participants, segments, handoffs = [], now, duration, title, className, style, ...rest }: AgentTimingProps) {
  const uid = useId().replace(/:/g, '');
  const plotRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const itemEls = useRef(new Map<string, HTMLLIElement>());

  useLayoutEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const live = typeof now === 'number' && Number.isFinite(now);
  const t = live ? (now as number) : Infinity;

  const parts = useMemo(() => {
    let agent = 0;
    return participants.map((p, row): Part => {
      const person = p.kind === 'person';
      const c = p.color ?? (person ? 'var(--atg-person)' : PALETTE[agent % PALETTE.length]);
      const pattern = person ? PERSON : PATTERNS[agent % PATTERNS.length];
      if (!person) agent++;
      return { ...p, c, pattern, row };
    });
  }, [participants]);
  const byId = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);

  const runEnd = useMemo(() => {
    let e = 0;
    for (const s of segments) e = Math.max(e, s.end ?? s.start);
    for (const h of handoffs) e = Math.max(e, h.at);
    return e;
  }, [segments, handoffs]);
  const span0 = duration ?? Math.max(runEnd, live ? t : 0) * 1.05 + 1;
  const k = width > 0 && span0 > 0 ? width / span0 : 0;

  /* ---------- what exists at now ---------- */
  const segs = useMemo(() => {
    const out: Seg[] = [];
    for (const s of segments) {
      const part = byId.get(s.who);
      if (!part || !(s.start <= t)) continue;
      const end = s.end === undefined ? t : Math.min(s.end, t);
      const running = s.end === undefined || s.end > t;
      out.push({ ...s, key: s.id ?? `${s.who}-${s.start}`, part, x0: s.start * k, x1: Math.max(s.start, end) * k, running, base: part.row * ROW + BASE, level: part.row * ROW + BASE - LIFT[s.state] });
    }
    return out.sort((a, b) => a.start - b.start);
  }, [segments, byId, t, k]);
  const hands = useMemo(() => handoffs.flatMap((h): Hand[] => {
    const a = byId.get(h.from); const b = byId.get(h.to);
    return a && b && h.at <= t ? [{ ...h, key: h.id ?? `${h.from}-${h.to}-${h.at}`, a, b }] : [];
  }), [handoffs, byId, t]);

  const rowSegs = useMemo(() => {
    const m = new Map<string, Seg[]>();
    for (const s of segs) m.set(s.who, [...(m.get(s.who) ?? []), s]);
    return m;
  }, [segs]);

  /* ---------- keyboard order: one row at a time ---------- */
  const items = useMemo(() => {
    const m = new Map<string, Item>();
    for (const s of segs) m.set(s.key, { kind: 'seg', s });
    for (const h of hands) m.set(h.key, { kind: 'hand', h });
    return m;
  }, [segs, hands]);
  const rows = useMemo(() => parts.map((p) => [
    ...segs.filter((s) => s.who === p.id).map((s) => ({ key: s.key, at: s.start })),
    ...hands.filter((h) => h.from === p.id).map((h) => ({ key: h.key, at: h.at })),
  ].sort((a, b) => a.at - b.at)), [parts, segs, hands]);
  const rowOf = (key: string) => rows.findIndex((r) => r.some((i) => i.key === key));
  const atOf = (key: string) => { const it = items.get(key); return it ? (it.kind === 'seg' ? it.s.start : it.h.at) : 0; };
  const firstKey = useMemo(() => [...items.values()].map((i) => (i.kind === 'seg' ? { key: i.s.key, at: i.s.start } : { key: i.h.key, at: i.h.at })).sort((a, b) => a.at - b.at)[0]?.key, [items]);
  const tabKey = cursor && items.has(cursor) ? cursor : firstKey;

  const move = useCallback((key: string) => {
    setCursor(key);
    setFocus(key);
    itemEls.current.get(key)?.focus();
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const cur = focus ?? tabKey;
    if (!cur) return;
    if (e.key === 'Escape') { setFocus(null); setHover(null); return; }
    const r = rowOf(cur);
    if (r < 0) return;
    const row = rows[r];
    const i = row.findIndex((x) => x.key === cur);
    let next: string | undefined;
    if (e.key === 'ArrowRight') next = row[i + 1]?.key;
    else if (e.key === 'ArrowLeft') next = row[i - 1]?.key;
    else if (e.key === 'Home') next = row[0]?.key;
    else if (e.key === 'End') next = row[row.length - 1]?.key;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const dir = e.key === 'ArrowUp' ? -1 : 1;
      const at = atOf(cur);
      for (let j = r + dir; j >= 0 && j < rows.length && !next; j += dir) {
        let best: { key: string; d: number } | undefined;
        for (const x of rows[j]) { const d = Math.abs(x.at - at); if (!best || d < best.d) best = { key: x.key, d }; }
        next = best?.key;
      }
    } else return;
    e.preventDefault();
    if (next) move(next);
  };

  const active = hover ?? focus;
  const activeItem = active ? items.get(active) : undefined;
  const anchor = useRef<HTMLElement | null>(null);
  anchor.current = active ? itemEls.current.get(active) ?? null : null;

  /* ---------- header ---------- */
  const tools = segs.filter((s) => s.state === 'tool' && s.running).length;
  const waiting = segs.some((s) => s.state === 'waiting' && s.running);
  const timeText = live ? fmt(t, true) : fmt(runEnd);

  /* ---------- names column ---------- */
  const statusOf = (p: Part): { text: string; tone: 'idle' | 'text' | 'tool' | 'wait'; working: boolean } => {
    if (p.kind === 'person') return waiting ? { text: 'Your turn', tone: 'wait', working: false } : { text: '', tone: 'text', working: false };
    const mine = rowSegs.get(p.id) ?? [];
    if (!live) {
      const busy = mine.filter((s) => s.state !== 'waiting').reduce((n, s) => n + ((s.end ?? s.start) - s.start), 0);
      return busy > 0 ? { text: `${span(busy)} busy`, tone: 'idle', working: false } : { text: 'Idle', tone: 'idle', working: false };
    }
    const run = mine.find((s) => s.running);
    if (!run) return { text: 'Idle', tone: 'idle', working: false };
    if (run.state === 'waiting') return { text: 'Waiting', tone: 'wait', working: false };
    return { text: run.label ?? (run.state === 'tool' ? 'Tool call' : 'Thinking'), tone: run.state === 'tool' ? 'tool' : 'text', working: true };
  };

  /* ---------- axis ---------- */
  const step = NICE.find((n) => n * k >= TICK_EVERY) ?? NICE[NICE.length - 1];
  const ticks: number[] = [];
  if (k > 0) for (let s = 0; s <= span0 + 1e-6; s += step) ticks.push(s);
  const nowX = live ? Math.min(t * k, width) : 0;
  const pillW = 12 + fmt(t, true).length * 6.1;
  const pillL = Math.max(0, Math.min(width - pillW, nowX - pillW / 2));
  const tickW = (s: number) => fmt(s).length * 6.1;
  const tickL = (s: number, i: number) => (i === 0 ? 0 : Math.min(width - tickW(s), s * k - tickW(s) / 2));

  /* ---------- paths ---------- */
  const segPaths = (s: Seg) => {
    const list = rowSegs.get(s.who) ?? [];
    const i = list.indexOf(s);
    const prev = list[i - 1];
    const next = list[i + 1];
    const joinedPrev = prev && prev.end !== undefined && Math.abs(prev.end - s.start) < 1e-6;
    const joinedNext = !s.running && next && s.end !== undefined && Math.abs(next.start - s.end) < 1e-6;
    const from = joinedPrev ? prev.level : s.base;
    const cur = from + (s.level - from) * ease(clamp01((Math.min(t, s.end ?? t) - s.start) / GLIDE));
    const { x0, x1, base } = s;
    const up = Math.sign(cur - from) || -1;
    const r1 = Math.min(R, Math.abs(cur - from) / 2);
    let line = `M ${x0 - R} ${from} Q ${x0} ${from} ${x0} ${from + up * r1} L ${x0} ${cur - up * r1} Q ${x0} ${cur} ${x0 + r1} ${cur}`;
    const rTop = Math.min(R, Math.abs(base - cur) / 2);
    let area = `M ${x0} ${base} L ${x0} ${cur + rTop} Q ${x0} ${cur} ${x0 + rTop} ${cur}`;
    if (s.running) {
      line += ` L ${x1} ${cur}`;
      area += ` L ${x1} ${cur} L ${x1} ${base} Z`;
    } else if (joinedNext) {
      line += ` L ${x1 - R} ${cur}`;
      area += ` L ${x1} ${cur} L ${x1} ${base} Z`;
    } else {
      const down = base - (base - cur) * (1 - ease(clamp01((t - (s.end as number)) / GLIDE)));
      const r2 = Math.min(R, Math.abs(down - cur) / 2);
      line += ` L ${x1 - r2} ${cur} Q ${x1} ${cur} ${x1} ${cur + r2} L ${x1} ${down - r2} Q ${x1} ${down} ${x1 + r2} ${down}`;
      area += ` L ${x1 - rTop} ${cur} Q ${x1} ${cur} ${x1} ${cur + rTop} L ${x1} ${base} Z`;
    }
    return { line, area, cur };
  };

  const label = (s: Seg) => s.label ?? STATE_TAG[s.state];
  const ariaSeg = (s: Seg) => `${s.part.name}, ${STATE_NAME[s.state]}, ${label(s)}, from ${fmt(s.start, true)}${s.running ? ', still running' : ` for ${span((s.end as number) - s.start)}`}`;
  const ariaHand = (h: Hand) => `${h.a.name} handed ${h.label ? `“${h.label}” ` : ''}to ${h.b.name} at ${fmt(h.at, true)}`;
  const gradId = (p: Part) => `${uid}-g${p.row}`;

  return (
    <section
      {...rest}
      aria-label={title || 'Agent timing'}
      className={cn('aui-agent-timing relative w-full rounded-[10px] pt-[14px] pr-[18px] pb-[10px] pl-4 text-[13px] leading-5', className)}
      style={{ ...style }}
    >
      <Popover open={!!activeItem && !!anchor.current}>
        <PopoverAnchor virtualRef={anchor as React.RefObject<HTMLElement>} />

        <header className="flex h-5 items-center gap-2">
          <span className="atg-title min-w-0 flex-1 truncate text-[13px] leading-5 font-medium" title={title}>{title}</span>
          <span className="flex shrink-0 items-center gap-3 text-xs leading-4 tabular-nums" aria-live="polite">
            {waiting && <span className="atg-wait-pill rounded-[6px] px-[7px] text-[11.5px] leading-[18px] font-medium">Waiting on you</span>}
            {tools > 0 && <span className="atg-muted"><b className="atg-ink font-medium">{tools}</b> tool call{tools === 1 ? '' : 's'}</span>}
            <span className="atg-ink min-w-8 text-right font-medium">{timeText}</span>
          </span>
        </header>

        <div className="atg-grid mt-2 grid grid-cols-[var(--atg-gutter)_minmax(0,1fr)]">
          <ul className="atg-names m-0 grid list-none p-0 pr-4" aria-label="Participants">
            {parts.map((p) => {
              const st = statusOf(p);
              return (
                <li key={p.id} className="grid h-16 grid-cols-[16px_minmax(0,1fr)] grid-rows-[18px_16px] gap-x-2 pt-[15px]">
                  <Mark p={p} working={live && st.working} />
                  <span className="atg-ink truncate text-[12.5px] leading-[18px] font-medium">{p.name}</span>
                  <span className={cn('atg-status col-start-2 truncate text-[11.5px] leading-4', `atg-status--${st.tone}`)} style={{ '--atg-c': p.c } as CSSProperties}>{st.text}</span>
                </li>
              );
            })}
          </ul>

          <div ref={plotRef} className="atg-plot relative" style={{ height: parts.length * ROW }} data-active={active ? '' : undefined}>
            {ticks.slice(1).map((s) => (
              <span key={s} className="atg-gridline pointer-events-none absolute top-0 w-px" style={{ left: s * k - 0.5, height: parts.length * ROW + 4 }} />
            ))}
            {parts.map((p) => (
              <span key={p.id} className="atg-base pointer-events-none absolute inset-x-0 h-px" style={{ top: p.row * ROW + BASE - 0.5 }} />
            ))}

            {width > 0 && (
              <svg className="atg-svg pointer-events-none absolute inset-0 overflow-visible" width={width} height={parts.length * ROW} aria-hidden="true">
                <defs>
                  {parts.map((p) => (
                    <linearGradient key={p.id} id={gradId(p)} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor={p.c} stopOpacity="0.2" />
                      <stop offset="1" stopColor={p.c} stopOpacity="0.03" />
                    </linearGradient>
                  ))}
                  <linearGradient id={`${uid}-gw`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="var(--atg-amber)" stopOpacity="0.2" />
                    <stop offset="1" stopColor="var(--atg-amber)" stopOpacity="0.03" />
                  </linearGradient>
                </defs>
                {segs.map((s) => {
                  const { line, area, cur } = segPaths(s);
                  const c = s.state === 'waiting' ? 'var(--atg-amber)' : s.part.c;
                  return (
                    <g key={s.key} className="atg-seg" data-state={s.state} data-on={active === s.key ? '' : undefined} style={{ '--atg-c': c } as CSSProperties}>
                      <path className="atg-area" d={area} fill={`url(#${s.state === 'waiting' ? `${uid}-gw` : gradId(s.part)})`} />
                      <path className="atg-line" d={line} />
                      {s.running && live && (
                        <>
                          <circle className="atg-pulse" cx={s.x1} cy={cur} r={3} />
                          <circle className="atg-dot" cx={s.x1} cy={cur} r={3} />
                        </>
                      )}
                    </g>
                  );
                })}
              </svg>
            )}

            <ul
              className="atg-steps absolute inset-0 m-0 list-none p-0"
              aria-label={`${title ? `${title} – ` : ''}steps and hand-offs`}
              onKeyDown={onKeyDown}
            >
              {segs.map((s) => {
                const w = s.x1 - s.x0;
                const c = s.state === 'waiting' ? 'var(--atg-amber)' : s.part.c;
                return (
                  <li
                    key={s.key}
                    ref={(el) => { if (el) itemEls.current.set(s.key, el); else itemEls.current.delete(s.key); }}
                    tabIndex={tabKey === s.key ? 0 : -1}
                    className="atg-step absolute rounded-t-[4px] outline-none"
                    data-state={s.state}
                    data-on={active === s.key ? '' : undefined}
                    aria-label={ariaSeg(s)}
                    style={{ '--atg-c': c, left: s.x0, width: w, top: s.level - 3, height: s.base - s.level + 3 } as CSSProperties}
                    onMouseEnter={() => setHover(s.key)}
                    onMouseLeave={() => setHover((h) => (h === s.key ? null : h))}
                    onFocus={() => { setFocus(s.key); setCursor(s.key); }}
                    onBlur={() => setFocus((f) => (f === s.key ? null : f))}
                    onClick={() => { setCursor(s.key); setFocus(s.key); }}
                  >
                    {w >= LABEL_MIN && (
                      <span className="atg-step-label absolute top-[6px] left-[7px] truncate text-[11px] leading-[15px]" style={{ width: w - 13 }} dir="auto" aria-hidden="true">{label(s)}</span>
                    )}
                  </li>
                );
              })}
              {hands.map((h) => {
                const ya = h.a.row * ROW + BASE;
                const yb = h.b.row * ROW + BASE;
                const top = Math.min(ya, yb) - 4;
                const hgt = Math.abs(yb - ya) + 8;
                const y0 = ya - top; const y1 = yb - top;
                const p = live ? clamp01((t - h.at) / DRAW) : 1;
                return (
                  <li
                    key={h.key}
                    ref={(el) => { if (el) itemEls.current.set(h.key, el); else itemEls.current.delete(h.key); }}
                    tabIndex={tabKey === h.key ? 0 : -1}
                    className="atg-hand absolute rounded-[4px] outline-none"
                    data-on={active === h.key ? '' : undefined}
                    aria-label={ariaHand(h)}
                    style={{ '--atg-c': h.a.c, left: h.at * k - 5, top, width: 10, height: hgt } as CSSProperties}
                    onMouseEnter={() => setHover(h.key)}
                    onMouseLeave={() => setHover((x) => (x === h.key ? null : x))}
                    onFocus={() => { setFocus(h.key); setCursor(h.key); }}
                    onBlur={() => setFocus((f) => (f === h.key ? null : f))}
                  >
                    <svg className="absolute inset-0 overflow-visible" width={10} height={hgt} aria-hidden="true">
                      <path className="atg-wire" d={`M 5 ${y0} L 5 ${y0 + (y1 - y0) * p}`} />
                      {p >= 1 && <circle className="atg-hand-dot" cx={5} cy={y1} r={2.5} />}
                    </svg>
                  </li>
                );
              })}
            </ul>

            {live && width > 0 && (
              <span className="atg-now pointer-events-none absolute top-0 w-px" style={{ left: nowX - 0.5, height: parts.length * ROW + 6 }} />
            )}
          </div>

          <div aria-hidden="true" />
          <div className="atg-axis relative h-[26px]" aria-hidden="true">
            {ticks.map((s, i) => {
              const l = tickL(s, i);
              const hidden = live && l < pillL + pillW - 4 && l + tickW(s) > pillL + 4;
              return (
                <span key={s} className="atg-tick absolute top-[6px] text-[11px] leading-4 whitespace-nowrap tabular-nums" style={{ left: l, opacity: hidden ? 0 : 1 }}>{fmt(s)}</span>
              );
            })}
            {live && width > 0 && (
              <span className="atg-now-pill absolute top-[5px] rounded-[5px] px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap tabular-nums" style={{ left: pillL }}>{fmt(t, true)}</span>
            )}
          </div>
        </div>

        <PopoverPrimitive.Content
          role="tooltip"
          side="bottom"
          align="center"
          sideOffset={8}
          collisionPadding={8}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={() => { setFocus(null); setHover(null); }}
          className="atg-tip pointer-events-none z-50 grid min-w-[170px] max-w-[260px] gap-0.5 rounded-[10px] pt-[9px] pr-3 pb-[10px] pl-3 text-[13px] leading-5 outline-none"
        >
          {activeItem?.kind === 'seg' && (() => {
            const s = activeItem.s;
            return (
              <>
                <span className="flex items-center gap-2" style={{ '--atg-c': s.state === 'waiting' ? 'var(--atg-amber)' : s.part.c } as CSSProperties}>
                  <Mark p={s.part} working={false} />
                  <span className="atg-ink min-w-0 flex-1 truncate text-[12.5px] leading-[17px] font-medium">{s.part.name}</span>
                  <span className="atg-tip-state shrink-0 rounded-[4px] px-1.5 text-[11px] leading-[18px] font-medium">{STATE_TAG[s.state]}</span>
                </span>
                <span className="atg-text text-xs leading-4">{label(s)}</span>
                <span className="atg-muted text-[11.5px] leading-[15px] tabular-nums">
                  {fmt(s.start, true)} – {s.running ? 'now' : fmt(s.end as number, true)} · {span((s.running ? t : (s.end as number)) - s.start)}
                </span>
              </>
            );
          })()}
          {activeItem?.kind === 'hand' && (() => {
            const h = activeItem.h;
            return (
              <>
                <span className="flex items-center gap-2" style={{ '--atg-c': h.a.c } as CSSProperties}>
                  <Mark p={h.a} working={false} />
                  <span className="atg-ink min-w-0 flex-1 truncate text-[12.5px] leading-[17px] font-medium">{h.a.name} → {h.b.name}</span>
                  <span className="atg-tip-state shrink-0 rounded-[4px] px-1.5 text-[11px] leading-[18px] font-medium">Hand-off</span>
                </span>
                {h.label && <span className="atg-text text-xs leading-4">{h.label}</span>}
                <span className="atg-muted text-[11.5px] leading-[15px] tabular-nums">at {fmt(h.at, true)}</span>
              </>
            );
          })()}
        </PopoverPrimitive.Content>
      </Popover>
    </section>
  );
}
