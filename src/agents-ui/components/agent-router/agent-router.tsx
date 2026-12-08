import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode,
} from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import { Popover, PopoverAnchor, PopoverContent } from '../../../components/ui/popover';
import './agent-router.css';

/* ------------------------------------------------------------------ types */

export type RouterAgentStatus = 'idle' | 'working' | 'routing';

export type RouterAgent = {
  id: string;
  name: string;
  /** Model name under the agent's name. */
  model?: string;
  status?: RouterAgentStatus;
  /** One line on what it does right now. */
  activity?: string;
  /** 0–1, the bar under the activity. */
  load?: number;
  /** Shown as "n in queue"; defaults to the number of requests in its task queue. */
  queue?: number;
  /** A person: no card, a line out of the router's right side with a Human tag. */
  human?: boolean;
  /** Pixel mark, meter and Gradient Floor colour. Defaults to the palette. */
  color?: string;
  /** The model maker's logo, before the model name. */
  modelLogo?: ReactNode;
  /** Pixel mark as nine 0/1 cells, read row by row. Derived from the id when left out. */
  mark?: string;
};

export type RouterChannel = 'email' | 'chat' | 'ticket' | 'call' | 'slack';
export type RouterRequestStatus = 'new' | 'routing' | 'routed' | 'escalated' | 'done';
export type RouterTag = string | { label: string; color?: string };

export type RouterRequest = {
  id: string;
  title: string;
  from?: string;
  channel?: RouterChannel;
  /** Replaces the channel icon. */
  icon?: ReactNode;
  /** First line of the message. */
  preview?: string;
  status: RouterRequestStatus;
  /** Agent id it went to. */
  to?: string;
  /** 0–1, how sure the router is. */
  confidence?: number;
  /** Every agent's score, 0–1, by agent id. */
  scores?: Record<string, number>;
  /** Why it went where it went. */
  reason?: string;
  /** Up to three tags on its card in a task queue. */
  tags?: RouterTag[];
};

export type AgentRouterProps = {
  router: RouterAgent;
  agents: RouterAgent[];
  /** Newest first. */
  requests: RouterRequest[];
  /** Only "lanes" is drawn; "columns" falls back to lanes. */
  layout?: 'lanes' | 'columns';
  max?: number;
  onReroute?: (request: RouterRequest, agentId: string) => void;
  onSelect?: (request: RouterRequest) => void;
  title?: string;
  className?: string;
};

/* ------------------------------------------------------------------ helpers */

const PALETTE = ['rgba(166, 81, 240, 0.85)', 'rgba(20, 179, 240, 0.85)', 'rgba(95, 200, 138, 0.9)', 'rgba(242, 161, 92, 0.9)', 'rgba(240, 109, 181, 0.85)'];
const CHANNEL: Record<RouterChannel, string> = { email: 'Email', chat: 'Chat', ticket: 'Ticket', call: 'Call', slack: 'Slack' };
const clamp01 = (n: number | undefined) => Math.max(0, Math.min(1, Number.isFinite(n) ? (n as number) : 0));
const pct = (n: number) => Math.round(clamp01(n) * 100);
const fromLabel = (r: RouterRequest) => {
  const ch = r.channel && r.channel !== 'email' ? CHANNEL[r.channel] : '';
  return [r.from, ch].filter(Boolean).join(' · ');
};
const markFromId = (id: string) => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const bits = Array.from({ length: 9 }, (_, i) => ((h >> i) & 1 ? '1' : '0'));
  bits[4] = '1';
  return bits.join('');
};
const isRouted = (r: RouterRequest) => r.status === 'routed' || r.status === 'done';
const sent = (r: RouterRequest) => r.status === 'routed' || r.status === 'done' || r.status === 'escalated';

/* ------------------------------------------------------------------ small marks (drawn for this component) */

