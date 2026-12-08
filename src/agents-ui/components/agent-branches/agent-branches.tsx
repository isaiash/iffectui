import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Pause, Play } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import { Progress } from '../../../components/ui/progress';
import './agent-branches.css';

export type BranchTone = 'blue' | 'purple' | 'teal' | 'orange' | 'pink' | 'green' | 'red' | 'gray' | (string & {});

export type BranchAgent = {
  id: string;
  name: string;
  /** Agent that forked this one; the agent without a parent is the lead. */
  parent?: string;
  /** Seconds into the run; defaults to its first task. */
  start?: number;
  /** Seconds into the run; defaults to the end of its last task. */
  end?: number;
  tone?: BranchTone;
  /** Tokens already in its context when it starts. */
  base?: number;
  /** Tokens it hands back to its parent at the join. */
  summary?: number;
  /** 3x3 mark, nine '0'/'1' characters row by row (e.g. '000111101'); derived from the id when omitted. */
  mark?: string;
};

export type BranchTask = {
  id: string;
  agent: string;
  label: string;
  start: number;
  end: number;
  failed?: boolean;
  tool?: string;
  /** Tokens the task reads into the agent's context (added while it runs). */
  tokens?: number;
};

export type AgentBranchesProps = {
  title: string;
  agents: BranchAgent[];
  tasks: BranchTask[];
  duration?: number;
  window?: number;
  startAt?: number;
  contextLimit?: number;
  speed?: number;
  onTime?: (seconds: number) => void;
  autoPlay?: boolean;
  className?: string;
};

const TONES: Record<string, string> = {
  blue: '#0190fe', purple: '#a651f0', teal: '#13b3a0', orange: '#f28a2e',
  pink: '#ee3e9e', green: '#5fc88a', red: '#e5484d', gray: '#8b8d98',
};
const AUTO = ['blue', 'purple', 'teal', 'orange', 'pink', 'green'];
const toneOf = (t: string | undefined, i: number) => TONES[t ?? AUTO[i % AUTO.length]] ?? t ?? TONES.blue;

// Geometry (px), measured on the reference preview.
const LANE = 52;
const MID = 34; // lane centre line
const NODE_Y = 28; // fork node / join badge centre (sits on top of the line)
const FORK_PX = 22.8; // fork node sits this far before the sub-agents start
const JOIN_PX = 11.8; // join sits this far after the slowest sub-agent ends
const STEP = 6; // horizontal step between nested fork lines
const RAIL_IN = 28; // innermost fork line → lane rail start
const EDGE = 20; // lanes extend under the card padding on the left
const LOOP_GAP = 2.5; // seconds between the end of a run and the next one

type Fork = { key: string; parent: string; start: number; join: number; subs: string[] };
type Info = { agent: BranchAgent; tone: string; start: number; end: number; lane: number; fork?: Fork; index: number; tasks: BranchTask[] };

const fmtClock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const fmtTokens = (n: number) => (n <= 0 ? '–' : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : `${Math.max(1, Math.round(n / 1000))}k`);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function hash(s: string) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
function pattern(id: string) {
  const h = hash(id); const bits = Array.from({ length: 9 }, (_, i) => (h >> i) & 1);
  for (let i = 0; bits.filter(Boolean).length < 6; i = (i + 4) % 9) bits[(h >>> 9) % 9 === i ? (i + 1) % 9 : i] = 1;
  return bits;
}

/** Points along a fork/join path so the spark can ride the line as it is drawn. */
function pointAt(pts: [number, number][], f: number): [number, number] {
  const seg: number[] = []; let total = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); total += d; }
  let want = f * total;
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i] || i === seg.length - 1) { const k = seg[i] ? want / seg[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; }
    want -= seg[i];
  }
  return pts[pts.length - 1];
}
function quad(a: [number, number], c: [number, number], b: [number, number], n = 6) {
  const out: [number, number][] = [];
  for (let i = 1; i <= n; i++) { const t = i / n; out.push([(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]); }
  return out;
}

function BranchIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="6" cy="5.5" r="2" /><circle cx="6" cy="18.5" r="2" /><circle cx="18" cy="8.5" r="2" />
      <path d="M6 7.5v9M18 10.5c0 4-6 3.5-11 6.5" />
    </svg>
  );
}

