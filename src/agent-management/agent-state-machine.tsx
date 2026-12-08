import { useEffect, useId, useRef, useState, type ReactNode, type MouseEvent } from 'react';
import './agent-state-machine.css';

export type MachineState = { id: string; label: string; kind?: 'normal' | 'waiting' | 'error' | 'final'; description?: string; color?: string; tools?: { name: string; logo?: ReactNode }[]; time?: number; visits?: number; col?: number; row?: number };
export type MachineTransition = { from: string; to: string; label: string; count?: number; detail?: string; id?: string };
export type MachineSelection = { state: MachineState } | { transition: MachineTransition } | null;
export type MachineProps = { states: MachineState[]; transitions: MachineTransition[]; current?: string; agent?: { id?: string; name: string; model?: string; logo?: ReactNode }; title?: string; className?: string; onApprove?: (state: MachineState) => void; onReject?: (state: MachineState) => void; onSelect?: (selection: MachineSelection) => void; formatTime?: (ms: number) => string };
const W = 148, H = 58, DX = 195, DY = 110;
const timeText = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`; };
type Point = { x: number; y: number };

function graph(states: MachineState[], transitions: MachineTransition[]) {
  const unique = new Map<string, MachineState>();
  for (const state of states) if (!unique.has(state.id)) unique.set(state.id, state);
  const ids = new Set<string>();
  const edges = transitions.flatMap((t, i) => {
    const key = t.id == null ? `index:${i}` : `id:${t.id}`;
    if (ids.has(key) || !unique.has(t.from) || !unique.has(t.to)) return [];
    ids.add(key); return [{ t, key }];
  });
  const points = new Map<string, Point>();
  const used = new Set<string>();
  const order = [...unique.values()];
  const coord = (value: number | undefined, fallback: number) => value != null && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : fallback;
  // Reserve explicit positions before resolving the default grid.
  for (const s of [...order.filter(s => s.col != null || s.row != null), ...order.filter(s => s.col == null && s.row == null)]) {
    const index = order.indexOf(s);
    let col = coord(s.col, index % 4);
    let row = coord(s.row, Math.floor(index / 4));
    while (used.has(`${col},${row}`)) row++;
    used.add(`${col},${row}`);
    points.set(s.id, { x: 40 + col * DX, y: 66 + row * DY });
  }
  const width = Math.max(220, ...Array.from(points.values(), p => p.x + W + 28));
  const height = Math.max(110, ...Array.from(points.values(), p => p.y + H + 58));
  return { order, edges, points, width, height };
}

function line(a: Point, b: Point, offset: number, lane: number) {
  if (a === b) {
    const y = a.y - 23 - offset, x1 = a.x + W * .68, x2 = a.x + W * .32;
    return { d: `M${x1},${a.y} V${y + 5} Q${x1},${y} ${x1 - 5},${y} H${x2 + 5} Q${x2},${y} ${x2},${y + 5} V${a.y}`, x: a.x + W / 2, y };
  }
  if (b.x > a.x && a.y === b.y && b.x - a.x === DX) {
    return { d: `M${a.x + W},${a.y + H / 2 + offset} H${b.x}`, x: (a.x + W + b.x) / 2, y: a.y + H / 2 + offset };
  }
  if (a.x === b.x && Math.abs(a.y - b.y) === DY) {
    const x = a.x + W / 2 + (b.y > a.y ? 17 : -17) + offset;
    const y1 = a.y + (b.y > a.y ? H : 0), y2 = b.y + (b.y > a.y ? 0 : H);
    return { d: `M${x},${y1} V${y2}`, x, y: (y1 + y2) / 2 };
  }
  const above = a.y === 66 && b.y === 66;
  const drop = above ? 0 : H;
  const y = above ? 16 + lane : Math.max(a.y, b.y) + H + 22 + lane;
  const x1 = a.x + W * .72 + offset, x2 = b.x + W * .28 + offset;
  return { d: `M${x1},${a.y + drop} V${y} H${x2} V${b.y + drop}`, x: (x1 + x2) / 2, y };
}

export function AgentStateMachine({ states, transitions, current, agent, title, className = '', onApprove, onReject, onSelect, formatTime = timeText }: MachineProps) {
  const arrow = useId();
  const detailId = useId();
  const [selected, setSelected] = useState<{ kind: 'state' | 'transition'; key: string }>();
  const [pulse, setPulse] = useState<{ from?: string; to?: string }>();
  const previous = useRef(current);
  const trigger = useRef<HTMLButtonElement>(null);
  const details = useRef<HTMLDivElement>(null);
  const keyboard = useRef(false);
  const { order, edges, points, width, height } = graph(states, transitions);
  const currentState = order.find(s => s.id === current);
  const state = selected?.kind === 'state' ? order.find(s => s.id === selected.key) : undefined;
  const transition = selected?.kind === 'transition' ? edges.find(edge => edge.key === selected.key)?.t : undefined;
  const canDecide = state?.kind === 'waiting' && state.id === current;
  useEffect(() => {
    if (previous.current === current) return;
    setPulse({ from: previous.current, to: current });
    previous.current = current;
  }, [current]);
  useEffect(() => {
    if (selected && keyboard.current) (details.current?.querySelector<HTMLButtonElement>('[data-approve]') ?? details.current)?.focus();
  }, [selected]);
  function close(restore: boolean) {
    setSelected(undefined); onSelect?.(null);
    if (restore) trigger.current?.focus({ preventScroll: true });
  }
  function open(event: MouseEvent<HTMLButtonElement>, kind: 'state' | 'transition', key: string, value: MachineSelection) {
    if (selected?.kind === kind && selected.key === key) { close(false); return; }
    trigger.current = event.currentTarget;
    keyboard.current = event.detail === 0;
    setSelected({ kind, key }); onSelect?.(value);
  }
  const label = (id: string) => order.find(s => s.id === id)?.label ?? id;
  const offsets = new Map<string, number>();
  const lanes = new Map<string, number>();
  const routes = edges.map(edge => {
    const pair = JSON.stringify([edge.t.from, edge.t.to]);
    const offset = offsets.get(pair) ?? 0;
    offsets.set(pair, offset + 19);
    const a = points.get(edge.t.from)!, b = points.get(edge.t.to)!;
    const isDirect = a === b || (a.y === b.y && b.x - a.x === DX) || (a.x === b.x && Math.abs(a.y - b.y) === DY);
    const laneKey = a.y === 66 && b.y === 66 ? 'top' : `row:${Math.max(a.y, b.y)}`;
    const lane = lanes.get(laneKey) ?? 0;
    if (!isDirect) lanes.set(laneKey, lane + 20);
    return { ...edge, ...line(a, b, offset, lane) };
  });
  const canvasHeight = Math.max(height, ...routes.map(route => route.y + 18));
  const start = order.length > 0 ? points.get(order[0].id) : undefined;
  return <section className={`ifm-machine ${className}`} onKeyDown={event => { if (event.key === 'Escape' && selected) { event.preventDefault(); close(true); } }}>
    <header className="ifm-header"><span className="ifm-mark" aria-hidden="true">▦</span><strong>{title ?? agent?.name ?? 'Agent'}</strong>{agent?.model && <span className="ifm-muted"><span aria-hidden="true">{agent.logo}</span> {agent.model}</span>}
      <span className="ifm-total ifm-muted">{edges.reduce((sum, { t }) => sum + (t.count ?? 0), 0)} transitions</span>
      <span role="status" className="ifm-status" data-kind={currentState?.kind}>{currentState ? currentState.kind === 'final' ? currentState.label : `${currentState.kind === 'waiting' ? 'Waiting' : 'Running'} · ${currentState.label}` : 'Idle'}</span>
    </header>
    <section aria-label="State diagram" className="ifm-scroll" tabIndex={0}>
      <div className="ifm-canvas" style={{ width, height: canvasHeight }}>
        <svg width={width} height={canvasHeight} aria-hidden="true">
          <defs><marker id={arrow} markerWidth="6" markerHeight="6" refX="6" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6Z" fill="context-stroke" /></marker></defs>
          {start && <g><path className="ifm-line" d={`M${start.x - 28},${start.y + H / 2} H${start.x}`} markerEnd={`url(#${arrow})`} /><circle cx={start.x - 29} cy={start.y + H / 2} r="5" /></g>}
          {routes.map(({ key, d, t }) => <g key={key}><path className="ifm-line" data-unused={!t.count} d={d} markerEnd={`url(#${arrow})`} />{pulse && pulse.from === t.from && pulse.to === t.to && <path key={`${pulse.from}:${pulse.to}`} className="ifm-pulse" d={d} pathLength="100" />}</g>)}
        </svg>
        {order.map(s => { const { x, y } = points.get(s.id)!; const isCurrent = current === s.id; const visited = s.visits ?? 0; const expanded = state?.id === s.id;
          return <button key={s.id} type="button" className="ifm-node" style={{ left: x, top: y, width: W, height: H }} data-kind={s.kind} data-current={isCurrent} aria-current={isCurrent || undefined} aria-expanded={expanded} aria-controls={expanded ? detailId : undefined}
            aria-label={`${s.label}${isCurrent ? ' – current state' : ''}, ${visited > 0 ? `entered ${visited} ${visited === 1 ? 'time' : 'times'}${s.time != null ? `, ${formatTime(s.time)}` : ''}` : 'not reached yet'}`} onClick={event => open(event, 'state', s.id, { state: s })}>
            <span className="ifm-node-title"><span aria-hidden="true" style={{ color: s.color }}>{s.kind === 'final' ? '◎' : s.kind === 'waiting' ? '◇' : s.kind === 'error' ? '⊗' : '◦'}</span> {s.label}</span>
            <span className="ifm-node-foot"><span>{visited > 0 ? [s.time != null ? formatTime(s.time) : null, `${visited}×`].filter(Boolean).join(' · ') : 'Not reached'}</span>{!!s.tools?.length && <span aria-hidden="true" className="ifm-tools">{s.tools.slice(0, s.tools.length > 3 ? 2 : 3).map((tool, i) => <i key={i} title={tool.name}>{tool.logo ?? tool.name[0]}</i>)}{s.tools.length > 3 && <i>+{s.tools.length - 2}</i>}</span>}</span>
          </button>;
        })}
        {routes.map(({ key, t, x, y }) => <button key={key} type="button" className="ifm-count" style={{ left: x, top: y }} aria-expanded={selected?.key === key && selected.kind === 'transition'} aria-label={`${t.label}: ${label(t.from)} to ${label(t.to)}, ${t.count ?? 0} ${(t.count ?? 0) === 1 ? 'time' : 'times'}`} onClick={event => open(event, 'transition', key, { transition: t })}>{t.count ?? 0}×</button>)}
      </div>
    </section>
    {(state || transition) && <div ref={details} id={detailId} tabIndex={-1} className="ifm-details" role="group" aria-label={state ? 'State details' : 'Transition details'}>
      <button type="button" className="ifm-close" aria-label="Close details" onClick={() => close(true)}>×</button>
      {state && <><small>State</small><h3>{state.label}</h3>{state.description && <p>{state.description}</p>}
        {!!state.tools?.length && <ul>{state.tools.map((tool, i) => <li key={i}><span aria-hidden="true">{tool.logo}</span> {tool.name}</li>)}</ul>}
        <dl><dt>Time here</dt><dd>{formatTime(state.time ?? 0)}</dd><dt>Entered</dt><dd>{state.visits ?? 0}×</dd></dl>
        <ul>{edges.filter(({ t }) => t.from === state.id).map(({ key, t }) => <li key={key}>{t.label} → {label(t.to)} · {t.count ?? 0}×</li>)}</ul>
        {canDecide && <div className="ifm-actions">{onApprove && <button type="button" data-approve onClick={() => { onApprove(state); close(true); }}>Approve</button>}{onReject && <button type="button" onClick={() => { onReject(state); close(true); }}>Reject</button>}</div>}
      </>}
      {transition && <><small>Transition</small><h3>{transition.label}</h3><p>{label(transition.from)} → {label(transition.to)} · {transition.count ?? 0}×</p>{transition.detail && <p>{transition.detail}</p>}</>}
    </div>}
  </section>;
}
