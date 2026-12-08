import {
  useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode,
} from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from '../../../lib/utils';
import { Popover, PopoverAnchor } from '../../../components/ui/popover';
import { Button } from '../../../components/ui/button';
import './agent-org-chart.css';

export type OrgStatus = 'working' | 'waiting' | 'idle';
export type OrgTool = { name: string; logo?: ReactNode };

export type OrgNode = {
  id: string;
  kind: 'person' | 'agent';
  name: string;
  /** Whom it reports to – a manager, an owner, or the agent a sub-agent runs under. None: it sits at the top. */
  parent?: string;
  /** People: their role. */
  role?: string;
  /** People: a photo URL or any element. Without it the person shows the full pixel mark. */
  avatar?: string | ReactNode;
  /** Agents: the model name, shown with its maker's logo. */
  model?: string;
  /** 12px logo before the model (or role). */
  logo?: ReactNode;
  tools?: OrgTool[];
  status?: OrgStatus;
  /** What it is doing now – shown in the details. */
  task?: string;
  /** Accent of an agent: any CSS colour or var(--ui-aocc-p1…p5). Defaults to the palette in order. */
  color?: string;
  /** 3×3 pixel mark of an agent, row by row (1 = lit). Defaults to one derived from the id. */
  mark?: number[];
};

export type OrgEscalation = { id: string; from: string; to?: string; label?: string };

export type AgentOrgChartProps = Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  nodes: OrgNode[];
  escalations?: OrgEscalation[];
  onApprove?: (escalation: OrgEscalation) => void;
  onReply?: (escalation: OrgEscalation) => void;
  title?: string;
};

const W = 182; // card width
const H = 80; // card height
const GAP = 14; // between siblings
const VGAP = 36; // between levels
const INDENT = 28; // list mode
const LGAP = 12; // list mode row gap
const TRAVEL = 1400; // ms an escalation needs to reach its person

const MARKS = [
  [1, 1, 1, 0, 1, 0, 1, 1, 1],
  [0, 0, 0, 1, 0, 1, 1, 1, 1],
  [0, 1, 0, 1, 1, 1, 1, 0, 1],
  [1, 0, 1, 1, 1, 1, 0, 1, 0],
  [1, 0, 1, 0, 1, 0, 1, 0, 1],
  [0, 1, 0, 1, 0, 1, 0, 1, 0],
];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ small parts */

function Mark({ cells, busy, idle, scale }: { cells: number[]; busy?: boolean; idle?: boolean; scale?: number }) {
  return (
    <span
      className="aocc-mark grid size-4 grid-cols-[3px_3px_3px] content-center justify-center gap-[1.5px]"
      style={scale ? { transform: `scale(${scale})` } : undefined}
      data-busy={busy ? '' : undefined}
      data-idle={idle ? '' : undefined}
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i key={i} className="block size-[3px]" data-off={on ? undefined : ''} style={{ '--d': `${(Math.floor(i / 3) + (i % 3)) * 120}ms` } as CSSProperties} />
      ))}
    </span>
  );
}

type Info = OrgNode & {
  depth: number; index: number; kids: string[]; status: OrgStatus; cells: number[]; c?: string;
  owner?: string; agents: string[];
};

/** The square or round thing on the left of a card: a person's face or an agent's pixel mark. */
function Lead({ n, size, dot }: { n: Info; size: 30 | 28 | 18 | 14; dot?: 'agent' | 'person' }) {
  const person = n.kind === 'person';
  const radius = person ? '50%' : size >= 28 ? 8 : size === 18 ? 5 : 3.5;
  const scale = size >= 28 ? undefined : size === 18 ? 0.68 : 0.58;
  return (
    <span
      className="aocc-lead relative grid shrink-0 place-items-center"
      data-kind={n.kind}
      style={{ width: size, height: size, borderRadius: radius, '--c': n.c } as CSSProperties}
    >
      {person && n.avatar ? (
        typeof n.avatar === 'string'
          ? <img src={n.avatar} alt="" className="size-full rounded-full object-cover" />
          : <span className="aocc-face block size-full overflow-hidden rounded-full [&>svg]:size-full">{n.avatar}</span>
      ) : (
        <Mark cells={person ? [1, 1, 1, 1, 1, 1, 1, 1, 1] : n.cells} busy={!person && n.status === 'working'} idle={!person && n.status === 'idle'} scale={scale} />
      )}
      {dot && (
        <span
          className="aocc-dot absolute rounded-full"
          style={dot === 'agent'
            ? { width: 9, height: 9, left: 23, top: -2, '--ring': '2px' } as CSSProperties
            : { width: 7, height: 7, left: 23, top: 0 }}
        />
      )}
    </span>
  );
}

