import {
  useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type HTMLAttributes, type ReactNode,
} from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from '../../../lib/utils';
import { Popover, PopoverAnchor } from '../../../components/ui/popover';
import { Avatar, AvatarFallback, AvatarImage } from '../../../components/ui/avatar';
import { Badge } from '../../../components/ui/badge';
import './agent-workbench.css';

export type WorkbenchDetail = { label: string; value: string };
export type WorkbenchUser = {
  name: string;
  message: string;
  /** Photo URL, shown round beside the name. Falls back to the person's mark when missing or broken. */
  photo?: string;
  /** Your own node in place of the photo. */
  avatar?: ReactNode;
};
export type WorkbenchAgent = { id: string; name: string; subtitle?: string; details?: WorkbenchDetail[] };
export type WorkbenchTool = {
  id: string;
  name: string;
  logo?: ReactNode;
  /** What it may do and where, e.g. "Read & send · ryan@lumen.co". */
  scope?: string;
  /** Its last action and when – replaced by what it does now while it is called. */
  last?: string;
  when?: string;
  details?: WorkbenchDetail[];
};
export type WorkbenchFile = { id: string; name: string; logo?: ReactNode; meta?: string; details?: WorkbenchDetail[] };
export type WorkbenchStep = {
  id: string;
  text?: string;
  /** Where the step reaches: a tool id, "files" or "user". */
  at?: string;
  running?: boolean;
};

export type AgentWorkbenchProps = Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  user: WorkbenchUser;
  agent: WorkbenchAgent;
  tools?: WorkbenchTool[];
  files?: WorkbenchFile[];
  /** Oldest first; the last three show in the work area, newest on top. */
  steps?: WorkbenchStep[];
  /** Id of the file being read right now. */
  reading?: string;
  done?: boolean;
  title?: string;
  /** Called with the id of the agent, tool or file whose info card opens, and null when it closes. */
  onOpenChange?: (id: string | null) => void;
};

/* ---------- small marks ---------- */
const PATTERNS = [
  [0, 1, 0, 1, 1, 1, 1, 0, 1],
  [1, 0, 1, 0, 1, 0, 1, 0, 1],
  [1, 1, 1, 1, 0, 1, 1, 1, 1],
  [0, 1, 0, 1, 0, 1, 0, 1, 0],
  [1, 1, 0, 1, 1, 1, 0, 1, 1],
  [0, 1, 1, 1, 1, 1, 1, 1, 0],
];
const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const patternOf = (id: string) => (id === 'assistant' ? PATTERNS[0] : PATTERNS[hash(id) % PATTERNS.length]);

