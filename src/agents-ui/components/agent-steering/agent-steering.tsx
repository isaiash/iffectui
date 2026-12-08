import {
  useEffect, useId, useLayoutEffect, useRef, useState,
  type HTMLAttributes, type KeyboardEvent,
} from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import { Kbd } from '../../../components/ui/kbd';
import { Textarea } from '../../../components/ui/textarea';
import { Badge } from '../../../components/ui/badge';
import './agent-steering.css';

export type SteerNote = {
  id: string;
  text: string;
  /** Set once the agent took the note in: "next" (queued, picked up at a step change) or "now" (interrupted). */
  picked?: 'next' | 'now';
};

export type SteerStep = {
  id: string;
  title: string;
  status?: 'done' | 'active' | 'pending';
  /** ms the step took (done steps). */
  duration?: number;
  /** When the active step began – its clock ticks from here. */
  startedAt?: number | Date;
  /** Notes the agent took in while on this step. */
  notes?: SteerNote[];
};

export type AgentSteeringProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  title: string;
  agent?: string;
  steps: SteerStep[];
  queue?: SteerNote[];
  status?: 'running' | 'paused' | 'done';
  startedAt?: number | Date;
  onQueue?: (text: string) => void;
  onInterrupt?: (text: string, queuedId?: string) => void;
  onRemove?: (id: string) => void;
  onPause?: () => void;
  onResume?: () => void;
  draft?: string;
  onDraftChange?: (text: string) => void;
  placeholder?: string;
};

const GLIDE_MS = 620;
const SHIFT_MS = 480;
const EASE = 'cubic-bezier(0.32, 0.72, 0.24, 1)';