function Tiles({ tools, max = 3 }: { tools: OrgTool[]; max?: number }) {
  const shown = tools.slice(0, max);
  return (
    <span className="aocc-tiles flex items-center" aria-hidden="true">
      {shown.map((t, i) => (
        <span key={t.name} className={cn('aocc-tile relative grid size-[18px] place-items-center rounded-[5px] bg-white', i > 0 && '-ml-[5px]')} style={{ zIndex: shown.length - i }}>
          <span className="grid size-[11px] place-items-center [&>svg]:size-[11px]">{t.logo}</span>
        </span>
      ))}
      {tools.length > max && <span className="ml-1 text-[11.5px] leading-4 font-medium text-[var(--oc-mute)]">+{tools.length - max}</span>}
    </span>
  );
}

function Status({ s, badge }: { s: OrgStatus; badge?: boolean }) {
  const label = s === 'working' ? 'Working' : s === 'waiting' ? 'Waiting' : 'Idle';
  return (
    <span
      className={cn(
        'aocc-status ml-auto shrink-0 font-medium whitespace-nowrap',
        badge ? 'h-5 rounded-[6px] px-1.5 text-xs leading-5' : s === 'waiting' ? '-mr-1 h-[18px] rounded-[5px] px-[5px] text-[11.5px] leading-[18px]' : 'text-[11.5px] leading-4',
      )}
      data-status={s}
      data-badge={badge ? '' : undefined}
    >
      {label}
    </span>
  );
}

function Roll({ value }: { value: number }) {
  return (
    <span className="aocc-roll inline-flex overflow-hidden align-top">
      <span key={value} className="inline-block">{value}</span>
    </span>
  );
}

