import {
  useCallback, useEffect, useMemo, useRef, useState,
  type CSSProperties, type HTMLAttributes, type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent, type ReactNode,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import './agent-issue-stack.css';

export type AgentIssuePriority = 'urgent' | 'high' | 'medium' | 'low';
export type AgentIssueRef = { kind: 'pr' | 'merged' | 'branch'; label: string };
export type AgentIssueOwner = {
  id: string;
  name: string;
  /** Tint of the pixel mark. */
  color?: string;
  /** The agent is working on it right now: the mark twinkles and the line reads "Name is on it". */
  working?: boolean;
  /** Optional fixed mark: indexes 0–8 (row by row) of the lit pixels. Without it the mark comes from the id. */
  pixels?: number[];
};
export type AgentIssue = {
  id: string;
  title: string;
  text?: string;
  icon?: ReactNode;
  color?: string;
  ref?: AgentIssueRef;
  time?: string;
  priority?: AgentIssuePriority;
  users?: number;
  diff?: { add: number; del: number };
  owner?: AgentIssueOwner;
};
export type AgentIssueStackVariant = 'stack' | 'cycle';

export type AgentIssueStackProps = Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> & {
  issues: AgentIssue[];
  variant?: AgentIssueStackVariant;
  autoPlay?: boolean;
  /** Time each issue stays in front, in ms (never under 1200). */
  interval?: number;
  /** Accessible name of the carousel. */
  label?: string;
  onChange?: (issue: AgentIssue, index: number) => void;
};

/** How long the front card slides down and fades before it joins the back of the stack. */
const LEAVE_MS = 300;

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** 12400 → "12.4K" */
export function shortNumber(n: number) {
  const a = Math.abs(n);
  const fmt = (v: number, s: string) => `${(Math.round(v * 10) / 10).toString()}${s}`;
  if (a >= 1e9) return fmt(n / 1e9, 'B');
  if (a >= 1e6) return fmt(n / 1e6, 'M');
  if (a >= 1e4) return fmt(n / 1e3, 'K');
  return n.toLocaleString('en-US');
}

const PRIORITY_WORD: Record<AgentIssuePriority, string> = { urgent: 'Urgent', high: 'High', medium: 'Medium', low: 'Low' };
const PRIORITY_LIT: Record<AgentIssuePriority, number> = { urgent: 3, high: 3, medium: 2, low: 1 };

/** A mirrored 3×3 pixel pattern from the agent id (always at least four pixels). */
function pixelsFromId(id: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  const on: number[] = [];
  for (let r = 0; r < 3; r++) {
    const side = (h >>> (r * 2)) & 1, mid = (h >>> (r * 2 + 1)) & 1;
    if (side) on.push(r * 3, r * 3 + 2);
    if (mid) on.push(r * 3 + 1);
  }
  return on.length >= 4 ? on : [0, 2, 4, 6, 8];
}

/* ------------------------------------------------------------------ glyphs (drawn for this component) */

function RefGlyph({ kind, className }: { kind: AgentIssueRef['kind']; className?: string }) {
  const common = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, className: cn('shrink-0', className) };
  if (kind === 'branch') {
    return <svg {...common}><circle cx="6" cy="5.5" r="2.5" /><circle cx="6" cy="18.5" r="2.5" /><circle cx="18" cy="5.5" r="2.5" /><path d="M6 8v8" /><path d="M18 8c0 4.6-5.5 4.8-10.6 8.6" /></svg>;
  }
  if (kind === 'merged') {
    return <svg {...common}><circle cx="6" cy="5.5" r="2.5" /><circle cx="6" cy="18.5" r="2.5" /><circle cx="18" cy="12" r="2.5" /><path d="M6 8v8" /><path d="M6 8.2c.3 2.3 2.2 3.8 4.6 3.8h4.9" /></svg>;
  }
  return <svg {...common}><circle cx="6" cy="5.5" r="2.5" /><circle cx="6" cy="18.5" r="2.5" /><circle cx="18" cy="18.5" r="2.5" /><path d="M6 8v8" /><path d="M18 16V9.6a3.1 3.1 0 0 0-3.1-3.1H11" /><path d="m13.2 4.2-2.4 2.3 2.4 2.3" /></svg>;
}

