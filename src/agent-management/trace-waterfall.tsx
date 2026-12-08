import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import './trace-waterfall.css';

export type TraceSpan = { id: string; name: string; kind: 'agent' | 'subagent' | 'llm' | 'tool'; status: 'running' | 'done' | 'failed'; start: number; end?: number; detail?: string; icon?: ReactNode; model?: string; tokensIn?: number; tokensOut?: number; cost?: number; input?: string; output?: string; error?: string; children?: TraceSpan[] };
export type TraceWaterfallProps = { root: TraceSpan; now?: number; startedAt?: number; collapsed?: string[]; defaultCollapsed?: string[]; onCollapsedChange?: (ids: string[]) => void; openId?: string | null; defaultOpenId?: string | null; onOpenChange?: (id: string | null, span?: TraceSpan) => void; markSlowest?: boolean; minRange?: number; formatCost?: (amount: number) => string; title?: string; className?: string };
type Row = { span: TraceSpan; parent?: string; depth: number; cost: number; tokensIn: number; tokensOut: number };
const kindName = { agent: 'Agent', subagent: 'Sub-agent', llm: 'LLM call', tool: 'Tool call' };
const time = (ms: number) => ms === 0 ? '0s' : ms < 1000 ? `${Math.round(ms)}ms` : `${Number((ms / 1000).toFixed(ms < 10000 ? 1 : 0))}s`;
const compact = (value: number) => Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value).replace('K', 'k');

