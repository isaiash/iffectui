import {
  useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type HTMLAttributes, type ReactNode,
} from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import './agent-overlap-map.css';

export type OverlapSeverity = 'high' | 'medium' | 'low';

export type OverlapPerson = {
  id: string;
  name: string;
  /** What they are working on – shown in their agent's card. */
  note?: string;
};

export type OverlapSide = {
  personId: string;
  agentName: string;
  /** Key into `harnesses` – picks the logo shown before the agent's name. */
  harness?: string;
  /** Optional pixel mark: `pattern` is 9 chars of 1/0 (row by row), `color` any CSS colour. Derived from the name when left out. */
  mark?: { pattern?: string; color?: string };
};

export type OverlapConflict = {
  id: string;
  /** Short badge text – one or two words. */
  label: string;
  /** The full sentence, shown in the card and read by screen readers. */
  title: string;
  severity: OverlapSeverity;
  sides: OverlapSide[];
};

export type OverlapHarness = { name?: string; logo?: ReactNode };

export type AgentOverlapMapProps = Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  people: OverlapPerson[];
  conflicts: OverlapConflict[];
  harnesses?: Record<string, OverlapHarness>;
  selectedConflictId?: string | null;
  selectedPersonId?: string | null;
  highlightedConflictId?: string | null;
  onSelectConflict?: (id: string | null) => void;
  onSelectPerson?: (id: string | null) => void;
  onHighlightConflict?: (id: string | null) => void;
  /** Smallest height of the map in px. */
  height?: number;
  title?: string;
};

const SEVERITY_WORD: Record<OverlapSeverity, string> = { high: 'Needs a decision', medium: 'Heads-up', low: 'Minor' };
const AGENT_W = 196;
const AGENT_STEP = 44;
const BADGE_STEP = 40;
const EDGE = 34;
const POP_W = 272;
const POP_GAP = 6;
const NARROW = 560;

/** First word that has a letter in it: "🦊 Kit Fox" → "Kit". */
function firstName(name: string) {
  const w = name.trim().split(/\s+/).find((p) => /\p{L}/u.test(p));
  return w ?? name.trim();
}

const PALETTE = ['rgba(166, 81, 240, 0.85)', 'var(--aom-agent)', 'rgba(238, 62, 158, 0.78)', 'rgba(95, 200, 138, 0.8)', 'rgba(242, 138, 46, 0.82)', 'rgba(20, 179, 240, 0.8)'];
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function markFor(key: string, mark?: OverlapSide['mark']) {
  const h = hash(key);
  let pattern = mark?.pattern;
  if (!pattern || !/^[01]{9}$/.test(pattern)) {
    // symmetric-ish pattern with 5–8 pixels on
    const bits = Array.from({ length: 9 }, (_, i) => ((h >> i) & 1) === 1 || i === 4);
    pattern = bits.map((b) => (b ? '1' : '0')).join('');
  }
  const color = mark ? (mark.color ?? 'var(--aom-agent)') : PALETTE[(h >> 9) % PALETTE.length];
  return { pattern, color };
}

type Agent = {
  key: string;
  person: OverlapPerson;
  agentName: string;
  harness?: string;
  mark: { pattern: string; color: string };
  conflicts: string[];
};
type Conflict = Omit<OverlapConflict, 'sides'> & { agents: string[] };

type Layout = {
  agents: Agent[];
  conflicts: Conflict[];
  side: Map<string, 'left' | 'right'>;
  agentY: Map<string, number>;
  badgeY: Map<string, number>;
  mapH: number;
};

