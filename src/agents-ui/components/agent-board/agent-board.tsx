import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Avatar, AvatarFallback } from '../../../components/ui/avatar';
import { Button } from '../../../components/ui/button';
import { cn } from '../../../lib/utils';
import './agent-board.css';

/* ------------------------------------------------------------------ types */

export type BoardTone = 'orange' | 'purple' | 'blue' | 'pink' | 'green' | 'teal' | 'yellow' | 'gray';

export type BoardAgent = {
  id: string;
  name: string;
  /** A 20px mark. Without one the agent gets a small pixel mark in its tone. */
  logo?: ReactNode;
  /** Colours the agent's lines, sparks, bars and byline. */
  tone?: BoardTone;
  status?: 'working' | 'idle';
};

export type BoardProject = {
  id: string;
  name: string;
  /** Where the project lives, e.g. "GitHub". */
  source?: string;
  logo?: ReactNode;
  /** Set while a person has to act: the card turns red with "Needs you" and a Review button. */
  needs?: { agent?: string; text: string };
};

export type BoardOutput = { id: string; name: string; icon?: ReactNode };

export type BoardUpdate = {
  id: string;
  agent: string;
  project: string;
  text: string;
  /** Output id the update produced. */
  output?: string;
  /** Short reference shown on the output card, e.g. "#603". */
  ref?: string;
};

export type AgentBoardProps = {
  agents: BoardAgent[];
  projects: BoardProject[];
  outputs?: BoardOutput[];
  /** Oldest first. New entries run as a spark from agent to project to output. */
  updates: BoardUpdate[];
  onReview?: (project: BoardProject) => void;
  title?: string;
  className?: string;
};

/* ------------------------------------------------------------------ constants */

const TONES: Record<BoardTone, string> = {
  orange: '#f28a2e',
  purple: '#a651f0',
  blue: '#0190fe',
  pink: '#ee3e9e',
  green: '#30a46c',
  teal: '#12a594',
  yellow: '#f5a524',
  gray: '#8b8d98',
};
const BAR_SLOTS = 14;
const LANE_STEP = 7;
const CORNER = 6;
const SPARK_MS = 1800;
const TAIL = 10;
const TAIL_STEP = 0.016;
const ROW_GAP = 10;

type Stage = 'flight' | 'project' | 'done';

const toneOf = (a?: BoardAgent) => TONES[a?.tone ?? 'gray'];
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/* ------------------------------------------------------------------ swap (blur out / blur in) */

function Swap({ k, children, className, layerClassName }: { k: string; children: ReactNode; className?: string; layerClassName?: string }) {
  const [leaving, setLeaving] = useState<{ k: string; node: ReactNode; n: number }[]>([]);
  const prev = useRef<{ k: string; node: ReactNode }>({ k, node: children });
  const initial = useRef(k);
  const timers = useRef<number[]>([]);
  const seq = useRef(0);
  useLayoutEffect(() => {
    if (prev.current.k !== k) {
      const gone = { ...prev.current, n: ++seq.current };
      setLeaving((l) => [...l, gone]);
      timers.current.push(window.setTimeout(() => setLeaving((l) => l.filter((x) => x.n !== gone.n)), 300));
    }
    prev.current = { k, node: children };
  });
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  return (
    <span className={cn('ab-swap', className)}>
      {leaving.map((l) => (
        <span key={`out${l.n}`} aria-hidden className={cn('ab-swap-layer ab-out', layerClassName)}>{l.node}</span>
      ))}
      <span key={`in:${k}`} className={cn('ab-swap-layer', k !== initial.current && 'ab-in', layerClassName)}>{children}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ marks */

function PixelMark({ color }: { color: string }) {
  const on = [0, 2, 4, 6, 8];
  return (
    <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={2 + (i % 3) * 5.5} y={2 + Math.floor(i / 3) * 5.5} width="4.5" height="4.5" rx="1" fill={color} opacity={on.includes(i) ? 1 : 0.35} />
      ))}
    </svg>
  );
}

