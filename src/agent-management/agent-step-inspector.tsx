import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import './agent-step-inspector.css';

const tabs = [
  { id: 'schedule', title: 'Every Monday', list: 'Scheduled runs', icon: '◷' },
  { id: 'read', title: 'Read ideas', list: 'Ideas read', icon: '▤' },
  { id: 'write', title: 'Write post', list: 'Posts written', icon: '⠿' },
  { id: 'check', title: 'Check post', list: 'Posts checked', icon: '◇' },
  { id: 'save', title: 'Save to sheet', list: 'Posts saved', icon: '▤' },
];
const items = [
  { id: '2', title: 'Brewing at home: 3 mistakes', brief: 'Share three common mistakes and how to avoid them.', post: 'Better coffee starts with fresh beans, a consistent grind, and a scale. Change one thing at a time to find what works for you.', chars: 168 },
  { id: '3', title: 'Meet the roaster', brief: 'Introduce the roaster and describe the current seasonal blend.', post: 'Meet the person behind our seasonal blend. From first crack to the final cup, every batch is tasted and adjusted in the roastery.', chars: 178 },
  { id: '4', title: 'Holiday gift guide', brief: 'Gift ideas for coffee lovers under $30 – list them all with prices', post: 'Still looking for a gift? Here are 14 ideas under $30 for the coffee lover in your life: 1. Hand grinder – $28. 2. Pour-over kit – $24. 3. Ethiopia Guji, 250 g – $16. 4. Travel mug – $22. 5. Cupping spoon – $12. 6. Milk frother – $19. 7. Coffee scale – $26. 8. …', chars: 2412 },
];
const shorterPost = 'Five gifts for the coffee lover: hand grinder ($28), pour-over kit ($24), Ethiopia Guji ($16), travel mug ($22), and cupping spoon ($12). More ideas at the link in bio.';
const previousPost = "Please provide the idea, platform and notes you'd like this post to cover, and I'll write it for you.";
const format = (n: number) => n.toLocaleString('en-US');
const duration = (n: number) => n < 1000 ? `${n}ms` : `${(n / 1000).toFixed(1)}s`;
const replayMilestones = [480, 1000, 1950, 3450, 4500];
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = () => typeof matchMedia === 'function' && matchMedia('(max-width: 759px)').matches;

type Work = { label: string; ms: number; detail?: string; why?: string; tone?: string };
type Field = [label: string, value: string, before?: string];
const writes = (gift: boolean): Work[] => [
  { label: 'Looked at 6 past posts', ms: 820, detail: 'Instagram · last 30 days – friendly, short lines, 2 hashtags' },
  { label: 'Read Brand voice', ms: 310, detail: 'Google Docs · “At most 2 hashtags. No emoji in the first line.”' },
  { label: gift ? 'Read 14 gift ideas' : 'Read the idea', ms: 286, detail: 'Content calendar · notes for this item' },
  { label: 'Planned the post', ms: 1600, tone: 'model', why: gift ? 'The brief asks for every idea and its price, so the plan was a numbered list with two hashtags.' : 'The plan was to follow the brief and match the style of recent posts.' },
  { label: 'Wrote the post', ms: 3900, tone: 'model' },
];

export type AgentStepInspectorProps = {
  defaultStep?: string; onRerun?: (step: string, item: string | null, note?: string) => void;
  onAsk?: (step: string, item: string, question: string) => void; loading?: boolean; empty?: boolean;
  workspace?: string; onNavigate?: (label: string) => void; className?: string;
};

function Fields({ fields, compare = false, waiting = false }: { fields: Field[]; compare?: boolean; waiting?: boolean }) {
  return <dl className="asi-fields">{fields.map(([label, value, before]) => <div key={label}><dt>{label}</dt><dd dir="auto">
    {waiting ? <span className="asi-placeholder" aria-hidden="true" /> : compare && before !== undefined && before !== value ? <><div className="asi-before"><strong>Before:</strong> {before || 'Empty'}</div><div className="asi-after"><strong>Now:</strong> {value || 'Empty'}</div></> : value || 'Empty'}
  </dd></div>)}</dl>;
}