function PriorityBars({ priority }: { priority: AgentIssuePriority }) {
  const lit = PRIORITY_LIT[priority];
  const urgent = priority === 'urgent';
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className={cn('shrink-0', urgent ? 'ais-bars--urgent' : 'ais-bars')}>
      {[4, 7, 10].map((h, i) => (
        <rect key={h} x={1.5 + i * 4} y={14 - h} width="3" height={h} rx="0.6" opacity={i < lit ? 1 : 0.3} />
      ))}
    </svg>
  );
}

const UsersGlyph = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0 fill-[var(--ais-sub)]">
    <circle cx="7" cy="4.5" r="2.05" />
    <path d="M3.3 11.4c0-2 1.7-3.4 3.7-3.4s3.7 1.4 3.7 3.4z" />
    <g opacity="0.7">
      <circle cx="2.9" cy="5.7" r="1.4" /><circle cx="11.1" cy="5.7" r="1.4" />
      <path d="M.6 10.2c0-1.4.9-2.2 2-2.4a4.3 4.3 0 0 0-.6 2.4zM13.4 10.2c0-1.4-.9-2.2-2-2.4.4.7.6 1.5.6 2.4z" />
    </g>
  </svg>
);

function PixelMark({ owner }: { owner: AgentIssueOwner }) {
  const on = useMemo(() => new Set(owner.pixels ?? pixelsFromId(owner.id)), [owner.pixels, owner.id]);
  return (
    <span aria-hidden="true" className="grid size-4 shrink-0 grid-cols-[repeat(3,3px)] content-center justify-center gap-[1.5px] overflow-hidden">
      {Array.from({ length: 9 }, (_, i) => {
        const lit = on.has(i);
        const r = Math.floor(i / 3), c = i % 3;
        return (
          <i
            key={i}
            className={cn('ais-px block size-[3px] rounded-[0.75px]', owner.working ? (lit ? 'ais-px--wave' : 'opacity-[0.16]') : (lit ? '' : 'opacity-0'))}
            style={{ background: owner.color ?? 'currentColor', animationDelay: owner.working && lit ? `${(r + c) * 120}ms` : undefined }}
          />
        );
      })}
    </span>
  );
}

function Tile({ issue, size }: { issue: AgentIssue; size: 24 | 26 }) {
  return (
    <span
      className={cn('ais-tile grid shrink-0 place-items-center rounded-[7px]', size === 24 ? 'size-6 [&>svg]:size-3.5' : 'size-[26px] [&>svg]:size-[15px]')}
      style={{ '--ais-tint': issue.color ?? 'var(--ais-sub)', color: issue.color } as CSSProperties}
    >
      {issue.icon}
    </span>
  );
}

const meta = 'text-[12px] leading-4 tracking-[-0.15px]';

/* ------------------------------------------------------------------ one card */

