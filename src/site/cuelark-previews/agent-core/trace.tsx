import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { Badge } from '@cuelark/ui/badge';
import { Button } from '@cuelark/ui/button';
import { Card } from '@cuelark/ui/card';
import { TraceWaterfall, type TraceSpan as CuelarkSpan } from '@cuelark/ui/trace-waterfall';
import { Bot, ChevronRight, Sparkles, Wrench, X } from 'lucide-react';
import type { TraceSpan } from '../../../agent-management/trace-waterfall';
import { traceRoot } from './fixtures';

const icons = { agent: Bot, subagent: Bot, llm: Sparkles, tool: Wrench };
function upstream(span: TraceSpan): CuelarkSpan {
  return {
    id: span.id, name: span.name, kind: span.kind === 'subagent' ? 'agent' : span.kind,
    start: span.start / 1000, end: span.end == null ? (span.status === 'running' ? undefined : span.start / 1000) : span.end / 1000,
    tokens: (span.tokensIn ?? 0) + (span.tokensOut ?? 0), cost: span.cost,
    error: span.status === 'failed', children: span.children?.map(upstream),
  };
}
const miniatureSpans = [upstream(traceRoot)];

export function TracePreview({ miniature }: { miniature?: boolean }) {
  const [now, setNow] = useState(31_000);
  useEffect(() => {
    if (miniature || now >= 44_000) return;
    const timer = window.setTimeout(() => setNow(tick => Math.min(44_000, tick + 250)), 250);
    return () => window.clearTimeout(timer);
  }, [miniature, now]);
  if (miniature) return <TraceWaterfall spans={miniatureSpans} now={31} />;
  return <TraceInspector root={traceRoot} current={now} />;
}

// The upstream chart is used for miniatures. The interactive version adds a
// roving tree, aggregate metrics, and payload inspection, which its API lacks.
type Row = { span: TraceSpan; parent?: string; depth: number; cost: number; tokensIn: number; tokensOut: number };
const formatCost = (n: number) => `$${n.toFixed(n > 0 && n < .01 ? 3 : 2)}`;
const kindName = { agent: 'Agent', subagent: 'Sub-agent', llm: 'LLM call', tool: 'Tool call' };
const time = (ms: number) => ms === 0 ? '0s' : ms < 1000 ? `${Math.round(ms)}ms` : `${Number((ms / 1000).toFixed(ms < 10000 ? 1 : 0))}s`;
const compact = (value: number) => Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value).replace('K', 'k');

