import {
  useCallback, useEffect, useId, useMemo, useRef, useState,
  type FocusEvent, type HTMLAttributes, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
} from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import './agent-recap.css';

export type RecapKind = 'needs' | 'failed' | 'done';

export type RecapEvent = {
  /** Unique id – undo, focus and the chart follow it. */
  id: string;
  /** When it happened. Events without a readable time are left out. */
  at: Date | string | number;
  kind: RecapKind;
  title: string;
  detail?: string;
  /** Small mark of the app or tool (an icon element). */
  logo?: ReactNode;
  /** Merged count (e.g. 38 tickets) – shown as a tag and makes the peak taller. */
  count?: number;
  /** Label of the main action on a needs card (Approve, Merge …). Failed cards use "Retry". */
  action?: string;
  /** Past tense of the action, shown once it is done (Approved, Merged …). Failed cards use "Fixed". */
  doneLabel?: string;
};

export type RecapAction = 'primary' | 'review';

export type AgentRecapProps = Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  events: RecapEvent[];
  since: Date | string | number;
  until?: Date | string | number;
  onAction?: (event: RecapEvent, action: RecapAction) => void | Promise<unknown>;
  onUndo?: (event: RecapEvent) => void;
  onRedo?: (event: RecapEvent) => void;
  limit?: number;
  replay?: number;
  title?: string;
  locale?: string;
};

type CardState = 'open' | 'working' | 'resolved' | 'undone';
type Item = RecapEvent & { t: number; x: number; y: number };

const toMs = (v: Date | string | number | undefined) => {
  if (v === undefined || v === null) return NaN;
  const n = v instanceof Date ? v.getTime() : typeof v === 'number' ? v : Date.parse(v);
  return Number.isFinite(n) ? n : NaN;
};

/* ---------- chart geometry (viewBox 1000 × 100) ---------- */
const BASE = 95.7;
const SIGMA = 22.3;
const LOW = 60.8;
const HIGH = 82.2;
const SAMPLES = 120;

function amplitudes(events: { count?: number }[]) {
  const counted = events.map((e) => e.count ?? 0).filter((c) => c > 1);
  const max = counted.length ? Math.max(...counted) : 1;
  const floor = (counted.length ? Math.min(...counted) : 1) * 0.87;
  return events.map((e) => {
    const c = e.count ?? 1;
    if (c <= 1 || max <= floor) return LOW;
    const f = Math.min(1, Math.max(0, Math.log(c / floor) / Math.log(max / floor)));
    return LOW + (HIGH - LOW) * f;
  });
}

function curve(xs: number[], amps: number[]) {
  return (x: number) => {
    let d = 0;
    for (let i = 0; i < xs.length; i++) d += amps[i] * Math.exp(-((x - xs[i]) ** 2) / (2 * SIGMA * SIGMA));
    return Math.max(2, BASE - d);
  };
}