export function FolderIcon() {
  return (
    <svg viewBox="0 0 20 16" className="h-[16.3px] w-5" aria-hidden>
      <defs>
        <linearGradient id="ab-folder-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3e9fdf" />
          <stop offset="1" stopColor="#2b88d2" />
        </linearGradient>
        <linearGradient id="ab-folder-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#74c9f9" />
          <stop offset="1" stopColor="#5bb6ee" />
        </linearGradient>
      </defs>
      <path d="M2 0h4.6c.7 0 1.2.2 1.7.6l.9.8c.4.3.8.5 1.3.5H18a2 2 0 0 1 2 2V14a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2Z" fill="url(#ab-folder-back)" />
      <rect x="0" y="3.1" width="20" height="12.9" rx="2" fill="url(#ab-folder-front)" />
      <rect x="0.3" y="3.3" width="19.4" height="0.5" rx="0.25" fill="#fff" opacity="0.28" />
    </svg>
  );
}

/* ------------------------------------------------------------------ geometry */

type Geo = { w: number; aBottom: number; pTop: number; pBottom: number; oTop: number; narrow: boolean };

const colX = (w: number, n: number, i: number) => {
  const cw = (w - ROW_GAP * (n - 1)) / n;
  return i * (cw + ROW_GAP) + cw / 2;
};

/** Orthogonal line with rounded corners, running along its own lane between two rows. */
function elbow(x0: number, y0: number, x1: number, y1: number, lane: number) {
  if (Math.abs(x1 - x0) < 0.5) return { d: `M${x0} ${y0}V${y1}`, len: y1 - y0 };
  const s = Math.sign(x1 - x0);
  const r = CORNER;
  const d = `M${x0} ${y0}V${lane - r}Q${x0} ${lane} ${x0 + s * r} ${lane}H${x1 - s * r}Q${x1} ${lane} ${x1} ${lane + r}V${y1}`;
  const arc = 1.4789 * r; // quadratic quarter-turn length (≈ for this control polygon)
  return { d, len: lane - r - y0 + arc + Math.abs(x1 - x0) - 2 * r + arc + (y1 - lane - r) };
}

/* ------------------------------------------------------------------ spark */