function Mark({ id, tone, on, mark }: { id: string; tone: string; on: boolean; mark?: string }) {
  const bits = useMemo(() => (mark && /^[01]{9}$/.test(mark) ? [...mark].map((ch) => +ch) : pattern(id)), [id, mark]);
  return (
    <span aria-hidden className={cn('grid size-[14px] shrink-0 grid-cols-[3px_3px_3px] content-center justify-center gap-[1.5px]', on && 'abr-mark--on')} style={{ '--tone': tone } as CSSProperties}>
      {bits.map((b, i) => (
        <i key={i} className={cn('abr-px block size-[3px]', !on && !b && 'abr-px--off')} style={on ? { animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 0.12}s` } : undefined} />
      ))}
    </span>
  );
}

export function AgentBranches({
  title, agents, tasks, duration: durationProp, window: windowProp, startAt, contextLimit = 200_000, speed = 4, onTime, autoPlay = true, className,
}: AgentBranchesProps) {
  // ---------- model ----------
  const model = useMemo(() => {
    const byAgent = new Map<string, BranchTask[]>();
    for (const t of tasks) (byAgent.get(t.agent) ?? byAgent.set(t.agent, []).get(t.agent)!).push(t);
    const lead = agents.find((a) => !a.parent) ?? agents[0];
    const info = new Map<string, Info>();
    agents.forEach((a, i) => {
      const ts = (byAgent.get(a.id) ?? []).slice().sort((x, y) => x.start - y.start);
      const start = a.start ?? (ts.length ? ts[0].start : 0);
      const end = a.end ?? (ts.length ? Math.max(...ts.map((t) => t.end)) : start);
      info.set(a.id, { agent: a, tone: toneOf(a.tone, i), start, end, lane: 0, index: i, tasks: ts });
    });
    const duration = durationProp ?? Math.max(0, ...tasks.map((t) => t.end));
    // forks: sub-agents with the same parent and start
    const forks: Fork[] = [];
    for (const a of agents) {
      if (!a.parent || a.id === lead.id) continue;
      const inf = info.get(a.id)!;
      const key = `${a.parent}@${inf.start}`;
      let f = forks.find((x) => x.key === key);
      if (!f) { f = { key, parent: a.parent, start: inf.start, join: inf.end, subs: [] }; forks.push(f); }
      f.subs.push(a.id); f.join = Math.max(f.join, inf.end); inf.fork = f;
    }
    forks.sort((x, y) => x.start - y.start);
    // lanes are reused once a fork has joined
    const freeAt: number[] = [Infinity];
    for (const f of forks) {
      const parentLane = info.get(f.parent)?.lane ?? 0;
      for (const id of f.subs) {
        let lane = parentLane + 1;
        while (lane < freeAt.length && freeAt[lane] > f.start) lane++;
        freeAt[lane] = f.join; info.get(id)!.lane = lane;
      }
    }
    const first = forks[0];
    return { lead, info, forks, duration, period: duration + LOOP_GAP, defaultStart: first ? (first.start + first.join) / 2 : 0 };
  }, [agents, tasks, durationProp]);

  const { lead, info, forks, duration, period } = model;
  const win = windowProp ?? duration * 0.75;

  // ---------- clock ----------
  const reduced = useMemo(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, []);
  const [clock, setClock] = useState(() => Math.min(startAt ?? model.defaultStart, period));
  const [playing, setPlaying] = useState(autoPlay && !reduced);
  const onTimeRef = useRef(onTime); onTimeRef.current = onTime;
  useEffect(() => {
    if (!playing) return;
    let raf = 0; let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      setClock((c) => { const n = (c + dt * speed) % period; return n; });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, period]);
  useEffect(() => { onTimeRef.current?.(Math.min(clock, duration)); }, [clock, duration]);

  // ---------- size ----------
  const trackRef = useRef<HTMLDivElement>(null);
  const [trackW, setTrackW] = useState(732);
  useEffect(() => {
    const el = trackRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setTrackW(el.clientWidth || 732));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const pxs = trackW / win;
  const compact = trackW < 480;

  // ---------- hover / focus ----------
  const [hot, setHot] = useState<string | null>(null);
  const related = useCallback((id: string) => {
    if (!hot) return true;
    if (id === hot) return true;
    const h = info.get(hot); if (h?.agent.parent === id) return true;
    return info.get(id)?.agent.parent === hot;
  }, [hot, info]);
  const laneOp = (id: string) => (related(id) ? 1 : 0.35);

  // ---------- announcements ----------
  const [said, setSaid] = useState('');
  const prevClock = useRef(clock);
  useEffect(() => {
    const p = prevClock.current; prevClock.current = clock;
    if (clock < p) return;
    for (const f of forks) if (p < f.join && clock >= f.join) setSaid(`All ${f.subs.length} sub-agents are back with ${info.get(f.parent)?.agent.name ?? 'the lead'}`);
    if (p < duration && clock >= duration) setSaid(`${title} is done`);
  }, [clock, forks, duration, info, title]);
  useEffect(() => {
    if (!said) return;
    const t = setTimeout(() => setSaid(''), 3000);
    return () => clearTimeout(t);
  }, [said]);

  // ---------- scene at the current clock ----------
  const c = clock;
  const scene = useMemo(() => {
    const X = (s: number) => trackW - (c - s) * pxs;
    const paths: { key: string; d: string; cls: string; tone: string; agent: string; frac?: number; spark?: [number, number] }[] = [];
    const nodes: { key: string; x: number; y: number; tone: string; agent: string }[] = [];
    const joins: { key: string; x: number; y: number; tone: string; text: string; agent: string }[] = [];
    const blocks: { key: string; x: number; y: number; w: number; tone: string; label: string; running: boolean; failed?: boolean; agent: string; title: string }[] = [];
    const whos: { key: string; x: number; y: number; id: string; current: boolean; working: boolean; done: boolean }[] = [];
    let maxLane = 0;

    for (const o of [-period, 0]) {
      const cur = o === 0;
      const forkX = (f: Fork) => X(f.start + o) - FORK_PX;
      const joinX = (f: Fork) => X(f.join + o) + JOIN_PX;

      for (const [id, inf] of info) {
        const isLead = id === lead.id;
        const s = inf.start + o;
        const laneMid = inf.lane * LANE + MID;
        let railStart: number;
        const f = inf.fork;
        if (!isLead && !f) continue;
        if (f) {
          const parentMid = (info.get(f.parent)?.lane ?? 0) * LANE + MID;
          const n = f.subs.length; const i = f.subs.indexOf(id);
          const F = forkX(f); const J = joinX(f);
          if (F > trackW) continue; // fork not reached yet
          if (J > -EDGE && F < trackW) maxLane = Math.max(maxLane, inf.lane);
          const vx = F + STEP * (n - 1 - i);
          railStart = F + STEP * (n - 1) + RAIL_IN;
          // fork curve
          const r = 8;
          const pts: [number, number][] = [[vx, parentMid], [vx, laneMid - r], ...quad([vx, laneMid - r], [vx, laneMid], [vx + r, laneMid]), [railStart, laneMid]];
          const frac = clamp01((trackW - vx) / (railStart - vx));
          paths.push({ key: `fc${o}${id}`, d: `M${vx} ${parentMid}V${laneMid - r}Q${vx} ${laneMid} ${vx + r} ${laneMid}H${railStart}`, cls: 'abr-curve', tone: inf.tone, agent: id, frac, spark: cur && frac > 0 && frac < 1 ? pointAt(pts, frac) : undefined });
          whos.push({ key: `w${o}${id}`, x: railStart + 2, y: inf.lane * LANE + 2, id, current: cur, working: cur && c >= s && c < inf.end + o, done: c >= inf.end + o });
          // join curve
          const e = X(inf.end + o);
          const jvx = J - STEP * (n - 1 - i);
          const sx = Math.max(e, jvx - 10);
          if (c >= inf.end + o) {
            if (sx > e + 0.5) paths.push({ key: `jd${o}${id}`, d: `M${e} ${laneMid}H${Math.min(sx, trackW)}`, cls: 'abr-rail abr-rail--dash', tone: inf.tone, agent: id });
            if (sx < trackW) {
              const rr = Math.min(8, jvx - sx);
              const jpts: [number, number][] = [[sx, laneMid], [jvx - rr, laneMid], ...quad([jvx - rr, laneMid], [jvx, laneMid], [jvx, laneMid - rr]), [jvx, parentMid]];
              const jf = clamp01((trackW - sx) / Math.max(1, jvx - sx));
              paths.push({ key: `jc${o}${id}`, d: `M${sx} ${laneMid}H${jvx - rr}Q${jvx} ${laneMid} ${jvx} ${laneMid - rr}V${parentMid}`, cls: 'abr-curve', tone: inf.tone, agent: id, frac: jf, spark: cur && jf > 0 && jf < 1 ? pointAt(jpts, jf) : undefined });
            }
          }
        } else {
          railStart = X(s);
          whos.push({ key: `w${o}${id}`, x: 0, y: 2, id, current: cur, working: false, done: false });
        }
        // own rail, split by the forks it waits on
        const endT = isLead ? duration : inf.end;
        const railEnd = Math.min(trackW, X(Math.min(endT + o, c)));
        if (c >= s || !isLead) {
          let from = railStart;
          for (const cf of forks.filter((x) => x.parent === id)) {
            const F = forkX(cf); const J = joinX(cf);
            if (F > railEnd) break;
            if (F > from) paths.push({ key: `r${o}${id}${cf.key}`, d: `M${from} ${laneMid}H${F}`, cls: 'abr-rail', tone: inf.tone, agent: id });
            paths.push({ key: `wt${o}${id}${cf.key}`, d: `M${F} ${laneMid}H${Math.min(J, trackW)}`, cls: 'abr-wait', tone: inf.tone, agent: id });
            nodes.push({ key: `n${o}${cf.key}`, x: F, y: inf.lane * LANE + NODE_Y, tone: inf.tone, agent: id });
            if (c >= cf.join + o) joins.push({ key: `j${o}${cf.key}`, x: J, y: inf.lane * LANE + NODE_Y, tone: inf.tone, text: `${cf.subs.length} / ${cf.subs.length}`, agent: id });
            from = J;
          }
          if (railEnd > from) paths.push({ key: `r${o}${id}end`, d: `M${from} ${laneMid}H${railEnd}`, cls: 'abr-rail', tone: inf.tone, agent: id });
          if (isLead && c >= endT + o) paths.push({ key: `gap${o}`, d: `M${X(endT + o)} ${laneMid}H${Math.min(trackW, X(period + o))}`, cls: 'abr-rail abr-rail--dash', tone: inf.tone, agent: id });
        }
        // task blocks
        for (const t of inf.tasks) {
          const ts = t.start + o; if (ts > c) continue;
          const te = Math.min(t.end + o, c);
          const x = X(ts); if (x > trackW) continue;
          const running = t.end + o > c;
          const w = running ? trackW - x - 1 : (te - ts) * pxs - 2;
          if (x + w < -EDGE - 4 || w <= 0) continue;
          blocks.push({ key: `b${o}${t.id}`, x, y: inf.lane * LANE + 23, w, tone: inf.tone, label: t.label, running: running && cur, failed: t.failed, agent: id, title: `${t.label} · ${fmtClock(t.start)}–${running ? 'now' : fmtClock(t.end)}` });
        }
      }
    }
    const leadWorking = lead && (info.get(lead.id)?.tasks.some((t) => c >= t.start && c < t.end) ?? false);
    return { paths, nodes, joins, blocks, whos, lanes: maxLane + 1, leadWorking };
  }, [c, trackW, pxs, period, info, forks, lead, duration]);

  // ---------- header summary & context ----------
  const running = [...info.values()].filter((i) => i.agent.id !== lead.id && c >= i.start && c < i.end);
  const summary = running.length ? `${running.length} sub-agent${running.length > 1 ? 's' : ''} at work` : c < duration ? `${lead.name} at work` : 'Run complete';
  const tokensOf = (id: string) => {
    const inf = info.get(id)!; if (c < inf.start) return 0;
    let n = inf.agent.base ?? 0;
    for (const t of inf.tasks) n += (t.tokens ?? 0) * clamp01((c - t.start) / Math.max(0.001, t.end - t.start));
    for (const f of forks) if (f.parent === id && c >= f.join) for (const s of f.subs) n += info.get(s)!.agent.summary ?? 0;
    return n;
  };
  const ticks = [15, 30, 45].map((s) => s * pxs).filter((d) => d < trackW - 10);
  const trackH = scene.lanes * LANE;

  return (
    <section aria-label={`${title} – agent branches`} className={cn('aui-agent-branches relative w-full text-[13px]', className)}>
      <div className="relative">
        {/* card */}
        <div className="relative z-[1] rounded-xl bg-card shadow-aui-card">
          <div className="abr-head flex items-center gap-2.5 py-3 pr-3 pl-4">
            <span className="grid size-4 place-items-center text-muted-foreground"><BranchIcon /></span>
            <b title={title} className="truncate text-[13px] leading-5 font-[500] text-foreground">{title}</b>
            <span className="flex min-w-0 flex-1 overflow-hidden">
              <span className="flex items-center gap-1.5 truncate text-xs leading-4 text-muted-foreground">
                {c < duration && <span aria-hidden className="abr-spin size-2.5 shrink-0 rounded-full" />}
                {summary}
              </span>
            </span>
            <span className="rounded-md bg-[var(--abr-clock-bg)] px-[7px] py-px text-xs leading-4 font-[500] text-[var(--abr-sub)] tabular-nums">{fmtClock(Math.min(c, duration))} / {fmtClock(duration)}</span>
            <Button type="button" variant="ghost" size="icon" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying((p) => !p)}
              className="abr-focus size-[26px] rounded-[7px] text-muted-foreground focus-visible:ring-0 focus-visible:border-transparent transition-[color,background-color] duration-150 hover:bg-[var(--abr-clock-bg)] hover:text-foreground dark:hover:bg-[var(--abr-clock-bg)]">
              {playing ? <Pause className="size-3" fill="currentColor" strokeWidth={0} /> : <Play className="size-3" fill="currentColor" strokeWidth={0} />}
            </Button>
          </div>

          <div className="px-5 pt-[30px] pb-4">
            <div ref={trackRef} className="relative transition-[height] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0.24,1)]" style={{ height: trackH }}>
              {/* ticks + grid */}
              {ticks.map((d) => (
                <span key={d} className="pointer-events-none absolute -top-[22px] -translate-x-1/2 text-[11px] leading-[14px] text-[var(--abr-tick)] tabular-nums" style={{ left: trackW - d }}>{`− ${Math.round(d / pxs)}s`}</span>
              ))}
              <div aria-hidden className="pointer-events-none absolute inset-0">
                {ticks.map((d) => <i key={d} className="abr-grid-line absolute top-0 bottom-0 w-px" style={{ left: trackW - d }} />)}
                {Array.from({ length: scene.lanes - 1 }, (_, i) => i + 1).filter((l) => l > 1 || scene.leadWorking).map((l) => (
                  <i key={l} className="abr-divider absolute -right-5 -left-5 h-0" style={{ top: l * LANE - 0.5 }} />
                ))}
              </div>

              {/* lead name stays pinned on the left */}
              <Button type="button" variant="ghost" aria-label={`${lead.name}${scene.leadWorking ? ', working' : ''}`}
                onMouseEnter={() => setHot(lead.id)} onMouseLeave={() => setHot(null)} onFocus={() => setHot(lead.id)} onBlur={() => setHot(null)}
                className="abr-who absolute top-0.5 left-0 z-[2] h-[18px] gap-1.5 rounded-[5px] bg-card text-xs leading-[18px] font-[500] text-[var(--abr-name)] hover:bg-card hover:text-[var(--abr-name)] abr-focus focus-visible:ring-0 transition-none dark:hover:bg-card"
                style={{ padding: '0 6px 0 2px' }}>
                <Mark id={lead.id} tone={info.get(lead.id)!.tone} on={scene.leadWorking} mark={lead.mark} />
                {!compact && <span className="truncate">{lead.name}</span>}
              </Button>

              {/* lanes: lines, nodes, blocks and sub-agent names; the past fades out on the left */}
              <div className="abr-viewport absolute -top-1.5 right-0 bottom-0 overflow-hidden" style={{ left: -EDGE }}>
                <svg aria-hidden className="absolute overflow-visible" style={{ left: EDGE, top: 6, width: trackW, height: trackH }}>
                  {scene.paths.map((p) => (
                    <g key={p.key} className="abr-g" style={{ '--tone': p.tone, opacity: related(p.agent) ? 1 : p.cls === 'abr-curve' ? 0.25 : 0.35 } as CSSProperties}>
                      <path d={p.d} className={p.cls} pathLength={p.cls === 'abr-curve' ? 1 : undefined} style={p.frac !== undefined ? { strokeDashoffset: 1 - p.frac } : undefined} />
                      {p.spark && <circle className="abr-spark" cx={p.spark[0]} cy={p.spark[1]} r={2.5} />}
                    </g>
                  ))}
                </svg>
                <div className="absolute" style={{ left: EDGE, top: 6, width: trackW, height: trackH }}>
                  {scene.nodes.map((n) => (
                    <i key={n.key} aria-hidden className="abr-node absolute size-[9px] rounded-full" style={{ '--tone': n.tone, left: n.x, top: n.y, opacity: laneOp(n.agent) } as CSSProperties} />
                  ))}
                  {scene.joins.map((j) => (
                    <span key={j.key} aria-hidden className="abr-join absolute -translate-x-1/2 -translate-y-1/2 rounded-[5px] px-[5px] text-[10.5px] leading-4 font-[500] whitespace-nowrap" style={{ '--tone': j.tone, left: j.x, top: j.y } as CSSProperties}>{j.text}</span>
                  ))}
                  {scene.blocks.map((b) => (
                    <span key={b.key} title={b.title} className={cn('abr-block absolute flex h-[22px] items-center gap-[5px] overflow-hidden rounded-md px-[7px] transition-opacity duration-200', b.running && 'abr-block--running', b.failed && 'abr-block--failed', compact && 'px-0')}
                      style={{ '--tone': b.tone, left: b.x, top: b.y, width: b.w, opacity: laneOp(b.agent) } as CSSProperties}>
                      {!compact && <span className="abr-label truncate text-[11.5px] leading-4 font-[500] tabular-nums">{b.label}</span>}
                    </span>
                  ))}
                  {scene.whos.filter((w) => w.id !== lead.id).map((w) => {
                    const inf = info.get(w.id)!;
                    return (
                      <Button key={w.key} type="button" variant="ghost" tabIndex={w.current ? 0 : -1} aria-hidden={w.current ? undefined : true}
                        aria-label={`${inf.agent.name}, ${w.working ? 'working' : w.done ? 'done' : 'waiting'}`}
                        onMouseEnter={() => setHot(w.id)} onMouseLeave={() => setHot(null)} onFocus={() => setHot(w.id)} onBlur={() => setHot(null)}
                        className="abr-who absolute h-[18px] gap-1.5 rounded-[5px] text-xs leading-[18px] font-[500] text-[var(--abr-name)] transition-opacity duration-200 hover:bg-transparent hover:text-[var(--abr-name)] abr-focus focus-visible:ring-0 dark:hover:bg-transparent"
                        style={{ left: w.x, top: w.y, padding: '0 4px 0 2px', opacity: laneOp(w.id) }}>
                        <Mark id={w.id} tone={inf.tone} on={w.working} mark={inf.agent.mark} />
                        {!compact && <span className="truncate">{inf.agent.name}</span>}
                      </Button>
                    );
                  })}
                </div>
              </div>


              {/* now */}
              <span aria-hidden className="abr-now pointer-events-none absolute -top-1.5 bottom-0 w-px" style={{ left: trackW - 1 }}>
                <span className="absolute -top-4 left-0 -translate-x-1/2 rounded px-[5px] text-[10px] leading-[14px] font-[500] whitespace-nowrap text-[var(--abr-now)] bg-[var(--abr-now-bg)]">now</span>
              </span>
            </div>
          </div>
        </div>

        {/* context tray */}
        <div role="group" aria-label="Context windows" className="abr-tray relative -mt-[14px] rounded-xl bg-[var(--abr-tray)] px-4 pt-6 pb-3">
          <div className="flex justify-between gap-3 text-[11px] leading-4">
            <span className="font-[500] text-[var(--abr-sub)]">Context</span>
            <span className="text-muted-foreground">{fmtTokens(contextLimit)} window each</span>
          </div>
          <ul className={cn('mt-1.5 grid gap-x-6', compact ? 'grid-cols-1' : 'grid-cols-2')}>
            {agents.map((a) => {
              const inf = info.get(a.id)!; const n = tokensOf(a.id); const over = n > contextLimit;
              const idle = c < inf.start;
              return (
                <li key={a.id} className="flex h-[22px] items-center gap-2 transition-opacity duration-200" style={{ opacity: hot ? (a.id === hot ? 1 : 0.45) : idle ? 0.45 : 1 }}>
                  <Mark id={a.id} tone={inf.tone} on={a.id === lead.id ? scene.leadWorking : scene.whos.some((w) => w.id === a.id && w.working)} mark={a.mark} />
                  <span className="w-[104px] shrink-0 truncate text-[11.5px] leading-5 text-[var(--abr-sub)]">{a.name}</span>
                  <Progress value={Math.min(100, (n / contextLimit) * 100)} aria-label={`${a.name} context`} className={cn('abr-bar h-[5px] flex-1 rounded-[3px]', over && 'abr-bar--over')} style={{ '--tone': inf.tone } as CSSProperties} />
                  <span aria-label={`${fmtTokens(n) === '–' ? 0 : fmtTokens(n)} of ${fmtTokens(contextLimit)} tokens${over ? ', over the window' : ''}`} className="w-[30px] shrink-0 text-right text-[11px] leading-5 font-[500] text-[var(--abr-name)] tabular-nums">{fmtTokens(n)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">{said}</p>
    </section>
  );
}
