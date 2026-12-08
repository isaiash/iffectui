import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Check, FileText, Plus } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Popover, PopoverAnchor, PopoverContent } from '../../../components/ui/popover';
import { Tabs, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import './agent-cursors.css';

/* ------------------------------------------------------------------ types */

export type CursorAgent = {
  id: string;
  name: string;
  /** Ink for pointer, caret, selection and suggestions. Without it every agent shares one near-black (light in dark mode) ink. */
  color?: string;
  /** Small logo shown in the face, on comment pins and in suggestion windows. */
  avatar?: ReactNode;
  /** Fill of the face while you follow this agent. */
  tint?: string;
  /** What this agent has cost so far. */
  cost?: number;
};

export type CellTone = 'blue' | 'gray' | 'orange' | 'green' | 'red';
export type DocCell = { id: string; text: string; tone?: CellTone };

export type DocBlock = {
  id: string;
  kind?: 'title' | 'heading' | 'paragraph' | 'item' | 'code' | 'image' | 'table';
  text?: string;
  /** image: share of the page width (0–1) */
  width?: number;
  /** image: width / height. Ignored when height is given. */
  ratio?: number;
  /** image: fixed height in px */
  height?: number;
  /** image: let the next block run beside it */
  float?: 'left' | 'right';
  loading?: boolean;
  src?: string;
  alt?: string;
  /** table: rows of cells, the first one is the header */
  rows?: DocCell[][];
  /** table: label of the trailing add-row line, false hides it */
  addRow?: string | false;
};

export type AgentCursor = {
  /** Block, table cell or comment id */
  block: string;
  /** Character offset in the block's current text (or in the suggestion's insert text when `in` is set) */
  at?: number;
  in?: string;
  /** A selected passage [from, to], or true to hold an image */
  select?: [number, number] | boolean;
  /** Images: where the pointer rests */
  point?: 'corner' | 'middle';
  doing?: string;
  typing?: boolean;
};

export type DocComment = { id: string; agent: string; block: string; at?: number; x?: number; y?: number; text: string; open?: boolean };
export type DocSuggestion = { id: string; agent: string; block: string; at: number; remove?: string; insert?: string; note?: string };
export type DocTab = { id: string; label: string };

export type AgentCursorsProps = {
  agents: CursorAgent[];
  blocks: DocBlock[];
  cursors?: Record<string, AgentCursor | null | undefined>;
  comments?: DocComment[];
  suggestions?: DocSuggestion[];
  onResolveComment?: (comment: DocComment) => void;
  onReply?: (comment: DocComment, text: string) => void;
  onAccept?: (s: DocSuggestion) => void;
  onReject?: (s: DocSuggestion) => void;
  onAcceptAll?: () => void;
  /** Fixed page height in px; the rest of the document fades out */
  height?: number;
  tabs?: DocTab[];
  tab?: string;
  onTabChange?: (id: string) => void;
  following?: string | null;
  onFollowingChange?: (id: string | null) => void;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* ------------------------------------------------------------- helpers */

const dollars = (n: number) => `$${n.toFixed(2)}`;

function findText(blocks: DocBlock[], id: string): string | undefined {
  for (const b of blocks) {
    if (b.id === id) return b.text ?? '';
    for (const row of b.rows ?? []) for (const c of row) if (c.id === id) return c.text;
  }
  return undefined;
}

/** Writes a suggestion into the blocks and shifts the other suggestions of that block. */
export function acceptSuggestion(blocks: DocBlock[], suggestions: DocSuggestion[], id: string) {
  const s = suggestions.find((x) => x.id === id);
  if (!s) return { blocks, suggestions };
  const rm = s.remove?.length ?? 0;
  const ins = s.insert ?? '';
  const edit = (t: string) => t.slice(0, s.at) + ins + t.slice(s.at + rm);
  const next = blocks.map((b) => {
    if (b.id === s.block) return { ...b, text: edit(b.text ?? '') };
    if (b.rows?.some((r) => r.some((c) => c.id === s.block))) return { ...b, rows: b.rows.map((r) => r.map((c) => (c.id === s.block ? { ...c, text: edit(c.text) } : c))) };
    return b;
  });
  const delta = ins.length - rm;
  const rest = suggestions.filter((x) => x.id !== id).map((x) => (x.block === s.block && x.at > s.at ? { ...x, at: x.at + delta } : x));
  return { blocks: next, suggestions: rest };
}

type Pos = { x: number; y: number; h: number; caret: boolean };
type Rect = { x: number; y: number; w: number; h: number };

/** Character position inside a rendered block, relative to `origin`. */
function charPos(el: Element, at: number, origin: DOMRect): { x: number; y: number; h: number } | null {
  const segs = [...el.querySelectorAll<HTMLElement>('[data-from]')];
  const range = document.createRange();
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    const from = Number(seg.dataset.from);
    const node = seg.firstChild;
    const len = node?.textContent?.length ?? 0;
    const last = i === segs.length - 1;
    if (!node || at < from || (at > from + len) || (at === from + len && !last && len > 0 && Number(segs[i + 1].dataset.from) === at)) continue;
    const k = at - from;
    if (len === 0) break;
    if (k < len) { range.setStart(node, k); range.setEnd(node, k + 1); const r = range.getClientRects()[0]; if (r) return { x: r.left - origin.left, y: r.top - origin.top, h: r.height }; }
    else { range.setStart(node, k - 1); range.setEnd(node, k); const rs = range.getClientRects(); const r = rs[rs.length - 1]; if (r) return { x: r.right - origin.left, y: r.top - origin.top, h: r.height }; }
  }
  const r = el.getBoundingClientRect();
  return { x: r.left - origin.left, y: r.top - origin.top, h: Math.min(r.height, 18) };
}

function insPos(el: HTMLElement, at: number, origin: DOMRect) {
  const node = el.firstChild;
  const len = node?.textContent?.length ?? 0;
  const range = document.createRange();
  if (node && len > 0 && at > 0) {
    const k = Math.min(at, len);
    range.setStart(node, k - 1); range.setEnd(node, k);
    const rs = range.getClientRects(); const r = rs[rs.length - 1];
    if (r) return { x: r.right - origin.left, y: r.top - origin.top, h: r.height };
  }
  const r = el.getClientRects()[0] ?? el.getBoundingClientRect();
  return { x: r.left - origin.left, y: r.top - origin.top + 1, h: Math.max(0, r.height - 2) };
}

function rangeRects(el: Element, from: number, to: number, origin: DOMRect): Rect[] {
  const out: Rect[] = [];
  const range = document.createRange();
  for (const seg of el.querySelectorAll<HTMLElement>('[data-from]')) {
    const s = Number(seg.dataset.from);
    const node = seg.firstChild;
    const len = node?.textContent?.length ?? 0;
    const a = Math.max(from, s), b = Math.min(to, s + len);
    if (!node || b <= a) continue;
    range.setStart(node, a - s); range.setEnd(node, b - s);
    for (const r of range.getClientRects()) out.push({ x: r.left - origin.left - 1.5, y: r.top - origin.top - 1, w: r.width + 3, h: r.height + 2 });
  }
  return out;
}

/* ----------------------------------------------------------- inline text */

type InlineCtx = {
  suggestions: DocSuggestion[];
  agents: Map<string, CursorAgent>;
  openSug: string | null;
  setOpenSug: (id: string | null) => void;
  onAccept?: (s: DocSuggestion) => void;
  onReject?: (s: DocSuggestion) => void;
  dim: (agent: string) => boolean;
  themeClass: string;
};

function InlineText({ id, text, ctx }: { id: string; text: string; ctx: InlineCtx }) {
  const list = ctx.suggestions.filter((s) => s.block === id).sort((a, b) => a.at - b.at);
  const parts: ReactNode[] = [];
  let pos = 0;
  for (const s of list) {
    if (s.at > pos) parts.push(<span key={`t${pos}`} data-from={pos}>{text.slice(pos, s.at)}</span>);
    parts.push(<SuggestionMark key={s.id} s={s} text={text} ctx={ctx} />);
    pos = Math.max(pos, s.at + (s.remove?.length ?? 0));
  }
  if (pos < text.length || parts.length === 0) parts.push(<span key={`t${pos}`} data-from={pos}>{text.slice(pos)}</span>);
  return <>{parts}</>;
}

function SuggestionMark({ s, text, ctx }: { s: DocSuggestion; text: string; ctx: InlineCtx }) {
  const agent = ctx.agents.get(s.agent);
  const name = agent?.name ?? s.agent;
  const removed = s.remove ? text.slice(s.at, s.at + s.remove.length) : '';
  const kind = s.remove && s.insert !== undefined && s.insert !== '' ? 'suggests a rewrite' : s.remove ? 'suggests removing' : 'suggests adding';
  const open = ctx.openSug === s.id;
  const style = agent?.color ? ({ '--acu-ink': agent.color, '--acu-ins-bg': `color-mix(in srgb, ${agent.color} 12%, transparent)` } as CSSProperties) : undefined;
  const anchorRef = useRef<HTMLSpanElement>(null);
  // Focus or clicks on this suggestion's own marks must not count as "outside" the window.
  const keepIfOwn = (e: Event) => { if (anchorRef.current?.contains(e.target as Node)) e.preventDefault(); };
  const openOnFocus = (e: FocusEvent<HTMLElement>) => { if (e.currentTarget.matches(':focus-visible')) ctx.setOpenSug(s.id); };
  const keyOpen = (e: KeyboardEvent<HTMLElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ctx.setOpenSug(s.id); } };
  const markProps = { tabIndex: 0, onFocus: openOnFocus, onClick: () => ctx.setOpenSug(s.id), onKeyDown: keyOpen, 'data-open': open || undefined } as const;
  return (
    <Popover open={open} onOpenChange={(o) => ctx.setOpenSug(o ? s.id : null)}>
      <PopoverAnchor asChild>
        <span ref={anchorRef} className="acu-sug transition-opacity duration-200" style={{ ...style, opacity: ctx.dim(s.agent) ? 0.35 : undefined }}>
          {s.remove ? <del className="acu-del" data-from={s.at} aria-label={`${name} suggests removing: ${removed}`} {...markProps}>{removed}</del> : null}
          {s.remove && s.insert !== undefined ? <wbr /> : null}
          {s.insert !== undefined ? <ins className="acu-ins" data-sug-ins={s.id} aria-label={`${name} suggests adding: ${s.insert}`} {...markProps}>{s.insert}</ins> : null}
        </span>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={6}
        className={cn(ctx.themeClass, 'w-[259px] rounded-[10px] border-0 bg-[var(--acu-pop)] p-[10px] text-[13px] text-[var(--acu-text)] shadow-[var(--acu-pop-shadow)]')}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={keepIfOwn}
        aria-label={`Suggestion from ${name}`}
      >
        <div>
          <div className="flex h-4 items-center gap-1.5 text-[12px] leading-4 text-[var(--acu-mute)]">
            <span className="grid size-3 place-items-center [&>svg]:size-3">{agent?.avatar}</span>
            <b className="font-medium text-[var(--acu-title)]">{name}</b>
            <span>{kind}</span>
          </div>
          {s.note ? <p className="mt-1 text-[13px] leading-5 text-[var(--acu-text)]">{s.note}</p> : null}
          <div className="mt-1.5 flex justify-end gap-1.5">
            <Button size="sm" variant="outline" className="h-7 rounded-md border-0 bg-[var(--acu-btn)] px-2.5 text-[13px] font-medium text-[var(--acu-strong)] shadow-[var(--acu-btn-shadow)] hover:bg-[var(--acu-btn)] dark:bg-[var(--acu-btn)] dark:hover:bg-[var(--acu-btn)]" onClick={() => { ctx.setOpenSug(null); ctx.onReject?.(s); }}>Reject</Button>
            <Button size="sm" className="h-7 rounded-md bg-[var(--acu-primary)] px-2.5 text-[13px] font-medium text-[var(--acu-primary-fg)] hover:bg-[var(--acu-primary)] hover:opacity-90" onClick={() => { ctx.setOpenSug(null); ctx.onAccept?.(s); }}>Accept</Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* --------------------------------------------------------------- blocks */

const kindClass: Record<string, string> = {
  title: 'text-[20px] leading-7 font-medium tracking-[-0.2px] text-[var(--acu-title)]',
  heading: 'text-[14.5px] leading-[22px] font-medium tracking-[-0.145px] text-[var(--acu-title)]',
  paragraph: 'text-[13.5px] leading-[22px] text-[var(--acu-text)]',
  item: 'text-[13.5px] leading-[22px] text-[var(--acu-text)]',
};

function gapBefore(prev: DocBlock | undefined, b: DocBlock) {
  if (!prev) return 0;
  const k = b.kind ?? 'paragraph';
  if (k === 'heading') return 26;
  if (prev.kind === 'heading') return 8;
  if (prev.kind === 'title') return 12;
  if (prev.kind === 'image' && prev.float) return 0;
  return 16;
}

const toneClass: Record<CellTone, string> = {
  blue: 'bg-[var(--acu-pill-blue)] text-[var(--acu-pill-blue-fg)]',
  gray: 'bg-[var(--acu-pill-gray)] text-[var(--acu-pill-gray-fg)]',
  orange: 'bg-[var(--acu-pill-orange)] text-[var(--acu-pill-orange-fg)]',
  green: 'bg-[var(--acu-pill-green)] text-[var(--acu-pill-green-fg)]',
  red: 'bg-[var(--acu-pill-red)] text-[var(--acu-pill-red-fg)]',
};

function ImageBlock({ b, held, style }: { b: DocBlock; held: boolean; style?: CSSProperties }) {
  const w = b.width ?? 1;
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize([el.offsetWidth, el.offsetHeight]));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const height = b.height ?? undefined;
  return (
    <figure
      data-block={b.id}
      className={cn('acu-figure relative m-0', b.float === 'left' && 'float-left mr-6', b.float === 'right' && 'float-right ml-6')}
      style={{ width: `${w * 100}%`, ...style }}
    >
      <div
        ref={ref}
        data-image={b.id}
        role="img"
        aria-label={b.loading ? 'Image loading' : b.alt ?? b.text ?? 'Image'}
        className="relative grid overflow-visible rounded-[8px] bg-[var(--acu-img)] transition-shadow duration-200"
        style={{ height, aspectRatio: height ? undefined : String(b.ratio ?? 16 / 9), boxShadow: held ? '0 0 0 1.4px var(--acu-ink)' : undefined }}
      >
        {b.loading || !b.src ? <span className="acu-shimmer rounded-[8px]" /> : <img src={b.src} alt="" className="size-full rounded-[8px] object-cover [animation:acu-fade_.4s_ease]" />}
        {held ? (
          <>
            {['-left-1 -top-1', '-right-1 -top-1', '-left-1 -bottom-1', '-right-1 -bottom-1'].map((p) => <span key={p} className={cn('acu-handle absolute size-2 rounded-[2px]', p)} />)}
            <span className="absolute bottom-2.5 left-1/2 h-[18px] -translate-x-1/2 rounded-[4px] bg-[var(--acu-ink)] px-[7px] text-[11px] leading-[18px] font-medium whitespace-nowrap text-[var(--acu-sheet)] tabular-nums">
              {Math.round(size[0] * 2)} × {Math.round(size[1] * 2)}
            </span>
          </>
        ) : null}
      </div>
      {b.text && !b.loading ? <figcaption className="mt-1.5 text-[12px] text-[var(--acu-mute)]">{b.text}</figcaption> : null}
    </figure>
  );
}

function TableBlock({ b, ctx, fresh }: { b: DocBlock; ctx: InlineCtx; fresh: Set<string> }) {
  const [head, ...rows] = b.rows ?? [];
  const cols = head?.length ?? 1;
  return (
    <div className="overflow-hidden rounded-[10px] shadow-[inset_0_0_0_0.5px_var(--acu-line)]">
      <table className="w-full table-fixed border-collapse text-[13px]">
        <colgroup>
          {head?.map((c, i) => <col key={c.id} style={{ width: i === 0 ? '38%' : `${62 / (cols - 1)}%` }} />)}
        </colgroup>
        <thead>
          <tr>
            {head?.map((c) => (
              <th key={c.id} data-block={c.id} className="h-10 px-3 text-left text-[12px] font-normal text-[var(--acu-mute)]">
                <InlineText id={c.id} text={c.text} ctx={ctx} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r[0]?.id ?? i} className={cn('shadow-[inset_0_0.5px_0_var(--acu-line)]', fresh.has(r[0]?.id) && 'acu-row-in')}>
              {r.map((c) => (
                <td key={c.id} className="h-10 px-3 text-[13px] text-[var(--acu-strong)]">
                  {c.tone ? (
                    <span data-block={c.id} className={cn('inline-flex h-5 items-center rounded-[5px] px-[7px] text-[11.5px] font-medium', toneClass[c.tone])}>
                      <InlineText id={c.id} text={c.text} ctx={ctx} />
                    </span>
                  ) : (
                    <span data-block={c.id} className="inline-block min-h-4 min-w-px whitespace-nowrap">
                      <InlineText id={c.id} text={c.text || '​'} ctx={ctx} />
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
          {b.addRow !== false ? (
            <tr className="shadow-[inset_0_0.5px_0_var(--acu-line)]">
              <td colSpan={cols} className="h-10 px-1.5">
                <span className="inline-flex h-7 items-center gap-1.5 rounded-md px-1.5 text-[13px] text-[var(--acu-mute)]">
                  <Plus className="size-3.5" strokeWidth={1.8} /> {b.addRow ?? 'Add row'}
                </span>
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------------------------------------------------- the pointer */

function Arrow({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg className={cn('acu-arrow absolute', className)} style={style} width="17" height="21" viewBox="0 0 17 21" aria-hidden="true">
      <path
        d="M2.2 1.3c-.9-.4-1.8.4-1.5 1.3l5 15.9c.3 1 1.7 1.1 2.1.1l2.2-5.6c.1-.3.4-.6.7-.7l5.6-2.2c1-.4.9-1.8-.1-2.1Z"
        fill="var(--acu-ink)"
        stroke="var(--acu-sheet)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ------------------------------------------------------------- comments */

function CommentPin({ c, agent, pos, onResolve, onReply }: { c: DocComment; agent?: CursorAgent; pos: { x: number; y: number }; onResolve?: (c: DocComment) => void; onReply?: (c: DocComment, t: string) => void }) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [reply, setReply] = useState('');
  const bodyRef = useRef<HTMLDivElement>(null);
  const [bodyH, setBodyH] = useState(92);
  const open = Boolean(c.open || hover || focus);
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBodyH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const name = agent?.name ?? c.agent;
  return (
    <div className="acu-pin absolute" style={{ left: pos.x, top: pos.y - 28 }} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setFocus(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocus(false); }}>
      <div className="acu-pin-box absolute top-0 left-0 overflow-hidden" data-open={open} style={{ width: open ? 248 : 28, height: open ? bodyH : 28, zIndex: open ? 5 : 1 }}>
        <span className="acu-pin-mark absolute grid place-items-center [&>svg]:size-full" style={open ? { left: 11, top: 10, width: 12, height: 12 } : { left: 7, top: 7, width: 14, height: 14 }}>{agent?.avatar}</span>
        <button type="button" className={cn('absolute inset-0 rounded-[inherit] outline-none', open ? 'pointer-events-none z-0' : 'z-[1]')} aria-label={`Comment from ${name}: ${c.text}`} />
        <div ref={bodyRef} role="group" aria-label={`Comment from ${name}`} className="acu-pin-body absolute top-0 left-0 grid w-[248px] gap-0.5 py-[9px] pr-[9px] pl-[11px]" style={{ opacity: open ? 1 : 0, pointerEvents: open ? undefined : 'none' }}>
          <div className="flex h-4 items-center gap-1.5 pl-[19px] text-[12px] leading-4">
            <b className="truncate font-medium">{name}</b>
            <span className="ml-auto text-[color-mix(in_srgb,var(--acu-flag-fg)_50%,transparent)]">now</span>
          </div>
          <p className="m-0 min-h-5 text-[13px] leading-5 text-[color-mix(in_srgb,var(--acu-flag-fg)_86%,transparent)]" data-comment-text={c.id}><span data-from={0}>{c.text}</span></p>
          <div className="mt-1.5 flex gap-1.5">
            <Input
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && reply.trim()) { onReply?.(c, reply.trim()); setReply(''); } }}
              placeholder="Reply"
              aria-label={`Reply to ${name}`}
              tabIndex={open ? 0 : -1}
              className="acu-reply h-7 min-w-0 flex-1 rounded-md border-0 bg-[var(--acu-reply)] px-[9px] text-[13px] text-[var(--acu-flag-fg)] shadow-[inset_0_0_0_1px_var(--acu-pin-ring)] focus-visible:ring-0 md:text-[13px] dark:bg-[var(--acu-reply)]"
            />
            <Button type="button" size="icon" aria-label="Resolve" tabIndex={open ? 0 : -1} onClick={() => onResolve?.(c)} className="size-7 rounded-md bg-[var(--acu-resolve)] text-[var(--acu-resolve-fg)] hover:bg-[var(--acu-resolve)] hover:opacity-90">
              <Check className="size-3.5" strokeWidth={2.6} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ component */

type Measured = {
  cursors: Record<string, Pos & { follow: boolean }>;
  marks: { agent: string; rects: Rect[] }[];
  pins: Record<string, { x: number; y: number }>;
};

export function AgentCursors({
  agents, blocks, cursors = {}, comments = [], suggestions = [], onResolveComment, onReply, onAccept, onReject, onAcceptAll,
  height, tabs, tab, onTabChange, following: followingProp, onFollowingChange, formatCost = dollars, title = 'Untitled', className,
}: AgentCursorsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<Measured>({ cursors: {}, marks: [], pins: {} });
  const [openSug, setOpenSug] = useState<string | null>(null);
  const [followLocal, setFollowLocal] = useState<string | null>(null);
  const following = followingProp !== undefined ? followingProp : followLocal;
  const setFollowing = (id: string | null) => { setFollowLocal(id); onFollowingChange?.(id); };
  const [dark, setDark] = useState(false);
  const agentMap = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);

  useEffect(() => {
    const el = rootRef.current;
    if (el) setDark(Boolean(el.closest('.dark, [data-theme=dark]')));
  });

  // Appearance bookkeeping: a pointer that comes back gets a fresh element (pops in); one that leaves fades where it was.
  const seen = useRef<Record<string, { key: number; present: boolean }>>({});
  for (const a of agents) {
    const present = Boolean(cursors[a.id]);
    const s = seen.current[a.id];
    if (!s) seen.current[a.id] = { key: 0, present };
    else if (present && !s.present) { s.key += 1; s.present = true; }
    else if (!present && s.present) s.present = false;
  }
  const lastPos = useRef<Record<string, Pos & { follow: boolean }>>({});

  const measure = useCallback(() => {
    const root = rootRef.current, sheet = sheetRef.current;
    if (!root || !sheet) return;
    const origin = sheet.getBoundingClientRect();
    const out: Measured = { cursors: {}, marks: [], pins: {} };
    for (const c of comments) {
      const el = root.querySelector(`[data-block="${CSS.escape(c.block)}"]`);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const x = c.x !== undefined ? origin.width * c.x : r.left - origin.left - 26;
      out.pins[c.id] = { x, y: (c.at !== undefined ? (charPos(el, c.at, origin)?.y ?? r.top - origin.top) : r.top - origin.top) + 12 + (c.y ?? 0) };
    }
    for (const [id, cur] of Object.entries(cursors)) {
      if (!cur) continue;
      let pos: (Pos & { follow: boolean }) | null = null;
      const img = root.querySelector<HTMLElement>(`[data-image="${CSS.escape(cur.block)}"]`);
      if (img) {
        const r = img.getBoundingClientRect();
        const corner = cur.point === 'corner';
        pos = { x: (corner ? r.right : r.left + r.width * 0.55) - origin.left, y: (corner ? r.bottom : r.top + r.height / 2) - origin.top, h: 0, caret: false, follow: corner && cur.select === true };
      } else {
        const insEl = cur.in ? root.querySelector<HTMLElement>(`[data-sug-ins="${CSS.escape(cur.in)}"]`) : null;
        const el = root.querySelector(`[data-block="${CSS.escape(cur.block)}"]`) ?? root.querySelector(`[data-comment-text="${CSS.escape(cur.block)}"]`);
        const p = insEl ? insPos(insEl, cur.at ?? 0, origin) : el ? charPos(el, cur.at ?? 0, origin) : null;
        if (p) pos = { ...p, caret: true, follow: false };
        if (el && Array.isArray(cur.select)) out.marks.push({ agent: id, rects: rangeRects(el, cur.select[0], cur.select[1], origin) });
      }
      if (pos) { out.cursors[id] = pos; lastPos.current[id] = pos; }
    }
    setMeasured(out);
  }, [cursors, comments]);

  // Measure after every change and keep following layout for a moment (image resizes, reflow, tab switches).
  useLayoutEffect(() => {
    measure();
    let raf = 0;
    const until = performance.now() + 700;
    const tick = () => { measure(); if (performance.now() < until) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [measure, blocks, suggestions, tab]);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    document.fonts?.ready.then(() => measure());
    return () => ro.disconnect();
  }, [measure]);

  // Rows that appear after the first render slide in.
  const knownRows = useRef<Set<string> | null>(null);
  const fresh = useMemo(() => {
    const ids = new Set<string>();
    for (const b of blocks) for (const r of b.rows ?? []) if (r[0]) ids.add(r[0].id);
    const prev = knownRows.current;
    knownRows.current = new Set([...(prev ?? []), ...ids]);
    if (!prev) return new Set<string>();
    return new Set([...ids].filter((id) => !prev.has(id)));
  }, [blocks]);
  const freshRef = useRef(new Set<string>());
  for (const id of fresh) freshRef.current.add(id);

  const themeClass = cn('aui aui-agent-cursors', dark && 'dark');
  const dim = (agent: string) => Boolean(following && following !== agent);
  const ctx: InlineCtx = { suggestions, agents: agentMap, openSug, setOpenSug, onAccept, onReject, dim, themeClass };

  const present = agents.filter((a) => cursors[a.id]);
  const spent = agents.reduce((n, a) => n + (a.cost ?? 0), 0);
  const heldImages = new Set(Object.values(cursors).filter((c): c is AgentCursor => Boolean(c && c.select === true)).map((c) => c.block));
  const commentIds = new Set(comments.map((c) => c.id));
  const n = suggestions.length;

  // Polite announcement: newest suggestion note, or who is writing a comment.
  const writing = Object.entries(cursors).find(([, c]) => c && commentIds.has(c.block));
  const lastSug = suggestions[suggestions.length - 1];
  const live = writing ? `${agentMap.get(writing[0])?.name ?? writing[0]} is writing a comment` : lastSug ? `${agentMap.get(lastSug.agent)?.name ?? lastSug.agent} suggests a change${lastSug.note ? `: ${lastSug.note}` : ''}` : '';

  let prevBlock: DocBlock | undefined;
  let floating = false;
  let floatGap = 0;
  const items: ReactNode[] = [];
  let list: DocBlock[] = [];
  const flushList = () => {
    if (!list.length) return;
    const first = list[0];
    items.push(
      <ul key={`ul-${first.id}`} className="acu-list m-0 list-disc pl-5" style={{ marginTop: gapBefore(prevBlock, first) }}>
        {list.map((b, i) => (
          <li key={b.id} data-block={b.id} className={kindClass.item} style={{ marginTop: i ? 4 : 0 }}>
            <InlineText id={b.id} text={b.text ?? ''} ctx={ctx} />
          </li>
        ))}
      </ul>,
    );
    prevBlock = list[list.length - 1];
    list = [];
  };
  for (const b of blocks) {
    const k = b.kind ?? 'paragraph';
    if (k === 'item') { list.push(b); continue; }
    flushList();
    const clear = k === 'heading' || k === 'code' || k === 'table' || k === 'title';
    const afterFloat = prevBlock?.kind === 'image' && Boolean(prevBlock.float);
    if (clear && floating) { items.push(<div key={`clr-${b.id}`} aria-hidden="true" style={{ clear: 'both', paddingTop: 0.1 }} />); floating = false; }
    const mt = afterFloat && !clear ? floatGap : gapBefore(prevBlock, b);
    if (k === 'image' && b.float) { floating = true; floatGap = mt; }
    if (k === 'image') items.push(<ImageBlock key={b.id} b={b} held={heldImages.has(b.id)} style={{ marginTop: mt }} />);
    else if (k === 'code') items.push(
      <pre key={b.id} data-block={b.id} className="m-0 overflow-hidden rounded-[8px] bg-[var(--acu-code-bg)] px-3.5 py-3 font-mono text-[12px] leading-[19px] text-[var(--acu-strong)] shadow-[inset_0_0_0_0.5px_var(--acu-code-ring)]" style={{ marginTop: mt, clear: 'both' }}>
        <code className="whitespace-pre"><InlineText id={b.id} text={b.text ?? ''} ctx={ctx} /></code>
      </pre>,
    );
    else if (k === 'table') items.push(<div key={b.id} style={{ marginTop: mt, clear: 'both' }}><TableBlock b={b} ctx={ctx} fresh={freshRef.current} /></div>);
    else {
      const Tag = k === 'title' ? 'h2' : k === 'heading' ? 'h3' : 'p';
      items.push(
        <Tag key={b.id} data-block={b.id} className={cn('m-0', kindClass[k])} style={{ marginTop: mt, clear: clear ? 'both' : undefined }}>
          <InlineText id={b.id} text={b.text ?? ''} ctx={ctx} />
        </Tag>,
      );
    }
    prevBlock = b;
  }
  flushList();

  return (
      <div ref={rootRef} className={cn('aui-agent-cursors relative w-full', className)}>
        {tabs?.length ? (
          <Tabs value={tab} onValueChange={(v) => onTabChange?.(v)} activationMode="manual" className="mb-1.5 gap-0">
            <TabsList aria-label="Views" className="h-7 gap-1.5 bg-transparent p-0 group-data-[orientation=horizontal]/tabs:h-7">
              {tabs.map((t) => (
                <TabsTrigger
                  key={t.id}
                  tabIndex={0}
                  value={t.id}
                  className="h-7 flex-none rounded-[6px] border-0 bg-[var(--acu-tab-off)] px-2.5 py-0 text-[13px] leading-5 font-medium text-[var(--acu-mute)] shadow-none transition-[background-color,color,box-shadow] duration-150 hover:text-[var(--acu-strong)] data-[state=active]:bg-[var(--acu-tab-on)] data-[state=active]:text-[var(--acu-strong)] data-[state=active]:shadow-[var(--acu-tab-on-shadow)] dark:text-[var(--acu-mute)] dark:hover:text-[var(--acu-strong)] dark:data-[state=active]:border-0 dark:data-[state=active]:bg-[var(--acu-tab-on)] dark:data-[state=active]:text-[var(--acu-strong)] group-data-[variant=default]/tabs-list:data-[state=active]:shadow-[var(--acu-tab-on-shadow)]"
                >
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        ) : null}

        <div className={cn(height && 'acu-fade pointer-events-none -m-10 p-10')}>
        <div className="pointer-events-auto relative">
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[12px] shadow-[var(--acu-sheet-shadow)]" />
          <div ref={sheetRef} className="relative overflow-hidden rounded-[12px] bg-[var(--acu-sheet)]" style={{ height }}>
            <header className="relative flex h-11 items-center gap-2 border-b-[0.5px] border-[var(--acu-line)] pr-2.5 pl-3.5">
              <FileText className="size-4 shrink-0 text-[var(--acu-mute)]" strokeWidth={1.8} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-[13px] leading-5 font-medium text-[var(--acu-mute)]">{title}</span>
              <div role="group" aria-label="Agents in this document" className="flex items-center gap-[3px]">
                {agents.map((a) => {
                  const cur = cursors[a.id];
                  const on = following === a.id;
                  return (
                        <button
                          key={a.id}
                          type="button"
                          aria-pressed={on}
                          aria-label={`${on ? 'Stop following' : 'Follow'} ${a.name}${cur ? (cur.doing ? ` – ${cur.doing}` : '') : ' (not in the document)'}`}
                          data-present={Boolean(cur)}
                          onClick={() => setFollowing(on ? null : a.id)}
                          className="acu-face group/face relative grid size-6 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--acu-sel)]"
                          style={{
                            background: on ? a.tint ?? `color-mix(in srgb, ${a.color ?? 'var(--acu-ink)'} 16%, var(--acu-sheet))` : 'var(--acu-sheet)',
                            boxShadow: '0 0 0 1.5px var(--acu-sheet), inset 0 0 0 1px var(--acu-line)',
                            opacity: cur ? 1 : 0.4,
                            ...(a.color ? ({ '--acu-ink': a.color } as CSSProperties) : null),
                          }}
                        >
                          <span className="grid size-3 place-items-center [&>svg]:size-3">{a.avatar ?? <span className="text-[9px] font-semibold">{a.name[0]}</span>}</span>
                          <span aria-hidden="true" className="acu-face-tip pointer-events-none absolute top-8 left-0 z-[4] grid w-[30px] -translate-y-0.5 gap-px rounded-[6px] bg-[var(--acu-primary)] px-2 py-1 text-left text-[12px] leading-4 whitespace-nowrap text-[var(--acu-primary-fg)] opacity-0 transition-[opacity,transform] duration-[140ms] group-hover/face:translate-y-0 group-hover/face:opacity-100">
                            <b className="block overflow-hidden font-medium text-ellipsis">{a.name}</b>
                            <span className="block overflow-hidden text-ellipsis opacity-75">{cur ? cur.doing ?? 'In the document' : 'Away'}</span>
                          </span>
                        </button>
                  );
                })}
              </div>
              <span className="text-[12px] leading-4 whitespace-nowrap text-[var(--acu-mute)]">
                {n ? `${n} suggestion${n === 1 ? '' : 's'}` : `${present.length} here`}
                {spent > 0 ? <b className="ml-2 font-medium text-[var(--acu-title)] tabular-nums transition-opacity duration-200">{formatCost(spent)}</b> : null}
              </span>
              <Button
                type="button"
                size="sm"
                disabled={n < 1 || !onAcceptAll}
                onClick={onAcceptAll}
                className="h-7 rounded-[6px] bg-[var(--acu-primary)] px-2.5 text-[13px] leading-5 font-medium text-[var(--acu-primary-fg)] shadow-none transition-opacity duration-150 hover:bg-[var(--acu-primary)] hover:opacity-90 disabled:opacity-20"
              >
                Accept all
              </Button>
            </header>

            {/* selections, under the text */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              {measured.marks.map((m) => {
                const a = agentMap.get(m.agent);
                return m.rects.map((r, i) => (
                  <span key={`${m.agent}-${i}`} className="acu-mark absolute rounded-[3px]" style={{ left: r.x, top: r.y, width: r.w, height: r.h, background: a?.color ? `color-mix(in srgb, ${a.color} 18%, transparent)` : 'var(--acu-sel)', opacity: dim(m.agent) ? 0.3 : 1 }} />
                ));
              })}
            </div>

            <div key={tab ?? 'doc'} className="acu-text relative px-11 pt-8 pb-11" style={height ? { height: height - 44 } : undefined}>
              {items}
              <div className="clear-both" />
            </div>
          </div>

          {/* comment pins */}
          <div className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto">
            {comments.map((c) => (measured.pins[c.id] ? (
              <CommentPin key={c.id} c={c} agent={agentMap.get(c.agent)} pos={measured.pins[c.id]} onResolve={onResolveComment} onReply={onReply} />
            ) : null))}
          </div>

          {/* pointers */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[12px]">
            {agents.map((a) => {
              const cur = cursors[a.id];
              const pos = (cur && measured.cursors[a.id]) || lastPos.current[a.id];
              if (!pos) return null;
              const gone = !cur;
              const inComment = Boolean(cur && commentIds.has(cur.block));
              const ownOpen = comments.some((c) => c.agent === a.id && c.open);
              const showCaret = pos.caret;
              const arrowTop = showCaret ? pos.h - 6 : -0.5;
              const arrowLeft = showCaret ? 0 : -2;
              const style = a.color ? ({ '--acu-ink': a.color } as CSSProperties) : undefined;
              return (
                <div
                  key={`${a.id}-${seen.current[a.id]?.key ?? 0}`}
                  className="acu-cursor absolute top-0 left-0"
                  data-typing={Boolean(cur?.typing)}
                  data-follow={pos.follow}
                  style={{ ...style, transform: `translate(${pos.x}px, ${pos.y}px)`, opacity: gone ? 0 : 1, zIndex: following === a.id ? 3 : 2 }}
                >
                  <div className="acu-cursor-in" style={{ opacity: dim(a.id) ? 0.3 : 1 }}>
                    {showCaret ? <span className="acu-caret absolute -left-[0.75px] w-[1.5px] rounded-[1px] bg-[var(--acu-ink)]" data-blink={!cur?.typing && !inComment && cur?.in === undefined && !Array.isArray(cur?.select) ? 'true' : 'false'} style={{ height: pos.h }} /> : null}
                    <Arrow style={{ left: arrowLeft, top: arrowTop }} />
                    <span
                      className="acu-flag absolute grid w-max rounded-[8px] px-[9px] py-[5px] whitespace-nowrap text-[var(--acu-flag-fg)]"
                      style={{ left: arrowLeft + 15, top: arrowTop + 19, opacity: inComment || ownOpen || gone ? 0 : 1 }}
                    >
                      <span className="flex items-center gap-3">
                        <span className="truncate text-[12px] leading-4 font-medium">{a.name}</span>
                        {a.cost !== undefined && a.cost > 0 ? (
                          <span className="flex gap-1"><span className="rounded-[4px] bg-[var(--acu-flag-tag)] px-[5px] text-[10.5px] leading-4 font-medium tabular-nums">{formatCost(a.cost)}</span></span>
                        ) : null}
                      </span>
                      <span className="acu-doing overflow-hidden" style={{ maxHeight: cur?.doing ? 16 : 0, opacity: cur?.doing ? 0.88 : 0, marginTop: cur?.doing ? 1 : 0 }}>
                        <span className="block text-[11.5px] leading-4">{cur?.doing ?? ''}</span>
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        </div>
        <span role="status" aria-live="polite" className="sr-only text-[13px] text-[var(--acu-text)]">{live}</span>
      </div>
  );
}

/* ------------------------------------------------------- example marks */

/** Small brand-neutral logos for demo agents (drawn for this project). */
export const CursorMarks = {
  burst: (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      <g stroke="rgb(217, 119, 87)" strokeWidth="1.25" strokeLinecap="round">
        {[0, 30, 60, 90, 120, 150].map((d) => <line key={d} x1="6" y1="0.9" x2="6" y2="11.1" transform={`rotate(${d} 6 6)`} />)}
      </g>
    </svg>
  ),
  sparkle: (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      <defs>
        <linearGradient id="acu-sparkle" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#1f6bff" />
          <stop offset="0.55" stopColor="#5b8cff" />
          <stop offset="1" stopColor="#b48cff" />
        </linearGradient>
      </defs>
      <path d="M6 0c.35 3.2 2.8 5.65 6 6-3.2.35-5.65 2.8-6 6-.35-3.2-2.8-5.65-6-6 3.2-.35 5.65-2.8 6-6Z" fill="url(#acu-sparkle)" />
    </svg>
  ),
  pixel: (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      {[
        [[0, 4], '#ffd800'], [[0, 1, 3, 4], '#ffaf00'], [[0, 1, 2, 3, 4], '#ff8205'], [[0, 2, 4], '#fa500f'], [[0, 4], '#e10500'],
      ].map(([cols, fill], row) => (cols as number[]).map((c) => <rect key={`${row}-${c}`} x={0.8 + c * 2.08} y={0.8 + row * 2.08} width="2.1" height="2.1" fill={fill as string} />))}
    </svg>
  ),
  knot: (
    <svg viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.15">
      {[0, 60, 120].map((d) => <ellipse key={d} cx="6" cy="6" rx="5" ry="2.3" transform={`rotate(${d} 6 6)`} />)}
    </svg>
  ),
} satisfies Record<string, ReactNode>;