function Spark({ d, f1, color, onProject, onDone, onEnd }: { d: string; f1: number; color: string; onProject: () => void; onDone: () => void; onEnd: () => void }) {
  const g = useRef<SVGGElement>(null);
  const cbs = useRef({ onProject, onDone, onEnd, f1 });
  cbs.current = { onProject, onDone, onEnd, f1 };
  useEffect(() => {
    let raf = 0;
    let hitProject = false;
    let hitOutput = false;
    const t0 = performance.now();
    const end = 1 + TAIL * TAIL_STEP;
    const frame = (now: number) => {
      const head = ((now - t0) / SPARK_MS) * 1;
      const paths = g.current?.children;
      if (paths) for (let i = 0; i < paths.length; i++) (paths[i] as SVGPathElement).style.strokeDashoffset = String(-(head - i * TAIL_STEP));
      if (!hitProject && head >= cbs.current.f1) { hitProject = true; cbs.current.onProject(); }
      if (!hitOutput && head >= 1) { hitOutput = true; cbs.current.onDone(); }
      if (head < end) raf = requestAnimationFrame(frame);
      else cbs.current.onEnd();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <g ref={g} className="ab-spark" style={{ '--tone': color } as CSSProperties}>
      {Array.from({ length: TAIL }, (_, i) => (
        <path key={i} d={d} pathLength={1} style={{ strokeDasharray: `${TAIL_STEP} 2`, strokeDashoffset: 1, strokeOpacity: 1 - i / TAIL }} />
      ))}
    </g>
  );
}

/* ------------------------------------------------------------------ board */

export function AgentBoard({ agents, projects, outputs = [], updates, onReview, title = 'Agent board', className }: AgentBoardProps) {
  const reduced = usePrefersReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const aRow = useRef<HTMLUListElement>(null);
  const pRow = useRef<HTMLUListElement>(null);
  const oRow = useRef<HTMLUListElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const routes = useRef({ top: new Set<string>(), bot: new Set<string>() });

  // Update life cycle: present at first render = already landed; later ones fly as sparks.
  const [stages, setStages] = useState<Record<string, Stage>>(() => Object.fromEntries(updates.map((u) => [u.id, 'done' as Stage])));
  const [announce, setAnnounce] = useState('');
  const [flying, setFlying] = useState<string[]>([]);
  const known = useRef(new Set(updates.map((u) => u.id)));
  useEffect(() => {
    const fresh = updates.filter((u) => !known.current.has(u.id)).map((u) => u.id);
    known.current = new Set(updates.map((u) => u.id));
    if (!reduced && fresh.length) setFlying((f) => [...f.filter((id) => known.current.has(id)), ...fresh]);
    else setFlying((f) => (f.every((id) => known.current.has(id)) ? f : f.filter((id) => known.current.has(id))));
    setStages((prev) => {
      const next: Record<string, Stage> = {};
      let changed = false;
      for (const u of updates) {
        next[u.id] = prev[u.id] ?? (reduced ? 'done' : 'flight');
        if (!prev[u.id]) changed = true;
      }
      if (Object.keys(prev).length !== updates.length) changed = true;
      return changed ? next : prev;
    });
  }, [updates, reduced]);

  const agentById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  // Landings are collected and applied once per frame, so sparks arriving together never flash an in-between note.
  const pending = useRef<{ u: BoardUpdate; stage: Stage }[]>([]);
  const flushRaf = useRef(0);
  const names = useRef({ agentById, projectById });
  names.current = { agentById, projectById };
  useEffect(() => () => cancelAnimationFrame(flushRaf.current), []);
  const land = useCallback((u: BoardUpdate, stage: Stage) => {
    pending.current.push({ u, stage });
    if (flushRaf.current) return;
    flushRaf.current = requestAnimationFrame(() => {
      flushRaf.current = 0;
      const batch = pending.current;
      pending.current = [];
      setStages((s) => {
        let next = s;
        for (const { u: x, stage: st } of batch) if (next[x.id] && next[x.id] !== 'done') next = { ...next, [x.id]: st };
        return next;
      });
      const lastP = [...batch].reverse().find((b) => b.stage === 'project');
      if (lastP) {
        const { agentById: a, projectById: p } = names.current;
        setAnnounce(`${a.get(lastP.u.agent)?.name ?? lastP.u.agent}: ${lastP.u.text} in ${p.get(lastP.u.project)?.name ?? lastP.u.project}`);
      }
    });
  }, []);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const a = aRow.current, p = pRow.current, o = oRow.current;
      if (!a || !p) return;
      setGeo({
        w: el.clientWidth,
        aBottom: a.offsetTop + a.offsetHeight,
        pTop: p.offsetTop,
        pBottom: p.offsetTop + p.offsetHeight,
        oTop: o ? o.offsetTop : 0,
        narrow: el.clientWidth < 600,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [outputs.length]);

  const landedP = (u: BoardUpdate) => stages[u.id] === 'project' || stages[u.id] === 'done';
  const landedO = (u: BoardUpdate) => stages[u.id] === 'done';

  // ---- lines
  const lines = useMemo(() => {
    if (!geo || geo.narrow) return null;
    const nA = agents.length, nP = projects.length, nO = outputs.length;
    const aIdx = new Map(agents.map((a, i) => [a.id, i]));
    const pIdx = new Map(projects.map((p, i) => [p.id, i]));
    const oIdx = new Map(outputs.map((o, i) => [o.id, i]));
    const midTop = (geo.aBottom + geo.pTop) / 2;
    const midBot = (geo.pBottom + geo.oTop) / 2;
    const top = (ai: number, pi: number) => elbow(colX(geo.w, nA, ai), geo.aBottom, colX(geo.w, nP, pi), geo.pTop, midTop + LANE_STEP * (ai - (nA - 1) / 2));
    const bot = (pi: number, oi: number) => elbow(colX(geo.w, nP, pi), geo.pBottom, colX(geo.w, nO, oi), geo.oTop, midBot + LANE_STEP * (pi - (nP - 1) / 2));
    // Routes stay on the board once used (a reset of the updates keeps the lines drawn).
    for (const u of updates) {
      routes.current.top.add(`${u.agent}>${u.project}`);
      if (u.output) routes.current.bot.add(`${u.project}>${u.output}`);
    }
    const topWires = new Map<string, { d: string; agent: BoardAgent; project: BoardProject }>();
    const botWires = new Map<string, { d: string }>();
    const ports = new Map<string, { x: number; y: number; tones: Set<string> }>();
    const port = (x: number, y: number, tone: string) => {
      const key = `${x.toFixed(2)}:${y}`;
      if (!ports.has(key)) ports.set(key, { x, y, tones: new Set() });
      ports.get(key)!.tones.add(tone);
    };
    const sparks: { u: BoardUpdate; d: string; f1: number; color: string }[] = [];
    for (const k of routes.current.top) {
      const [aId, pId] = k.split('>');
      const ai = aIdx.get(aId), pi = pIdx.get(pId);
      if (ai === undefined || pi === undefined) continue;
      const agent = agents[ai], project = projects[pi];
      topWires.set(k, { d: top(ai, pi).d, agent, project });
      port(colX(geo.w, nA, ai), geo.aBottom, toneOf(agent));
      port(colX(geo.w, nP, pi), geo.pTop, project.needs ? 'needs' : toneOf(agent));
    }
    for (const k of routes.current.bot) {
      const [pId, oId] = k.split('>');
      const pi = pIdx.get(pId), oi = oIdx.get(oId);
      if (pi === undefined || oi === undefined) continue;
      botWires.set(k, { d: bot(pi, oi).d });
      port(colX(geo.w, nP, pi), geo.pBottom, 'neutral');
      port(colX(geo.w, nO, oi), geo.oTop, 'neutral');
    }
    for (const u of updates) {
      const ai = aIdx.get(u.agent), pi = pIdx.get(u.project);
      if (ai === undefined || pi === undefined) continue;
      if (!flying.includes(u.id)) continue;
      const agent = agents[ai];
      const t = top(ai, pi);
      const oi = u.output ? oIdx.get(u.output) : undefined;
      let full = t.d, total = t.len;
      if (oi !== undefined) {
        const b = bot(pi, oi);
        full = `${t.d}L${colX(geo.w, nP, pi)} ${geo.pBottom}${b.d.replace(/^M[^VHQL]+/, '')}`;
        total = t.len + (geo.pBottom - geo.pTop) + b.len;
      }
      sparks.push({ u, d: full, f1: t.len / total, color: toneOf(agent) });
    }
    return { topWires, botWires, ports, sparks };
  }, [geo, agents, projects, outputs, updates, flying]);

  const toneVar = (c: string): CSSProperties => ({ '--tone': c } as CSSProperties);

  // ---- derived counts
  const agentCount = (id: string) => updates.filter((u) => u.agent === id && landedP(u)).length;
  const projectUpdates = (id: string) => updates.filter((u) => u.project === id && landedP(u));
  const outputUpdates = (id: string) => updates.filter((u) => u.output === id && landedO(u));

  return (
      <section aria-label={title} className={cn('aui-agent-board relative w-full', className)}>
        <div ref={stageRef} className={cn('relative grid gap-y-[72px]', geo?.narrow && 'gap-y-4')}>
          {lines && (
            <>
              <svg className="ab-wires pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden>
                {[...lines.topWires.entries()].map(([k, w]) => (
                  <path key={k} d={w.d} pathLength={1} className="ab-wire" data-needs={w.project.needs ? '' : undefined} style={toneVar(toneOf(w.agent))} />
                ))}
                {[...lines.botWires.entries()].map(([k, w]) => (
                  <path key={k} d={w.d} pathLength={1} className="ab-wire ab-wire-neutral" />
                ))}
                {lines.sparks.map((s) => (
                  <Spark key={s.u.id} d={s.d} f1={s.f1} color={s.color} onProject={() => land(s.u, 'project')} onDone={() => land(s.u, 'done')} onEnd={() => setFlying((f) => f.filter((id) => id !== s.u.id))} />
                ))}
              </svg>
              <svg className="ab-wires pointer-events-none absolute inset-0 z-[3] size-full overflow-visible" aria-hidden>
                {[...lines.ports.entries()].map(([k, p]) => {
                  const tones = [...p.tones];
                  const needs = tones.includes('needs');
                  const one = tones.length === 1 && tones[0] !== 'neutral' ? tones[0] : undefined;
                  return <circle key={k} cx={p.x} cy={p.y} r={2.5} className={cn('ab-port', !one && !needs && 'ab-port-neutral')} data-needs={needs ? '' : undefined} style={one ? toneVar(one) : undefined} />;
                })}
              </svg>
            </>
          )}

          {/* agents */}
          <ul ref={aRow} aria-label="Agents" className={cn('relative z-[2] grid gap-2.5', geo?.narrow && '!grid-cols-2')} style={{ gridTemplateColumns: `repeat(${agents.length}, minmax(0, 1fr))` }}>
            {agents.map((a) => {
              const n = agentCount(a.id);
              const working = a.status === 'working';
              const label = plural(n, 'update', 'updates');
              return (
                <li key={a.id} className="min-w-0">
                  <div tabIndex={0} aria-label={`${a.name}: ${working ? 'working' : 'idle'}, ${label}`} className="ab-card flex h-12 items-center gap-[9px] rounded-xl bg-card pr-2.5 pl-3 shadow-aui-card">
                    <span className="grid size-5 shrink-0 place-items-center" aria-hidden>{a.logo ?? <PixelMark color={toneOf(a)} />}</span>
                    <span className="grid min-w-0 flex-1" aria-hidden>
                      <b title={a.name} className="truncate text-[13px] leading-4 font-[500] text-foreground">{a.name}</b>
                      <span className="overflow-hidden text-xs leading-4 text-muted-foreground tabular-nums">
                        <Swap k={label}>{label}</Swap>
                      </span>
                    </span>
                    <i className={cn('ab-dot size-1.5 shrink-0 rounded-full', working && 'ab-dot-working')} aria-hidden />
                  </div>
                </li>
              );
            })}
          </ul>

          {/* projects */}
          <ul ref={pRow} aria-label="Projects" className={cn('relative z-[2] grid gap-2.5', geo?.narrow && '!grid-cols-1')} style={{ gridTemplateColumns: `repeat(${projects.length}, minmax(0, 1fr))` }}>
            {projects.map((p) => {
              const list = projectUpdates(p.id);
              const latest = list[list.length - 1];
              const latestAgent = latest && agentById.get(latest.agent);
              const needs = p.needs;
              const asker = needs?.agent ? agentById.get(needs.agent) : undefined;
              const crew = agents.filter((a) => list.some((u) => u.agent === a.id));
              const bars = list.slice(-BAR_SLOTS);
              const count = plural(list.length, 'update', 'updates');
              const label = needs ? `${p.name}, needs you: ${needs.text}` : latest ? `${p.name}, last update: ${latest.text}` : p.name;
              const noteKey = needs ? `needs:${needs.text}` : latest ? latest.id : 'empty';
              return (
                <li key={p.id} className="min-w-0">
                  <div tabIndex={0} aria-label={label} data-needs={needs ? '' : undefined} className="ab-card ab-project grid gap-2.5 rounded-xl bg-card p-1.5 shadow-aui-card">
                    <div className="flex items-center gap-2 px-1.5 pt-1.5" aria-hidden>
                      <span className="grid size-5 shrink-0 place-items-center">{p.logo ?? <PixelMark color={TONES.gray} />}</span>
                      <span className="grid min-w-0 flex-1">
                        <b title={p.name} className="truncate text-[13px] leading-4 font-[500] text-foreground">{p.name}</b>
                        {p.source && <span className="truncate text-xs leading-4 text-muted-foreground">{p.source}</span>}
                      </span>
                      {needs && <i className="ab-dot ab-dot-needs size-1.5 shrink-0 self-start mt-1 mr-1.5 rounded-full" />}
                    </div>
                    <div className="ab-last h-[74px] rounded-lg px-2.5" aria-hidden>
                      <Swap k={noteKey} className="grid h-full" layerClassName="overflow-hidden">
                        {needs ? (
                          <span className="ab-note grid gap-0.5 pt-[9px]">
                            <span className="ab-needs-text truncate text-[11px] leading-4 font-[500]">{asker ? `${asker.name} asks` : 'Waiting for you'}</span>
                            <span className="ab-needs-text line-clamp-2 text-xs leading-[18px]">{needs.text}</span>
                          </span>
                        ) : latest ? (
                          <span className="ab-note grid gap-0.5 pt-[9px]">
                            <span className="ab-by truncate text-[11px] leading-4 font-[500]" style={toneVar(toneOf(latestAgent))}>{latestAgent?.name ?? latest.agent}</span>
                            <span title={latest.text} className="ab-note-text line-clamp-2 text-xs leading-[18px]">{latest.text}</span>
                          </span>
                        ) : (
                          <span className="grid pt-[9px] text-xs leading-[18px] text-muted-foreground">No updates yet</span>
                        )}
                      </Swap>
                    </div>
                    <div className="flex h-4 items-end gap-[3px] px-1.5" aria-hidden>
                      {Array.from({ length: BAR_SLOTS - bars.length }, (_, i) => <i key={`e${i}`} className="ab-bar-empty h-4 min-w-0 flex-1 rounded-[2px]" />)}
                      {bars.map((u) => <i key={u.id} className="ab-bar h-4 min-w-0 flex-1 rounded-[2px]" style={toneVar(toneOf(agentById.get(u.agent)))} />)}
                    </div>
                    <div className="relative flex h-6 items-center justify-between gap-2 pr-0.5 pb-0.5 pl-1.5">
                      {needs ? (
                        <>
                          <span className="ab-needs-text ab-pop text-xs leading-5 font-[500]">Needs you</span>
                          <Button
                            type="button"
                            onClick={() => onReview?.(p)}
                            className="ab-pop h-6 cursor-pointer rounded-[7px] bg-foreground px-2.5 py-0 text-xs leading-5 font-[500] text-card shadow-none transition-[opacity] duration-[140ms] ease-[ease] hover:bg-foreground hover:opacity-[.86]"
                          >
                            Review
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className="flex overflow-hidden p-0.5" aria-hidden>
                            {crew.map((a, i) => (
                              <Avatar key={a.id} className={cn('ab-crew size-[22px] bg-card', i > 0 && '-ml-[5px]')}>
                                <AvatarFallback className="grid place-items-center bg-card [&>svg]:!size-3.5">{a.logo ?? <PixelMark color={toneOf(a)} />}</AvatarFallback>
                              </Avatar>
                            ))}
                          </span>
                          <span className="text-xs leading-5 text-muted-foreground tabular-nums" aria-hidden>
                            <Swap k={count}>{count}</Swap>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* outputs */}
          {outputs.length > 0 && (
            <ul ref={oRow} aria-label="Outputs" className={cn('relative z-[2] grid gap-2.5', geo?.narrow && '!grid-cols-2')} style={{ gridTemplateColumns: `repeat(${outputs.length}, minmax(0, 1fr))` }}>
              {outputs.map((o) => {
                const list = outputUpdates(o.id);
                const latest = list[list.length - 1];
                const label = latest?.ref ? `${o.name}: ${list.length}, latest ${latest.ref}` : `${o.name}: ${list.length}`;
                return (
                  <li key={o.id} className="min-w-0">
                    <div tabIndex={0} aria-label={label} className="ab-card flex h-12 items-center gap-[9px] rounded-xl bg-card pr-2.5 pl-3 shadow-aui-card">
                      <span className="grid size-5 shrink-0 place-items-center" aria-hidden>{o.icon ?? <FolderIcon />}</span>
                      <span className="grid min-w-0 flex-1" aria-hidden>
                        <b title={o.name} className="truncate text-[13px] leading-4 font-[500] text-foreground">{o.name}</b>
                        <span className="overflow-hidden text-xs leading-4 text-muted-foreground tabular-nums">
                          <Swap k={`${list.length}:${latest?.ref ?? ''}`} layerClassName="truncate">
                            {list.length} today{latest?.ref && <span className="ab-ref"> · {latest.ref}</span>}
                          </Swap>
                        </span>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <p aria-live="polite" className="ab-ref sr-only top-0 left-0">{announce}</p>
      </section>
  );
}

export default AgentBoard;
