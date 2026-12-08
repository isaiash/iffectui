import {
  useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode,
} from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from '../../../lib/utils';
import { Popover, PopoverAnchor } from '../../../components/ui/popover';
import './agent-sequence.css';

export type SeqParticipant = {
  id: string;
  name: string;
  /** person – full pixel mark in ink; agent – its own pixel mark, twinkling while it works; tool – its logo. */
  kind?: 'person' | 'agent' | 'tool';
  /** Replaces the pixel mark (tools usually pass their logo). */
  logo?: ReactNode;
  /** Any CSS colour. Agents default to the palette in order, starting with blue. */
  color?: string;
  model?: string;
  description?: string;
};

export type SeqMessage = {
  id: string;
  from: string;
  to: string;
  label: string;
  kind?: 'call' | 'reply';
  /** The call this reply answers – it ends the receiver's busy bar. */
  replyTo?: string;
  status?: 'failed' | 'waiting';
  /** ms since the run started. */
  at?: number;
  /** Neighbouring messages with the same frame share one box tagged with it ("par", "retry", "loop ×3"). */
  frame?: string;
  /** Shown in the message's card. */
  detail?: string;
};

export type AgentSequenceProps = Omit<HTMLAttributes<HTMLElement>, 'title' | 'onSelect'> & {
  participants: SeqParticipant[];
  messages: SeqMessage[];
  title?: string;
  /** false once the run is over – open bars stop shimmering and marks stop twinkling. */
  running?: boolean;
  /** The time gutter. Leave out to show it while empty and whenever a message has a time. */
  times?: boolean;
  onSelect?: (message: SeqMessage | null) => void;
  formatTime?: (ms: number) => string;
};

/* ---------- geometry (px) ---------- */
const GUTTER = 40;
const ROW = 36;
const SELF_ROW = 44;
const FRAME_BEFORE = 22;
const FRAME_AFTER = 8;
const LINE_Y = 25; // where a row's arrow (and the receiver's bar) sits
const MIN_COL = 100;

const PALETTE = ['var(--sq-blue)', 'var(--sq-purple)', 'var(--sq-cyan)', 'var(--sq-green)', 'var(--sq-orange)', 'var(--sq-pink)'];
/** Idle pixel marks, one per agent in order (1 = lit). */
const PATTERNS = ['000111101', '111010101', '101101010', '010111010', '101010101', '110011101'];

const defaultTime = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};
const fmtSpan = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
};
const validAt = (m: SeqMessage) => typeof m.at === 'number' && Number.isFinite(m.at);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const colX = (i: number, n: number, dx = 0) => `calc(var(--sq-g) + (100% - var(--sq-g)) * ${(i + 0.5) / n}${dx ? ` + ${dx}px` : ''})`;
const colL = (i: number, n: number) => `calc(var(--sq-g) + (100% - var(--sq-g)) * ${i / n})`;
const spanW = (cols: number, n: number, dx = 0) => `calc((100% - var(--sq-g)) * ${cols / n}${dx ? ` + ${dx}px` : ''})`;
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(0.32, 0.72, 0.24, 1)';