function PixelMark({ pattern, color, active, size = 3 }: { pattern: string; color: string; active?: boolean; size?: number }) {
  return (
    <span className="art-mark grid justify-center gap-[1.5px]" style={{ gridTemplateColumns: `repeat(3, ${size}px)` }} data-active={active ? '' : undefined} aria-hidden="true">
      {pattern.padEnd(9, '0').slice(0, 9).split('').map((b, i) => (
        <i
          key={i}
          className="art-px block rounded-[0.75px]"
          data-off={b === '1' ? undefined : ''}
          style={{ width: size, height: size, background: color, animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 120}ms` }}
        />
      ))}
    </span>
  );
}

const Spinner = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="art-spin shrink-0">
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
    <path d="M12 3.5A8.5 8.5 0 0 1 20.5 12" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" />
  </svg>
);

const IdleRing = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2.2" strokeDasharray="3.2 3.48" transform="rotate(-12 12 12)" />
  </svg>
);

const ArrowLast = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-[var(--art-mute)]">
    <path d="M5.5 5v5a4 4 0 0 0 4 4H19m0 0-3.8-3.8M19 14l-3.8 3.8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
  </svg>
);

const CloseIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="m6.5 6.5 11 11m0-11-11 11" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
  </svg>
);

function ChannelIcon({ channel, size }: { channel?: RouterChannel; size: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 * (24 / size) / 1.85, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (channel) {
    case 'chat':
      return <svg {...common}><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></svg>;
    case 'ticket':
      return <svg {...common}><path d="M3.5 7.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2V10a2 2 0 0 0 0 4v2.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V14a2 2 0 0 0 0-4Z" /><path d="M9.5 5.5v13" /></svg>;
    case 'call':
      return <svg {...common}><path d="M6.6 4h2.6l1.4 4-1.9 1.3a11 11 0 0 0 5.9 5.9l1.3-1.9 4 1.4v2.6A2.6 2.6 0 0 1 17.3 20 13.4 13.4 0 0 1 4 6.7 2.6 2.6 0 0 1 6.6 4Z" /></svg>;
    case 'slack':
      return <svg {...common}><path d="M9.5 4v16M14.5 4v16M4 9.5h16M4 14.5h16" /></svg>;
    default:
      return <svg {...common}><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="m4.5 7.5 7.5 5.5 7.5-5.5" /></svg>;
  }
}

/* ------------------------------------------------------------------ the light */

type Comet = { key: string; d: string; onArrive?: () => void };
const COMET_LEN = 44;
const COMET_STEPS = 8;

function CometPath({ c, onDone }: { c: Comet; onDone: (key: string) => void }) {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    const paths = [...g.querySelectorAll('path')];
    const len = paths[0]?.getTotalLength() ?? 0;
    const dur = Math.max(380, 330 + len * 1.18);
    const anims = paths.map((p, k) => {
      const l = COMET_LEN - k * (COMET_LEN / COMET_STEPS);
      p.style.strokeDasharray = `${l} ${len + COMET_LEN * 2}`;
      const a = COMET_LEN - k * (COMET_LEN / COMET_STEPS / 2);
      return p.animate([{ strokeDashoffset: a }, { strokeDashoffset: a - len - COMET_LEN }], { duration: dur, easing: 'linear', fill: 'both' });
    });
    const arrive = window.setTimeout(() => c.onArrive?.(), dur * ((len + COMET_LEN / 2) / (len + COMET_LEN)));
    let alive = true;
    anims[0]?.finished.then(() => alive && onDone(c.key)).catch(() => {});
    return () => { alive = false; clearTimeout(arrive); anims.forEach((a) => a.cancel()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.key]);
  return (
    <g ref={ref} className="art-comet" style={{ filter: 'drop-shadow(0 0 1.5px color-mix(in srgb, var(--art-light) 30%, transparent))' }}>
      {Array.from({ length: COMET_STEPS }, (_, k) => (
        <path key={k} d={c.d} fill="none" stroke="var(--art-light)" strokeWidth={1.5} strokeDasharray={`0 ${10000}`} />
      ))}
    </g>
  );
}

/* ------------------------------------------------------------------ cards */

type NodeProps = {
  fkey: string;
  focusable: boolean;
  register: (k: string, el: HTMLElement | null) => void;
  onKey: (e: ReactKeyboardEvent<HTMLElement>, k: string) => void;
  onFocusKey: (k: string) => void;
  onActivate?: () => void;
  label: string;
  dim?: boolean;
  floor?: { key: number; color: string };
  className?: string;
  children: ReactNode;
  expanded?: boolean;
  pressed?: boolean;
};

function Node({ fkey, focusable, register, onKey, onFocusKey, onActivate, label, dim, floor, className, children, expanded, pressed }: NodeProps) {
  return (
    <div
      ref={(el) => register(fkey, el)}
      tabIndex={focusable ? 0 : -1}
      aria-label={label}
      aria-haspopup={expanded !== undefined ? 'dialog' : undefined}
      aria-expanded={expanded}
      aria-pressed={pressed}
      data-dim={dim ? '' : undefined}
      onClick={onActivate}
      onKeyDown={(e) => onKey(e, fkey)}
      onFocus={() => onFocusKey(fkey)}
      className={cn(
        'art-fade art-focus relative grid cursor-pointer grid-cols-[minmax(0,1fr)] content-start gap-1.5 rounded-[8px] bg-[var(--art-card)] px-2.5 pt-2.5 pb-[9px] shadow-[var(--art-shadow)] outline-none hover:shadow-[var(--art-shadow-hover)]',
        className,
      )}
    >
      {floor && (
        <span key={floor.key} className="art-floor" style={{ '--art-fc': floor.color } as CSSProperties} aria-hidden="true">
          <span className="art-floor__blob" />
          <span className="art-floor__light" />
        </span>
      )}
      {children}
    </div>
  );
}

function Top({ avatar, name, sub, status }: { avatar: ReactNode; name: string; sub: ReactNode; status: ReactNode }) {
  return (
    <div className="relative flex h-[30px] items-center gap-2">
      <span className="grid size-[22px] shrink-0 place-items-center rounded-[6px] bg-[var(--art-card)] text-[var(--art-sub)] shadow-[var(--art-shadow)]">{avatar}</span>
      <span className="grid min-w-0 flex-1">
        <span className="truncate text-[13px] leading-4 font-medium text-[var(--art-ink)]" title={name}>{name}</span>
        <span className="flex min-w-0 items-center gap-1 overflow-hidden text-[11px] leading-[14px] text-[var(--art-mute)]">{sub}</span>
      </span>
      <span className="flex self-start">{status}</span>
    </div>
  );
}

function ModelLine({ a }: { a: RouterAgent }) {
  return (
    <>
      {a.modelLogo && <span className="grid size-2.5 shrink-0 place-items-center [&>svg]:size-2.5">{a.modelLogo}</span>}
      {a.model && <span className="truncate" title={a.model}>{a.model}</span>}
    </>
  );
}

const pill = 'flex h-[18px] items-center gap-1 rounded-[4px] text-[11px] leading-4 font-medium whitespace-nowrap';

function Meter({ value, color, num }: { value: number; color: string; num: string }) {
  return (
    <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <span className="h-[3px] overflow-hidden rounded-[2px] bg-[var(--art-track)]">
        <i className="art-meter-fill block h-full rounded-[2px]" style={{ width: `${clamp01(value) * 100}%`, background: color }} />
      </span>
      <span className="text-[11px] leading-[14px] whitespace-nowrap text-[var(--art-mute)] tabular-nums">{num}</span>
    </div>
  );
}

function Last({ text, arrow = true }: { text: string; arrow?: boolean }) {
  return (
    <div className="relative flex items-center gap-2 pt-0.5">
      <span className="flex min-w-0 items-center gap-1">
        {arrow && <ArrowLast />}
        <span className="truncate text-[11px] leading-[14px] text-[var(--art-mute)]" title={text}>{text}</span>
      </span>
    </div>
  );
}

function Tag({ t }: { t: RouterTag }) {
  const label = typeof t === 'string' ? t : t.label;
  const color = typeof t === 'string' ? undefined : t.color;
  return (
    <span
      className="h-[18px] truncate rounded-[6px] px-1.5 text-[10.5px] leading-[18px] font-medium"
      style={color ? { color, background: `color-mix(in srgb, ${color} 12%, transparent)` } : { color: 'var(--art-sub)', background: 'var(--art-chip)' }}
    >
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ geometry */

type Geo = {
  w: number; h: number; cx: number; slotBottom: number; ghostTop: number; routerTop: number; routerBottom: number; routerRight: number; ry: number;
  lanes: { id: string; cx: number; top: number }[];
};

const lanePath = (g: Geo, lx: number, top: number) => {
  const mid = (g.routerBottom + top) / 2;
  if (Math.abs(lx - g.cx) < 1) return `M${g.cx} ${g.routerBottom}V${top}`;
  const s = lx < g.cx ? -1 : 1;
  const r = Math.min(8, Math.abs(lx - g.cx) / 2, (top - g.routerBottom) / 2);
  return `M${g.cx} ${g.routerBottom}V${mid - r}Q${g.cx} ${mid} ${g.cx + s * r} ${mid}H${lx - s * r}Q${lx} ${mid} ${lx} ${mid + r}V${top}`;
};

/* ------------------------------------------------------------------ component */

export function AgentRouter({
  router, agents, requests, layout = 'lanes', onReroute, onSelect, title = 'Requests', className,
}: AgentRouterProps) {
  void layout;
  const lanes = agents.filter((a) => !a.human);
  const people = agents.filter((a) => a.human);
  const colorOf = useCallback((a: RouterAgent) => {
    if (a.human) return 'var(--art-person)';
    const i = lanes.findIndex((x) => x.id === a.id);
    return a.color ?? PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
  }, [lanes]);
  const agentById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);

  /* ---- which request sits on top, what the router reads or last sent on */
  const incoming = requests.find((r) => r.status === 'new' || r.status === 'routing');
  const reading = requests.find((r) => r.status === 'routing');
  const lastSent = requests.find(sent);
  const routerFocus = reading ?? lastSent;
  const routing = !!reading || router.status === 'routing';
  const counts = {
    routing: requests.filter((r) => r.status === 'routing').length,
    waiting: requests.filter((r) => r.status === 'escalated').length,
    routed: requests.filter(isRouted).length,
  };
  const waitingForPeople = requests.filter((r) => r.status === 'escalated' && r.to && agentById.get(r.to)?.human).length;

  /* ---- motion: lights, floors, held queue items */
  const [comets, setComets] = useState<Comet[]>([]);
  const [floors, setFloors] = useState<Record<string, number>>({});
  const [held, setHeld] = useState<Set<string>>(() => new Set());
  const [glow, setGlow] = useState(0);
  const [say, setSay] = useState('');
  const prev = useRef<Map<string, { status: RouterRequestStatus; to?: string }> | null>(null);
  const geoRef = useRef<Geo | null>(null);
  const reduced = useRef(false);
  useEffect(() => { reduced.current = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false; }, []);
  const flash = (id: string) => setFloors((f) => ({ ...f, [id]: (f[id] ?? 0) + 1 }));
  const dropComet = useCallback((key: string) => setComets((cs) => cs.filter((c) => c.key !== key)), []);

  useLayoutEffect(() => {
    const before = prev.current;
    const now = new Map(requests.map((r) => [r.id, { status: r.status, to: r.to }]));
    prev.current = now;
    if (!before) return;
    const g = geoRef.current;
    const motion = !reduced.current && !!g;
    requests.forEach((r) => {
      const was = before.get(r.id);
      if (r.status === 'routing' && was?.status !== 'routing') {
        if (motion && g) setComets((cs) => [...cs, { key: `in-${r.id}-${Date.now()}`, d: `M${g.cx} ${g.slotBottom}V${g.routerTop}`, onArrive: () => flash('router') }]);
      }
      const nowSent = sent(r);
      const moved = nowSent && r.to && (!was || !sent({ ...r, status: was.status }) || was.to !== r.to);
      if (!moved || !r.to) return;
      const target = agentById.get(r.to);
      if (!target) return;
      const conf = r.confidence !== undefined ? ` (${pct(r.confidence)}%)` : '';
      setSay(`${r.title} → ${target.name}${conf}`);
      if (target.human) {
        if (motion && g) setComets((cs) => [...cs, { key: `out-${r.id}-${Date.now()}`, d: `M${g.routerRight} ${g.ry}H${g.w}`, onArrive: () => setGlow((n) => n + 1) }]);
        return;
      }
      const lane = g?.lanes.find((l) => l.id === target.id);
      if (!motion || !g || !lane) return;
      setHeld((h) => new Set(h).add(r.id));
      setComets((cs) => [...cs, {
        key: `out-${r.id}-${Date.now()}`,
        d: lanePath(g, lane.cx, lane.top),
        onArrive: () => {
          flash(target.id);
          setHeld((h) => { const n = new Set(h); n.delete(r.id); return n; });
        },
      }]);
    });
  }, [requests, agentById]);

  /* ---- geometry from the rendered cards */
  const mapRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const routerRef = useRef<HTMLDivElement | null>(null);
  const laneRefs = useRef(new Map<string, HTMLElement>());
  const [geo, setGeo] = useState<Geo | null>(null);
  const measure = useCallback(() => {
    const m = mapRef.current, s = slotRef.current, rt = routerRef.current;
    if (!m || !s || !rt) return;
    const M = m.getBoundingClientRect();
    const S = s.getBoundingClientRect();
    const sc = (s.firstElementChild as HTMLElement | null)?.getBoundingClientRect() ?? S;
    const R = { left: rt.offsetLeft, top: rt.offsetTop, w: rt.offsetWidth, h: rt.offsetHeight };
    const rr = rt.getBoundingClientRect();
    const next: Geo = {
      w: M.width, h: M.height,
      cx: rr.left - M.left + rr.width / 2,
      slotBottom: sc.top - M.top + (s.firstElementChild as HTMLElement | null ? (s.firstElementChild as HTMLElement).offsetHeight : S.height),
      ghostTop: S.bottom - M.top,
      routerTop: rr.top - M.top,
      routerBottom: rr.top - M.top + R.h,
      routerRight: rr.left - M.left + R.w,
      ry: rr.top - M.top + R.h / 2,
      lanes: lanes.map((a) => {
        const el = laneRefs.current.get(a.id);
        const b = el?.getBoundingClientRect();
        return { id: a.id, cx: b ? b.left - M.left + b.width / 2 : 0, top: b ? b.top - M.top : 0 };
      }),
    };
    // cards rise in with a transform – measure layout boxes, not the animated ones
    next.slotBottom = s.offsetTop + Math.min(s.offsetHeight, (s.firstElementChild as HTMLElement | null)?.offsetHeight ?? s.offsetHeight);
    next.ghostTop = s.offsetTop + s.offsetHeight;
    next.routerTop = (rt.offsetParent === m ? 0 : (rt.offsetParent as HTMLElement | null)?.offsetTop ?? 0) + R.top;
    next.routerBottom = next.routerTop + R.h;
    next.ry = next.routerTop + R.h / 2;
    next.cx = Math.round(next.cx * 2) / 2;
    next.lanes = next.lanes.map((l) => {
      const el = laneRefs.current.get(l.id);
      if (!el) return l;
      let x = 0, y = 0, n: HTMLElement | null = el;
      while (n && n !== m) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
      return { ...l, top: y, cx: x + el.offsetWidth / 2 };
    });
    geoRef.current = next;
    setGeo((g) => (g && JSON.stringify(g) === JSON.stringify(next) ? g : next));
  }, [lanes]);
  const laneKey = lanes.map((a) => a.id).join('|');
  useLayoutEffect(() => { measure(); });
  useEffect(() => {
    const m = mapRef.current;
    if (!m || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(m);
    return () => ro.disconnect();
  }, [measure, laneKey]);

  /* ---- looking at one agent, the open request */
  const [lookAt, setLookAt] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const anchorEl = useRef<HTMLElement | null>(null);
  const lastRect = useRef<DOMRect | null>(null);
  const virtualRef = useRef({
    getBoundingClientRect: () => {
      const el = anchorEl.current;
      if (el && el.isConnected) lastRect.current = el.getBoundingClientRect();
      return lastRect.current ?? new DOMRect();
    },
  });
  const openReq = openId ? requests.find((r) => r.id === openId) : undefined;
  const wrapRef = useRef<HTMLElement>(null);
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(Boolean(wrapRef.current?.closest('.dark, [data-theme=dark]'))); });

  /* ---- keyboard: one tab stop, arrows walk the cards */
  const els = useRef(new Map<string, HTMLElement>());
  const register = useCallback((k: string, el: HTMLElement | null) => { if (el) els.current.set(k, el); else els.current.delete(k); }, []);
  const visibleMails = (a: RouterAgent) => requests.filter((r) => r.to === a.id && isRouted(r) && !held.has(r.id));
  const laneKeys = lanes.map((a) => [`agent:${a.id}`, ...visibleMails(a).map((r) => `mail:${r.id}`)]);
  const flat = [...(incoming ? [`req:${incoming.id}`] : []), 'router', ...laneKeys.flat()];
  const [focusKey, setFocusKey] = useState<string>('');
  const current = flat.includes(focusKey) ? focusKey : flat[0];
  const lastLane = useRef(0);
  const go = (k: string | undefined) => { if (!k) return; setFocusKey(k); els.current.get(k)?.focus(); };

  const openRequest = (r: RouterRequest, el: HTMLElement | null) => {
    if (openId === r.id) { setOpenId(null); return; }
    anchorEl.current = el;
    lastRect.current = el?.getBoundingClientRect() ?? null;
    setOpenId(r.id);
    onSelect?.(r);
  };
  const toggleLook = (id: string) => setLookAt((cur) => (cur === id ? null : id));

  const activate = (k: string) => {
    const [kind, id] = k.split(/:(.*)/s);
    if (kind === 'req' || kind === 'mail') {
      const r = requests.find((x) => x.id === id);
      if (r) openRequest(r, els.current.get(k) ?? null);
    } else if (kind === 'agent') toggleLook(id);
  };

  const onKey = (e: ReactKeyboardEvent<HTMLElement>, k: string) => {
    if (e.target !== e.currentTarget) return;
    const li = laneKeys.findIndex((l) => l.includes(k));
    const n = laneKeys.length;
    switch (e.key) {
      case 'ArrowDown': {
        e.preventDefault();
        if (k.startsWith('req:')) go('router');
        else if (k === 'router') go(laneKeys[Math.min(lastLane.current, n - 1)]?.[0]);
        else if (li >= 0) go(laneKeys[li][laneKeys[li].indexOf(k) + 1]);
        break;
      }
      case 'ArrowUp': {
        e.preventDefault();
        if (k === 'router') go(incoming ? `req:${incoming.id}` : undefined);
        else if (li >= 0) { const j = laneKeys[li].indexOf(k); go(j > 0 ? laneKeys[li][j - 1] : 'router'); }
        break;
      }
      case 'ArrowRight':
      case 'ArrowLeft': {
        e.preventDefault();
        if (!n) break;
        const d = e.key === 'ArrowRight' ? 1 : -1;
        const to = li >= 0 ? (li + d + n) % n : d > 0 ? 0 : n - 1;
        lastLane.current = to;
        go(laneKeys[to][0]);
        break;
      }
      case 'Home': e.preventDefault(); go(flat[0]); break;
      case 'End': e.preventDefault(); go(flat[flat.length - 1]); break;
      case 'Enter':
      case ' ': e.preventDefault(); activate(k); break;
      case 'Escape':
        if (openId) { e.preventDefault(); setOpenId(null); } else if (lookAt) { e.preventDefault(); setLookAt(null); }
        break;
    }
  };
  const onFocusKey = (k: string) => {
    setFocusKey(k);
    const li = laneKeys.findIndex((l) => l.includes(k));
    if (li >= 0) lastLane.current = li;
  };

  /* ---- render bits */
  const routerColor = router.color ?? 'var(--art-router)';
  const look = lookAt ? agentById.get(lookAt) : undefined;
  const dimNode = (id: string) => !!look && id !== look.id && id !== router.id;
  const ghost = !incoming;
  const labelFor = (r: RouterRequest) => {
    const from = fromLabel(r);
    const head = `${r.title}${from ? `, from ${from}` : ''}`;
    const sure = r.confidence !== undefined ? `, ${pct(r.confidence)}% sure` : '';
    if (r.status === 'routing') return `${head}: Routing${sure}`;
    if (r.status === 'new') return `${head}: New`;
    const to = r.to ? agentById.get(r.to)?.name : undefined;
    const st = r.status === 'escalated' ? 'Escalated' : r.status === 'done' ? 'Done' : 'Routed';
    return `${head}: ${st}${to ? `, to ${to}` : ''}${sure}`;
  };

  return (
    <section
      ref={wrapRef}
      aria-label={title}
      className={cn('aui-agent-router relative -mt-1 w-full max-w-[760px] text-[13px] leading-5 text-[var(--art-ink)]', className)}
    >
      <header className="mb-4 flex h-5 items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[13px] leading-5 font-medium text-[var(--art-ink)]">{title}</span>
        <span className="flex flex-wrap justify-end gap-x-2.5 gap-y-1 text-[12px] leading-4">
          {counts.routing > 0 && <span className="text-[var(--art-blue)]">{`${counts.routing} routing`}</span>}
          {counts.waiting > 0 && <span className="text-[var(--art-orange)]">{`${counts.waiting} needs you`}</span>}
          <span className="text-[var(--art-mute)]">{`${counts.routed} routed`}</span>
        </span>
      </header>

      <div ref={mapRef} role="group" aria-label={title} data-layout="lanes" className="relative grid grid-cols-[minmax(0,1fr)] items-start gap-10">
        {/* connectors and the light, under the cards */}
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={geo?.w ?? 0} height={geo?.h ?? 0} aria-hidden="true">
          {geo && (
            <>
              <defs>
                <linearGradient id={`${router.id}-art-fade`} gradientUnits="userSpaceOnUse" x1={geo.routerRight} x2={geo.w} y1="0" y2="0">
                  <stop offset="0.25" stopColor="#fff" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0" />
                </linearGradient>
                <mask id={`${router.id}-art-mask`} maskUnits="userSpaceOnUse" x={geo.routerRight - 4} y={geo.ry - 8} width={geo.w - geo.routerRight + 8} height="16">
                  <rect x={geo.routerRight - 4} y={geo.ry - 8} width={geo.w - geo.routerRight + 8} height="16" fill={`url(#${router.id}-art-fade)`} />
                </mask>
              </defs>
              <path className="art-ghost" data-on={ghost ? '' : undefined} d={`M${geo.cx} ${geo.ghostTop}V${geo.routerTop}`} />
              <path pathLength={1} className="art-link" data-hidden={ghost ? '' : undefined} data-on={incoming?.status === 'routing' ? '' : undefined} data-dim={look ? '' : undefined} d={`M${geo.cx} ${geo.slotBottom}V${geo.routerTop}`} />
              {geo.lanes.map((l) => {
                const a = agentById.get(l.id);
                return (
                  <path
                    key={l.id}
                    pathLength={1}
                    className="art-link"
                    data-on={a?.status === 'working' ? '' : undefined}
                    data-dim={look && look.id !== l.id ? '' : undefined}
                    d={lanePath(geo, l.cx, l.top)}
                  />
                );
              })}
              {people.length > 0 && (
                <path pathLength={1} className="art-link" data-dim={look ? '' : undefined} mask={`url(#${router.id}-art-mask)`} d={`M${geo.routerRight} ${geo.ry}H${geo.w}`} />
              )}
              <g mask={undefined}>
                {comets.map((c) => <CometPath key={c.key} c={c} onDone={dropComet} />)}
              </g>
            </>
          )}
        </svg>

        {/* the request on top */}
        <div ref={slotRef} className="relative mx-auto grid w-[224px] min-h-[96px]" role="group" aria-label="Incoming">
          {incoming ? (
            <Node
              key={incoming.id}
              fkey={`req:${incoming.id}`}
              focusable={current === `req:${incoming.id}`}
              register={register}
              onKey={onKey}
              onFocusKey={onFocusKey}
              onActivate={() => openRequest(incoming, els.current.get(`req:${incoming.id}`) ?? null)}
              label={labelFor(incoming)}
              expanded={openId === incoming.id}
              dim={!!look}
              className="art-in self-start"
            >
              <Top
                avatar={incoming.icon ?? <ChannelIcon channel={incoming.channel} size={13} />}
                name={incoming.title}
                sub={<span className="min-w-0 flex-1 truncate" title={fromLabel(incoming)}>{fromLabel(incoming)}</span>}
                status={incoming.status === 'routing'
                  ? <span className={cn(pill, 'bg-[var(--art-blue-bg)] pr-1.5 pl-1 text-[var(--art-blue)]')}><Spinner />Routing</span>
                  : <span className={cn(pill, 'bg-[var(--art-pink-bg)] px-1.5 text-[var(--art-pink)]')}>New</span>}
              />
              <p className="relative m-0 truncate text-[12px] leading-4 text-[var(--art-sub)]" title={incoming.preview}>{incoming.preview || ' '}</p>
              <Last arrow={false} text={incoming.status === 'routing' ? 'Matching an agent…' : 'In the queue'} />
            </Node>
          ) : (
            <p className="m-0 grid min-h-[96px] place-items-center rounded-[8px] bg-[var(--art-well)] text-[12px] leading-4 text-[var(--art-mute)] shadow-[var(--art-well-shadow)]">
              Waiting for the next request
            </p>
          )}
        </div>

        {/* the router */}
        <div className="relative mx-auto grid w-[224px] gap-2.5">
          <Node
            fkey="router"
            focusable={current === 'router'}
            register={(k, el) => { register(k, el); routerRef.current = el as HTMLDivElement | null; }}
            onKey={onKey}
            onFocusKey={onFocusKey}
            label={`${router.name}${router.model ? `, ${router.model}` : ''}: ${routing ? 'Routing' : 'Idle'}${router.activity ? `, ${router.activity}` : ''}`}
            floor={floors.router ? { key: floors.router, color: routerColor } : undefined}
            className="art-in cursor-default"
          >
            <Top
              avatar={<PixelMark pattern={router.mark ?? markFromId(router.id)} color={routerColor} active={routing} />}
              name={router.name}
              sub={<ModelLine a={router} />}
              status={routing
                ? <span className={cn(pill, 'bg-[var(--art-blue-bg)] pr-1.5 pl-1 text-[var(--art-blue)]')}><Spinner />Routing</span>
                : <span className={cn(pill, 'bg-[var(--art-chip)] pr-1.5 pl-1 text-[var(--art-sub)]')}><IdleRing />Idle</span>}
            />
            <p className={cn('relative m-0 truncate text-[12px] leading-4 text-[var(--art-sub)]', routing && 'art-shine')} title={router.activity}>{router.activity || ' '}</p>
            <Meter value={routerFocus?.confidence ?? 0} color={routerColor} num={routerFocus?.confidence !== undefined ? `${pct(routerFocus.confidence)}% sure` : '—'} />
            <Last text={routerFocus?.title ?? 'Nothing yet'} />
          </Node>
        </div>

        {/* people: a line out of the router's right side */}
        {people.length > 0 && geo && (
          <span
            className="art-human art-fade absolute flex h-5 -translate-y-1/2 items-center rounded-[6px] bg-[var(--art-human-bg)] px-[7px] text-[11px] leading-[11px] font-medium text-[var(--art-blue)]"
            data-dim={look ? '' : undefined}
            data-glow={glow ? '' : undefined}
            key={`human-${glow}`}
            title={people.map((p) => p.name).join(', ')}
            style={{ left: geo.routerRight + 44, top: geo.ry }}
          >
            <span>Human</span>
            <span className="art-human-more" data-on={waitingForPeople > 0 ? '' : undefined}>
              <span className="overflow-hidden" aria-label={`${waitingForPeople} waiting`}>
                <span className="block pl-[5px] font-semibold">{waitingForPeople}</span>
              </span>
            </span>
          </span>
        )}

        {/* the agents, each with its task queue */}
        <div role="list" aria-label="Agents" className="relative mt-0.5 grid gap-x-3 gap-y-2.5" style={{ gridTemplateColumns: `repeat(${Math.max(1, lanes.length)}, minmax(0, 1fr))` }}>
          {lanes.map((a) => {
            const color = colorOf(a);
            const working = a.status === 'working';
            const mails = visibleMails(a);
            const last = requests.find((r) => r.to === a.id && sent(r));
            const dim = dimNode(a.id);
            return (
              <div role="listitem" key={a.id} className="grid grid-cols-[minmax(0,1fr)] content-start gap-3">
                <Node
                  fkey={`agent:${a.id}`}
                  focusable={current === `agent:${a.id}`}
                  register={(k, el) => { register(k, el); if (el) laneRefs.current.set(a.id, el); else laneRefs.current.delete(a.id); }}
                  onKey={onKey}
                  onFocusKey={onFocusKey}
                  onActivate={() => toggleLook(a.id)}
                  pressed={lookAt === a.id}
                  label={`${a.name}${a.model ? `, ${a.model}` : ''}: ${working ? 'Working' : 'Idle'}${a.activity ? `, ${a.activity}` : ''}`}
                  dim={dim}
                  floor={floors[a.id] ? { key: floors[a.id], color } : undefined}
                  className="art-in"
                >
                  <Top
                    avatar={<PixelMark pattern={a.mark ?? markFromId(a.id)} color={color} active={working} />}
                    name={a.name}
                    sub={<ModelLine a={a} />}
                    status={working
                      ? <span className={cn(pill, 'w-[18px] justify-center bg-[var(--art-blue-bg)] text-[var(--art-blue)]')}><Spinner /></span>
                      : <span className={cn(pill, 'w-[18px] justify-center bg-[var(--art-chip)] text-[var(--art-sub)]')}><IdleRing /></span>}
                  />
                  <p className={cn('relative m-0 truncate text-[12px] leading-4 text-[var(--art-sub)]', working && 'art-shine')} title={a.activity}>{a.activity || ' '}</p>
                  <Meter value={a.load ?? Math.min(1, mails.length / 10)} color={color} num={`${a.queue ?? mails.length} in queue`} />
                  <Last text={last?.title ?? 'Nothing yet'} />
                </Node>
                <div
                  className="art-inbox art-fade h-[200px] overflow-hidden rounded-[14px] bg-[var(--art-well)] p-1"
                  aria-label={`${a.name}'s task queue`}
                  role="group"
                  data-dim={dim ? '' : undefined}
                >
                  <div className="flex h-7 items-center justify-between gap-2 pr-[5px] pl-2">
                    <span className="text-[11.5px] leading-5 font-medium text-[var(--art-mute)]">Task queue</span>
                    <span className="grid h-[18px] min-w-[18px] place-items-center rounded-[6px] bg-[var(--art-chip)] px-[5px] text-[11px] leading-[11px] font-medium text-[var(--art-sub)] tabular-nums">{mails.length}</span>
                  </div>
                  {mails.length ? (
                    <ul className="m-0 grid list-none gap-1 p-0">
                      {mails.map((r) => (
                        <li key={r.id}>
                          <div
                            ref={(el) => register(`mail:${r.id}`, el)}
                            tabIndex={current === `mail:${r.id}` ? 0 : -1}
                            aria-label={`${r.title}${fromLabel(r) ? `, from ${fromLabel(r)}` : ''}, in ${a.name}'s inbox${r.confidence !== undefined ? `, ${pct(r.confidence)}% sure` : ''}`}
                            aria-haspopup="dialog"
                            aria-expanded={openId === r.id}
                            onClick={(e) => openRequest(r, e.currentTarget)}
                            onKeyDown={(e) => onKey(e, `mail:${r.id}`)}
                            onFocus={() => onFocusKey(`mail:${r.id}`)}
                            className="art-drop art-focus-in grid cursor-pointer grid-cols-[minmax(0,1fr)] gap-[3px] rounded-[10px] bg-[var(--art-card)] px-2.5 py-2 shadow-[var(--art-mail-shadow)] outline-none transition-shadow duration-200 hover:shadow-[var(--art-mail-shadow-hover)]"
                          >
                            <span className="truncate text-[12px] leading-4 font-[450] text-[var(--art-ink-2)]" title={r.title}>{r.title}</span>
                            <span className="flex min-w-0 items-center gap-[5px]">
                              <span className="grid size-3 shrink-0 place-items-center text-[var(--art-mute)]">{r.icon ?? <ChannelIcon channel={r.channel} size={12} />}</span>
                              <span className="min-w-0 flex-1 truncate text-[11px] leading-[15px] text-[var(--art-mute)]" title={fromLabel(r)}>{fromLabel(r)}</span>
                              {r.confidence !== undefined && <b className="text-[11px] leading-[15px] font-medium text-[var(--art-sub)] tabular-nums">{pct(r.confidence)}%</b>}
                            </span>
                            {!!r.tags?.length && (
                              <span className="mt-[3px] flex gap-1 overflow-hidden">
                                {r.tags.slice(0, 3).map((t, i) => <Tag key={i} t={t} />)}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="m-0 pt-[18px] pb-5 text-center text-[12px] leading-5 text-[var(--art-mute)]">No tasks yet</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* connector dots sit on the card edges */}
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={geo?.w ?? 0} height={geo?.h ?? 0} aria-hidden="true">
          {geo && (
            <>
              <circle className="art-dot" r="3" cx={geo.cx} cy={ghost ? geo.ghostTop : geo.slotBottom} data-ghost={ghost ? '' : undefined} data-dim={look ? '' : undefined} />
              <circle className="art-dot" r="3" cx={geo.cx} cy={geo.routerBottom} />
              {people.length > 0 && <circle className="art-dot" r="3" cx={geo.routerRight} cy={geo.ry} data-dim={look ? '' : undefined} />}
            </>
          )}
        </svg>
      </div>

      <div className="sr-only text-[var(--art-sub)]" aria-live="polite">{say}</div>

      <Popover open={!!openReq} onOpenChange={(o) => { if (!o) setOpenId(null); }}>
        <PopoverAnchor virtualRef={virtualRef as never} />
        {openReq && (
          <PopoverContent
            side="right"
            align="start"
            sideOffset={8}
            aria-label={openReq.title}
            onOpenAutoFocus={(e) => e.preventDefault()}
            className={cn('aui-agent-router art-pop grid w-[248px] gap-2 rounded-[8px] border-0 bg-[var(--art-card)] px-2.5 pt-2.5 pb-[11px] text-[12px] leading-4 text-[var(--art-sub)] shadow-[var(--art-pop)] data-[state=open]:animate-none', dark && 'dark')}
          >
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate font-medium text-[var(--art-ink)]" title={openReq.title}>{openReq.title}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close"
                className="-my-0.5 size-5 rounded-[5px] text-[var(--art-mute)] hover:bg-[var(--art-hover)] hover:text-[var(--art-ink)] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-[var(--art-focus)]"
                onClick={() => setOpenId(null)}
              >
                <CloseIcon />
              </Button>
            </div>
            {openReq.preview && <p className="m-0">{openReq.preview}</p>}
            <div role="group" aria-label="Scores" className="grid gap-0.5 border-y-[0.5px] border-[var(--art-line)] py-1.5">
              {[...agents]
                .map((a, i) => ({ a, i, s: openReq.scores?.[a.id] }))
                .sort((x, y) => (y.s ?? -1) - (x.s ?? -1) || x.i - y.i)
                .map(({ a, s }) => {
                  const on = openReq.to === a.id && sent(openReq);
                  const color = a.human ? 'var(--art-orange-bar)' : colorOf(a);
                  const body = (
                    <>
                      <span className="grid size-4 shrink-0 place-items-center" aria-hidden="true">
                        <PixelMark pattern={a.human ? '111111111' : a.mark ?? markFromId(a.id)} color={a.human ? 'var(--art-person)' : colorOf(a)} />
                      </span>
                      <span className={cn('w-[90px] truncate', on ? 'font-medium text-[var(--art-ink)]' : '')}>{a.name}</span>
                      <span className="h-[3px] w-14 overflow-hidden rounded-[2px] bg-[var(--art-track)]" aria-hidden="true">
                        <i className="art-meter-fill block h-full rounded-[2px]" style={{ width: `${s !== undefined ? pct(s) : 0}%`, background: color }} />
                      </span>
                      <span className={cn('ml-auto text-right text-[11px] leading-4 text-[var(--art-mute)] tabular-nums', on && 'font-medium')}>{s !== undefined ? `${pct(s)}%` : '—'}</span>
                    </>
                  );
                  const label = `${on ? 'Sent' : 'Send'} to ${a.name}${s !== undefined ? `, ${pct(s)}%` : ''}`;
                  return onReroute ? (
                    <button
                      key={a.id}
                      type="button"
                      aria-pressed={on}
                      aria-label={label}
                      onClick={() => { if (!on) onReroute(openReq, a.id); }}
                      className="flex h-[26px] cursor-pointer items-center gap-2 rounded-[6px] border-0 bg-transparent px-1.5 text-left text-[12px] leading-4 text-[var(--art-sub)] outline-none transition-colors duration-150 hover:bg-[var(--art-hover)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--art-focus)]"
                    >
                      {body}
                    </button>
                  ) : (
                    <div key={a.id} aria-label={label} className="flex h-[26px] items-center gap-2 px-1.5">{body}</div>
                  );
                })}
            </div>
            {openReq.reason && <p className="m-0 text-[var(--art-mute)]">{openReq.reason}</p>}
          </PopoverContent>
        )}
      </Popover>
    </section>
  );
}