export function TraceWaterfall({ root, now, startedAt, collapsed, defaultCollapsed = [], onCollapsedChange, openId, defaultOpenId = null, onOpenChange, markSlowest = true, minRange = 10000, formatCost = (n) => `$${n.toFixed(n > 0 && n < .01 ? 3 : 2)}`, title = 'Trace', className = '' }: TraceWaterfallProps) {
  const [clock, setClock] = useState(Date.now);
  const [folded, setFolded] = useState(defaultCollapsed);
  const [open, setOpen] = useState(defaultOpenId);
  const [selected, setSelected] = useState(root.id);
  const closeButton = useRef<HTMLButtonElement>(null);
  const rowElements = useRef(new Map<string, HTMLDivElement>());
  const closed = collapsed ?? folded;
  const current = Math.max(0, now ?? (startedAt === undefined ? 0 : clock - startedAt));
  const duration = (span: TraceSpan) => Math.max(0, (span.end ?? (span.status === 'running' ? current : span.start)) - span.start);
  const rows: Row[] = [];
  const all = new Map<string, Row>();
  let latest = 0, live = false, errors = 0, llm = 0, tools = 0;
  let slowest: TraceSpan | undefined;
  function visit(span: TraceSpan, depth: number, visible: boolean, parent?: string) {
    const row = { span, depth, parent, cost: span.cost ?? 0, tokensIn: span.tokensIn ?? 0, tokensOut: span.tokensOut ?? 0 };
    all.set(span.id, row);
    if (visible) rows.push(row);
    latest = Math.max(latest, span.start + duration(span));
    live ||= span.status === 'running';
    if (span.status === 'failed') errors++;
    if (span.kind === 'llm') llm++;
    if (span.kind === 'tool') tools++;
    if ((span.kind === 'llm' || span.kind === 'tool') && span.end !== undefined && span.status !== 'running' && (!slowest || duration(span) > duration(slowest))) slowest = span;
    for (const child of span.children ?? []) {
      const childRow = visit(child, depth + 1, visible && !closed.includes(span.id), span.id);
      row.cost += childRow.cost; row.tokensIn += childRow.tokensIn; row.tokensOut += childRow.tokensOut;
    }
    return row;
  }
  const total = visit(root, 1, true);
  const minimum = Math.max(1, minRange, latest);
  const unit = 10 ** Math.floor(Math.log10(minimum / 4));
  const step = ([1, 2, 2.5, 5, 10].find(n => n * unit * 4 >= minimum) ?? 10) * unit;
  const range = 4 * step;
  const fraction = (n: number) => Math.min(1, Math.max(0, n / range));
  const percent = (n: number) => `${fraction(n) * 100}%`;
  const wanted = openId === undefined ? open : openId;
  const detail = wanted ? all.get(wanted) : undefined;
  const focusId = rows.some(r => r.span.id === selected) ? selected : rows[0].span.id;
  useEffect(() => {
    if (!live || now !== undefined || startedAt === undefined) return;
    const timer = setInterval(() => setClock(Date.now()), 250);
    return () => clearInterval(timer);
  }, [live, now, startedAt]);
  useEffect(() => { if (detail) closeButton.current?.focus(); }, [detail?.span.id]);
  function setDetail(span?: TraceSpan) {
    if (openId === undefined) setOpen(span?.id ?? null);
    onOpenChange?.(span?.id ?? null, span);
    if (!span) (rowElements.current.get(detail?.span.id ?? '') ?? rowElements.current.get(focusId))?.focus();
  }
  function toggle(id: string) {
    const next = closed.includes(id) ? closed.filter(value => value !== id) : [...closed, id];
    if (collapsed === undefined) setFolded(next);
    onCollapsedChange?.(next);
  }
  function handleKey(e: KeyboardEvent<HTMLDivElement>, row: Row, index: number) {
    const { span, parent } = row;
    let target: string | undefined;
    switch (e.key) {
      case 'ArrowDown': target = rows[index + 1]?.span.id; break;
      case 'ArrowUp': target = rows[index - 1]?.span.id; break;
      case 'Home': target = rows[0].span.id; break;
      case 'End': target = rows.at(-1)?.span.id; break;
      case 'ArrowRight': if (span.children?.length) { if (closed.includes(span.id)) toggle(span.id); else target = span.children[0].id; } break;
      case 'ArrowLeft': if (span.children?.length && !closed.includes(span.id)) toggle(span.id); else target = parent; break;
      case 'Enter': case ' ': setDetail(wanted === span.id ? undefined : span); break;
      default: return;
    }
    e.preventDefault();
    if (target) rowElements.current.get(target)?.focus();
  }
  const metrics = [['Duration', time(latest)], ['Cost', formatCost(total.cost)], ['Tokens', compact(total.tokensIn + total.tokensOut)], ['LLM calls', llm], ['Tool calls', tools], ['Errors', errors]];
  return <section className={`itw ${className}`} onKeyDown={e => { if (e.key === 'Escape' && detail) { e.preventDefault(); setDetail(); } }}>
    <header className="itw-title"><span aria-hidden="true">✦</span><strong>{title}</strong><span className="itw-caption">{root.input ?? root.name}</span><span className="itw-run" data-live={live} aria-live="polite">{live ? 'Live' : errors ? 'Failed' : 'Done'}</span></header>
    <dl className="itw-metrics">{metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="itw-axis" aria-hidden="true"><span>SPAN</span><div>{[0, 1, 2, 3, 4].map(i => <span key={i} style={{ left: `${i * 25}%` }}>{time(i * step)}</span>)}</div></div>
    <div role="tree" aria-label={`${title} spans`}>
      {rows.map((row, index) => {
        const { span, depth, cost } = row;
        const branch = Boolean(span.children?.length), expanded = !closed.includes(span.id);
        const runtime = duration(span);
        const summary = time(runtime) + (cost ? ` · ${formatCost(cost)}` : '');
        return <div role="treeitem" key={span.id} aria-level={depth} aria-label={`${span.name}, ${kindName[span.kind]}, ${span.status}, ${summary}`} aria-expanded={branch ? expanded : undefined} aria-haspopup="dialog" tabIndex={focusId === span.id ? 0 : -1} className="itw-row" data-open={wanted === span.id} data-kind={span.kind} data-status={span.status}
          ref={node => { if (node) rowElements.current.set(span.id, node); else rowElements.current.delete(span.id); }} onFocus={() => setSelected(span.id)} onKeyDown={e => handleKey(e, row, index)} onClick={() => setDetail(wanted === span.id ? undefined : span)}>
          <div className="itw-name" style={{ '--indent': Math.min(depth - 1, 8) } as CSSProperties}>
            <span className="itw-chevron" aria-hidden="true" onClick={branch ? e => { e.stopPropagation(); e.currentTarget.closest<HTMLElement>('[role=treeitem]')?.focus(); toggle(span.id); } : undefined}>{branch ? expanded ? '⌄' : '›' : ''}</span>
            <span className="itw-icon" aria-hidden="true">{span.icon ?? '◈'}</span><span className="itw-label">{span.name}</span>{(span.detail || span.model) && <small>{span.detail ?? span.model}</small>}
          </div>
          <div className="itw-lane"><div className="itw-grid" aria-hidden="true">
            {live && <i className="itw-now" style={{ left: percent(current) }} />}
            <div className="itw-bar" style={{ left: percent(span.start), width: percent(runtime) }}>{!expanded && runtime > 0 && span.children?.filter(child => child.start >= span.start && child.start <= span.start + runtime).map(child => <i key={child.id} style={{ left: `${(child.start - span.start) / runtime * 100}%` }} />)}</div>
          </div><div className="itw-meta" data-slowest={markSlowest && slowest?.id === span.id} style={{ '--end': fraction(span.start + runtime) } as CSSProperties}>{summary}{markSlowest && slowest?.id === span.id && <b>Slowest</b>}</div></div>
        </div>;
      })}
    </div>
    {detail && <div className="itw-detail" role="dialog" aria-label={detail.span.name}>
      <header><div><strong>{detail.span.name}</strong><small>{kindName[detail.span.kind]}{detail.span.model && ` · ${detail.span.model}`}</small></div><span>{detail.span.status}</span><button ref={closeButton} aria-label="Close details" onClick={() => setDetail()}>×</button></header>
      <dl>{[['Duration', time(duration(detail.span))], ['Started', `+${time(detail.span.start)}`], ['Cost', formatCost(detail.cost)], ['Tokens in', compact(detail.tokensIn)], ['Tokens out', compact(detail.tokensOut)]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {(['input', 'output', 'error'] as const).map(key => detail.span[key] && <div className="itw-payload" key={key}><strong>{key}</strong><p>{detail.span[key]}</p></div>)}
    </div>}
  </section>;
}