function PixelMark({ pattern, live, ink }: { pattern: number[]; live?: boolean; ink?: boolean }) {
  return (
    <span className="awb-mark grid size-4 grid-cols-[repeat(3,3px)] content-center justify-center gap-[1.5px]" data-live={live ? '' : undefined} data-ink={ink ? '' : undefined} aria-hidden="true">
      {pattern.map((on, i) => (
        <i key={i} data-on={on || live ? '' : undefined} style={{ animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 120}ms` }} />
      ))}
    </span>
  );
}

function Spinner() {
  return (
    <svg className="awb-spinner size-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" opacity="0.25" />
      <path d="M12 3a9 9 0 0 1 9 9" />
    </svg>
  );
}
function Check({ className }: { className?: string }) {
  return (
    <svg className={cn('awb-check', className)} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}
/** A macOS-style blue folder, drawn for this component. */
export function FolderIcon({ size = 18 }: { size?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size * 15 / 18} viewBox="0 0 18 15" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5db0ef" /><stop offset="1" stopColor="#3b8fd9" /></linearGradient>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fd0fd" /><stop offset="1" stopColor="#62b4f4" /></linearGradient>
      </defs>
      <path d="M1.6.2h4.6c.5 0 .9.2 1.2.5l1.1 1.2c.3.3.6.4 1 .4h6.9c.9 0 1.6.7 1.6 1.6v9.3c0 .9-.7 1.6-1.6 1.6H1.6C.7 14.8 0 14.1 0 13.2V1.8C0 .9.7.2 1.6.2Z" fill={`url(#${id}b)`} />
      <rect y="2.8" width="18" height="12" rx="1.6" fill={`url(#${id}f)`} />
      <rect x="0.3" y="3" width="17.4" height="0.4" fill="#fff" opacity="0.28" />
      <rect y="11.9" width="18" height="0.4" fill="#fff" opacity="0.22" />
      <rect y="12.8" width="18" height="0.4" fill="#fff" opacity="0.16" />
    </svg>
  );
}
/** A plain page for files without a logo. */
function PageIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.3} aria-hidden="true">
      <path d="M4 1.5h5l3.5 3.5v9a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V2a.5.5 0 0 1 .5-.5Z" /><path d="M9 1.5V5h3.5" />
    </svg>
  );
}

/* ---------- geometry ---------- */
type Box = { x: number; y: number; w: number; h: number };
type Wire = { id: string; d: string; a: [number, number]; b: [number, number]; len: number };
const rel = (el: Element | null, base: DOMRect): Box | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
};
function elbow(id: string, sx: number, sy: number, tx: number, ty: number): Wire {
  const dx = tx - sx;
  if (Math.abs(dx) < 0.5) return { id, d: `M${sx} ${sy}V${ty}`, a: [sx, sy], b: [tx, ty], len: ty - sy };
  const my = (sy + ty) / 2;
  const r = Math.min(10, Math.abs(dx) / 2, (ty - sy) / 4);
  const s = Math.sign(dx);
  const d = `M${sx} ${sy}V${my - r}Q${sx} ${my} ${sx + s * r} ${my}H${tx - s * r}Q${tx} ${my} ${tx} ${my + r}V${ty}`;
  const q = r * 1.1478; // length of a quadratic quarter bend
  return { id, d, a: [sx, sy], b: [tx, ty], len: (my - r - sy) + q + (Math.abs(dx) - 2 * r) + q + (ty - my - r) };
}

/** A light that runs along a wire: eight stacked dashes, full at the front and fading behind. */
function Light({ wire }: { wire: Wire }) {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    const g = ref.current;
    if (!g || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const anims = [...g.querySelectorAll('path')].map((p, i) => {
      const dash = (i + 1) * 0.0875 * wire.len;
      return p.animate([{ strokeDashoffset: dash }, { strokeDashoffset: dash - 1.7 * wire.len }], { duration: 700, iterations: Infinity, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' });
    });
    return () => anims.forEach((a) => a.cancel());
  }, [wire.d, wire.len]);
  return (
    <g ref={ref} className="awb-light">
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={wire.d} style={{ strokeDasharray: `${(i + 1) * 0.0875 * wire.len} ${2.4 * wire.len}`, strokeDashoffset: (i + 1) * 0.0875 * wire.len }} />
      ))}
    </g>
  );
}