const ms = (v?: number | Date) => (v instanceof Date ? v.getTime() : v);
const pad = (n: number) => String(n).padStart(2, '0');
function clock(msv: number) {
  const s = Math.max(0, Math.floor(msv / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${pad(s % 60)}s`;
  return `${Math.floor(m / 60)}h ${pad(m % 60)}m`;
}
function stepTime(msv: number) {
  const v = Math.max(0, msv);
  if (v < 60000) return `${(Math.floor(v / 100) / 10).toFixed(1)}s`;
  return clock(v);
}
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* offset of an element from the card, ignoring transforms (so running animations don't skew it) */
function offsetIn(el: HTMLElement, card: HTMLElement) {
  let x = 0; let y = 0; let n: HTMLElement | null = el;
  while (n && n !== card) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
  return { x, y };
}

/* ---------- icons (drawn for this component) ---------- */
function Spark() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M6.2 1.4c.45 2.75 1.85 4.15 4.6 4.6-2.75.45-4.15 1.85-4.6 4.6-.45-2.75-1.85-4.15-4.6-4.6 2.75-.45 4.15-1.85 4.6-4.6Z" fill="currentColor" />
      <circle cx="11.6" cy="11.4" r="1.1" fill="currentColor" opacity="0.55" />
    </svg>
  );
}
function StepIcon({ status }: { status: 'done' | 'active' | 'pending' }) {
  if (status === 'done') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="6.5" fill="var(--st-accent)" />
        <path d="m5.4 8.2 1.8 1.8 3.4-3.7" fill="none" stroke="var(--st-surface)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (status === 'active') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" className="st-spin" style={{ color: 'var(--st-accent)' }}>
        <circle cx="8" cy="8" r="5.8" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.6" />
        <path d="M8 2.2a5.8 5.8 0 0 1 5.8 5.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" style={{ color: 'var(--st-faint)' }}>
      <circle cx="8" cy="8" r="5.8" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2.2" />
    </svg>
  );
}
const Check = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    <path d="m2.8 6.2 2 2 4.4-4.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Turn = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="mt-0.5 shrink-0">
    <path d="M3.4 2.4v3.4a1.6 1.6 0 0 0 1.6 1.6h4.4M7.6 5.6l1.9 1.8-1.9 1.8" fill="none" stroke="var(--st-mute)" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Bolt = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M6.9 1 2.6 6.9h3.1L5 11l4.4-6H6.2L6.9 1Z" fill="currentColor" />
  </svg>
);
const Cross = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    <path d="m3.4 3.4 5.2 5.2m0-5.2-5.2 5.2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const iconBtn = 'size-7 rounded-[6px] p-0 bg-[var(--st-surface)] text-[var(--st-icon)] shadow-[var(--st-shadow)] transition-[color,background-color] duration-[160ms] ease-[ease] hover:bg-[var(--st-soft)] hover:text-[var(--st-strong)] dark:hover:bg-[var(--st-soft)]';
const focusRing = 'outline-none focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--st-outline)]';

export function AgentSteering({
  title, agent, steps, queue = [], status = 'running', startedAt,
  onQueue, onInterrupt, onRemove, onPause, onResume,
  draft, onDraftChange, placeholder = 'Steer the agent…', className, ...rest
}: AgentSteeringProps) {
  const uid = useId();
  const [ownDraft, setOwnDraft] = useState('');
  const text = draft ?? ownDraft;
  const setText = (v: string) => { if (draft === undefined) setOwnDraft(v); onDraftChange?.(v); };
  const [announce, setAnnounce] = useState('');

  /* clocks tick while running */
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (status !== 'running') return undefined;
    const t = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(t);
  }, [status]);
  const nowMs = status === 'running' ? Date.now() : now;
  const doneAt = useRef<number | null>(null);
  if (status === 'done' && doneAt.current === null) doneAt.current = Date.now();
  if (status !== 'done') doneAt.current = null;

  const done = status === 'done';
  const activeIdx = steps.findIndex((s) => s.status === 'active');
  const firstOpen = steps.findIndex((s) => s.status !== 'done');
  const stepNo = (activeIdx >= 0 ? activeIdx : firstOpen >= 0 ? firstOpen : steps.length - 1) + 1;
  const runStart = ms(startedAt);
  const elapsed = runStart === undefined ? undefined : (done ? doneAt.current ?? Date.now() : nowMs) - runStart;

  /* ---------- motion: notes glide from the queue into their step, everything else shifts, the card's height follows ---------- */
  const cardRef = useRef<HTMLDivElement>(null);
  const prevPos = useRef(new Map<string, { x: number; y: number }>());
  const prevNotes = useRef<Set<string> | null>(null);
  const heightAnim = useRef<Animation | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const sig = [status, ...steps.map((s) => `${s.id}:${s.status}:${s.title}:${(s.notes ?? []).map((n) => n.id).join(',')}`), 'q', ...queue.map((q) => q.id)].join('|');

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const els = [...card.querySelectorAll<HTMLElement>('[data-flip]')];
    const next = new Map<string, { x: number; y: number }>();
    for (const el of els) next.set(el.dataset.flip!, offsetIn(el, card));

    const notes = new Map<string, SteerNote>();
    steps.forEach((s) => (s.notes ?? []).forEach((n) => notes.set(n.id, n)));
    const before = prevNotes.current;
    const arrived = before ? [...notes.keys()].filter((id) => !before.has(id)) : [];
    if (arrived.length) {
      const last = notes.get(arrived[arrived.length - 1])!;
      setAnnounce(`${agent ?? 'The agent'} picked up: ${last.text}`);
      setFresh((f) => new Set([...f, ...arrived]));
    }
    prevNotes.current = new Set(notes.keys());

    const prev = prevPos.current;
    if (prev.size && !reduced()) {
      const shift = (key: string) => {
        const a = prev.get(key); const b = next.get(key);
        return a && b ? { x: a.x - b.x, y: a.y - b.y } : { x: 0, y: 0 };
      };
      for (const el of els) {
        const key = el.dataset.flip!;
        const to = next.get(key)!;
        let dx = 0; let dy = 0; let dur = SHIFT_MS;
        if (key.startsWith('note:')) {
          // only a note that just arrived moves on its own: it glides from its queued chip (or the field)
          if (prev.has(key)) continue;
          const id = key.slice(5);
          const from = prev.get(`chip:${id}`) ?? (notes.get(id)?.picked === 'now' ? prev.get('field') : undefined);
          if (!from) continue;
          const parent = shift(el.closest<HTMLElement>('[data-flip^="step:"]')?.dataset.flip ?? '');
          dx = from.x - to.x - parent.x; dy = from.y - to.y - parent.y; dur = GLIDE_MS;
        } else if (key.startsWith('step:') || key === 'queue' || key === 'compose') {
          const from = prev.get(key);
          if (!from) continue;
          dx = from.x - to.x; dy = from.y - to.y;
        } else continue;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
        el.getAnimations().forEach((a) => { if (a.id === 'st-flip') a.cancel(); });
        const a = el.animate([
          { transform: `translate(${dx}px, ${dy}px)`, zIndex: 2 },
          { transform: 'none', zIndex: 2 },
        ], { duration: dur, easing: EASE });
        a.id = 'st-flip';
      }
      const fromH = card.getBoundingClientRect().height / (card.getBoundingClientRect().width / card.offsetWidth || 1);
      heightAnim.current?.cancel();
      const toH = card.offsetHeight;
      if (Math.abs(fromH - toH) > 0.5) {
        heightAnim.current = card.animate([{ height: `${fromH}px` }, { height: `${toH}px` }], { duration: SHIFT_MS, easing: EASE });
      }
    }
    prevPos.current = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  /* the field remembers where it is so an interrupt can glide out of it */
  const submit = (mode: 'queue' | 'now') => {
    const v = text.trim();
    if (!v || done) return;
    if (mode === 'queue') { onQueue?.(v); setAnnounce(`Queued for the next step: ${v}`); }
    else onInterrupt?.(v);
    setText('');
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit(e.metaKey || e.ctrlKey ? 'now' : 'queue');
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setText('');
    }
  };

  const hasText = text.trim().length > 0;
  const dotColor = done ? 'var(--st-done)' : status === 'paused' ? 'var(--st-paused)' : 'var(--st-accent)';

  return (
    <div
      {...rest}
      data-status={status}
      className={cn('aui-agent-steering relative w-full max-w-[460px] text-[13px] leading-5', className)}
    >
      <div ref={cardRef} className="relative overflow-hidden rounded-[10px] bg-[var(--st-surface)] shadow-[var(--st-shadow)]">
        <header className="flex items-center gap-2.5 py-3 pr-3 pl-3.5">
          <span className="grid size-4 shrink-0 place-items-center" style={{ color: dotColor }}><Spark /></span>
          <div className="grid min-w-0 flex-1">
            <span className="truncate font-medium text-[var(--st-title)]" dir="auto" title={title}>{title}</span>
            <span className="flex min-w-0 text-xs leading-4 text-[var(--st-mute)]">
              {agent && <span className="truncate" title={agent}>{agent}</span>}
              {agent && <span className="mx-1.5 text-[var(--st-faint)]" aria-hidden="true">·</span>}
              <span className="shrink-0">{done ? `${steps.length} steps` : `Step ${stepNo} of ${steps.length}`}</span>
            </span>
          </div>
          <span className="flex shrink-0 items-center gap-[7px] text-xs leading-4 tabular-nums text-[var(--st-sub)]" data-status={status}>
            <span className="st-pulse relative size-1.5 rounded-full" style={{ background: dotColor }} aria-hidden="true" />
            {done ? `Done${elapsed !== undefined ? ` in ${clock(elapsed)}` : ''}` : status === 'paused' ? 'Paused' : `Running${elapsed !== undefined ? ` · ${clock(elapsed)}` : ''}`}
          </span>
          {!done && (status === 'paused' ? onResume : onPause) && (
            <Button
              type="button"
              variant="ghost"
              className={cn(iconBtn, focusRing)}
              aria-label={status === 'paused' ? 'Resume the run' : 'Pause the run'}
              title={status === 'paused' ? 'Resume' : 'Pause'}
              onClick={() => (status === 'paused' ? onResume?.() : onPause?.())}
            >
              {status === 'paused' ? (
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.2 3.6c0-.6.6-.9 1.1-.6l6.1 4.4c.4.3.4.9 0 1.2l-6.1 4.4c-.5.3-1.1 0-1.1-.6V3.6Z" fill="currentColor" /></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="4.2" y="3.4" width="2.6" height="9.2" rx="0.9" fill="currentColor" /><rect x="9.2" y="3.4" width="2.6" height="9.2" rx="0.9" fill="currentColor" /></svg>
              )}
            </Button>
          )}
        </header>

        <ol aria-label="Plan" className="grid border-t-[0.5px] border-[var(--st-line)] px-3.5 pt-2.5 pb-3">
          {steps.map((s) => {
            const st = s.status ?? 'pending';
            const t = st === 'done' ? s.duration : st === 'active' && status === 'running' && s.startedAt !== undefined ? nowMs - ms(s.startedAt)! : undefined;
            return (
              <li key={s.id} data-flip={`step:${s.id}`} data-status={st} aria-current={st === 'active' ? 'step' : undefined} className="st-step relative py-[5px] transition-opacity duration-[240ms]">
                <div className="flex items-center gap-2.5">
                  <span key={st} className="st-icon grid size-4 shrink-0 place-items-center" data-status={st} aria-hidden="true"><StepIcon status={st} /></span>
                  <span
                    className={cn('st-step-title min-w-0 flex-1 truncate transition-colors duration-[240ms]',
                      st === 'done' && 'text-[var(--st-sub)]',
                      st === 'pending' && 'text-[var(--st-mute)]',
                      st === 'active' && 'font-medium text-[var(--st-strong)]')}
                    dir="auto"
                    title={s.title}
                  >{s.title}</span>
                  <span className="st-step-time shrink-0 text-xs leading-5 tabular-nums text-[var(--st-faint)]">{t !== undefined ? stepTime(t) : ''}</span>
                </div>
                {!!s.notes?.length && (
                  <div className="mt-1 mb-0.5 ml-[26px] grid gap-1">
                    {s.notes.map((n) => (
                      <div
                        key={n.id}
                        data-flip={`note:${n.id}`}
                        data-fresh={fresh.has(n.id) ? '' : undefined}
                        onAnimationEnd={(e) => { if (e.animationName === 'aui-agent-steering-land') setFresh((f) => { const c = new Set(f); c.delete(n.id); return c; }); }}
                        className="st-note relative flex items-start gap-1.5 rounded-[6px] bg-[var(--st-soft)] py-1 pr-2 pl-1.5 shadow-[inset_0_0_0_0.5px_var(--st-soft-ring)]"
                      >
                        <Turn />
                        <span className="min-w-0 flex-1 text-xs leading-4 text-[var(--st-strong)]" dir="auto">{n.text}</span>
                        {n.picked && (
                          <span className="flex shrink-0 items-center gap-[3px] text-xs leading-4 font-medium text-[var(--st-accent)]">
                            <Check />{n.picked === 'now' ? 'Interrupted' : 'Picked up'}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {queue.length > 0 && !done && (
          <div data-flip="queue" className="border-t-[0.5px] border-[var(--st-line)] pt-2.5 pr-3 pb-0.5 pl-3.5">
            <div className="flex items-center gap-1.5 text-[10px] leading-4 font-medium tracking-[0.5px] text-[var(--st-mute)] uppercase">
              Queued for the next step
              <Badge variant="secondary" className="h-4 min-w-4 rounded-[4px] border-0 bg-[var(--st-count)] px-1 py-0 text-[10px] leading-4 font-medium text-[var(--st-sub)]">{queue.length}</Badge>
            </div>
            <ul className="mt-1.5 grid gap-1.5">
              {queue.map((q) => (
                <li key={q.id} data-flip={`chip:${q.id}`} className="st-chip relative flex h-8 items-center gap-1.5 rounded-[8px] bg-[var(--st-surface)] py-1 pr-1 pl-2.5 shadow-[var(--st-shadow)]">
                  <span className="min-w-0 flex-1 truncate text-[12.5px] leading-[18px] text-[var(--st-strong)]" dir="auto">{q.text}</span>
                  {onInterrupt && (
                    <Button
                      type="button"
                      variant="ghost"
                      className={cn('h-6 gap-1 rounded-[6px] py-0 pr-2 pl-1.5 text-xs leading-5 font-medium text-[var(--st-sub)] transition-[background-color,color] duration-[160ms] ease-[ease] hover:bg-[var(--st-accent-soft)] hover:text-[var(--st-accent)] dark:hover:bg-[var(--st-accent-soft)] has-[>svg]:px-1.5 has-[>svg]:pr-2 [&_svg:not([class*=size-])]:size-3', focusRing)}
                      onClick={() => onInterrupt(q.text, q.id)}
                    ><Bolt />Now</Button>
                  )}
                  {onRemove && (
                    <Button
                      type="button"
                      variant="ghost"
                      aria-label={`Remove “${q.text}”`}
                      className={cn('size-6 rounded-[6px] p-0 text-[var(--st-faint)] transition-[background-color,color] duration-[160ms] ease-[ease] hover:bg-[var(--st-soft)] hover:text-[var(--st-strong)] dark:hover:bg-[var(--st-soft)] [&_svg:not([class*=size-])]:size-3', focusRing)}
                      onClick={() => onRemove(q.id)}
                    ><Cross /></Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div data-flip="compose" className="border-t-[0.5px] border-[var(--st-line)] pt-2.5 pr-3 pb-2.5 pl-3.5">
          <div
            data-flip="field"
            className={cn('flex items-end gap-2 rounded-[8px] bg-[var(--st-soft)] py-1 pr-1 pl-2.5 shadow-[inset_0_0_0_0.5px_var(--st-soft-ring)] transition-[box-shadow,background-color] duration-[160ms] ease-[ease]',
              done ? 'opacity-60' : 'focus-within:bg-[var(--st-surface)] focus-within:shadow-[inset_0_0_0_0.5px_var(--st-focus-ring)]')}
          >
            <Textarea
              id={`${uid}-field`}
              rows={1}
              value={done ? '' : text}
              disabled={done}
              placeholder={done ? 'The run has finished' : placeholder}
              aria-label="Steer the agent"
              aria-describedby={`${uid}-hint`}
              dir="auto"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKey}
              className="my-1 max-h-[120px] min-h-0 flex-1 resize-none rounded-none border-0 bg-transparent p-0 text-[13px] leading-5 text-[var(--st-title)] shadow-none focus-visible:ring-0 disabled:cursor-default disabled:opacity-100 md:text-[13px] dark:bg-transparent"
            />
            <Button
              type="button"
              aria-label="Queue for the next step"
              disabled={done}
              className={cn('size-7 shrink-0 rounded-[6px] bg-[var(--st-send)] p-0 text-[var(--st-send-ink)] transition-[opacity,transform] duration-[160ms] ease-[ease] hover:bg-[var(--st-send)] active:scale-95 disabled:opacity-[0.18]', !hasText && 'pointer-events-none opacity-[0.18]', focusRing)}
              onClick={() => submit('queue')}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 12.6V3.6M4.2 7.2 8 3.4l3.8 3.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </Button>
          </div>
          <div id={`${uid}-hint`} className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs leading-4 text-[var(--st-mute)]">
            {done ? (
              <span>Notes still in the queue were not used</span>
            ) : (
              <>
                <span className="flex items-center gap-[3px]"><HintKey>↵</HintKey> next step</span>
                {onInterrupt && <span className="flex items-center gap-[3px]"><HintKey>⌘</HintKey><HintKey>↵</HintKey> interrupt now</span>}
              </>
            )}
          </div>
        </div>
      </div>
      <span className="sr-only text-[var(--st-sub)]" aria-live="polite">{announce}</span>
    </div>
  );
}

function HintKey({ children }: { children: string }) {
  return (
    <Kbd className="h-4 min-w-4 rounded-[4px] bg-[var(--st-surface)] px-[3px] text-[10px] leading-4 font-normal text-[var(--st-sub)] shadow-[var(--st-shadow)]">{children}</Kbd>
  );
}