function smoothPath(pts: [number, number][]) {
  const f = (n: number) => Math.round(n * 100) / 100;
  let d = `M ${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${f(c1[0])} ${f(c1[1])}, ${f(c2[0])} ${f(c2[1])}, ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/* ---------- small marks drawn for this component ---------- */
function KindIcon({ kind, lane }: { kind: RecapKind; lane?: boolean }) {
  return (
    <svg className="aui-rc__kind shrink-0" width={lane ? 18 : 14} height="14" viewBox={lane ? '-2 0 18 14' : '0 0 14 14'} aria-hidden="true">
      {kind === 'done' && (<><circle cx="7" cy="7" r="5.05" /><path d="M4.9 7.25 6.35 8.6 9.1 5.6" /></>)}
      {kind === 'needs' && (<><circle cx="7" cy="4.6" r="2.2" /><path d="M2.85 11.6c.35-1.95 2.05-3.3 4.15-3.3s3.8 1.35 4.15 3.3" /></>)}
      {kind === 'failed' && (<><path d="M6.13 2.5a1 1 0 0 1 1.74 0l4.45 7.8a1 1 0 0 1-.87 1.5H2.55a1 1 0 0 1-.87-1.5z" /><path d="M7 5.7v2.6M7 9.9h.01" /></>)}
    </svg>
  );
}
function Tick() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8.2 6.8 11 12 5.4" />
    </svg>
  );
}

const LANES: { kind: RecapKind; label: string; empty: string }[] = [
  { kind: 'needs', label: 'Needs you', empty: 'Nothing needs you' },
  { kind: 'failed', label: 'Failed', empty: 'Nothing failed' },
  { kind: 'done', label: 'Done', empty: 'Nothing done yet' },
];

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function AgentRecap({
  events, since, until, onAction, onUndo, onRedo, limit = 3, replay = 1800,
  title = 'While you were away', locale, className, ...rest
}: AgentRecapProps) {
  const uid = useId();
  const [renderedAt] = useState(() => Date.now());
  const t0 = toMs(since);
  const t1 = Number.isFinite(toMs(until)) ? toMs(until) : renderedAt;
  const span = Math.max(1, t1 - t0);

  const timeFmt = useMemo(() => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }), [locale]);
  const fullFmt = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: 'short' }), [locale]);
  const numFmt = useMemo(() => new Intl.NumberFormat(locale), [locale]);

  /* ---------- geometry ---------- */
  const { items, line, area, hours } = useMemo(() => {
    const valid = events
      .map((e) => ({ ...e, t: toMs(e.at) }))
      .filter((e) => Number.isFinite(e.t))
      .sort((a, b) => a.t - b.t);
    const xs = valid.map((e) => Math.min(1000, Math.max(0, ((e.t - t0) / span) * 1000)));
    const amps = amplitudes(valid);
    const y = curve(xs, amps);
    const pts: [number, number][] = Array.from({ length: SAMPLES + 1 }, (_, i) => {
      const x = (i / SAMPLES) * 1000;
      return [x, y(x)];
    });
    const linePath = smoothPath(pts);
    const hrs: number[] = [];
    const first = Math.ceil(t0 / 3600000) * 3600000;
    for (let h = first; h < t1 && hrs.length < 200; h += 3600000) if (h > t0) hrs.push(((h - t0) / span) * 1000);
    return {
      items: valid.map((e, i): Item => ({ ...e, x: xs[i], y: y(xs[i]) })),
      line: linePath,
      area: `${linePath} L 1000 100 L 0 100 Z`,
      hours: hrs,
    };
  }, [events, t0, t1, span]);

  /* ---------- replay: the line draws left to right, everything it passes appears ---------- */
  const [reveal, setReveal] = useState(() => (replay > 0 && !reducedMotion() ? 0 : 1000));
  useEffect(() => {
    if (replay <= 0 || reducedMotion()) { setReveal(1000); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / replay));
      setReveal((1 - (1 - p) ** 3) * 1000);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [replay]);
  const passed = (it: Item) => reveal >= 1000 || it.x <= reveal;

  /* ---------- card states ---------- */
  const [states, setStates] = useState<Record<string, CardState>>({});
  const stateOf = (id: string): CardState => states[id] ?? 'open';
  const setState = (id: string, s: CardState) => setStates((m) => ({ ...m, [id]: s }));
  const [say, setSay] = useState('');
  const rootRef = useRef<HTMLElement>(null);
  const focusNext = useRef<{ id: string; role: string } | null>(null);
  useEffect(() => {
    const f = focusNext.current;
    if (!f) return;
    focusNext.current = null;
    const card = rootRef.current?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(f.id)}"]`);
    const btn = card?.querySelector<HTMLButtonElement>(`[data-role="${f.role}"]`) ?? card?.querySelector<HTMLButtonElement>('button');
    btn?.focus();
  });

  const doneLabelOf = (e: RecapEvent) => e.doneLabel ?? (e.kind === 'failed' ? 'Fixed' : 'Done');
  const actionOf = (e: RecapEvent) => e.action ?? (e.kind === 'failed' ? 'Retry' : 'Approve');

  const runPrimary = (e: RecapEvent, ev: ReactMouseEvent<HTMLButtonElement>) => {
    const keyboard = ev.detail === 0;
    const result = onAction?.(e, 'primary');
    const finish = () => {
      setState(e.id, 'resolved');
      setSay(`${doneLabelOf(e)}: ${e.title}`);
      if (keyboard) focusNext.current = { id: e.id, role: 'undo' };
    };
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      setState(e.id, 'working');
      setSay(`${e.kind === 'failed' ? 'Retrying' : 'Working on'}: ${e.title}`);
      (result as Promise<unknown>).then(finish, () => {
        setState(e.id, 'open');
        setSay(`Could not finish: ${e.title}`);
        if (keyboard) focusNext.current = { id: e.id, role: 'primary' };
      });
    } else finish();
  };
  const runReview = (e: RecapEvent) => { onAction?.(e, 'review'); };
  const runUndo = (e: RecapEvent) => {
    onUndo?.(e);
    if (e.kind === 'done') { setState(e.id, 'undone'); focusNext.current = { id: e.id, role: 'redo' }; }
    else { setState(e.id, 'open'); focusNext.current = { id: e.id, role: e.kind === 'needs' ? 'review' : 'primary' }; }
    setSay(`Undone: ${e.title}`);
  };
  const runRedo = (e: RecapEvent) => {
    onRedo?.(e);
    setState(e.id, 'open');
    focusNext.current = { id: e.id, role: 'undo' };
    setSay(`Redone: ${e.title}`);
  };

  /* ---------- counts ---------- */
  const isOpenIssue = (it: Item) => it.kind !== 'done' && stateOf(it.id) !== 'resolved';
  const counted = (it: Item) => (it.kind === 'done' ? stateOf(it.id) !== 'undone' : stateOf(it.id) === 'resolved');
  const seen = items.filter(passed);
  const head = {
    done: seen.filter(counted).length,
    needs: seen.filter((it) => it.kind === 'needs' && isOpenIssue(it)).length,
    failed: seen.filter((it) => it.kind === 'failed' && isOpenIssue(it)).length,
  };
  const laneCount = (k: RecapKind) => items.filter((it) => it.kind === k && (k === 'done' ? stateOf(it.id) !== 'undone' : stateOf(it.id) !== 'resolved')).length;

  /* ---------- pointing: chart cursor snaps to nearby events; cards light up their dot ---------- */
  const [cursor, setCursor] = useState<number | null>(null);
  const [chartHot, setChartHot] = useState<string | null>(null);
  const [cardHot, setCardHot] = useState<string | null>(null);
  const [focusHot, setFocusHot] = useState<string | null>(null);
  const hot = chartHot ?? cardHot ?? focusHot;
  const onChartMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    let best: Item | null = null;
    let dist = 18;
    for (const it of items) {
      if (!passed(it)) continue;
      const d = Math.abs((it.x / 1000) * r.width - px);
      if (d <= dist) { dist = d; best = it; }
    }
    setChartHot(best?.id ?? null);
    setCursor(best ? best.x / 10 : Math.min(100, Math.max(0, (px / r.width) * 100)));
  };
  const onChartLeave = () => { setCursor(null); setChartHot(null); };
  const hotItem = items.find((it) => it.id === hot && passed(it));

  const sinceLabel = Number.isFinite(t0) ? timeFmt.format(t0) : '';
  const mins = Math.round(span / 60000);
  const away = `${Math.floor(mins / 60)}h ${mins % 60}m`;
  const cardsHeight = limit * 90 + (limit - 1) * 4;

  return (
    <section
      {...rest}
      ref={rootRef}
      aria-label={title}
      className={cn('aui-agent-recap aui-rc__surface relative w-full rounded-[14px] px-4 pt-4 pb-3 text-[13px] leading-5', className)}
    >
      <p className="aui-rc__sr" aria-live="polite">{say}</p>

      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="aui-rc__title m-0 text-[15px] leading-6 font-medium">{title}</h2>
          <p className="aui-rc__mute m-0 mt-0.5 flex items-center gap-1.5 text-xs leading-[18px]">
            Since {sinceLabel}
            <span className="aui-rc__chip rounded-[5px] px-1.5 text-[11.5px] leading-[18px] font-medium tabular-nums">{away}</span>
          </p>
        </div>
        <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 pt-1" aria-label="Summary">
          {([['done', 'done'], ['needs', 'need you'], ['failed', 'failed']] as const).map(([k, label]) => (
            <li key={k} className="aui-rc__mute flex items-center gap-[5px] text-xs leading-4">
              <KindIcon kind={k} />
              <b className="aui-rc__strong font-medium tabular-nums">{head[k]}</b>
              {label}
            </li>
          ))}
        </ul>
      </header>

      {/* ---------- the night ---------- */}
      <div
        className="aui-rc__chart relative mt-3.5 h-24"
        aria-hidden="true"
        onPointerMove={onChartMove}
        onPointerLeave={onChartLeave}
      >
        <svg className="absolute inset-0 size-full overflow-hidden" viewBox="0 0 1000 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id={`${uid}-fade`} x1="0" y1="0" x2="0" y2="1">
              <stop className="aui-rc__area-stop" offset="0" stopOpacity="1" />
              <stop className="aui-rc__area-stop" offset="1" stopOpacity="0" />
            </linearGradient>
            <clipPath id={`${uid}-clip`}>
              <rect x="0" y="0" width={reveal} height="100" />
            </clipPath>
          </defs>
          <g className="aui-rc__grid">
            {[25, 50, 75].map((y) => <line key={`h${y}`} x1="0" x2="1000" y1={y} y2={y} />)}
            {hours.map((x) => <line key={`v${x}`} x1={x} x2={x} y1="0" y2="100" />)}
          </g>
          <g clipPath={`url(#${uid}-clip)`}>
            <path d={area} fill={`url(#${uid}-fade)`} />
            <path className="aui-rc__line" d={line} />
          </g>
        </svg>
        <span className="aui-rc__frame absolute inset-0" />
        {cursor !== null && <span className="aui-rc__cursor absolute top-0 h-full w-px" style={{ left: `${cursor}%` }} />}
        {items.map((it) => {
          const kind = it.kind !== 'done' && stateOf(it.id) === 'resolved' ? 'done' : it.kind;
          return (
            <span
              key={it.id}
              className="aui-rc__dot absolute"
              data-kind={kind}
              data-on={passed(it) ? '' : undefined}
              data-hot={hot === it.id ? '' : undefined}
              style={{ left: `${it.x / 10}%`, top: `${it.y}%` }}
            />
          );
        })}
        {hotItem && (
          <span className="aui-rc__tip absolute z-10 rounded-[6px] px-2 py-[3px] text-[11.5px] leading-4" style={{ left: `${hotItem.x / 10}%`, top: `${hotItem.y}%` }}>
            {timeFmt.format(hotItem.t)} · {hotItem.title}
          </span>
        )}
      </div>
      <div className="aui-rc__faint mt-1 flex justify-between text-[10.5px] leading-[14px] tabular-nums" aria-hidden="true">
        <span>{sinceLabel}</span>
        <span>{timeFmt.format(t1)}</span>
      </div>

      {/* ---------- the board ---------- */}
      <div className="aui-rc__board mt-3.5 grid grid-cols-3 items-stretch gap-2">
        {LANES.map((lane) => {
          const all = items.filter((it) => it.kind === lane.kind);
          const shown = all.slice(0, limit);
          const n = laneCount(lane.kind);
          const headId = `${uid}-${lane.kind}`;
          return (
            <div key={lane.kind} className="aui-rc__lane min-w-0 rounded-[14px] p-1" role="group" aria-labelledby={headId}>
              <h3 id={headId} className="m-0 flex h-8 items-center justify-between pr-2.5 pl-[9px]">
                <span className="aui-rc__mute flex items-center gap-2 text-[11.5px] leading-4 font-medium">
                  <KindIcon kind={lane.kind} lane />
                  {lane.label}
                </span>
                <span className="aui-rc__lane-n grid min-w-5 place-items-center tabular-nums rounded-[6px] px-[5px] text-[11px] leading-[18px] font-medium">
                  {numFmt.format(n)}
                </span>
              </h3>
              <ul className="aui-rc__cards relative m-0 grid list-none content-start gap-1 p-0" style={{ minHeight: cardsHeight }}>
                {shown.length === 0 && <li className="aui-rc__faint px-[9px] py-2 text-xs">{lane.empty}</li>}
                {shown.map((it) => (
                  <RecapCard
                    key={it.id}
                    it={it}
                    state={stateOf(it.id)}
                    seen={passed(it)}
                    hot={hot === it.id}
                    action={actionOf(it)}
                    doneLabel={doneLabelOf(it)}
                    time={timeFmt.format(it.t)}
                    fullTime={fullFmt.format(it.t)}
                    countLabel={it.count !== undefined ? numFmt.format(it.count) : undefined}
                    onEnter={() => setCardHot(it.id)}
                    onLeave={() => setCardHot((h) => (h === it.id ? null : h))}
                    onFocusIn={() => setFocusHot(it.id)}
                    onFocusOut={() => setFocusHot((h) => (h === it.id ? null : h))}
                    onPrimary={(ev) => runPrimary(it, ev)}
                    onReview={() => runReview(it)}
                    onUndo={() => runUndo(it)}
                    onRedo={() => runRedo(it)}
                  />
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

type CardProps = {
  it: Item; state: CardState; seen: boolean; hot: boolean; action: string; doneLabel: string;
  time: string; fullTime: string; countLabel?: string;
  onEnter: () => void; onLeave: () => void; onFocusIn: () => void; onFocusOut: () => void;
  onPrimary: (ev: ReactMouseEvent<HTMLButtonElement>) => void; onReview: () => void; onUndo: () => void; onRedo: () => void;
};

const btn = 'aui-rc__btn h-6 gap-[5px] rounded-[6px] px-2 text-xs leading-5 font-medium focus-visible:ring-0 focus-visible:border-0';

function RecapCard({
  it, state, seen, hot, action, doneLabel, time, fullTime, countLabel,
  onEnter, onLeave, onFocusIn, onFocusOut, onPrimary, onReview, onUndo, onRedo,
}: CardProps) {
  const working = state === 'working';
  const resolved = state === 'resolved';
  const iso = new Date(it.t).toISOString();
  const onBlur = useCallback((e: FocusEvent<HTMLLIElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onFocusOut();
  }, [onFocusOut]);
  return (
    <li
      className="aui-rc__card grid h-[90px] min-w-0 grid-rows-[20px_18px_1fr] gap-y-0.5 rounded-[10px] pt-[9px] pr-2.5 pb-[9px] pl-[9px]"
      data-card-id={it.id}
      data-kind={it.kind}
      data-state={state}
      data-seen={seen ? '' : undefined}
      data-hot={hot ? '' : undefined}
      inert={!seen || undefined}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onFocus={onFocusIn}
      onBlur={onBlur}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="aui-rc__mark grid size-[18px] shrink-0 place-items-center overflow-hidden rounded-[5px] [&>svg]:size-[11px]" data-ok={resolved ? '' : undefined}>
          {resolved ? <Tick /> : it.logo}
        </span>
        <span className="aui-rc__card-title min-w-0 flex-1 truncate text-[13px] leading-5 font-medium">{it.title}</span>
      </span>
      <span className="flex min-w-0 items-center gap-2 pl-[26px]">
        <span className="aui-rc__detail min-w-0 flex-1 truncate text-xs leading-4">{it.detail}</span>
        {countLabel && <span className="aui-rc__chip shrink-0 rounded-[4px] px-[5px] text-[10.5px] leading-4 font-medium tabular-nums">{countLabel}</span>}
        <time className="aui-rc__faint shrink-0 text-[11px] leading-5 tabular-nums" dateTime={iso} title={fullTime}>{time}</time>
      </span>
      <span className="flex h-6 items-center justify-end gap-1 self-end">
        <span className="aui-rc__mute flex min-w-0 flex-1 overflow-hidden text-xs leading-5">
          {working && <span className="truncate">{it.kind === 'failed' ? 'Retrying…' : 'Working…'}</span>}
          {!working && (it.kind === 'done' || resolved) && (
            <span className="aui-rc__state shrink-0 rounded-[5px] px-1.5 text-[11.5px] leading-5 font-medium" data-tone={state === 'undone' ? 'muted' : undefined}>
              {state === 'undone' ? 'Undone' : doneLabel}
            </span>
          )}
        </span>
        {(it.kind === 'done' || resolved) ? (
          state === 'undone' ? (
            <Button variant="ghost" size="xs" className={btn} data-role="redo" aria-label={`Redo: ${it.title}`} onClick={onRedo}>Redo</Button>
          ) : (
            <Button variant="ghost" size="xs" className={btn} data-role="undo" aria-label={`Undo: ${it.title}`} onClick={onUndo}>Undo</Button>
          )
        ) : (
          <>
            {it.kind === 'needs' && (
              <Button variant="ghost" size="xs" className={btn} data-role="review" aria-label={`Review: ${it.title}`} disabled={working} onClick={onReview}>Review</Button>
            )}
            <Button
              variant="ghost"
              size="xs"
              className={cn(btn, 'aui-rc__btn--main px-[9px]')}
              data-role="primary"
              aria-label={`${action}: ${it.title}`}
              disabled={working}
              onClick={onPrimary}
            >
              {working && <span className="aui-rc__spin" aria-hidden="true" />}
              <span className="overflow-hidden">{action}</span>
            </Button>
          </>
        )}
      </span>
    </li>
  );
}