/** Agents on two columns, conflict badges in the middle, ordered by barycentre so the curves cross as little as possible. */
export function layoutMap(people: OverlapPerson[], input: OverlapConflict[], minH: number, narrow: boolean, passes = 1): Layout & { inSync: OverlapPerson[] } {
  const byPerson = new Map(people.map((p) => [p.id, p]));
  const agentMap = new Map<string, Agent>();
  const conflicts: Conflict[] = [];
  for (const c of input) {
    const keys: string[] = [];
    for (const s of c.sides) {
      const person = byPerson.get(s.personId);
      if (!person) continue;
      const key = `${s.personId}\u0000${s.agentName}`;
      if (keys.includes(key)) continue;
      keys.push(key);
      if (!agentMap.has(key)) agentMap.set(key, { key, person, agentName: s.agentName, harness: s.harness, mark: markFor(key, s.mark), conflicts: [] });
      agentMap.get(key)!.conflicts.push(c.id);
    }
    if (!keys.length) continue;
    const { sides: _s, ...rest } = c;
    conflicts.push({ ...rest, agents: keys });
  }
  // people order first, then each person's agents in order of appearance
  const agents = people.flatMap((p) => [...agentMap.values()].filter((a) => a.person.id === p.id));
  const involved = new Set(agents.map((a) => a.person.id));
  const inSync = people.filter((p) => !involved.has(p.id));

  const side = new Map<string, 'left' | 'right'>();
  // alternate sides so each column gets an even share (and someone's second agent lands across from their first)
  let left = narrow ? agents.slice() : agents.filter((_, i) => i % 2 === 0);
  let right = narrow ? [] : agents.filter((_, i) => i % 2 === 1);
  left.forEach((a) => side.set(a.key, 'left'));
  right.forEach((a) => side.set(a.key, 'right'));

  const rows = Math.max(left.length, right.length, 1);
  const spanA = (rows - 1) * AGENT_STEP;
  const spanB = (Math.max(conflicts.length, 1) - 1) * BADGE_STEP;
  const mapH = Math.max(minH, spanA + EDGE * 2, spanB + EDGE * 2);
  const mid = mapH / 2;

  const agentY = new Map<string, number>();
  const badgeY = new Map<string, number>();
  const place = () => {
    for (const col of [left, right]) {
      const top = mid - ((col.length - 1) * AGENT_STEP) / 2;
      col.forEach((a, i) => agentY.set(a.key, top + i * AGENT_STEP));
    }
    const top = mid - ((conflicts.length - 1) * BADGE_STEP) / 2;
    conflicts.forEach((c, i) => badgeY.set(c.id, top + i * BADGE_STEP));
  };
  // barycentre ordering on ranks (position within its column); ties keep the order they were given in
  const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(xs.length, 1);
  const inputIdx = new Map<string, number>();
  conflicts.forEach((c, i) => inputIdx.set(c.id, i));
  agents.forEach((a, i) => inputIdx.set(a.key, i));
  const sortBy = <T,>(xs: T[], id: (x: T) => string, key: (x: T) => number) =>
    xs.map((x) => ({ x, i: inputIdx.get(id(x))!, k: key(x) })).sort((a, b) => a.k - b.k || a.i - b.i).map((e) => e.x);
  const rank = new Map<string, number>();
  const rankAgents = () => { left.forEach((a, i) => rank.set(a.key, i)); right.forEach((a, i) => rank.set(a.key, i)); };
  const rankConflicts = () => conflicts.forEach((c, i) => rank.set(c.id, i));
  rankAgents();
  for (let pass = 0; pass <= passes; pass++) {
    conflicts.splice(0, conflicts.length, ...sortBy(conflicts, (c) => c.id, (c) => avg(c.agents.map((k) => rank.get(k)!))));
    rankConflicts();
    if (pass === passes) break;
    left = sortBy(left, (a) => a.key, (a) => avg(a.conflicts.map((id) => rank.get(id)!)));
    right = sortBy(right, (a) => a.key, (a) => avg(a.conflicts.map((id) => rank.get(id)!)));
    rankAgents();
  }
  place();
  return { agents: [...left, ...right], conflicts, side, agentY, badgeY, mapH, inSync };
}