function IssueCard({ issue }: { issue: AgentIssue }) {
  const prio = issue.priority ?? 'medium';
  const owner = issue.owner;
  const ownerLine = owner ? (owner.working ? `${owner.name} is on it` : owner.name) : undefined;
  return (
    <>
      {/* strip – only shown by the cycle */}
      <div className="ais-strip absolute inset-x-0 top-0 flex h-11 items-center gap-2 pr-3 pl-[9px]" aria-hidden="true">
        <Tile issue={issue} size={26} />
        <span className={cn(meta, 'min-w-0 flex-[1_1_auto] truncate font-medium text-[var(--ais-strong)]')}>{issue.title}</span>
        {issue.ref && (
          <span className="ais-strip-ref flex min-w-0 flex-[0_1_auto] items-center gap-1 text-[var(--ais-sub)]">
            <RefGlyph kind={issue.ref.kind} />
            <span className={cn(meta, 'truncate font-medium tabular-nums')}>{issue.ref.label}</span>
          </span>
        )}
      </div>

      <div className="ais-full flex h-[164px] w-full flex-col px-4 pt-3.5">
        <div className="flex h-6 items-center gap-2">
          <Tile issue={issue} size={24} />
          {issue.ref && (
            <span className="flex min-w-0 shrink items-center gap-1 text-[var(--ais-sub)]">
              <RefGlyph kind={issue.ref.kind} />
              <span className={cn(meta, 'truncate font-medium tabular-nums')}>{issue.ref.label}</span>
            </span>
          )}
          {issue.time && <span className={cn(meta, 'min-w-[4.5em] flex-1 truncate text-right text-[var(--ais-sub)]')}>{issue.time}</span>}
        </div>
        <p className="mt-2.5 truncate text-[14px] leading-5 font-medium tracking-[-0.15px] text-[var(--ais-fg)]">{issue.title}</p>
        {issue.text && <p className="mt-1 line-clamp-2 h-10 text-[13px] leading-5 tracking-[-0.15px] text-[var(--ais-text)]">{issue.text}</p>}
        <div className="mt-auto mb-3.5 flex h-5 items-center gap-2.5">
          <span className={cn(meta, 'flex shrink-0 items-center gap-1.5 text-[var(--ais-text)]')} title={`Priority: ${PRIORITY_WORD[prio].toLowerCase()}`}>
            <PriorityBars priority={prio} />{PRIORITY_WORD[prio]}
          </span>
          {issue.users !== undefined && (
            <span className={cn(meta, 'flex shrink-0 items-center gap-1 text-[var(--ais-text)]')} title={`${issue.users.toLocaleString('en-US')} users affected`}>
              <UsersGlyph />{shortNumber(issue.users)}
            </span>
          )}
          {issue.diff && (
            <span className={cn(meta, 'flex shrink-0 gap-1.5 text-[var(--ais-text)] tabular-nums')} title={`${issue.diff.add.toLocaleString('en-US')} lines added, ${issue.diff.del.toLocaleString('en-US')} removed`}>
              <b className="font-normal">+{shortNumber(issue.diff.add)}</b>
              <i className="not-italic">−{shortNumber(issue.diff.del)}</i>
            </span>
          )}
          {owner && (
            <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
              <span className={cn(meta, 'truncate text-[var(--ais-sub)]')}>{ownerLine}</span>
              <PixelMark owner={owner} />
            </span>
          )}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ carousel */

export function AgentIssueStack({
  issues, variant = 'stack', autoPlay = true, interval = 3200, label = 'Issues', onChange, className, ...rest
}: AgentIssueStackProps) {
  const n = issues.length;
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [entering, setEntering] = useState<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  const [reduced, setReduced] = useState(reducedMotion);
  const [drag, setDrag] = useState(0);
  const leaveTimer = useRef<number | undefined>(undefined);
  const dragStart = useRef<{ x: number; y: number; id: number } | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onMq = () => setReduced(!!mq?.matches);
    mq?.addEventListener?.('change', onMq);
    return () => { document.removeEventListener('visibilitychange', onVis); mq?.removeEventListener?.('change', onMq); };
  }, []);
  useEffect(() => () => clearTimeout(leaveTimer.current), []);
  useEffect(() => { if (index >= n && n > 0) setIndex(0); }, [index, n]);

  const go = useCallback((to: number, dir: 1 | -1) => {
    if (n < 2) return;
    const next = ((to % n) + n) % n;
    setIndex((cur) => {
      if (cur === next) return cur;
      clearTimeout(leaveTimer.current);
      if (dir === 1) {
        setEntering(null);
        setLeaving(cur);
        leaveTimer.current = window.setTimeout(() => setLeaving(null), LEAVE_MS);
      } else {
        setLeaving(null);
        setEntering(next);
      }
      return next;
    });
  }, [n]);

  // a card that comes back to the front starts from the spot where cards leave, then rises into place
  useEffect(() => {
    if (entering === null) return;
    let a = 0;
    const b = requestAnimationFrame(() => { a = requestAnimationFrame(() => setEntering(null)); });
    return () => { cancelAnimationFrame(b); cancelAnimationFrame(a); };
  }, [entering]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const issue = issues[index];
    if (issue) onChangeRef.current?.(issue, index);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const paused = hovered || focused || hidden || reduced;
  useEffect(() => {
    if (!autoPlay || paused || n < 2) return;
    const id = window.setTimeout(() => go(index + 1, 1), Math.max(1200, interval));
    return () => clearTimeout(id);
  }, [autoPlay, paused, n, index, interval, go]);

  const onKeyDown = (e: ReactKeyboardEvent) => {
    const map: Record<string, () => void> = {
      ArrowRight: () => go(index + 1, 1), ArrowDown: () => go(index + 1, 1),
      ArrowLeft: () => go(index - 1, -1), ArrowUp: () => go(index - 1, -1),
      Home: () => go(0, -1), End: () => go(n - 1, 1),
    };
    const f = map[e.key];
    if (f && e.target === e.currentTarget) { e.preventDefault(); f(); }
  };

  // swipe sideways on the front card of the stack: left goes on, right goes back
  const onPointerDown = (e: ReactPointerEvent) => {
    if (variant !== 'stack' || e.pointerType === 'mouse' && e.button !== 0) return;
    dragStart.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const s = dragStart.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - s.y)) {
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      setDrag(Math.max(-80, Math.min(80, dx)));
    }
  };
  const endDrag = () => {
    const d = drag;
    dragStart.current = null;
    setDrag(0);
    if (d <= -40) go(index + 1, 1);
    else if (d >= 40) go(index - 1, -1);
  };

  const focusVisibleWithin = (el: Element | null) => { try { return !!el?.matches(':focus-visible'); } catch { return true; } };

  const current = issues[index];

  return (
    <div
      {...rest}
      data-variant={variant}
      className={cn('aui-agent-issue-stack grid w-[360px] max-w-full gap-3.5 [container-type:inline-size]', reduced && 'ais-reduced', className)}
    >
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHovered(true); }}
        onPointerLeave={() => setHovered(false)}
        onFocus={(e) => setFocused(focusVisibleWithin(e.target))}
        onBlur={(e) => { if (!e.currentTarget.parentElement?.contains(e.relatedTarget as Node)) setFocused(false); }}
        className={cn('ais-stack relative rounded-2xl outline-none', variant === 'stack' ? 'grid pt-[30px]' : 'h-[268px]')}
      >
        {issues.map((issue, i) => {
          const pos = (i - index + n) % n;
          const isLeaving = leaving === i;
          const isEntering = entering === i;
          const depth = variant === 'stack'
            ? (pos === 0 ? '0' : String(Math.min(pos, 4)))
            : pos === 0 ? 'open' : pos === 1 ? 'next' : pos === n - 1 ? 'prev' : pos === n - 2 && n > 3 ? 'gone-prev' : 'gone-next';
          return (
            <article
              key={issue.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${n}: ${issue.title}`}
              aria-hidden={pos !== 0}
              inert={pos !== 0 ? true : undefined}
              data-depth={depth}
              data-leaving={isLeaving || undefined}
              data-entering={isEntering || undefined}
              onPointerDown={pos === 0 ? onPointerDown : undefined}
              onPointerMove={pos === 0 ? onPointerMove : undefined}
              onPointerUp={pos === 0 ? endDrag : undefined}
              onPointerCancel={pos === 0 ? endDrag : undefined}
              style={{ zIndex: isLeaving ? n + 1 : n - pos, '--ais-drag': pos === 0 ? `${drag}px` : '0px' } as CSSProperties}
              className={cn('ais-card overflow-hidden bg-[var(--ais-card)]', drag !== 0 && pos === 0 && 'ais-dragging')}
            >
              <IssueCard issue={issue} />
            </article>
          );
        })}
      </div>

      {variant === 'stack' && n > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button type="button" variant="ghost" aria-label="Previous issue" onClick={() => go(index - 1, -1)} className="ais-btn size-7 rounded-[6px] p-0">
            <ChevronLeft strokeWidth={1.8} className="size-4" />
          </Button>
          <span className={cn(meta, 'w-11 text-center text-[var(--ais-sub)] tabular-nums')} aria-hidden="true">{index + 1} / {n}</span>
          <Button type="button" variant="ghost" aria-label="Next issue" onClick={() => go(index + 1, 1)} className="ais-btn size-7 rounded-[6px] p-0">
            <ChevronRight strokeWidth={1.8} className="size-4" />
          </Button>
        </div>
      )}

      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {paused && current ? `${index + 1} of ${n}: ${current.title}` : ''}
      </span>
    </div>
  );
}