export function AgentStepInspector({ defaultStep = 'write', onRerun, onAsk, loading, empty, workspace = 'Northwind', onNavigate, className }: AgentStepInspectorProps) {
  const uid = useId();
  const [tab, setTab] = useState(() => Math.max(0, tabs.findIndex(step => step.id === defaultStep)));
  const [index, setIndex] = useState(2);
  const [detail, setDetail] = useState(false);
  const [compare, setCompare] = useState(false);
  const [why, setWhy] = useState(false);
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState({ question: '', text: '' });
  const [fixed, setFixed] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [pending, setPending] = useState<{ tab: number; item: string | null; progress: number } | null>(null);
  const [status, setStatus] = useState('');
  const [width, setWidth] = useState(280);
  const [expanded, setExpanded] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const timer = useRef<number[]>([]);
  const dragStart = useRef<{ x: number; width: number } | null>(null);
  useEffect(() => () => timer.current.forEach(clearTimeout), []);
  useEffect(() => { if (detail && mobile()) back.current?.focus(); }, [detail]);
  const step = tabs[tab];
  const item = items[index];
  const gift = item.id === '4';
  const problem = !fixed && gift && (tab === 2 || tab === 3);
  const post = fixed && gift ? shorterPost : item.post;
  const chars = fixed && gift ? shorterPost.length : item.chars;
  const isEmpty = empty && !hasRun;
  const waiting = pending?.tab === tab && (pending.item === null || pending.item === item.id);
  const size = (value: number) => setWidth(Math.max(220, Math.min(400, value)));
  const reset = () => { setCompare(false); setWhy(false); setQuestion(''); setReply({ question: '', text: '' }); };
  function selectTab(next: number, focus = false) {
    setTab(next); setDetail(false); reset();
    if (focus) tabRefs.current[next]?.focus();
  }
  function selectItem(next: number, open = false) {
    if (next !== index) reset();
    setIndex(next);
    if (open) setDetail(true);
  }
  function listKeys(event: KeyboardEvent<HTMLDivElement>) {
    const offsets: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 };
    let next = offsets[event.key] === undefined ? index : index + offsets[event.key];
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectItem(index, true); return; }
    else if (offsets[event.key] === undefined) return;
    event.preventDefault(); selectItem(Math.max(0, Math.min(items.length - 1, next)));
  }
  function ask(query: string) {
    const trimmed = query.trim();
    if (!trimmed) return;
    onAsk?.(step.id, item.id, trimmed);
    setQuestion('');
    setReply({ question: trimmed, text: problem ? 'The brief asked for all 14 ideas with prices. That exceeded the 2,200-character Instagram limit. I’d keep the five best and point readers to the link in bio.' : 'The draft follows the brief and uses the tone of recent posts. Check the trace above for the sources used.' });
  }
  function rerun(all: boolean, note?: string) {
    if (pending) return;
    const id = all ? null : item.id;
    onRerun?.(step.id, id, note);
    setHasRun(true);
    const finish = () => {
      if ((tab === 2 || tab === 3) && (all || gift)) setFixed(true);
      setPending(null); setStatus(`${step.title} ran again`);
    };
    if (reduced()) { finish(); return; }
    setStatus(`Running ${step.title} again`);
    setPending({ tab, item: id, progress: 0 });
    timer.current = replayMilestones.map((delay, index) => window.setTimeout(() => {
      if (index === replayMilestones.length - 1) finish();
      else setPending({ tab, item: id, progress: index + 1 });
    }, delay));
  }
  let fieldsIn: Field[], fieldsOut: Field[], work: Work[];
  if (tab === 2) {
    fieldsIn = [['brief', item.brief]];
    fieldsOut = [['post', post, gift ? previousPost : undefined], ['chars', format(chars), gift ? '101' : undefined]];
    work = writes(gift);
  } else if (tab === 3) {
    fieldsIn = [['post', post], ['chars', format(chars)]];
    fieldsOut = [['chars', format(chars)], ['result', problem ? 'Too long' : 'Ready']];
    work = [{ label: problem ? 'Over 2,200 characters' : 'Within 2,200 characters', ms: 2, detail: `${format(chars)} characters`, tone: problem ? 'warning' : undefined }, { label: 'At most 2 hashtags', ms: 1 }, { label: 'No placeholder text', ms: 3 }];
  } else if (tab === 4) {
    fieldsIn = [['post', post]]; fieldsOut = [['result', !fixed && gift ? '' : 'Saved']];
    work = [{ label: 'Updated the content calendar', ms: 340 }];
  } else if (tab === 1) {
    fieldsIn = [['source', 'Content calendar']]; fieldsOut = [['brief', item.brief]];
    work = [{ label: 'Read the sheet', ms: 286 }];
  } else {
    fieldsIn = [['schedule', 'Every Monday at 09:00']]; fieldsOut = [['run', '#1284']];
    work = [{ label: 'Started the scheduled run', ms: 30 }];
  }
  const total = work.reduce((sum, part) => sum + part.ms, 0);
  return <div className={`asi-shell${expanded ? ' asi-expanded' : ''}${className ? ` ${className}` : ''}`}>
    <aside className="asi-rail" aria-label="Workspace"><button type="button" aria-label={workspace} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><b>{workspace.slice(0, 1)}</b>{expanded && workspace}</button>
      <nav>{['Search', 'Overview', 'Agents', 'Executions', 'Settings'].map((label, i) => <button type="button" key={label} aria-label={label} aria-current={i === 3 ? 'page' : undefined} onClick={() => onNavigate?.(label)}><span aria-hidden="true">{['⌕', '▦', '♧', '◎', '⚙'][i]}</span>{expanded && label}</button>)}</nav></aside>
    <main className="asi-main" aria-busy={loading || undefined}>
      <header className="asi-header"><div><h1>Weekly content posts</h1><p>Run #1284 · Mon, Dec 7, 09:00</p></div><button type="button" className="asi-action" disabled={!!pending || loading} onClick={() => rerun(true)}>{isEmpty ? 'Run step' : 'Re-run step'}</button></header>
      <div className="asi-tabs" role="tablist" aria-label="Run steps">{tabs.map((entry, i) => {
        const warning = !fixed && !isEmpty && (i === 2 || i === 3);
        return <button type="button" key={entry.id} role="tab" id={`${uid}-tab-${i}`} aria-controls={`${uid}-panel`} aria-selected={tab === i} aria-label={`${i + 1}. ${entry.title}${warning ? ', needs a fix' : ''}`} tabIndex={tab === i ? 0 : -1} ref={node => { tabRefs.current[i] = node; }} onClick={() => selectTab(i)} onKeyDown={event => {
          const next = { ArrowLeft: (i + tabs.length - 1) % tabs.length, ArrowRight: (i + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
          if (next !== undefined) { event.preventDefault(); selectTab(next, true); }
        }}><span aria-hidden="true">{entry.icon}</span> {entry.title}{warning && <i className="asi-dot" />}</button>;
      })}</div>
      <section className="asi-body" data-detail={detail} style={{ gridTemplateColumns: `minmax(0, ${width}px) minmax(0, 1fr)` }} id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${tab}`}>
        <div className="asi-list-pane"><header>{step.list}<span>{isEmpty ? 0 : loading ? '—' : items.length}</span></header>
          {loading ? <div className="asi-loading"><span className="asi-placeholder" /><span className="asi-placeholder" /><span className="asi-placeholder" /></div> : isEmpty ? <p className="asi-loading">No items yet</p> :
            <div className="asi-list" ref={listRef} role="listbox" aria-label={step.list} tabIndex={0} aria-activedescendant={`${uid}-item-${index}`} onKeyDown={listKeys}>
              {items.map((entry, i) => {
                const warning = !fixed && entry.id === '4' && (tab === 2 || tab === 3);
                const running = pending?.tab === tab && (pending.item === null || pending.item === entry.id);
                const subtitle = tab === 2 ? `${format(fixed && entry.id === '4' ? shorterPost.length : entry.chars)} characters` : tab === 3 ? warning ? 'Too long' : 'Ready' : tab === 4 ? !fixed && entry.id === '4' ? 'Not saved' : 'Saved' : tab === 1 ? 'Idea read' : 'Scheduled';
                return <div className="asi-option" key={entry.id} id={`${uid}-item-${i}`} role="option" aria-selected={i === index} aria-posinset={i + 1} aria-setsize={items.length} onClick={() => { listRef.current?.focus(); selectItem(i, true); }}><span className="asi-number">{entry.id}</span><span className="asi-option-name"><strong dir="auto" title={entry.title}>{entry.title}</strong><small>{running ? 'Running…' : subtitle}</small></span>{warning && !running && <span className="asi-warning" aria-label="Needs a fix" role="img" title="Needs a fix">⚠</span>}</div>;
              })}
            </div>}
          <div className="asi-divider" role="separator" aria-label="Item list width" aria-orientation="vertical" aria-valuemin={220} aria-valuemax={400} aria-valuenow={width} tabIndex={0} onDoubleClick={() => size(280)} onKeyDown={event => {
            const delta = event.shiftKey ? 40 : 10;
            const next = { ArrowLeft: width - delta, ArrowRight: width + delta, Home: 220, End: 400 }[event.key];
            if (next !== undefined) { event.preventDefault(); size(next); }
          }} onPointerDown={event => { dragStart.current = { x: event.clientX, width }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={event => {
            if (dragStart.current) size(dragStart.current.width + event.clientX - dragStart.current.x);
          }} onLostPointerCapture={() => { dragStart.current = null; }} />
        </div>
        <div className="asi-item">{loading ? <div className="asi-loading"><span className="asi-placeholder" /><span className="asi-placeholder" /><span className="asi-placeholder" /></div> : isEmpty ? <p className="asi-loading">This run hasn’t happened yet.</p> : <article>
          <header className="asi-item-title"><button type="button" ref={back} aria-label="Back to items" onClick={() => { setDetail(false); requestAnimationFrame(() => listRef.current?.focus()); }}>←</button><span className="asi-number">{item.id}</span><h2 dir="auto">{item.title}</h2></header>
          <section><h3>Input</h3><Fields fields={fieldsIn} /></section>
          <section><header className="asi-section-title"><h3>{tab === 2 ? 'What the agent did' : 'What it did'}</h3>{tab === 2 && <span>Sonnet 5.5</span>}</header><ol className="asi-work">{work.map((part, i) => {
            const start = work.slice(0, i).reduce((sum, entry) => sum + entry.ms, 0);
            if (waiting && pending.progress < i) return null;
            return <li key={part.label}><div className="asi-work-row"><div>{part.label}{part.why && <button type="button" aria-expanded={why} onClick={() => setWhy(!why)}>{why ? 'Hide' : 'Why'}</button>}{part.detail && <small>{part.detail}</small>}</div><span className="asi-lane" aria-hidden="true"><i data-tone={part.tone} data-running={waiting && pending.progress === i} style={{ left: `${start / total * 100}%`, width: `${part.ms / total * 100}%` }} /></span><time>{duration(part.ms)}</time></div>{part.why && why && <p className="asi-reason">{part.why}</p>}</li>;
          })}</ol></section>
          <section><header className="asi-section-title"><h3>Output</h3>{tab === 2 && gift && <button type="button" aria-pressed={compare} onClick={() => setCompare(!compare)}>{compare ? 'Comparing with #1283' : 'Compare with #1283'}</button>}</header><Fields fields={fieldsOut} compare={compare} waiting={waiting} />
            {problem && !waiting && <p className="asi-warning asi-notice">⚠ {tab === 2 ? 'Too long – Instagram cuts captions at 2,200 characters' : 'Stopped – over the caption limit'}</p>}</section>
          <div className="asi-actions">{tab === 2 && <button type="button" className="asi-action" onClick={() => ask(problem ? 'Why is it so long?' : 'Why did you write it this way?')}>Ask why</button>}<button type="button" className="asi-action" disabled={!!pending} onClick={() => rerun(false)}>Re-run</button></div>
          {tab === 2 && reply.question && <div className="asi-reply" aria-live="polite"><p dir="auto"><strong>{reply.question}</strong></p><p>{reply.text}</p>{problem && <button type="button" className="asi-action" disabled={!!pending} onClick={() => rerun(false, 'Keep the five best ideas and add a link in bio')}>Re-run with the 5 best and a link in bio</button>}</div>}
          {tab === 2 && <form className="asi-question" onSubmit={event => { event.preventDefault(); ask(question); }}><input aria-label={`Ask the agent about row ${item.id}`} placeholder={`Ask the agent about row ${item.id}…`} dir="auto" value={question} onChange={event => setQuestion(event.target.value)} /><button type="submit" aria-label="Send question" disabled={!question.trim()}>↑</button></form>}
        </article>}</div>
      </section>
      <p className="asi-status" role="status">{loading ? 'Loading step' : status}</p>
    </main>
  </div>;
}