function Mark({ pattern, color, twinkle, className }: { pattern: string; color: string; twinkle?: boolean; className?: string }) {
  return (
    <span className={cn('aom-mark', className)} data-twinkle={twinkle ? '' : undefined} style={{ '--aom-m': color } as CSSProperties} aria-hidden="true">
      {pattern.split('').map((b, i) => (
        <i key={i} data-on={b === '1' ? '' : undefined} style={{ animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 120}ms` }} />
      ))}
    </span>
  );
}

type Active = { kind: 'conflict' | 'agent'; id: string } | null;

export function AgentOverlapMap({
  people, conflicts: conflictsIn, harnesses = {}, selectedConflictId, selectedPersonId, highlightedConflictId,
  onSelectConflict, onSelectPerson, onHighlightConflict, height = 0, title = 'Agent overlaps', className, ...rest
}: AgentOverlapMapProps) {
  const titleId = useId();
  const mapRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const [width, setWidth] = useState(684);

  useLayoutEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    setWidth(el.clientWidth || 684);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 684));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const narrow = width < NARROW;

  const L = useMemo(() => layoutMap(people, conflictsIn, height, narrow), [people, conflictsIn, height, narrow]);
  const agentByKey = useMemo(() => new Map(L.agents.map((a) => [a.key, a])), [L.agents]);
  const conflictById = useMemo(() => new Map(L.conflicts.map((c) => [c.id, c])), [L.conflicts]);

  // selection – controlled or not
  const [innerConflict, setInnerConflict] = useState<string | null>(null);
  const [innerAgent, setInnerAgent] = useState<string | null>(null);
  const selConflict = selectedConflictId !== undefined ? selectedConflictId : innerConflict;
  const selAgent = useMemo(() => {
    if (selectedPersonId === undefined) return innerAgent;
    if (selectedPersonId === null) return null;
    if (innerAgent && agentByKey.get(innerAgent)?.person.id === selectedPersonId) return innerAgent;
    return L.agents.find((a) => a.person.id === selectedPersonId)?.key ?? null;
  }, [selectedPersonId, innerAgent, agentByKey, L.agents]);
  const open: Active = selConflict && conflictById.has(selConflict) ? { kind: 'conflict', id: selConflict } : selAgent && agentByKey.has(selAgent) ? { kind: 'agent', id: selAgent } : null;

  const [hover, setHover] = useState<Active>(null);
  const pointedConflict = hover?.kind === 'conflict' ? hover.id : null;
  const lastHl = useRef<string | null>(null);
  useEffect(() => {
    if (lastHl.current === pointedConflict) return;
    lastHl.current = pointedConflict;
    onHighlightConflict?.(pointedConflict);
  }, [pointedConflict, onHighlightConflict]);

  const active: Active = hover ?? (highlightedConflictId && conflictById.has(highlightedConflictId) ? { kind: 'conflict', id: highlightedConflictId } : null) ?? open;

  const lit = useMemo(() => {
    const conflicts = new Set<string>();
    const shown = new Set<string>();
    const raised = new Set<string>();
    const twinkle = new Set<string>();
    if (active?.kind === 'conflict') {
      const c = conflictById.get(active.id);
      if (c) { conflicts.add(c.id); c.agents.forEach((k) => { shown.add(k); raised.add(k); twinkle.add(k); }); }
    } else if (active?.kind === 'agent') {
      const a = agentByKey.get(active.id);
      if (a) {
        shown.add(a.key); raised.add(a.key); twinkle.add(a.key);
        for (const id of a.conflicts) { conflicts.add(id); conflictById.get(id)?.agents.forEach((k) => shown.add(k)); }
      }
    }
    return { on: !!active, conflicts, shown, raised, twinkle };
  }, [active, conflictById, agentByKey]);

  const closeCard = useCallback((refocus: boolean) => {
    if (selectedConflictId === undefined) setInnerConflict(null);
    if (selectedPersonId === undefined) setInnerAgent(null);
    if (open?.kind === 'conflict') onSelectConflict?.(null);
    if (open?.kind === 'agent') onSelectPerson?.(null);
    if (refocus) opener.current?.focus();
  }, [selectedConflictId, selectedPersonId, open, onSelectConflict, onSelectPerson]);

  const toggleConflict = (id: string, el: HTMLButtonElement) => {
    opener.current = el;
    const next = open?.kind === 'conflict' && open.id === id ? null : id;
    if (selectedConflictId === undefined) setInnerConflict(next);
    if (selectedPersonId === undefined) setInnerAgent(null);
    if (open?.kind === 'agent') onSelectPerson?.(null);
    onSelectConflict?.(next);
  };
  const toggleAgent = (key: string, el: HTMLButtonElement) => {
    opener.current = el;
    const next = open?.kind === 'agent' && open.id === key ? null : key;
    if (selectedPersonId === undefined) setInnerAgent(next);
    if (selectedConflictId === undefined) setInnerConflict(null);
    if (open?.kind === 'conflict') onSelectConflict?.(null);
    onSelectPerson?.(next ? agentByKey.get(next)!.person.id : null);
  };

  // Esc and outside clicks close the card
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); closeCard(true); } };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t)) return;
      if (t instanceof Element && t.closest('[data-aom-trigger]') && mapRef.current?.contains(t)) return;
      closeCard(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open, closeCard]);

  // geometry
  const W = width;
  const aw = narrow ? Math.min(AGENT_W, Math.max(120, W * 0.42)) : Math.min(AGENT_W, Math.max(120, (W - 200) / 2));
  const bx = narrow ? W - 48 : W / 2;
  const agentX = (k: string) => (L.side.get(k) === 'right' ? W - aw : 0);
  const curve = (k: string, cy: number) => {
    const y = L.agentY.get(k)!;
    const right = L.side.get(k) === 'right';
    const x0 = right ? W - aw : aw;
    const dx = (bx - x0) * 0.55;
    return `M${x0} ${y} C${+(x0 + dx).toFixed(1)} ${y} ${+(bx - dx).toFixed(1)} ${cy} ${bx} ${cy}`;
  };

  // card placement: below if it fits, otherwise above; never outside the map's width
  const [pop, setPop] = useState<{ left: number; top: number; above: boolean } | null>(null);
  const openKey = open ? `${open.kind}:${open.id}` : '';
  useLayoutEffect(() => {
    if (!open) { setPop(null); return; }
    const pw = Math.min(POP_W, W);
    const ph = popRef.current?.offsetHeight ?? 0;
    let left: number; let elTop: number; let elH: number;
    if (open.kind === 'conflict') {
      const y = L.badgeY.get(open.id)!;
      elTop = y - 11; elH = 22;
      left = narrow ? W - pw : bx - pw / 2;
    } else {
      const y = L.agentY.get(open.id)!;
      elTop = y - 16; elH = 32;
      left = L.side.get(open.id) === 'right' ? W - pw : 0;
    }
    left = Math.max(0, Math.min(W - pw, left));
    const below = elTop + elH + POP_GAP;
    const above = below + ph > L.mapH && elTop - POP_GAP - ph >= -40;
    setPop({ left, top: above ? elTop - POP_GAP : below, above });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey, W, L]);

  const legend = (
    <ul className="aom-legend m-0 flex list-none flex-wrap gap-x-3 gap-y-0.5 p-0" aria-label="Severity">
      {(['high', 'medium', 'low'] as const).map((s) => (
        <li key={s} className="flex items-center gap-1.5 text-xs leading-4" data-sev={s}><i className="aom-dot" aria-hidden="true" />{SEVERITY_WORD[s]}</li>
      ))}
    </ul>
  );

  const toolOf = (a: Agent, small?: boolean) => {
    const h = a.harness ? harnesses[a.harness] : undefined;
    return (
      <span className={cn('aom-tool flex min-w-0 items-center gap-[5px]', small && 'text-xs leading-4')}>
        {h?.logo && <span className="aom-logo grid size-3.5 shrink-0 place-items-center [&_svg]:size-3.5" aria-hidden="true">{h.logo}</span>}
        <span className="truncate" dir="auto">{a.agentName}</span>
      </span>
    );
  };
  const chip = (c: Conflict, className?: string) => (
    <Badge variant="secondary" className={cn('aom-chip h-[18px] max-w-[120px] shrink-0 justify-start rounded-[4px] border-0 px-1.5 py-0 text-[11px] leading-4 font-medium', className)} data-sev={c.severity}>
      <span className="truncate">{c.label}</span>
    </Badge>
  );

  let card: ReactNode = null;
  if (open?.kind === 'conflict') {
    const c = conflictById.get(open.id)!;
    card = (
      <>
        <div className="flex min-w-0 items-center gap-2">
          {chip(c)}
          <span className="aom-sub-mute ml-auto shrink-0 text-xs leading-4">{SEVERITY_WORD[c.severity]}</span>
        </div>
        <p className="aom-ink m-0 text-[13px] leading-[18px]" dir="auto">{c.title}</p>
        <ul className="aom-pop-list m-0 grid list-none gap-1.5 p-0 pt-2" aria-label="Agents">
          {c.agents.map((k) => {
            const a = agentByKey.get(k)!;
            return (
              <li key={k} className="flex min-w-0 items-center gap-2 leading-[18px]">
                <Mark pattern={a.mark.pattern} color={a.mark.color} twinkle />
                <b className="aom-title truncate font-medium" dir="auto">{firstName(a.person.name)}</b>
                {toolOf(a)}
              </li>
            );
          })}
        </ul>
      </>
    );
  } else if (open?.kind === 'agent') {
    const a = agentByKey.get(open.id)!;
    card = (
      <>
        <div className="flex min-w-0 items-center gap-2">
          <Mark pattern={a.mark.pattern} color={a.mark.color} twinkle />
          <span className="grid min-w-0">
            <b className="aom-title truncate text-[13px] leading-[18px] font-medium" dir="auto">{a.person.name}</b>
            {toolOf(a, true)}
          </span>
        </div>
        {a.person.note && <p className="aom-sub m-0 text-xs leading-4" dir="auto">{a.person.note}</p>}
        <ul className="aom-pop-list m-0 grid list-none gap-1.5 p-0 pt-2" aria-label="Overlaps">
          {a.conflicts.map((id) => conflictById.get(id)!).map((c) => (
            <li key={c.id} className="flex min-w-0 items-start gap-2">
              {chip(c)}
              <span className="aom-sub aom-clamp min-w-0 text-xs leading-4" dir="auto">{c.title}</span>
            </li>
          ))}
        </ul>
      </>
    );
  }

  const inSyncText = (() => {
    const names = L.inSync.map((p) => firstName(p.name));
    if (!names.length) return null;
    if (names.length === 1) return `${names[0]} is in sync`;
    return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} are in sync`;
  })();

  const empty = L.conflicts.length === 0;

  return (
    <section
      aria-labelledby={titleId}
      className={cn('aui-agent-overlap-map relative grid w-full min-w-0 gap-1 rounded-[14px] px-[18px] pt-4 pb-3.5 text-[13px] leading-5', className)}
      data-narrow={narrow ? '' : undefined}
      data-lit={lit.on ? '' : undefined}
      {...rest}
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className="flex min-w-0 items-center gap-2">
          <b id={titleId} className="aom-title truncate font-medium">{title}</b>
          {!empty && (
            <Badge variant="secondary" className="aom-count h-[18px] min-w-[18px] justify-center rounded-[4px] border-0 px-[5px] py-0 text-[11px] leading-[18px] font-medium tabular-nums">{L.conflicts.length}</Badge>
          )}
        </span>
        {!empty && legend}
      </div>

      {empty ? (
        <p className="aom-sub-mute m-0 py-6 text-center text-[13px]">No overlaps right now – everyone’s agents are in sync</p>
      ) : (
        <div ref={mapRef} className="aom-map relative" style={{ height: L.mapH }}>
          <svg className="aom-lines pointer-events-none absolute inset-0 overflow-visible" width={W} height={L.mapH} viewBox={`0 0 ${W} ${L.mapH}`} aria-hidden="true">
            {L.conflicts.map((c) => c.agents.map((k) => (
              <path
                key={`${c.id}-${k}`}
                className="aom-line"
                data-sev={c.severity}
                data-lit={lit.conflicts.has(c.id) ? '' : undefined}
                d={curve(k, L.badgeY.get(c.id)!)}
                pathLength={c.severity === 'low' ? undefined : 1}
              />
            )))}
          </svg>

          {L.agents.map((a, i) => {
            const n = a.conflicts.length;
            const isOpen = open?.kind === 'agent' && open.id === a.key;
            return (
              <Button
                key={a.key}
                type="button"
                variant="ghost"
                data-aom-trigger=""
                className="aom-agent absolute flex h-8 justify-start gap-2 rounded-[8px] py-0 pr-2.5 pl-2 text-[13px] leading-5 font-normal hover:bg-[var(--aom-panel)] focus-visible:ring-0"
                style={{ left: agentX(a.key), top: L.agentY.get(a.key), width: aw, animationDelay: `${i * 40}ms` }}
                aria-label={`${a.person.name}’s ${a.agentName}, ${n} ${n === 1 ? 'overlap' : 'overlaps'}`}
                aria-expanded={isOpen}
                data-shown={lit.shown.has(a.key) ? '' : undefined}
                data-raised={lit.raised.has(a.key) ? '' : undefined}
                onPointerEnter={() => setHover({ kind: 'agent', id: a.key })}
                onPointerLeave={() => setHover((h) => (h?.kind === 'agent' && h.id === a.key ? null : h))}
                onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setHover({ kind: 'agent', id: a.key }); }}
                onBlur={() => setHover((h) => (h?.kind === 'agent' && h.id === a.key ? null : h))}
                onClick={(e) => toggleAgent(a.key, e.currentTarget)}
              >
                <Mark pattern={a.mark.pattern} color={a.mark.color} twinkle={lit.twinkle.has(a.key)} />
                <span className="aom-who truncate font-medium" dir="auto">{firstName(a.person.name)}</span>
                {narrow ? (
                  a.harness && harnesses[a.harness]?.logo ? <span className="aom-logo grid size-3.5 shrink-0 place-items-center [&_svg]:size-3.5" aria-hidden="true">{harnesses[a.harness]!.logo}</span> : null
                ) : toolOf(a)}
              </Button>
            );
          })}

          {L.conflicts.map((c, i) => {
            const isOpen = open?.kind === 'conflict' && open.id === c.id;
            return (
              <Button
                key={c.id}
                type="button"
                variant="ghost"
                data-aom-trigger=""
                className="aom-badge absolute flex h-[22px] max-w-[180px] justify-start rounded-[6px] px-2 py-0 text-[13px] leading-5 font-normal focus-visible:ring-0"
                style={{ left: bx, top: L.badgeY.get(c.id), animationDelay: `${160 + i * 50}ms` }}
                data-sev={c.severity}
                data-lit={lit.conflicts.has(c.id) ? '' : undefined}
                aria-label={`${c.label} – ${c.title}`}
                aria-expanded={isOpen}
                onPointerEnter={() => setHover({ kind: 'conflict', id: c.id })}
                onPointerLeave={() => setHover((h) => (h?.kind === 'conflict' && h.id === c.id ? null : h))}
                onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setHover({ kind: 'conflict', id: c.id }); }}
                onBlur={() => setHover((h) => (h?.kind === 'conflict' && h.id === c.id ? null : h))}
                onClick={(e) => toggleConflict(c.id, e.currentTarget)}
              >
                <span className="truncate">{c.label}</span>
              </Button>
            );
          })}

          {open && (
            <div
              ref={popRef}
              key={openKey}
              role="group"
              aria-label={open.kind === 'conflict' ? conflictById.get(open.id)!.label : `${agentByKey.get(open.id)!.person.name}’s ${agentByKey.get(open.id)!.agentName}`}
              className="aom-pop absolute z-10 grid gap-2 rounded-[10px] px-3 pt-2.5 pb-3"
              data-above={pop?.above ? '' : undefined}
              style={{ left: pop?.left ?? 0, top: pop?.top ?? 0, width: Math.min(POP_W, W), visibility: pop ? undefined : 'hidden' }}
            >
              {card}
            </div>
          )}
        </div>
      )}

      {inSyncText && (
        <p className="aom-sync m-0 flex items-center gap-2 pt-2.5 text-xs leading-4">
          <Mark pattern="111111111" color="var(--aom-strong)" className="aom-mark--sync" />
          <span className="aom-sub-mute truncate">{inSyncText}</span>
        </p>
      )}
    </section>
  );
}