function Who({ n }: { n: Info }) {
  return (
    <span className="aocc-who inline-flex items-center gap-1.5">
      <Lead n={n} size={18} />
      <span className="truncate text-[var(--oc-strong)]">{n.name}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ the chart */

export function AgentOrgChart({
  nodes, escalations = [], onApprove, onReply, title = 'Org chart', className, ...rest
}: AgentOrgChartProps) {
  const titleId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef(new Map<string, HTMLDivElement>());
  const approveRef = useRef<HTMLButtonElement>(null);

  /* --- structure ------------------------------------------------------- */
  const { info, order, roots } = useMemo(() => {
    const ids = new Set(nodes.map((n) => n.id));
    const kids = new Map<string, string[]>();
    const roots: string[] = [];
    for (const n of nodes) {
      if (n.parent && ids.has(n.parent)) kids.set(n.parent, [...(kids.get(n.parent) ?? []), n.id]);
      else roots.push(n.id);
    }
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const info = new Map<string, Info>();
    const order: string[] = [];
    let agentNo = 0;
    const visit = (id: string, depth: number, owner?: string) => {
      const n = byId.get(id)!;
      const isAgent = n.kind === 'agent';
      const c = isAgent ? (n.color ?? `var(--ui-aocc-p${(agentNo++ % 5) + 1})`) : undefined;
      info.set(id, {
        ...n, depth, index: order.length, kids: kids.get(id) ?? [], status: n.status ?? 'working',
        cells: n.mark ?? MARKS[hash(n.id) % MARKS.length], c, owner: isAgent ? owner : undefined, agents: [],
      });
      order.push(id);
      for (const k of kids.get(id) ?? []) visit(k, depth + 1, n.kind === 'person' ? id : owner);
    };
    roots.forEach((r) => visit(r, 0));
    // agents a person owns (their own and the sub-agents under them)
    for (const id of order) { const n = info.get(id)!; if (n.owner) info.get(n.owner)!.agents.push(id); }
    return { info, order, roots };
  }, [nodes]);

  /* --- escalations ----------------------------------------------------- */
  const escs = useMemo(() => escalations.filter((e) => info.get(e.from)).map((e) => {
    let to = e.to;
    if (!to) { let p = info.get(e.from)!.parent; while (p && info.get(p)?.kind !== 'person') p = info.get(p)?.parent; to = p; }
    return { ...e, to };
  }).filter((e) => e.to && info.get(e.to)), [escalations, info]);

  const [arrived, setArrived] = useState<Set<string>>(() => new Set(escalations.map((e) => e.id)));
  const seen = useRef<Set<string>>(new Set(escalations.map((e) => e.id)));
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [announce, setAnnounce] = useState('');
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    for (const e of escs) {
      if (seen.current.has(e.id)) continue;
      seen.current.add(e.id);
      setFresh((s) => new Set(s).add(e.id));
      setAnnounce(`${info.get(e.from)!.name} asks ${info.get(e.to!)!.name}${e.label ? `: ${e.label}` : ''}`);
      timers.current.push(window.setTimeout(() => setArrived((s) => new Set(s).add(e.id)), reducedMotion() ? 0 : TRAVEL));
    }
  }, [escs, info]);

  const waitingAgents = new Set(escs.map((e) => e.from));
  const statusOf = (n: Info): OrgStatus => (n.kind === 'agent' && waitingAgents.has(n.id) ? 'waiting' : n.status);
  const asksOf = (id: string) => escs.filter((e) => e.to === id && arrived.has(e.id));
  const pendingFor = (id: string) => escs.filter((e) => e.to === id);

  /* --- layout ---------------------------------------------------------- */
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = chartRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(() => {
    const span = new Map<string, number>();
    const measure = (id: string): number => {
      const k = info.get(id)!.kids;
      const w = k.length ? Math.max(W, k.reduce((s, c) => s + measure(c), 0) + GAP * (k.length - 1)) : W;
      span.set(id, w);
      return w;
    };
    const total = roots.reduce((s, r) => s + measure(r), 0) + GAP * Math.max(0, roots.length - 1);
    const tree = width === 0 || width >= total;
    const pos = new Map<string, { x: number; y: number }>();
    let height = 0;
    if (tree) {
      const place = (id: string, left: number) => {
        const n = info.get(id)!;
        const s = span.get(id)!;
        const y = n.depth * (H + VGAP);
        pos.set(id, { x: left + (s - W) / 2, y });
        height = Math.max(height, y + H);
        const kw = n.kids.reduce((a, c) => a + span.get(c)!, 0) + GAP * Math.max(0, n.kids.length - 1);
        let x = left + (s - kw) / 2;
        for (const c of n.kids) { place(c, x); x += span.get(c)! + GAP; }
      };
      let x = ((width || total) - total) / 2;
      for (const r of roots) { place(r, x); x += span.get(r)! + GAP; }
    } else {
      order.forEach((id, i) => { pos.set(id, { x: info.get(id)!.depth * INDENT, y: i * (H + LGAP) }); });
      height = order.length * (H + LGAP) - LGAP;
    }
    return { tree, pos, height };
  }, [info, order, roots, width]);

  /** Line from a parent to one child, plus the arrow at the child. */
  const edgeOf = useCallback((pid: string, cid: string) => {
    const p = layout.pos.get(pid)!; const c = layout.pos.get(cid)!;
    if (layout.tree) {
      const px = p.x + W / 2, pb = p.y + H, cx = c.x + W / 2, mid = pb + 18;
      const dir = cx > px ? 1 : -1;
      const d = cx === px
        ? `M${px},${pb} L${cx},${pb + 30}`
        : `M${px},${pb} L${px},${pb + 10} Q${px},${mid} ${px + 8 * dir},${mid} L${cx - 6 * dir},${mid} Q${cx},${mid} ${cx},${mid + 6} L${cx},${pb + 30}`;
      return { d, head: `M${cx - 4},${pb + 29}L${cx},${pb + 36}L${cx + 4},${pb + 29}Z`, port: { x: px, y: pb } };
    }
    const px = p.x + 14, pb = p.y + H, cy = c.y + H / 2, cx = c.x;
    return {
      d: `M${px},${pb} L${px},${cy - 6} Q${px},${cy} ${px + 6},${cy} L${cx - 6},${cy}`,
      head: `M${cx - 7},${cy - 4}L${cx},${cy}L${cx - 7},${cy + 4}Z`,
      port: { x: px, y: pb },
    };
  }, [layout]);

  /** The way an escalation travels: from the agent up the lines to its person. */
  const escPath = useCallback((from: string, to: string) => {
    const hops: [string, string][] = [];
    let id = from;
    while (id !== to) { const p = info.get(id)?.parent; if (!p) break; hops.push([id, p]); id = p; }
    let d = ''; const tips: string[] = []; const ports: string[] = [];
    hops.forEach(([cid, pid], i) => {
      const c = layout.pos.get(cid)!; const p = layout.pos.get(pid)!;
      tips.push(cid); ports.push(pid);
      if (layout.tree) {
        const cx = c.x + W / 2, ct = c.y, px = p.x + W / 2, pb = p.y + H, mid = ct - 18;
        const dir = px > cx ? 1 : -1;
        if (i === 0) d += `M${cx},${ct}`; else d += ` L${cx},${ct}`;
        d += cx === px ? ` L${px},${pb}` : ` L${cx},${ct - 10} Q${cx},${mid} ${cx + 8 * dir},${mid} L${px - 8 * dir},${mid} Q${px},${mid} ${px},${mid - 8} L${px},${pb}`;
        if (i < hops.length - 1) d += ` L${px},${p.y}`;
      } else {
        const cy = c.y + H / 2, px = p.x + 14, pb = p.y + H;
        if (i === 0) d += `M${c.x},${cy}`; else d += ` L${c.x},${cy}`;
        d += ` L${px + 6},${cy} Q${px},${cy} ${px},${cy - 6} L${px},${pb}`;
        if (i < hops.length - 1) d += ` L${px},${p.y + H / 2} L${p.x},${p.y + H / 2}`;
      }
    });
    return { d, tips, ports };
  }, [info, layout]);

  // path lengths, measured once drawn
  const [lens, setLens] = useState<Record<string, number>>({});
  const escPathRefs = useRef(new Map<string, SVGPathElement>());
  useLayoutEffect(() => {
    const next: Record<string, number> = {};
    escPathRefs.current.forEach((el, id) => { next[id] = Math.round(el.getTotalLength() * 1000) / 1000; });
    if (JSON.stringify(next) !== JSON.stringify(lens)) setLens(next);
  });

  /* --- pointing, focus, details ---------------------------------------- */
  const [hover, setHover] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string>(() => order[0]);
  const [focusIn, setFocusIn] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const openByKey = useRef(false);
  const active = hover ?? open ?? (focusIn ? focusId : null);
  const chain = useMemo(() => {
    const s = new Set<string>();
    let id: string | undefined = active ?? undefined;
    while (id && info.get(id)) { s.add(id); id = info.get(id)!.parent; }
    return s;
  }, [active, info]);
  useEffect(() => { if (!info.has(focusId) && order.length) setFocusId(order[0]); }, [info, order, focusId]);

  const focusCard = (id: string | undefined) => {
    if (!id) return;
    setFocusId(id);
    cardRefs.current.get(id)?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>, id: string) => {
    const n = info.get(id)!;
    const siblings = n.parent ? info.get(n.parent)!.kids : roots;
    const si = siblings.indexOf(id);
    const oi = order.indexOf(id);
    const up = () => focusCard(n.parent);
    const down = () => focusCard(n.kids[0]);
    const map: Record<string, () => void> = layout.tree
      ? { ArrowUp: up, ArrowDown: down, ArrowLeft: () => focusCard(siblings[si - 1]), ArrowRight: () => focusCard(siblings[si + 1]) }
      : { ArrowUp: () => focusCard(order[oi - 1]), ArrowDown: () => focusCard(order[oi + 1]), ArrowLeft: up, ArrowRight: down };
    map.Home = () => focusCard(order[0]);
    map.End = () => focusCard(order[order.length - 1]);
    if (map[e.key]) { e.preventDefault(); map[e.key](); return; }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openByKey.current = true;
      setOpen((o) => (o === id ? null : id));
    }
  };

  /* --- render ---------------------------------------------------------- */
  const people = order.filter((id) => info.get(id)!.kind === 'person').length;
  const agentIds = order.filter((id) => info.get(id)!.kind === 'agent');
  const working = agentIds.filter((id) => statusOf(info.get(id)!) === 'working').length;
  const waiting = escs.length;

  const edges = order.flatMap((id) => info.get(id)!.kids.map((k) => [id, k] as [string, string]));
  const escGeo = escs.map((e) => ({ e, ...escPath(e.from, e.to!) }));
  const escTips = new Set(escGeo.flatMap((g) => g.tips));
  const escPorts = new Set(escGeo.flatMap((g) => g.ports));
  const ringAt = useRef(new Map<string, string>());

  const openNode = open ? info.get(open) : undefined;

  return (
    <section
      ref={rootRef}
      aria-labelledby={titleId}
      data-mode={layout.tree ? 'tree' : 'list'}
      data-active={active ? '' : undefined}
      className={cn('aui-agent-org-chart relative grid w-full rounded-[10px] px-4 pt-3.5 pb-4 text-[13px] leading-5', className)}
      {...rest}
    >
      <header className="mb-[18px] flex h-5 items-center gap-2">
        <span id={titleId} className="truncate font-medium text-[var(--oc-title)]">{title}</span>
        <span className="ml-auto flex shrink-0 items-center gap-2">
          {waiting > 0 && (
            <span className="aocc-badge aocc-amber-pill inline-block [&>.aocc-roll]:mr-[3px] h-5 rounded-[6px] px-[7px] text-xs leading-5 font-medium whitespace-nowrap">
              <Roll value={waiting} /> waiting
            </span>
          )}
          <span className="text-xs leading-4 text-[var(--oc-mute)]">
            {people} people · <Roll value={working} />/{agentIds.length} working
          </span>
        </span>
      </header>

      <div ref={chartRef} role="tree" aria-labelledby={titleId} className="relative" style={{ height: layout.height }}>
        {/* lines under the cards */}
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width="100%" height={layout.height} aria-hidden="true">
          {edges.map(([p, c], k) => {
            const g = edgeOf(p, c);
            const on = chain.has(p) && chain.has(c);
            return (
              <g key={`${p}-${c}`} className="aocc-edge" data-on={on ? '' : undefined}>
                <path className="aocc-draw" d={g.d} pathLength={1} style={{ '--d': `${160 + k * 60}ms` } as CSSProperties} />
              </g>
            );
          })}
          {escGeo.map(({ e, d }) => {
            const len = lens[e.id] ?? 0;
            const still = !fresh.has(e.id);
            return (
              <g key={e.id} className="aocc-esc" style={{ '--len': len } as CSSProperties}>
                <path ref={(el) => { if (el) escPathRefs.current.set(e.id, el); else escPathRefs.current.delete(e.id); }} className="aocc-trail" d={d} data-still={still ? '' : undefined} style={{ visibility: len ? undefined : 'hidden' }} />
                {len > 0 && (
                  <g className="aocc-light">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((k) => <path key={k} d={d} style={{ '--k': k } as CSSProperties} />)}
                  </g>
                )}
              </g>
            );
          })}
          {edges.map(([p, c], k) => {
            const g = edgeOf(p, c);
            const on = chain.has(p) && chain.has(c);
            return (
              <g key={`h-${p}-${c}`} className="aocc-edge" data-on={on ? '' : undefined} data-esc={escTips.has(c) ? '' : undefined}>
                <path className="aocc-head" d={g.head} style={{ '--d': `${640 + k * 60}ms` } as CSSProperties} />
              </g>
            );
          })}
        </svg>
        {/* highlighted chain drawn above the dimmed lines */}
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width="100%" height={layout.height} aria-hidden="true">
          {edges.filter(([p, c]) => active && chain.has(p) && chain.has(c) && !escGeo.some((g) => g.tips.includes(c))).map(([p, c]) => (
            <g key={`lit-${p}-${c}`} className="aocc-edge" data-on=""><path d={edgeOf(p, c).d} /></g>
          ))}
          {order.filter((id) => info.get(id)!.kids.length).map((id) => {
            const port = edgeOf(id, info.get(id)!.kids[0]).port;
            return (
              <circle key={`port-${id}`} className="aocc-port" cx={port.x} cy={port.y} r={3.25}
                data-on={chain.has(id) && info.get(id)!.kids.some((k) => chain.has(k)) ? '' : undefined}
                data-esc={escPorts.has(id) ? '' : undefined} />
            );
          })}
        </svg>

        {order.map((id, i) => {
          const n = info.get(id)!;
          const p = layout.pos.get(id)!;
          const st = statusOf(n);
          const asks = n.kind === 'person' ? asksOf(id) : [];
          const pending = n.kind === 'person' ? pendingFor(id) : [];
          const siblings = n.parent ? info.get(n.parent)!.kids : roots;
          const ownsAgents = n.agents.length;
          const peopleUnder = n.kids.filter((k) => info.get(k)!.kind === 'person');
          const ask = asks[0];
          if (ask && ringAt.current.get(id) !== ask.id && fresh.has(ask.id)) ringAt.current.set(id, ask.id);
          const ring = ask && ringAt.current.get(id) === ask.id;
          const label = n.kind === 'person'
            ? [n.name, n.role, ownsAgents ? `owns ${ownsAgents} agent${ownsAgents === 1 ? '' : 's'}` : peopleUnder.length ? `leads ${peopleUnder.length}` : '',
              pending.length ? `${pending.length} request${pending.length === 1 ? '' : 's'} waiting` : ''].filter(Boolean).join(', ')
            : [n.name, n.model, st === 'working' ? 'Working' : st === 'waiting' ? 'Waiting' : 'Idle', n.tools?.length ? `uses ${n.tools.map((t) => t.name).join(', ')}` : ''].filter(Boolean).join(', ');
          return (
            <div
              key={id}
              ref={(el) => { if (el) cardRefs.current.set(id, el); else cardRefs.current.delete(id); }}
              role="treeitem"
              aria-level={n.depth + 1}
              aria-setsize={siblings.length}
              aria-posinset={siblings.indexOf(id) + 1}
              aria-expanded={n.kids.length ? true : undefined}
              aria-selected={open === id}
              aria-haspopup="dialog"
              aria-label={label}
              tabIndex={focusId === id ? 0 : -1}
              data-kind={n.kind}
              data-on={(hover ?? open) === id ? '' : undefined}
              data-dim={active && !chain.has(id) ? '' : undefined}
              data-ask={ask ? '' : undefined}
              data-ring={ring ? '' : undefined}
              className="aocc-card absolute grid cursor-pointer grid-rows-[52px_28px] rounded-[10px] bg-[var(--oc-card)] outline-none select-none"
              style={{ left: p.x, top: p.y, width: W, height: H, '--i': i, '--c': n.c } as CSSProperties}
              onPointerEnter={() => setHover(id)}
              onPointerLeave={() => setHover((h) => (h === id ? null : h))}
              onFocus={() => { setFocusId(id); setFocusIn(true); }}
              onBlur={() => setFocusIn(false)}
              onClick={() => { setFocusId(id); openByKey.current = false; setOpen((o) => (o === id ? null : id)); }}
              onKeyDown={(e) => onKey(e, id)}
            >
              <span className="aocc-top flex items-center gap-[9px] rounded-[10px] px-2.5">
                <Lead n={{ ...n, status: st }} size={30} dot={n.kind === 'agent' ? (st === 'waiting' ? 'agent' : undefined) : pending.length ? 'person' : undefined} />
                <span className="grid min-w-0 flex-1">
                  <span className="truncate leading-[17px] font-medium text-[var(--oc-title)]">{n.name}</span>
                  <span className="flex min-w-0 items-center gap-1">
                    {n.logo && <span className="grid size-3 shrink-0 place-items-center text-[var(--oc-title)] [&>svg]:size-3">{n.logo}</span>}
                    <span className="truncate text-xs leading-4 text-[var(--oc-mute)]">{n.kind === 'agent' ? n.model : n.role}</span>
                  </span>
                </span>
              </span>
              <span className="aocc-foot relative flex items-center gap-1.5 overflow-hidden rounded-b-[10px] px-2.5" data-sweep={ring ? '' : undefined} key={ask ? `ask-${ask.id}` : 'plain'}>
                {n.kind === 'person' ? (
                  ask ? (
                    <span className="aocc-asking flex min-w-0 flex-1 items-center gap-1.5 text-[11.5px] leading-4 font-medium text-[var(--oc-amber-ink)]">
                      <Lead n={info.get(ask.from)!} size={18} />
                      <span className="truncate">{info.get(ask.from)!.name} asks</span>
                      <span className="ml-auto" aria-hidden="true">→</span>
                    </span>
                  ) : (
                    <>
                      <span className="flex items-center gap-0.5">
                        {(ownsAgents ? n.agents : peopleUnder).slice(0, 4).map((k) => <Lead key={k} n={{ ...info.get(k)!, status: statusOf(info.get(k)!) }} size={14} />)}
                      </span>
                      <span className="truncate text-[11.5px] leading-4 font-medium text-[var(--oc-sub)]">
                        {ownsAgents ? `Owns ${ownsAgents} agent${ownsAgents === 1 ? '' : 's'}` : peopleUnder.length ? `Leads ${peopleUnder.length} ${peopleUnder.length === 1 ? 'person' : 'people'}` : n.role}
                      </span>
                    </>
                  )
                ) : (
                  <>
                    {n.tools?.length ? <Tiles tools={n.tools} /> : null}
                    <Status s={st} />
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>

      <span role="status" aria-live="polite" className="absolute top-0 left-0 h-px w-px overflow-hidden whitespace-nowrap [clip-path:inset(50%)]">{announce}</span>

      <Popover open={!!openNode} onOpenChange={(o) => { if (!o) setOpen(null); }}>
        <PopoverAnchor virtualRef={{ current: open ? cardRefs.current.get(open) ?? null : null } as never} />
        {openNode && (
          <PopoverPrimitive.Portal container={rootRef.current}>
            <PopoverPrimitive.Content
              side="bottom"
              sideOffset={8}
              collisionPadding={8}
              aria-label={`${openNode.name} – details`}
              className="aocc-pop z-20 w-[284px] rounded-xl p-3 text-xs leading-4 outline-none data-[side=top]:[--pop-dy:4px]"
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                if (openByKey.current) (approveRef.current ?? cardRefs.current.get(openNode.id))?.focus();
              }}
              onCloseAutoFocus={(e) => { e.preventDefault(); cardRefs.current.get(openNode.id)?.focus({ preventScroll: true }); }}
              onInteractOutside={(e) => { const t = e.target as Node; if (cardRefs.current.get(openNode.id)?.contains(t)) e.preventDefault(); }}
            >
              <Details
                n={openNode}
                info={info}
                statusOf={statusOf}
                asks={pendingFor(openNode.id)}
                asking={escs.find((e) => e.from === openNode.id)}
                onApprove={onApprove}
                onReply={onReply}
                approveRef={approveRef}
                refocus={() => window.requestAnimationFrame(() => cardRefs.current.get(openNode.id)?.focus({ preventScroll: true }))}
              />
            </PopoverPrimitive.Content>
          </PopoverPrimitive.Portal>
        )}
      </Popover>
    </section>
  );
}

/* ------------------------------------------------------------------ details */

function Details({ n, info, statusOf, asks, asking, onApprove, onReply, approveRef, refocus }: {
  n: Info; info: Map<string, Info>; statusOf: (n: Info) => OrgStatus; asks: (OrgEscalation & { to?: string })[]; asking?: OrgEscalation & { to?: string };
  onApprove?: (e: OrgEscalation) => void; onReply?: (e: OrgEscalation) => void; approveRef: React.RefObject<HTMLButtonElement | null>; refocus: () => void;
}) {
  const st = statusOf(n);
  const parent = n.parent ? info.get(n.parent) : undefined;
  const facts: [string, ReactNode][] = [];
  if (n.kind === 'person') {
    if (parent) facts.push(['Reports to', <Who n={parent} />]);
  } else {
    if (n.owner) facts.push(['Owner', <Who n={info.get(n.owner)!} />]);
    if (parent && parent.kind === 'agent') facts.push(['Runs under', <Who n={{ ...parent, status: statusOf(parent) }} />]);
    if (n.task) facts.push(['Now', n.task]);
    if (asking) facts.push(['Asks', `${info.get(asking.to!)!.name}${asking.label ? ` – ${asking.label}` : ''}`]);
  }
  const list = n.kind === 'person' ? (n.parent || n.agents.length ? n.agents : []) : n.kids;
  const listLabel = n.kind === 'person' ? `Owns ${list.length} agent${list.length === 1 ? '' : 's'}` : `${list.length} sub-agent${list.length === 1 ? '' : 's'}`;
  return (
    <>
      <span className="flex items-center gap-[9px]">
        <Lead n={{ ...n, status: st }} size={28} />
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-[13px] leading-[18px] font-medium text-[var(--oc-title)]">{n.name}</span>
          <span className="flex min-w-0 items-center gap-1">
            {n.logo && <span className="grid size-3 shrink-0 place-items-center text-[var(--oc-title)] [&>svg]:size-3">{n.logo}</span>}
            <span className="truncate text-[var(--oc-mute)]">{n.kind === 'agent' ? n.model : n.role}</span>
          </span>
        </span>
        {n.kind === 'agent' && <Status s={st} badge />}
      </span>

      {asks.map((e, i) => {
        const from = info.get(e.from)!;
        return (
          <div key={e.id} className="aocc-ask mt-2.5 rounded-[9px] p-2.5">
            <span className="flex items-center gap-1.5">
              <Lead n={{ ...from, status: 'waiting' }} size={18} />
              <span className="truncate text-[var(--oc-amber-ink)]">{from.name} asks</span>
            </span>
            <span className="mt-1 block text-[13px] leading-[18px] font-medium text-[var(--oc-strong)]">{e.label}</span>
            {(onReply || onApprove) && (
              <span className="mt-2.5 flex justify-end gap-[7px]">
                {onReply && <Button type="button" variant="ghost" size="xs" className="aocc-btn h-6 rounded-[5px] px-[7px] text-xs font-medium" onClick={() => onReply(e)}>Reply</Button>}
                {onApprove && <Button ref={i === 0 ? approveRef : undefined} type="button" size="xs" data-primary="" className="aocc-btn h-6 rounded-[5px] px-[7px] text-xs font-medium" onClick={() => { onApprove(e); refocus(); }}>Approve</Button>}
              </span>
            )}
          </div>
        );
      })}

      {facts.length > 0 && (
        <dl className="aocc-sep mt-2.5 grid gap-1.5 pt-2.5">
          {facts.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[76px_1fr] gap-2 leading-[18px]">
              <dt className="text-[var(--oc-mute)]">{k}</dt>
              <dd className="min-w-0 text-[var(--oc-strong)]">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {n.kind === 'agent' && n.tools?.length ? (
        <>
          <span className="aocc-sep mt-2.5 block pt-2.5 text-[var(--oc-mute)]">Uses</span>
          <ul className="mt-[7px] grid grid-cols-2 gap-x-2.5 gap-y-1.5">
            {n.tools.map((t) => (
              <li key={t.name} className="flex h-5 min-w-0 items-center gap-[7px]">
                <Tiles tools={[t]} />
                <span className="truncate text-[var(--oc-strong)]">{t.name}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {list.length > 0 && (
        <>
          <span className="aocc-sep mt-2.5 block pt-2.5 text-[var(--oc-mute)]">{listLabel}</span>
          <ul className="mt-[5px] grid">
            {list.map((k) => {
              const a = info.get(k)!;
              const s = statusOf(a);
              return (
                <li key={k} className="flex h-[26px] items-center gap-[7px]">
                  <Lead n={{ ...a, status: s }} size={18} />
                  <span className="truncate text-[var(--oc-strong)]">{a.name}</span>
                  <span className="ml-auto grid size-3 shrink-0 place-items-center text-[var(--oc-title)] [&>svg]:size-3" aria-hidden="true">{a.logo}</span>
                  <span className="ml-1 flex"><Status s={s} /></span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