function TraceInspector({ root, current }: { root: TraceSpan; current: number }) {
  const [folded, setFolded] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState(root.id);
  const closeButton = useRef<HTMLButtonElement>(null);
  const rowElements = useRef(new Map<string, HTMLDivElement>());
  const closed = folded;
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
  const minimum = Math.max(10_000, latest);
  const unit = 10 ** Math.floor(Math.log10(minimum / 4));
  const step = ([1, 2, 2.5, 5, 10].find(n => n * unit * 4 >= minimum) ?? 10) * unit;
  const range = 4 * step;
  const fraction = (n: number) => Math.min(1, Math.max(0, n / range));
  const percent = (n: number) => `${fraction(n) * 100}%`;
  const wanted = open;
  const detail = wanted ? all.get(wanted) : undefined;
  const focusId = rows.some(r => r.span.id === selected) ? selected : rows[0].span.id;
  useEffect(() => { if (detail) closeButton.current?.focus(); }, [detail?.span.id]);
  function setDetail(span?: TraceSpan) {
    setOpen(span?.id ?? null);
    if (!span) (rowElements.current.get(detail?.span.id ?? '') ?? rowElements.current.get(focusId))?.focus();
  }
  function toggle(id: string) {
    const next = closed.includes(id) ? closed.filter(value => value !== id) : [...closed, id];
    setFolded(next);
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
  return <section className="cl-agent cl-trace" onKeyDown={event => { if (event.key === 'Escape' && detail) { event.stopPropagation(); setDetail(); } }}>
    <header className="cl-agent-header"><h2>Trace</h2><span className="cl-trace-caption">{root.input ?? root.name}</span><Badge size="sm" variant={live ? 'primary' : errors ? 'destructive' : 'success'} dot>{live ? 'Live' : errors ? 'Failed' : 'Done'}</Badge></header>
    <dl className="cl-trace-metrics">{metrics.map(([label, value]) => <div key={label}><dt className="cue-label">{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="cl-trace-axis" aria-hidden="true"><span className="cue-label">Span</span><div>{[0, 1, 2, 3, 4].map(tick => <span key={tick} style={{ left: `${tick * 25}%` }}>{time(tick * step)}</span>)}</div></div>
    <div role="tree" aria-label="Trace spans" className="cl-trace-rows">
      {rows.map((row, index) => {
        const { span, depth, cost } = row;
        const branch = Boolean(span.children?.length);
        const expanded = !closed.includes(span.id);
        const runtime = duration(span);
        const summary = `${time(runtime)}${cost ? ` · ${formatCost(cost)}` : ''}`;
        const Icon = icons[span.kind];
        return <div role="treeitem" key={span.id} aria-level={depth} aria-label={`${span.name}, ${kindName[span.kind]}, ${span.status}, ${summary}`} aria-expanded={branch ? expanded : undefined} aria-haspopup="dialog" tabIndex={focusId === span.id ? 0 : -1} className="cl-trace-row" data-selected={wanted === span.id} data-kind={span.kind} data-status={span.status}
          ref={node => { if (node) rowElements.current.set(span.id, node); else rowElements.current.delete(span.id); }} onFocus={() => setSelected(span.id)} onKeyDown={event => handleKey(event, row, index)} onClick={() => setDetail(wanted === span.id ? undefined : span)}>
          <div className="cl-trace-name" style={{ '--indent': Math.min(depth - 1, 4) } as CSSProperties}>
            <span className="cl-trace-chevron" aria-hidden="true" onClick={branch ? event => { event.stopPropagation(); rowElements.current.get(span.id)?.focus(); toggle(span.id); } : undefined}>{branch && <ChevronRight size={14} className={expanded ? 'rotate-90' : ''} />}</span>
            <Icon size={14} aria-hidden="true" /><span title={span.name}>{span.name}</span>{(span.detail || span.model) && <small>{span.detail ?? span.model}</small>}
          </div>
          <div className="cl-trace-lane">
            <div className="cl-trace-track" aria-hidden="true">
              {live && <i className="cl-trace-now" style={{ left: percent(current) }} />}
              <div className="cl-trace-bar" style={{ left: percent(span.start), width: percent(runtime) }}>{!expanded && runtime > 0 && span.children?.filter(child => child.start >= span.start && child.start <= span.start + runtime).map(child => <i key={child.id} style={{ left: `${(child.start - span.start) / runtime * 100}%` }} />)}</div>
            </div>
            <span className="cl-trace-label">{summary}{slowest?.id === span.id && <Badge size="sm" variant="warning">Slowest</Badge>}</span>
          </div>
        </div>;
      })}
    </div>
    {detail && <Card role="dialog" aria-label={detail.span.name} className="cl-trace-details">
      <header className="cl-agent-header"><div><h3>{detail.span.name}</h3><small>{kindName[detail.span.kind]}{detail.span.model && ` · ${detail.span.model}`}</small></div><Badge size="sm">{detail.span.status}</Badge><Button ref={closeButton} size="icon-sm" variant="ghost" aria-label="Close details" onClick={() => setDetail()}><X aria-hidden="true" /></Button></header>
      <dl className="cl-trace-metrics">{[['Duration', time(duration(detail.span))], ['Started', `+${time(detail.span.start)}`], ['Cost', formatCost(detail.cost)], ['Tokens in', compact(detail.tokensIn)], ['Tokens out', compact(detail.tokensOut)]].map(([label, value]) => <div key={label}><dt className="cue-label">{label}</dt><dd>{value}</dd></div>)}</dl>
      {(['input', 'output', 'error'] as const).map(key => detail.span[key] && <div className="cl-trace-payload" key={key}><strong className="cue-label">{key}</strong><p>{detail.span[key]}</p></div>)}
    </Card>}
  </section>;
}