/* ---------- info cards ---------- */
function Facts({ rows }: { rows: WorkbenchDetail[] }) {
  if (!rows.length) return null;
  return (
    <dl className="awb-well m-0 grid rounded-[8px] px-2.5 py-1 text-xs leading-6">
      {rows.map((r) => (
        <div key={r.label} className="flex min-w-0 gap-4">
          <dt dir="auto" className="shrink-0 text-(--awb-mute)">{r.label}</dt>
          <dd dir="auto" title={r.value} className="m-0 min-w-0 flex-1 truncate text-right text-(--awb-strong)">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
function PopHead({ icon, name, sub, tag }: { icon: ReactNode; name: string; sub?: string; tag?: ReactNode }) {
  return (
    <div className="flex h-8 items-center gap-2.5 px-0.5">
      <span className="awb-tile grid size-[30px] shrink-0 place-items-center rounded-[8px] [&_svg]:size-[17px]">{icon}</span>
      <span className="grid min-w-0 flex-1">
        <b dir="auto" className="truncate text-[13px] leading-4 font-medium text-(--awb-title)">{name}</b>
        {sub && <span dir="auto" className="truncate text-xs leading-4 text-(--awb-mute)">{sub}</span>}
      </span>
      {tag}
    </div>
  );
}

type ToolState = 'ready' | 'calling' | 'used';
const TAG_LABEL: Record<ToolState, string> = { ready: 'Ready', calling: 'Calling', used: 'Used' };
function Tag({ state }: { state: ToolState }) {
  return (
    <Badge variant="secondary" data-state={state} className="awb-tag h-[18px] shrink-0 self-start rounded-[5px] border-0 px-1.5 py-0 text-[11px] leading-[18px] font-medium">
      {TAG_LABEL[state]}
    </Badge>
  );
}

const stepText = (s: WorkbenchStep) => s.text || (s.running ? 'Working…' : 'Done');

/* ---------- component ---------- */
export function AgentWorkbench({
  user, agent, tools = [], files = [], steps = [], reading, done = false, title, onOpenChange, className, ...rest
}: AgentWorkbenchProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const agentRef = useRef<HTMLDivElement>(null);
  const filesRef = useRef<HTMLDivElement>(null);
  const toolRefs = useRef(new Map<string, HTMLElement>());
  const fileRefs = useRef(new Map<string, HTMLElement>());
  const triggers = useRef(new Map<string, HTMLElement>());
  const [geo, setGeo] = useState<{ w: number; h: number; wires: Wire[]; stacked: boolean }>({ w: 0, h: 0, wires: [], stacked: false });
  const [open, setOpen] = useState<string | null>(null);

  const shownTools = tools.length > 4 ? tools.slice(0, 3) : tools;
  const moreTools = tools.length > 4 ? tools.length - 3 : 0;
  const shownFiles = files.slice(0, 4);
  const moreFiles = files.length - shownFiles.length;

  const running = done ? undefined : [...steps].reverse().find((s) => s.running);
  const live = !done && steps.length > 0;
  const toolState = (id: string): ToolState => {
    if (running?.at === id) return 'calling';
    return steps.some((s) => s.at === id && !s.running) || (done && steps.some((s) => s.at === id)) ? 'used' : 'ready';
  };
  const toolKey = shownTools.map((t) => t.id).join('|');

  const measure = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const base = stage.getBoundingClientRect();
    const stacked = base.width < 720;
    const u = rel(userRef.current, base), a = rel(agentRef.current, base), f = rel(filesRef.current, base);
    const wires: Wire[] = [];
    if (u && a && f && !stacked) {
      const ay = a.y + a.h / 2;
      wires.push({ id: 'user', d: `M${u.x + u.w} ${ay}H${a.x}`, a: [u.x + u.w, ay], b: [a.x, ay], len: a.x - u.x - u.w });
      wires.push({ id: 'files', d: `M${a.x + a.w} ${ay}H${f.x}`, a: [a.x + a.w, ay], b: [f.x, ay], len: f.x - a.x - a.w });
      for (const [id, el] of toolRefs.current) {
        const t = rel(el, base)!;
        const tx = t.x + t.w / 2;
        const sx = Math.min(Math.max(tx, a.x + a.w * 0.25), a.x + a.w * 0.75);
        wires.push(elbow(id, sx, a.y + a.h, tx, t.y));
      }
    }
    setGeo({ w: base.width, h: base.height, wires, stacked });
  }, []);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (stageRef.current) ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, [measure, toolKey]);

  const activeWire = running ? (running.at === 'user' ? 'user' : running.at === 'files' ? 'files' : running.at) : undefined;
  const lit = geo.wires.find((w) => w.id === activeWire);

  const setOpenId = (id: string | null, focus = false) => {
    if (focus && open) triggers.current.get(open)?.focus();
    setOpen(id);
    onOpenChange?.(id);
  };
  const toggle = (id: string) => setOpenId(open === id ? null : id);
  const regTrigger = (id: string) => (el: HTMLElement | null) => { if (el) triggers.current.set(id, el); else triggers.current.delete(id); };

  // info-card anchor and placement
  const openTool = shownTools.find((t) => t.id === open);
  const openFile = shownFiles.find((f) => f.id === open);
  const anchorEl = open === agent.id ? agentRef.current : openTool ? toolRefs.current.get(openTool.id) ?? null : openFile ? fileRefs.current.get(openFile.id) ?? null : null;
  const anchorRef = useRef<HTMLElement | null>(null);
  anchorRef.current = anchorEl;
  const popWidth = openFile ? filesRef.current?.getBoundingClientRect().width : anchorEl?.getBoundingClientRect().width;

  const visible = steps.slice(-3).reverse();
  const doneSteps = steps.filter((s) => !s.running || done).length;
  const usedTools = tools.filter((t) => toolState(t.id) === 'used').length;
  const now = done ? 'Finished' : running ? stepText(running) : steps.length ? 'Working…' : 'Waiting for a request';
  const logoFor = (at?: string) => (at === 'files' ? <FolderIcon size={13} /> : tools.find((t) => t.id === at)?.logo);

  return (
    <section {...rest} aria-label={title || 'Agent workbench'} className={cn('aui-agent-workbench relative w-full', className)}>
      <Popover open={!!anchorEl} onOpenChange={(o) => { if (!o) setOpenId(null); }}>
        <PopoverAnchor virtualRef={anchorRef as React.RefObject<HTMLElement>} />
        <div
          ref={stageRef}
          className={cn(
            'relative grid items-center',
            geo.stacked ? 'grid-cols-1 gap-4' : 'grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)_minmax(0,1.1fr)] gap-x-9 gap-y-16',
          )}
        >
          {/* connectors */}
          {geo.wires.length > 0 && (
            <>
              <svg className="pointer-events-none absolute inset-0 overflow-visible" width={geo.w} height={geo.h} aria-hidden="true">
                {geo.wires.map((w) => <path key={w.id} className="awb-wire" d={w.d} data-on={w.id === activeWire ? '' : undefined} />)}
                {lit && <Light key={lit.id + lit.d} wire={lit} />}
              </svg>
              <svg className="pointer-events-none absolute inset-0 z-[1] overflow-visible" width={geo.w} height={geo.h} aria-hidden="true">
                {geo.wires.flatMap((w) => [w.a, w.b].map((p, i) => (
                  <circle key={`${w.id}${i}`} className="awb-port" cx={p[0]} cy={p[1]} r={3.25} data-on={w.id === activeWire ? '' : undefined} />
                )))}
              </svg>
            </>
          )}

          {/* the person who asked */}
          <div ref={userRef} className="awb-card grid gap-2.5 px-3.5 pt-3 pb-3.5">
            <div className="flex h-[26px] items-center gap-2">
              <span className="grid size-[26px] shrink-0 place-items-center overflow-hidden rounded-full bg-(--awb-card) shadow-[0_0_0_0.5px_rgba(0,0,0,0.08)]">
                {user.avatar ?? (
                  <Avatar className="size-[26px]">
                    {user.photo && <AvatarImage src={user.photo} alt="" />}
                    <AvatarFallback className="grid size-full place-items-center bg-transparent"><PixelMark pattern={[1, 1, 1, 1, 1, 1, 1, 1, 1]} ink /></AvatarFallback>
                  </Avatar>
                )}
              </span>
              <span dir="auto" title={user.name} className="min-w-0 truncate text-[13px] leading-5 font-medium text-(--awb-title)">{user.name}</span>
            </div>
            <p className="awb-well m-0 rounded-[4px_10px_10px] px-2.5 py-2">
              <span dir="auto" title={user.message} className="line-clamp-4 text-[13px] leading-5 text-(--awb-strong)">{user.message}</span>
            </p>
          </div>

          {/* the agent */}
          <div ref={agentRef} className="awb-card grid gap-2.5 px-3.5 pt-3 pb-3.5" data-open={open === agent.id ? '' : undefined} data-done={done ? '' : undefined}>
            <button
              ref={regTrigger(agent.id)} type="button" className="awb-hit"
              aria-label={`${agent.name} – details`} aria-expanded={open === agent.id} aria-haspopup="dialog"
              onClick={() => toggle(agent.id)}
            />
            <div className="pointer-events-none flex h-8 items-center gap-2">
              <span className="awb-tile grid size-[26px] shrink-0 place-items-center rounded-[7px]"><PixelMark pattern={patternOf(agent.id)} live={live} /></span>
              <span className="grid min-w-0 flex-1">
                <b dir="auto" title={agent.name} className="truncate text-[13px] leading-4 font-medium text-(--awb-title)">{agent.name}</b>
                {agent.subtitle && <span dir="auto" title={agent.subtitle} className="truncate text-xs leading-4 text-(--awb-mute)">{agent.subtitle}</span>}
              </span>
              <Badge variant="secondary" data-done={done ? '' : undefined} className="awb-state h-[22px] shrink-0 gap-1.5 rounded-[6px] border-0 px-2 py-0 text-xs leading-5 font-medium [&>svg]:size-3">
                {done ? <Check /> : live ? <Spinner /> : null}
                {done ? 'Done' : live ? 'Working' : 'Idle'}
              </Badge>
            </div>
            <ol className="awb-well pointer-events-none m-0 grid h-[84px] list-none content-start rounded-[8px] px-2.5 py-1.5" aria-label="What it does" aria-live="polite">
              {visible.length === 0 && <li className="flex h-6 items-center text-(--awb-mute)">Waiting for a request</li>}
              {visible.map((s) => {
                const isRunning = !done && s.running;
                const logo = logoFor(s.at);
                return (
                  <li key={s.id} className="awb-step flex h-6 min-w-0 items-center gap-2">
                    <span className="grid size-4 shrink-0 place-items-center" aria-hidden="true">{isRunning ? <i className="awb-ring" /> : <Check />}</span>
                    <span className="min-w-0 flex-1 truncate" dir="auto" title={stepText(s)}>
                      <span className={cn('text-[13px] leading-5 tabular-nums', isRunning ? 'awb-shine text-(--awb-strong)' : 'text-(--awb-mute)')}>{stepText(s)}</span>
                    </span>
                    {logo && <span className="grid size-3.5 shrink-0 place-items-center [&_svg]:size-[13px]" aria-hidden="true">{logo}</span>}
                  </li>
                );
              })}
              {Array.from({ length: Math.max(0, 3 - Math.max(1, visible.length)) }, (_, i) => <li key={`empty${i}`} className="h-6" aria-hidden="true" />)}
            </ol>
          </div>

          {/* what it was given */}
          <div ref={filesRef} className="awb-card grid gap-2 px-2.5 pt-3 pb-2.5">
            <div className="flex h-8 items-center gap-2.5 px-1">
              <span className="awb-tile grid size-[30px] shrink-0 place-items-center rounded-[8px]"><FolderIcon /></span>
              <span className="grid min-w-0">
                <b className="truncate text-[13px] leading-4 font-medium text-(--awb-title)">Uploaded files</b>
                <span className="text-xs leading-4 text-(--awb-mute)">{files.length} {files.length === 1 ? 'file' : 'files'}</span>
              </span>
            </div>
            <ul className="m-0 grid list-none p-0">
              {shownFiles.map((f) => (
                <li key={f.id} className="relative">
                  <button
                    ref={(el) => { regTrigger(f.id)(el); if (el) fileRefs.current.set(f.id, el); else fileRefs.current.delete(f.id); }}
                    type="button" className="awb-file flex h-7 w-full items-center gap-2 rounded-[6px] border-0 bg-transparent px-1 text-left"
                    aria-label={`${f.name} – details`} aria-expanded={open === f.id} aria-haspopup="dialog"
                    data-on={reading === f.id ? '' : undefined}
                    onClick={() => toggle(f.id)}
                  >
                    <span className="grid size-4 shrink-0 place-items-center text-(--awb-mute) [&_svg]:size-[15px]" aria-hidden="true">{f.logo ?? <PageIcon />}</span>
                    <span dir="auto" title={f.name} className="min-w-0 flex-1 truncate text-[13px] leading-5 text-(--awb-strong)">{f.name}</span>
                    {f.meta && <span className="shrink-0 text-xs leading-5 tabular-nums text-(--awb-mute)">{f.meta}</span>}
                  </button>
                </li>
              ))}
              {moreFiles > 0 && <li className="flex h-7 items-center px-1 text-xs text-(--awb-mute)">+{moreFiles} more</li>}
            </ul>
          </div>

          {/* its tools */}
          <ul
            className={cn('m-0 grid list-none justify-center gap-4 p-0', !geo.stacked && 'col-span-3')}
            style={geo.stacked ? undefined : {
              gridTemplateColumns: shownTools.length + (moreTools ? 1 : 0) >= 3
                ? `repeat(${shownTools.length + (moreTools ? 1 : 0)}, minmax(0, 1fr))`
                : `repeat(${shownTools.length}, calc((100% - 32px) / 3))`,
            }}
          >
            {shownTools.map((t) => {
              const st = toolState(t.id);
              const calling = st === 'calling';
              return (
                <li key={t.id} className="min-w-0">
                  <div
                    ref={(el) => { if (el) toolRefs.current.set(t.id, el); else toolRefs.current.delete(t.id); }}
                    className="awb-card grid gap-2.5 px-3.5 py-3" data-open={open === t.id ? '' : undefined}
                  >
                    <button
                      ref={regTrigger(t.id)} type="button" className="awb-hit"
                      aria-label={`${t.name} – details`} aria-expanded={open === t.id} aria-haspopup="dialog"
                      onClick={() => toggle(t.id)}
                    />
                    <div className="pointer-events-none flex h-8 items-center gap-2.5">
                      <span className="awb-tile grid size-[30px] shrink-0 place-items-center rounded-[8px] [&_svg]:size-[17px]" aria-hidden="true">{t.logo}</span>
                      <span className="grid min-w-0 flex-1">
                        <b dir="auto" title={t.name} className="truncate text-[13px] leading-4 font-medium text-(--awb-title)">{t.name}</b>
                        {t.scope && <span dir="auto" title={t.scope} className="truncate text-xs leading-4 text-(--awb-mute)">{t.scope}</span>}
                      </span>
                      <Tag state={st} />
                    </div>
                    <p className="pointer-events-none m-0 flex min-w-0 items-baseline gap-2 text-xs leading-5">
                      {calling
                        ? <span dir="auto" title={stepText(running!)} className="awb-shine min-w-0 flex-1 truncate text-(--awb-sub)">{stepText(running!)}</span>
                        : <>
                            <span dir="auto" title={t.last || 'Nothing yet'} className="min-w-0 flex-1 truncate text-(--awb-sub)">{t.last || 'Nothing yet'}</span>
                            {t.when && <span className="shrink-0 text-(--awb-mute)">{t.when}</span>}
                          </>}
                    </p>
                  </div>
                </li>
              );
            })}
            {moreTools > 0 && (
              <li className="min-w-0">
                <div className="awb-card grid h-full place-items-center px-3.5 py-3 text-xs text-(--awb-mute)">+{moreTools} more tools</div>
              </li>
            )}
          </ul>
        </div>

        <PopoverPrimitive.Content
          role="dialog"
          aria-label={open ? `${open === agent.id ? agent.name : (openTool ?? openFile)?.name} – details` : undefined}
          className="awb-pop z-50 grid gap-2.5 rounded-[12px] p-3 text-[13px] leading-5 outline-none"
          style={{ width: popWidth }}
          side="bottom" align="start"
          sideOffset={openFile ? 6 : 8}
          alignOffset={openFile ? -10 : 0}
          avoidCollisions={false}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => { e.preventDefault(); setOpenId(null, true); }}
          onPointerDownOutside={(e) => { if (open && triggers.current.get(open)?.contains(e.target as Node)) e.preventDefault(); }}
          onFocusOutside={(e) => e.preventDefault()}
        >
          {open === agent.id && (
            <>
              <PopHead icon={<PixelMark pattern={patternOf(agent.id)} live={live} />} name={agent.name} sub={agent.subtitle} />
              <Facts rows={[...(agent.details ?? []), { label: 'Now', value: now }, { label: 'Steps', value: `${doneSteps} done` }, { label: 'Tools used', value: `${usedTools} of ${tools.length}` }]} />
            </>
          )}
          {openTool && (() => {
            const mine = steps.filter((s) => s.at === openTool.id).reverse();
            return (
              <>
                <PopHead icon={openTool.logo} name={openTool.name} sub={openTool.scope} tag={<Tag state={toolState(openTool.id)} />} />
                <Facts rows={openTool.details ?? []} />
                {mine.length > 0 && (
                  <div className="grid gap-0.5 px-0.5">
                    <p className="m-0 text-xs leading-[18px] text-(--awb-mute)">This request</p>
                    <ol className="m-0 grid list-none p-0">
                      {mine.map((s) => (
                        <li key={s.id} className="flex h-6 min-w-0 items-center gap-2 text-xs leading-5">
                          <span className="grid size-4 shrink-0 place-items-center" aria-hidden="true">{!done && s.running ? <i className="awb-ring" /> : <Check />}</span>
                          <span dir="auto" title={stepText(s)} className="min-w-0 flex-1 truncate text-(--awb-sub)">{stepText(s)}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </>
            );
          })()}
          {openFile && (
            <>
              <PopHead icon={openFile.logo ?? <PageIcon />} name={openFile.name} sub={openFile.meta} />
              <Facts rows={openFile.details ?? []} />
            </>
          )}
        </PopoverPrimitive.Content>
      </Popover>
    </section>
  );
}
