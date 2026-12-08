import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { File as FileIcon } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { ScrollArea } from '../../../components/ui/scroll-area';
import './agent-activity-log.css';

export type ActivityKind = 'read' | 'edit' | 'tool' | 'message' | 'test' | 'ask' | 'done' | 'error';
export type ActivityStatus = 'running' | 'done' | 'failed';
export type ActivityAnswer = 'approved' | 'denied';

export type ActivityChip = { label: string; icon?: ReactNode; href?: string };

export type ActivityEntry = {
  id: string;
  kind: ActivityKind;
  /** Agent id from `agents`; left out, the sentence starts with the action itself. */
  agent?: string;
  action: string;
  chip?: ActivityChip;
  /** Short text after the chip, e.g. "+184" or "to production". */
  after?: string;
  /** A message or question, shown as a quote. `@name` is highlighted. */
  quote?: string;
  badge?: string;
  status?: ActivityStatus;
  answer?: ActivityAnswer;
  at?: Date | string | number;
  group?: string;
  /** Sub-agent thread; left out for the main run. */
  thread?: string;
  /** Threads merged back into the main run by this entry. */
  merges?: string[];
};

export type ActivityAgent = {
  id: string;
  name: string;
  color?: string;
  /** A person: the full mark in ink. */
  person?: boolean;
  /** Optional 9-character 0/1 pixel pattern; otherwise derived from the id. */
  mark?: string;
};

export type AgentActivityLogProps = {
  entries: ActivityEntry[];
  agents?: ActivityAgent[];
  onAnswer?: (entry: ActivityEntry, answer: ActivityAnswer) => void;
  task?: string;
  formatTime?: (at: Date) => string;
  title?: string;
  empty?: string;
  className?: string;
  style?: CSSProperties;
};

const KIND_LABEL: Record<ActivityKind, string> = {
  read: 'Read', edit: 'Edit', tool: 'Tool', message: 'Message', test: 'Tests', ask: 'Question', done: 'Done', error: 'Error',
};

const LANE_X = (lane: number) => 5 + lane * 14;
const DOT_OFFSET = 12;
const defaultFormat = (at: Date) => at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** Deterministic 3×3 pixel mark from an id (at least five pixels lit). */
function markFromId(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let bits = '';
  for (let i = 0; i < 9; i++) bits += (h >>> (i * 3)) & 1 ? '1' : '0';
  if (bits.split('').filter((b) => b === '1').length < 5) bits = bits.slice(0, 4) + '1' + bits.slice(5).replace(/0/g, (m, o) => (o % 2 ? '1' : m));
  return bits;
}