/* ---------- marks ---------- */
function PixelMark({ pattern, working }: { pattern: string; working: boolean }) {
  return (
    <span className="aui-sq__mark grid size-4 shrink-0 grid-cols-[3px_3px_3px] content-center justify-center gap-[1.5px]" data-working={working ? '' : undefined} aria-hidden="true">
      {Array.from(pattern).map((p, i) => (
        <i key={i} data-off={p === '0' ? '' : undefined} style={{ animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 120}ms` }} />
      ))}
    </span>
  );
}

type Meta = SeqParticipant & { index: number; c: string; pattern: string };

function Who({ p, working }: { p: Meta; working: boolean }) {
  return p.logo ? (
    <span className="aui-sq__logo grid size-4 shrink-0 place-items-center" aria-hidden="true">{p.logo}</span>
  ) : (
    <span style={{ '--c': p.c } as CSSProperties} className="contents"><PixelMark pattern={p.pattern} working={working} /></span>
  );
}

function CloseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

type Row = { m: SeqMessage; i: number; top: number; h: number; from: number; to: number; self: boolean };

export function AgentSequence({
  participants, messages, title, running = true, times, onSelect, formatTime = defaultTime, className, style, ...rest
}: AgentSequenceProps) {
  const uid = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLElement>(null);
  const [boundary, setBoundary] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setBoundary(rootRef.current), []);

  /* ---------- participants ---------- */
  const people = useMemo<Meta[]>(() => {
    let agent = 0;
    return participants.map((p, index) => {
      const kind = p.kind ?? 'agent';
      if (kind === 'agent') agent += 1;
      const c = p.color ?? (kind === 'person' ? 'var(--sq-ink)' : kind === 'tool' ? 'var(--sq-tool)' : PALETTE[(agent - 1) % PALETTE.length]);
      const pattern = kind === 'person' ? '111111111' : PATTERNS[(agent - 1 + PATTERNS.length) % PATTERNS.length];
      return { ...p, kind, index, c, pattern };
    });
  }, [participants]);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const n = Math.max(1, people.length);

  /* ---------- rows, frames, bars ---------- */
  const layout = useMemo(() => {
    const list = messages.filter((m) => byId.has(m.from) && byId.has(m.to));
    const rows: Row[] = [];
    let y = 0;
    list.forEach((m, i) => {
      const prev = list[i - 1];
      const next = list[i + 1];
      if (m.frame && prev?.frame !== m.frame) y += FRAME_BEFORE;
      const self = m.from === m.to;
      const h = self ? SELF_ROW : ROW;
      rows.push({ m, i, top: y, h, from: byId.get(m.from)!.index, to: byId.get(m.to)!.index, self });
      y += h;
      if (m.frame && next?.frame !== m.frame) y += FRAME_AFTER;
    });
    const frames: { key: string; label: string; top: number; bottom: number; min: number; max: number }[] = [];
    rows.forEach((r, k) => {
      if (!r.m.frame) return;
      const lo = Math.min(r.from, r.to);
      const hi = Math.max(r.from, r.to);
      const last = frames[frames.length - 1];
      if (last && rows[k - 1]?.m.frame === r.m.frame) {
        last.bottom = r.top + r.h + 2; last.min = Math.min(last.min, lo); last.max = Math.max(last.max, hi);
      } else frames.push({ key: r.m.id, label: r.m.frame, top: r.top - 18, bottom: r.top + r.h + 2, min: lo, max: hi });
    });
    const lastTop = rows.length ? rows[rows.length - 1].top : 0;
    const replyOf = new Map<string, Row>();
    rows.forEach((r) => { if (r.m.replyTo) replyOf.set(r.m.replyTo, r); });
    const bars = rows.filter((r) => !r.self && (r.m.kind ?? 'call') === 'call').map((r) => {
      const reply = replyOf.get(r.m.id);
      const top = r.top + LINE_Y;
      const end = reply ? reply.top + LINE_Y : Math.max(top + 24, lastTop + 48);
      return { key: r.m.id, col: r.to, top, h: Math.max(24, end - top), open: !reply, who: r.m.to };
    });
    const lastRow = rows[rows.length - 1];
    const bodyH = Math.max(lastRow ? lastRow.top + lastRow.h : 48, 48) + 20;
    return { rows, frames, bars, replyOf, bodyH };
  }, [messages, byId]);
  const { rows, frames, bars, replyOf, bodyH } = layout;

  const busy = new Set(bars.filter((b) => b.open).map((b) => b.who));
  const failures = rows.filter((r) => r.m.status === 'failed').length;
  const lastAt = [...rows].reverse().find((r) => validAt(r.m))?.m.at;
  const showTimes = times ?? (rows.length === 0 || rows.some((r) => validAt(r.m)));
  const callOf = useMemo(() => new Map(rows.map((r) => [r.m.id, r])), [rows]);

  /* ---------- draw-in for new ids ---------- */
  const seen = useRef(new Set<string>());
  const rowEls = useRef(new Map<string, HTMLLIElement>());
  const [say, setSay] = useState('');
  useLayoutEffect(() => {
    const fresh = rows.filter((r) => !seen.current.has(r.m.id));
    fresh.forEach((r) => seen.current.add(r.m.id));
    if (!fresh.length) return;
    const last = fresh[fresh.length - 1];
    setSay(rowName(last, false));
    if (reduced()) return;
    fresh.forEach((r) => {
      const li = rowEls.current.get(r.m.id);
      if (!li) return;
      const ltr = r.to >= r.from;
      const arrow = li.querySelector<HTMLElement>('.aui-sq__arrow');
      arrow?.animate(
        [{ clipPath: ltr ? 'inset(-6px 100% -6px 0px)' : 'inset(-6px 0px -6px 100%)' }, { clipPath: 'inset(-6px 0px)' }],
        { duration: 460, easing: EASE, fill: 'backwards' },
      );
      const loop = li.querySelector<SVGPathElement>('.aui-sq__loop path');
      loop?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 460, easing: EASE, fill: 'backwards' });
      const tip = li.querySelector<HTMLElement>('.aui-sq__tip');
      tip?.animate(
        [
          { left: ltr ? '0%' : '100%', opacity: 0 },
          { opacity: 1, offset: 0.25 },
          { left: ltr ? '100%' : '0%', opacity: 1, offset: 0.85 },
          { left: ltr ? '100%' : '0%', opacity: 0 },
        ],
        { duration: 580, easing: EASE },
      );
      li.querySelector<HTMLElement>('.aui-sq__ripple')?.animate(
        [{ transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0.7 }, { transform: 'translate(-50%, -50%) scale(2.6)', opacity: 0 }],
        { duration: 620, delay: 400, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'both' },
      );
      li.querySelector<HTMLElement>('.aui-sq__label')?.animate(
        [{ transform: 'translateY(4px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 320, delay: 460, easing: EASE, fill: 'backwards' },
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  /* ---------- selection, cards, keyboard ---------- */
  const [open, setOpen] = useState<{ type: 'msg' | 'part'; id: string } | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const chipEls = useRef(new Map<string, HTMLButtonElement>());
  const openMsg = open?.type === 'msg' ? callOf.get(open.id) : undefined;
  const openPart = open?.type === 'part' ? byId.get(open.id) : undefined;

  useEffect(() => {
    if (open?.type === 'msg' && !callOf.has(open.id)) { setOpen(null); onSelect?.(null); }
    if (active && !callOf.has(active)) setActive(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callOf]);

  const toggleMsg = (r: Row) => {
    if (open?.type === 'msg' && open.id === r.m.id) { setOpen(null); onSelect?.(null); return; }
    const li = rowEls.current.get(r.m.id);
    anchor.current = li?.querySelector<HTMLElement>('.aui-sq__tag') ?? li ?? null;
    opener.current = li ?? null;
    setActive(r.m.id);
    setOpen({ type: 'msg', id: r.m.id });
    onSelect?.(r.m);
  };
  const togglePart = (p: Meta) => {
    if (open?.type === 'part' && open.id === p.id) { setOpen(null); return; }
    if (open?.type === 'msg') onSelect?.(null);
    anchor.current = chipEls.current.get(p.id) ?? null;
    opener.current = anchor.current;
    setOpen({ type: 'part', id: p.id });
  };
  const close = (refocus: boolean) => {
    if (open?.type === 'msg') onSelect?.(null);
    setOpen(null);
    if (refocus) opener.current?.focus();
  };

  const focusRow = (id: string) => { setActive(id); rowEls.current.get(id)?.focus(); };
  const onRowKey = (e: KeyboardEvent<HTMLLIElement>, r: Row, k: number) => {
    const go = (to: number) => { e.preventDefault(); const t = rows[Math.max(0, Math.min(rows.length - 1, to))]; if (t) focusRow(t.m.id); };
    if (e.key === 'ArrowDown') go(k + 1);
    else if (e.key === 'ArrowUp') go(k - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(rows.length - 1);
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleMsg(r); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); close(true); }
  };
  const tabStop = active && callOf.has(active) ? active : rows[0]?.m.id;

  /* related rows stay lit while a message card is open */
  const lit = new Set<string>();
  if (openMsg) {
    lit.add(openMsg.m.id);
    const reply = replyOf.get(openMsg.m.id);
    if (reply) lit.add(reply.m.id);
    if (openMsg.m.replyTo) lit.add(openMsg.m.replyTo);
  }

  /* lifelines broken around busy bars */
  const lifelines = people.map((p) => {
    const cuts = bars.filter((b) => b.col === p.index).map((b) => [b.top, b.top + b.h] as const).sort((a, b) => a[0] - b[0]);
    const segs: [number, number][] = [];
    let y = -8;
    cuts.forEach(([a, b]) => { if (a > y) segs.push([y, a]); y = Math.max(y, b); });
    if (bodyH > y) segs.push([y, bodyH]);
    return segs;
  });

  function rowName(r: Row, withTime = true) {
    const f = byId.get(r.m.from)!.name;
    const t = byId.get(r.m.to)!.name;
    const status = r.m.status ? `, ${r.m.status}` : '';
    const time = withTime && validAt(r.m) ? `, ${formatTime(r.m.at!)}` : '';
    return `${r.self ? f : `${f} to ${t}`}: ${r.m.label}${status}${time}`;
  }

  const colorOf = (r: Row) => (r.m.status === 'failed' ? 'var(--sq-red)' : r.m.status === 'waiting' ? 'var(--sq-amber)' : byId.get(r.m.from)!.c);

  return (
    <section
      {...rest}
      ref={rootRef}
      aria-label={title || 'Agent sequence'}
      data-running={running ? '' : undefined}
      className={cn('aui-agent-sequence relative w-full max-w-[760px] text-[13px] leading-5', className)}
      style={{ '--sq-g': `${showTimes ? GUTTER : 0}px`, ...style } as CSSProperties}
    >
      <Popover open={!!open} onOpenChange={(o) => { if (!o) close(false); }}>
        <PopoverAnchor virtualRef={anchor as React.RefObject<HTMLElement>} />

        <div className="flex items-center gap-2">
          <p className="aui-sq__title m-0 min-w-0 flex-1 truncate text-[13px] leading-5 font-medium" title={title}>{title}</p>
          <p className="aui-sq__mute m-0 flex shrink-0 flex-wrap justify-end gap-x-2.5 gap-y-1 text-xs leading-4 whitespace-nowrap tabular-nums">
            {busy.size > 0 ? <span className="aui-sq__run">{busy.size} working</span> : failures > 0 ? <span className="aui-sq__fail">{plural(failures, 'failure')}</span> : null}
            <span>{plural(rows.length, 'message')}</span>
            {rows.length > 0 && lastAt !== undefined && <span>{formatTime(lastAt)}</span>}
          </p>
        </div>

        <div className="aui-sq__scroll mt-4 overflow-x-auto overflow-y-hidden pt-0.5">
          <div className="relative" style={{ minWidth: `calc(var(--sq-g) + ${n * MIN_COL}px)` }}>
            {/* participants */}
            <div className="relative h-7">
              {people.map((p) => {
                const isOpen = open?.type === 'part' && open.id === p.id;
                return (
                  <button
                    key={p.id}
                    ref={(el) => { if (el) chipEls.current.set(p.id, el); else chipEls.current.delete(p.id); }}
                    type="button"
                    className="aui-sq__chip absolute top-0 flex h-7 max-w-[112px] -translate-x-1/2 items-center gap-1.5 rounded-[7px] pr-[9px] pl-1.5"
                    style={{ left: colX(p.index, n), '--c': p.c } as CSSProperties}
                    data-kind={p.kind}
                    title={p.name}
                    aria-haspopup="dialog"
                    aria-expanded={isOpen}
                    onClick={() => togglePart(p)}
                  >
                    <Who p={p} working={running && p.kind === 'agent' && busy.has(p.id)} />
                    <span className="aui-sq__name truncate text-xs leading-4 font-medium">{p.name}</span>
                  </button>
                );
              })}
            </div>

            {/* diagram */}
            <div className="relative mt-2" style={{ height: bodyH }}>
              {frames.map((f) => (
                <span
                  key={f.key}
                  className="aui-sq__frame absolute rounded-[8px]"
                  style={{ top: f.top, height: f.bottom - f.top, left: colX(f.min, n, -22), width: spanW(f.max - f.min, n, 44) }}
                >
                  <b className="aui-sq__frame-tag absolute top-1 left-1.5 rounded-[4px] px-[5px] text-[10px] leading-[14px] font-medium tracking-[0.5px] uppercase">{f.label}</b>
                </span>
              ))}
              {lifelines.map((segs, i) => segs.map(([a, b]) => (
                <i key={`${i}-${a}`} className="aui-sq__life absolute w-px" style={{ left: colX(i, n, -0.5), top: a, height: b - a }} />
              )))}
              {bars.map((b) => (
                <span
                  key={b.key}
                  className="aui-sq__busy absolute w-1.5 rounded-[3px]"
                  data-open={b.open && running ? '' : undefined}
                  style={{ left: colX(b.col, n, -3), top: b.top, height: b.h, '--c': people[b.col].c } as CSSProperties}
                />
              ))}

              {rows.length === 0 && (
                <p className="aui-sq__empty aui-sq__mute absolute top-4 right-0 m-0 text-center text-xs leading-5" style={{ left: 'var(--sq-g)' }}>No messages yet</p>
              )}

              <ol className="absolute inset-0 m-0 list-none p-0" aria-label="Messages">
                {rows.map((r, k) => {
                  const lo = Math.min(r.from, r.to);
                  const hi = Math.max(r.from, r.to);
                  const ltr = r.to >= r.from;
                  const reply = r.m.kind === 'reply';
                  const failed = r.m.status === 'failed';
                  const isOpen = open?.type === 'msg' && open.id === r.m.id;
                  return (
                    <li
                      key={r.m.id}
                      ref={(el) => { if (el) rowEls.current.set(r.m.id, el); else rowEls.current.delete(r.m.id); }}
                      className="aui-sq__msg absolute left-0 w-full rounded-[6px]"
                      style={{ top: r.top, height: r.h, '--c': colorOf(r) } as CSSProperties}
                      data-state={r.m.status}
                      data-reply={reply ? '' : undefined}
                      data-dim={openMsg && !lit.has(r.m.id) ? '' : undefined}
                      tabIndex={tabStop === r.m.id ? 0 : -1}
                      aria-haspopup="dialog"
                      aria-expanded={isOpen}
                      aria-label={rowName(r)}
                      onFocus={() => setActive(r.m.id)}
                      onKeyDown={(e) => onRowKey(e, r, k)}
                      onClick={() => toggleMsg(r)}
                    >
                      {showTimes && validAt(r.m) && (
                        <span className="aui-sq__time absolute left-0 w-[30px] text-[11px] leading-4 tabular-nums" style={{ top: r.self ? 10 : 17 }}>{formatTime(r.m.at!)}</span>
                      )}
                      {r.self ? (
                        <>
                          <svg className="aui-sq__loop absolute" width="18" height="26" viewBox="0 0 18 26" fill="none" style={{ left: colX(r.from, n, 4), top: 5 }} aria-hidden="true">
                            <defs>
                              <linearGradient id={`${uid}-loop-${r.m.id}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0" stopColor="var(--c)" stopOpacity="0.15" />
                                <stop offset="1" stopColor="var(--c)" stopOpacity="0.85" />
                              </linearGradient>
                            </defs>
                            <path d="M0 1H10a6 6 0 0 1 6 6V19a6 6 0 0 1-6 6H1" stroke={`url(#${uid}-loop-${r.m.id})`} strokeWidth="1" pathLength={1} strokeDasharray={r.m.kind === 'reply' ? undefined : 1} />
                          </svg>
                          <span className="aui-sq__label absolute top-[9px] max-w-[calc(100%-40px)]" style={{ left: colX(r.from, n, 30) }} title={r.m.label}>
                            <span className="aui-sq__tag block truncate rounded-[5px] px-1.5 text-xs leading-[18px]">{r.m.label}</span>
                          </span>
                          <span className="aui-sq__ripple absolute size-3.5 rounded-full" style={{ left: colX(r.from, n, 5), top: 30 }} />
                        </>
                      ) : (
                        <>
                          <span className="aui-sq__label absolute top-0.5 h-[18px] px-1.5 text-center" style={{ left: colL(lo, n), width: spanW(hi - lo + 1, n) }} title={r.m.label}>
                            <span className="aui-sq__tag inline-block max-w-full truncate rounded-[5px] px-1.5 align-top text-xs leading-[18px]">{r.m.label}</span>
                          </span>
                          <span className="aui-sq__arrow absolute top-5 h-2.5" data-dir={ltr ? 'r' : 'l'} style={{ left: colX(lo, n, 4), width: spanW(hi - lo, n, -8) }} aria-hidden="true">
                            <i className="aui-sq__line absolute top-[4.5px] h-px" style={failed ? (ltr ? { left: 0, right: 9 } : { left: 9, right: 0 }) : { left: 0, right: 0 }} />
                            {failed && (
                              <svg className="aui-sq__x absolute top-0.5" width="7" height="7" viewBox="0 0 7 7" style={ltr ? { right: 0 } : { left: 0 }}>
                                <path d="M1 1l5 5M6 1 1 6" fill="none" strokeWidth="1.25" strokeLinecap="round" />
                              </svg>
                            )}
                            <span className="aui-sq__tip absolute top-[3px] h-1 w-[30px] rounded-[2px] opacity-0" />
                          </span>
                          <span className="aui-sq__ripple absolute size-3.5 rounded-full" style={{ left: colX(r.to, n, ltr ? -4 : 4), top: 24.5 }} />
                        </>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>

        <PopoverPrimitive.Content
          role="dialog"
          aria-label={openMsg ? openMsg.m.label : openPart?.name}
          className="aui-sq__card z-50 grid w-[248px] max-w-[calc(100vw-16px)] gap-2 rounded-[8px] px-2.5 pt-2.5 pb-[11px] outline-none"
          side={open?.type === 'part' ? 'bottom' : 'right'}
          align={open?.type === 'part' ? 'center' : 'start'}
          sideOffset={open?.type === 'part' ? 8 : 10}
          alignOffset={open?.type === 'part' ? 0 : -11}
          collisionBoundary={boundary}
          collisionPadding={0}
          sticky="always"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => { e.preventDefault(); close(true); }}
          onPointerDownOutside={(e) => {
            const t = e.target as Node;
            if (opener.current?.contains(t)) e.preventDefault();
          }}
        >
          {openMsg && <MessageCard r={openMsg} byId={byId} reply={replyOf.get(openMsg.m.id)} call={openMsg.m.replyTo ? callOf.get(openMsg.m.replyTo) : undefined} formatTime={formatTime} color={colorOf(openMsg)} onClose={() => close(true)} />}
          {openPart && <ParticipantCard p={openPart} rows={rows} replyOf={replyOf} working={busy.has(openPart.id)} onClose={() => close(true)} />}
        </PopoverPrimitive.Content>
      </Popover>
      <p className="aui-sq__sr aui-sq__sub" role="status" aria-live="polite">{say}</p>
    </section>
  );
}

function CardClose({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className="aui-sq__close -mt-px -mr-1 ml-auto grid size-[22px] shrink-0 place-items-center rounded-[5px]" aria-label="Close" onClick={onClose}>
      <CloseIcon />
    </button>
  );
}

function MessageCard({ r, byId, reply, call, formatTime, color, onClose }: {
  r: Row; byId: Map<string, Meta>; reply?: Row; call?: Row; formatTime: (ms: number) => string; color: string; onClose: () => void;
}) {
  const from = byId.get(r.m.from)!;
  const to = byId.get(r.m.to)!;
  const kind = r.self ? 'Note' : r.m.kind === 'reply' ? 'Reply' : 'Call';
  const took = reply && validAt(reply.m) && validAt(r.m) ? `Answered in ${fmtSpan(reply.m.at! - r.m.at!)}`
    : call && validAt(call.m) && validAt(r.m) ? `Took ${fmtSpan(r.m.at! - call.m.at!)}` : null;
  return (
    <div className="grid gap-2" style={{ '--c': color } as CSSProperties} data-state={r.m.status}>
      <div className="flex h-5 items-center gap-1.5">
        <span className="flex min-w-0 items-center gap-[5px]">
          <Who p={from} working={false} />
          <span className="aui-sq__strong truncate text-xs leading-4 font-medium">{from.name}</span>
          {!r.self && (
            <>
              <svg className="aui-sq__mute shrink-0" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-label="to">
                <path d="M5 12h14m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <Who p={to} working={false} />
              <span className="aui-sq__strong truncate text-xs leading-4 font-medium">{to.name}</span>
            </>
          )}
        </span>
        <CardClose onClose={onClose} />
      </div>
      <p className="aui-sq__card-label m-0 text-[13px] leading-[18px] break-words">{r.m.label}</p>
      <p className="m-0 flex flex-wrap gap-1">
        <span className="aui-sq__pill aui-sq__pill--kind rounded-[5px] px-1.5 py-px text-[11px] leading-4">{kind}</span>
        {r.m.status === 'failed' && <span className="aui-sq__pill aui-sq__pill--failed rounded-[5px] px-1.5 py-px text-[11px] leading-4">Failed</span>}
        {r.m.status === 'waiting' && <span className="aui-sq__pill aui-sq__pill--waiting rounded-[5px] px-1.5 py-px text-[11px] leading-4">Needs you</span>}
        {r.m.frame && <span className="aui-sq__pill rounded-[5px] px-1.5 py-px text-[10px] leading-4 font-medium tracking-[0.5px] uppercase">{r.m.frame}</span>}
      </p>
      {r.m.detail && (
        <pre className="aui-sq__detail m-0 rounded-[6px] px-2 py-1.5 font-mono text-[11px] leading-4 break-words whitespace-pre-wrap">{r.m.detail}</pre>
      )}
      {(validAt(r.m) || took) && (
        <p className="aui-sq__mute m-0 flex flex-wrap gap-x-2.5 gap-y-0.5 text-xs leading-4">
          {validAt(r.m) && <span>Sent {formatTime(r.m.at!)}</span>}
          {took && <span>{took}</span>}
        </p>
      )}
    </div>
  );
}

function ParticipantCard({ p, rows, replyOf, working, onClose }: {
  p: Meta; rows: Row[]; replyOf: Map<string, Row>; working: boolean; onClose: () => void;
}) {
  const sent = rows.filter((r) => r.m.from === p.id && !r.self).length;
  const received = rows.filter((r) => r.m.to === p.id && !r.self).length;
  const calls = rows.filter((r) => r.m.to === p.id && !r.self && (r.m.kind ?? 'call') === 'call');
  const lastAt = rows.reduce((t, r) => (validAt(r.m) ? Math.max(t, r.m.at!) : t), 0);
  const busyMs = calls.reduce((t, c) => {
    if (!validAt(c.m)) return t;
    const rep = replyOf.get(c.m.id);
    return t + Math.max(0, (rep && validAt(rep.m) ? rep.m.at! : lastAt) - c.m.at!);
  }, 0);
  const stats: [string, string][] = [['Sent', String(sent)], ['Received', String(received)]];
  if (p.kind !== 'person') stats.push([p.kind === 'tool' ? 'Calls' : 'Tasks', String(calls.length)], ['Busy', fmtSpan(busyMs)]);
  const kindLabel = p.kind === 'person' ? 'Person' : p.kind === 'tool' ? 'Tool' : 'Agent';
  return (
    <>
      <div className="flex h-5 items-center gap-1.5">
        <Who p={p} working={false} />
        <p className="aui-sq__title m-0 min-w-0 flex-1 truncate text-[13px] leading-5 font-medium">{p.name}</p>
        <CardClose onClose={onClose} />
      </div>
      <p className="m-0 flex flex-wrap gap-1">
        <span className="aui-sq__pill rounded-[5px] px-1.5 py-px text-[11px] leading-4">{kindLabel}</span>
        {p.kind !== 'person' && <span className="aui-sq__pill rounded-[5px] px-1.5 py-px text-[11px] leading-4">{working ? 'Working' : 'Idle'}</span>}
        {p.model && <span className="aui-sq__pill rounded-[5px] px-1.5 py-px text-[11px] leading-4">{p.model}</span>}
      </p>
      {p.description && <p className="aui-sq__sub m-0 text-xs leading-4">{p.description}</p>}
      <dl className="aui-sq__stats m-0 grid gap-1.5 pt-2" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
        {stats.map(([k, v]) => (
          <div key={k} className="grid min-w-0">
            <dt className="aui-sq__mute truncate text-[11px] leading-[14px]">{k}</dt>
            <dd className="aui-sq__strong m-0 text-xs leading-4 font-medium tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