function AgentMark({ agent, busy, soloColor }: { agent?: ActivityAgent; busy?: boolean; soloColor: string }) {
  const pattern = agent?.person ? '111111111' : agent?.mark ?? markFromId(agent?.id ?? '?');
  const color = agent?.person ? 'currentColor' : agent?.color ?? soloColor;
  return (
    <span className="aal-mark grid size-4 shrink-0 grid-cols-[repeat(3,3px)] content-center justify-center gap-[1.5px]" data-busy={busy || undefined} aria-hidden="true">
      {pattern.split('').map((b, i) => (
        <i
          key={i}
          data-on={b === '1' ? '' : undefined}
          className="block size-[3px] rounded-[0.5px]"
          style={{ background: color, opacity: b === '1' ? undefined : 0, animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 120}ms` }}
        />
      ))}
    </span>
  );
}

function Quote({ text }: { text: string }) {
  const parts = text.split(/(@[\w-]+)/g);
  return (
    <blockquote className="aal-in mt-1.5 rounded-lg bg-black/4 px-3 py-2 text-[13px] leading-5 text-black/88 [animation-delay:80ms] dark:bg-white/5 dark:text-white/90">
      {parts.map((p, i) => (p.startsWith('@') ? <span key={i} className="text-[var(--aal-head)]">{p}</span> : <Fragment key={i}>{p}</Fragment>))}
    </blockquote>
  );
}

type Seg = { key: string; d: string };
type Dot = { id: string; x: number; y: number; head: boolean; failed: boolean; running: boolean };

export function AgentActivityLog({
  entries, agents = [], onAnswer, task, formatTime = defaultFormat, title = 'Activity', empty = 'Nothing happened yet', className, style,
}: AgentActivityLogProps) {
  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const soloColor = 'var(--aal-agent)';

  // Entries present at mount are shown as they are; only later ones animate.
  const initial = useRef<Set<string> | null>(null);
  if (!initial.current) initial.current = new Set(entries.map((e) => e.id));
  const isNew = (id: string) => !initial.current!.has(id);

  // Lanes: main run is lane 0, each thread gets the next lane in order of appearance.
  const lanes = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries) if (e.thread && !m.has(e.thread)) m.set(e.thread, m.size + 1);
    return m;
  }, [entries]);
  const laneOf = (e: ActivityEntry) => (e.thread ? lanes.get(e.thread)! : 0);
  const indent = 24 + lanes.size * 14;

  // Measure where every entry's dot sits.
  const listRef = useRef<HTMLDivElement>(null);
  const [ys, setYs] = useState<Record<string, number>>({});
  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const next: Record<string, number> = {};
    list.querySelectorAll<HTMLElement>('[data-entry-id]').forEach((el) => { next[el.dataset.entryId!] = el.offsetTop + DOT_OFFSET; });
    setYs((prev) => {
      const same = Object.keys(next).length === Object.keys(prev).length && Object.keys(next).every((k) => prev[k] === next[k]);
      return same ? prev : next;
    });
  }, []);
  useLayoutEffect(measure, [entries, measure]);
  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [measure]);

  const { segs, dots } = useMemo(() => {
    const segs: (Seg & { isNew: boolean })[] = [];
    const dots: Dot[] = [];
    let lastMain: number | undefined;
    const lastInThread = new Map<string, number>();
    entries.forEach((e, i) => {
      const y = ys[e.id];
      if (y === undefined) return;
      const lane = laneOf(e);
      const x = LANE_X(lane);
      const fresh = isNew(e.id);
      if (!e.thread) {
        if (lastMain !== undefined) segs.push({ key: `${e.id}:main`, d: `M5 ${lastMain}V${y}`, isNew: fresh });
        for (const t of e.merges ?? []) {
          const from = lastInThread.get(t);
          const tl = lanes.get(t);
          if (from === undefined || tl === undefined) continue;
          const tx = LANE_X(tl);
          segs.push({ key: `${e.id}:${t}`, d: `M${tx} ${from}V${y - 27}C${tx} ${y - 18} 5 ${y - 18.9} 5 ${y - 9}V${y}`, isNew: fresh });
          lastInThread.delete(t);
        }
        lastMain = y;
      } else {
        const prev = lastInThread.get(e.thread);
        if (prev !== undefined) segs.push({ key: `${e.id}:t`, d: `M${x} ${prev}V${y}`, isNew: fresh });
        else if (lastMain !== undefined) {
          const f = lastMain;
          segs.push({ key: `${e.id}:fork`, d: `M5 ${f}V${f + 9}C5 ${f + 18.9} ${x} ${f + 18} ${x} ${f + 27}V${y}`, isNew: fresh });
        }
        lastInThread.set(e.thread, y);
      }
      dots.push({ id: e.id, x, y, head: i === entries.length - 1, failed: e.status === 'failed' || e.kind === 'error', running: e.status === 'running' });
    });
    return { segs, dots };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, ys, lanes]);

  // Follow new entries unless the reader scrolled up.
  const scrollRef = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const viewport = () => scrollRef.current?.querySelector<HTMLElement>('[data-slot=scroll-area-viewport]') ?? null;
  const label = task ? `${title} – ${task}` : title;
  useEffect(() => {
    const vp = viewport();
    if (!vp) return;
    vp.tabIndex = 0;
    vp.setAttribute('role', 'region');
    vp.setAttribute('aria-label', label);
    const onScroll = () => { pinned.current = vp.scrollHeight - vp.scrollTop - vp.clientHeight < 24; };
    vp.addEventListener('scroll', onScroll, { passive: true });
    return () => vp.removeEventListener('scroll', onScroll);
  }, [label]);
  const lastId = entries.at(-1)?.id;
  useEffect(() => {
    const vp = viewport();
    if (!vp || !pinned.current) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    vp.scrollTo({ top: vp.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [lastId, entries]);

  const working = entries.some((e) => e.status === 'running');
  const sum = working ? 'Working' : `${entries.length} ${entries.length === 1 ? 'event' : 'events'}`;

  let prevGroup: string | undefined;
  return (
    <div
      className={cn('aui-agent-activity-log relative grid w-full max-w-[560px] rounded-[12px] bg-card text-[var(--aal-sub)] shadow-aui-card dark:bg-[#1c1c1f] dark:shadow-[0_0_0_0.5px_rgba(255,255,255,0.1),0_1px_2px_0_rgba(0,0,0,0.4)] has-[[data-slot=scroll-area-viewport]:focus-visible]:outline-2 has-[[data-slot=scroll-area-viewport]:focus-visible]:outline-ring', className)}
      style={style}
    >
      <div className="flex items-baseline gap-2 px-4 pt-3 pb-1">
        <span className="overflow-hidden text-[13px] leading-6 font-medium whitespace-nowrap text-[var(--aal-title)]">{title}</span>
        {task && <span className="aal-task min-w-0 flex-1 overflow-hidden text-[13px] leading-6 text-ellipsis whitespace-nowrap text-[var(--aal-mute)]">{task}</span>}
        <span aria-live="polite" className={cn('ml-auto text-[12px] leading-6 whitespace-nowrap text-[var(--aal-mute)]', working && 'aal-working')}>{sum}</span>
      </div>
      <ScrollArea
        ref={scrollRef}
        type="always"
        className="aal-scroll [&_[data-slot=scroll-area-scrollbar]]:w-[7px] [&_[data-slot=scroll-area-scrollbar]]:py-1 [&_[data-slot=scroll-area-thumb]]:bg-black/30 dark:[&_[data-slot=scroll-area-thumb]]:bg-white/30 [&_[data-slot=scroll-area-viewport]]:focus-visible:ring-0 [&_[data-slot=scroll-area-viewport]]:focus-visible:outline-none"
      >
        <div className="px-4 pt-3 pb-3.5">
          {entries.length === 0 ? (
            <p className="py-6 text-center text-[13px] leading-6 text-[var(--aal-mute)]">{empty}</p>
          ) : (
            <div ref={listRef} className="relative">
              <svg className="pointer-events-none absolute top-0 left-0 h-full w-10 overflow-visible" aria-hidden="true">
                {segs.map((s) => (
                  <path key={s.key} className="aal-wire" d={s.d} pathLength={1} data-new={s.isNew || undefined} />
                ))}
                {segs.filter((s) => s.isNew).map((s) => (
                  <g key={`sp-${s.key}`} className="aal-spark">
                    {Array.from({ length: 10 }, (_, k) => (
                      <path key={k} d={s.d} pathLength={1} style={{ strokeOpacity: 1 - k * 0.1, ['--a' as string]: 0.05 * (k + 1), ['--b' as string]: -1.45 + 0.05 * k } as CSSProperties} />
                    ))}
                  </g>
                ))}
                {dots.map((d) => (
                  <g key={d.id} className="aal-dot" data-new={isNew(d.id) || undefined} data-head={d.head || d.running || undefined} data-failed={d.failed || undefined}>
                    {d.running && <circle className="aal-pulse" cx={d.x} cy={d.y} r={4} />}
                    <circle cx={d.x} cy={d.y} r={4} />
                  </g>
                ))}
              </svg>
              {entries.map((e) => {
                const groupHead = e.group && e.group !== prevGroup ? e.group : undefined;
                const first = prevGroup === undefined && groupHead;
                prevGroup = e.group ?? prevGroup;
                const agent = e.agent ? agentMap.get(e.agent) : undefined;
                const at = e.at !== undefined ? new Date(e.at) : undefined;
                const fresh = isNew(e.id);
                const asking = e.kind === 'ask' && !e.answer && onAnswer;
                const tone = e.status === 'failed' || e.kind === 'error' ? 'fail' : e.kind === 'test' || e.kind === 'done' ? 'ok' : 'plain';
                const ChipTag = e.chip?.href ? 'a' : 'span';
                return (
                  <Fragment key={e.id}>
                    {groupHead && (
                      <h3
                        className={cn('mb-1.5 text-[12px] leading-[18px] font-medium text-[var(--aal-mute)] transition-[margin-left] duration-[260ms] ease-[cubic-bezier(0.32,0.72,0.24,1)]', !first && 'mt-2.5', fresh && 'aal-in')}
                        style={{ marginLeft: indent }}
                      >
                        {groupHead}
                      </h3>
                    )}
                    <div
                      data-entry-id={e.id}
                      data-status={e.status ?? 'done'}
                      data-static={!fresh || undefined}
                      className={cn('aal-entry relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 pb-3 transition-[padding-left] duration-[260ms] ease-[cubic-bezier(0.32,0.72,0.24,1)]', fresh && 'aal-in')}
                      style={{ paddingLeft: indent }}
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] leading-6">
                          <span className="sr-only">{KIND_LABEL[e.kind]}: </span>
                          {agent && (
                            <>
                              <span className="inline-flex items-center gap-1.5 align-top">
                                <AgentMark agent={agent} busy={e.status === 'running'} soloColor={soloColor} />
                                <span className="overflow-hidden font-medium whitespace-nowrap text-[var(--aal-ink)]" dir="auto" title={agent.name}>{agent.name}</span>
                              </span>{' '}
                            </>
                          )}
                          <span className={cn(e.kind === 'done' && !agent && 'font-medium text-[var(--aal-ink)]')} dir="auto">{e.action}</span>
                          {e.chip && (
                            <>
                              {' '}
                              <ChipTag
                                {...(e.chip.href ? { href: e.chip.href, target: '_blank', rel: 'noreferrer' } : {})}
                                className={cn('inline-flex h-[22px] max-w-full items-center gap-[5px] rounded-[6px] bg-black/5 pr-[7px] pl-1.5 align-top mt-px text-[12.5px] text-black/88 dark:bg-white/7 dark:text-white/90', e.chip.href && 'transition-[background-color] duration-150 ease-[ease] hover:bg-black/9 dark:hover:bg-white/12')}
                              >
                                {e.chip.icon && <span className="grid size-[13px] shrink-0 place-items-center [&>svg]:size-[13px]">{e.chip.icon}</span>}
                                <span className="overflow-hidden text-[12.5px] leading-6 text-ellipsis whitespace-nowrap text-[var(--aal-ink)]">{e.chip.label}</span>
                              </ChipTag>
                            </>
                          )}
                          {e.after && <> <span className="whitespace-nowrap">{e.after}</span></>}
                          {e.badge && (
                            <>
                              {' '}
                              <Badge
                                key={e.badge}
                                variant="secondary"
                                className={cn('aal-in-sm mt-0.5 h-5 rounded-[6px] border-0 px-[7px] py-0 align-top text-[12px] leading-5 font-medium',
                                  tone === 'fail' && 'bg-[rgba(240,68,56,0.09)] text-[rgb(196,50,10)] dark:bg-[rgba(255,107,95,0.14)] dark:text-[rgb(255,138,122)]',
                                  tone === 'ok' && 'bg-[rgba(47,178,76,0.11)] text-[rgb(31,138,59)] dark:bg-[rgba(74,222,128,0.13)] dark:text-[rgb(74,222,128)]',
                                  tone === 'plain' && 'bg-black/5 text-[var(--aal-sub)] dark:bg-white/7')}
                              >
                                {e.badge}
                              </Badge>
                            </>
                          )}
                        </p>
                        {e.quote && <Quote text={e.quote} />}
                        {asking && (
                          <div className="aal-in mt-2 flex gap-1.5 [animation-delay:140ms]">
                            <Button size="xs" className="h-[26px] rounded-[7px] bg-black px-[11px] text-[12.5px] leading-6 font-medium text-white hover:bg-black hover:opacity-85 active:scale-[0.97] dark:bg-white dark:text-[#1c1c1f] dark:hover:bg-white" style={{ transition: 'transform 120ms ease, opacity 150ms ease' }} onClick={() => onAnswer!(e, 'approved')}>
                              Approve
                            </Button>
                            <Button size="xs" variant="secondary" className="h-[26px] rounded-[7px] bg-black/5 px-[11px] text-[12.5px] leading-6 font-medium text-black/88 hover:bg-black/5 hover:opacity-85 active:scale-[0.97] dark:bg-white/7 dark:text-white/90 dark:hover:bg-white/7" style={{ transition: 'transform 120ms ease, opacity 150ms ease' }} onClick={() => onAnswer!(e, 'denied')}>
                              Not now
                            </Button>
                          </div>
                        )}
                        {e.kind === 'ask' && e.answer && (
                          <p className="aal-in-sm mt-0.5 text-[12px] leading-5 text-[var(--aal-mute)]">{e.answer === 'approved' ? 'You approved' : 'You said not now'}</p>
                        )}
                      </div>
                      {at && (
                        <time className="aal-time text-[12px] tabular-nums leading-6 whitespace-nowrap text-[var(--aal-mute)]" dateTime={at.toISOString()}>{formatTime(at)}</time>
                      )}
                    </div>
                  </Fragment>
                );
              })}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

/* Small brand and file marks for chips, drawn for this library. */
export const ChipIcons = {
  file: <FileIcon strokeWidth={1.8} className="text-[var(--aal-sub)]" />,
  slack: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="0.5" y="6.5" width="11" height="5" rx="2.5" fill="#36c5f0" /><path d="M6.5 5.5V3a2.5 2.5 0 0 1 5 0v2.5z" fill="#36c5f0" />
      <rect x="12.5" y="0.5" width="5" height="11" rx="2.5" fill="#2eb67d" /><path d="M18.5 6.5H21a2.5 2.5 0 0 1 0 5h-2.5z" fill="#2eb67d" />
      <rect x="12.5" y="12.5" width="11" height="5" rx="2.5" fill="#ecb22e" /><path d="M17.5 18.5V21a2.5 2.5 0 0 1-5 0v-2.5z" fill="#ecb22e" />
      <rect x="6.5" y="12.5" width="5" height="11" rx="2.5" fill="#e01e5a" /><path d="M5.5 17.5H3a2.5 2.5 0 0 1 0-5h2.5z" fill="#e01e5a" />
    </svg>
  ),
  figma: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 2h3v6.4H9a3.2 3.2 0 0 1 0-6.4z" fill="#f24e1e" /><path d="M12 2h3a3.2 3.2 0 0 1 0 6.4h-3z" fill="#ff7262" />
      <path d="M9 8.4h3v6.4H9a3.2 3.2 0 0 1 0-6.4z" fill="#a259ff" /><circle cx="15" cy="11.6" r="3.2" fill="#1abcfe" />
      <path d="M9 14.8h3V18a3.2 3.2 0 1 1-3-3.2z" fill="#0acf83" />
    </svg>
  ),
  stripe: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect width="24" height="24" rx="5" fill="#635bff" />
      <path d="M15.6 8.4c-.9-.6-2-.9-3.3-.9-1.8 0-3 .9-3 2.3 0 3.1 6.4 1.8 6.4 4.8 0 1.5-1.3 2.4-3.3 2.4-1.4 0-2.8-.5-3.8-1.2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  ),
  notion: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="fill-black dark:fill-white">
      <path fillRule="evenodd" d="M3.6 3.9 16.4 2.6l4.6 3V20.1L7.9 21.6 3 17.9zM6.6 7.4V19.4l12.6-.9V6.6zM5.6 4.9 16.1 3.9l1.5 1.1-10.4.9z" />
      <path d="M9 9.2h2.6l3.4 5.3V10h-.8V8.9H17V10h-.8v7.2H15l-4.2-6.4V16h.9v1.1H8.8V16h.8v-5.8H9z" />
    </svg>
  ),
  github: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="fill-black dark:fill-white">
      <path d="M12 1.8a10.2 10.2 0 0 0-3.2 19.9c.5.1.7-.2.7-.5v-1.8c-2.9.6-3.5-1.3-3.5-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.6 1.1 1.6 1.1.9 1.6 2.4 1.1 3 .8.1-.7.4-1.1.6-1.4-2.3-.3-4.7-1.1-4.7-5.1 0-1.1.4-2 1-2.8-.1-.3-.4-1.3.1-2.8 0 0 .9-.3 2.8 1a9.6 9.6 0 0 1 5.1 0c1.9-1.3 2.8-1 2.8-1 .6 1.5.2 2.5.1 2.8.6.7 1 1.6 1 2.8 0 4-2.4 4.8-4.7 5.1.4.3.7 1 .7 1.9v2.8c0 .3.2.6.7.5A10.2 10.2 0 0 0 12 1.8z" />
    </svg>
  ),
};
