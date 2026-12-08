import { useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { ArrowUp, CalendarDays, Check, Circle, CircleDashed, FileText, FolderOpen, GitFork, Mail, Pause, Play, Triangle, X, Zap } from 'lucide-react';
import { Badge } from '@cuelark/ui/badge';
import { Button } from '@cuelark/ui/button';
import { Card, CardLabel, CardTitle } from '@cuelark/ui/card';
import { Avatar, AvatarFallback } from '@cuelark/ui/avatar';
import { Kbd } from '@cuelark/ui/kbd';
import { Textarea } from '@cuelark/ui/textarea';
import { enterOnce, motionScale } from '@cuelark/motion';
import './agent-workflow.css';

type PreviewProps = { miniature?: boolean };
const plan = ['Read schema and 14 migrations', 'Plan the split into accounts and profiles', 'Write migration 0042 for Postgres 16', 'Dry run on staging', 'Open a pull request for review'];
type Note = { id: number; text: string };
type Applied = Note & { step: number; now: boolean };
const enterInspector = (el: HTMLDivElement | null) => enterOnce(el, scale => ({ opacity: 0, y: 5 * scale }), { duration: .18 });

function Steering({ miniature }: PreviewProps) {
  const hint = useId();
  const heading = useId();
  const sequence = useRef(0);
  const card = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const move = useRef<{ height: number; notes: Map<number, DOMRect> } | null>(null);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState('');
  const [queue, setQueue] = useState<Note[]>([]);
  const [applied, setApplied] = useState<Applied[]>([]);
  const [announcement, announce] = useState('');
  const [paused, setPaused] = useState(false);
  const [ticks, setTicks] = useState(0);
  const [stepSince, setStepSince] = useState(0);
  const [durations, setDurations] = useState([1.4]);
  const done = step >= plan.length;
  useEffect(() => {
    if (paused || done || miniature) return;
    const start = performance.now();
    let counted = 0;
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((performance.now() - start) / 100);
      const delta = elapsed - counted;
      counted = elapsed;
      setTicks(t => t + delta);
    }, 100);
    return () => clearInterval(timer);
  }, [paused, done, miniature]);

  function measure() {
    const root = card.current;
    if (!root || !motionScale(root)) return;
    move.current = {
      height: root.getBoundingClientRect().height,
      notes: new Map(Array.from(root.querySelectorAll('[data-flow-queued]'), el => [Number(el.getAttribute('data-flow-queued')), el.getBoundingClientRect()])),
    };
  }
  useLayoutEffect(() => {
    const root = card.current;
    const before = move.current;
    move.current = null;
    if (!root || !before || !motionScale(root)) return;
    root.getAnimations().forEach(animation => animation.cancel());
    const height = root.getBoundingClientRect().height;
    if (Math.abs(height - before.height) > 1) root.animate([{ height: `${before.height}px` }, { height: `${height}px` }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' });
    for (const el of root.querySelectorAll('[data-flow-picked]')) {
      const from = before.notes.get(Number(el.getAttribute('data-flow-picked')));
      if (!from) continue;
      const to = el.getBoundingClientRect();
      el.animate([
        { transform: `translate(${from.x - to.x}px,${from.y - to.y}px)`, boxShadow: '0 0 0 transparent' },
        { transform: 'none', boxShadow: '0 0 0 3px color-mix(in srgb, var(--signal) 20%, transparent)', offset: .78 },
        { transform: 'none', boxShadow: '0 0 0 transparent' },
      ], { duration: 620, easing: 'cubic-bezier(.23,1,.32,1)' });
    }
  }, [queue, applied, step]);

  function submit(now = false) {
    const text = draft.trim();
    if (!text || done) return;
    const note = { id: ++sequence.current, text };
    measure();
    if (now) setApplied(items => [...items, { ...note, step, now: true }]);
    else setQueue(items => [...items, note]);
    announce(`${now ? 'Applied to the current step' : 'Queued for the next step'}: ${text}`);
    setDraft('');
  }
  function remove(note: Note, now = false) {
    measure();
    setQueue(items => items.filter(item => item.id !== note.id));
    if (now) setApplied(items => [...items, { ...note, step, now: true }]);
    announce(`${now ? 'Applied to the current step' : 'Removed'}: ${note.text}`);
    composer.current?.focus({ preventScroll: true });
  }
  function advance() {
    if (paused || done) return;
    measure();
    const destination = Math.min(step + 1, plan.length - 1);
    setDurations(items => [...items, (ticks - stepSince) / 10]);
    setStepSince(ticks);
    if (queue.length) {
      setApplied(items => [...items, ...queue.map(note => ({ ...note, step: destination, now: false }))]);
      setQueue([]);
      announce(`Picked up ${queue.length === 1 ? 'one note' : `${queue.length} notes`}`);
    } else if (destination === step) announce('Run finished');
    setStep(step + 1);
  }
  return <section className="cl-flow cl-steering" aria-labelledby={heading}>
    <Card ref={card} className="cl-flow-panel cl-steer-card" variant="raised">
      <header className="cl-flow-head">
        <div><CardTitle asChild><h2 id={heading}>Migrate users table</h2></CardTitle><p className="cl-flow-muted">Opus 5.5 · {done ? 'All steps complete' : `Step ${step + 1} of ${plan.length}`}</p></div>
        <Badge variant={done ? 'success' : paused ? 'warning' : 'primary'} dot={!done && !paused} size="sm">{done ? 'Done' : paused ? 'Paused' : 'Running'} · {Math.floor(ticks / 10)}s</Badge>
        {!done && <Button type="button" size="icon-sm" variant="ghost" aria-label={paused ? 'Resume the run' : 'Pause the run'} onClick={() => setPaused(p => !p)}>{paused ? <Play /> : <Pause />}</Button>}
      </header>
      <ol aria-label="Plan" className="cl-steer-plan">
        {plan.map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined} data-phase={index < step ? 'done' : index === step ? 'active' : 'pending'}>
          <span className="cl-steer-dot" aria-hidden="true">{index < step ? <Check /> : index === step ? <CircleDashed className={paused || miniature ? '' : 'cl-flow-spin'} /> : <Circle />}</span>
          <span className="cl-steer-label">{label}</span>
          {index <= step && <span className="cl-flow-time">{(durations[index] ?? (ticks - stepSince) / 10).toFixed(1)}s</span>}
          {applied.filter(note => note.step === index).map(note => <div key={note.id} data-flow-picked={note.id} className="cl-steer-note"><span>{note.text}</span><Badge variant={note.now ? 'warning' : 'success'} size="sm">{note.now ? 'Interrupted' : 'Picked up'}</Badge></div>)}
        </li>)}
      </ol>
      {!!queue.length && <div className="cl-steer-queue"><CardLabel>Queued for the next step · {queue.length}</CardLabel><ul aria-label="Queued notes">{queue.map(note => <li className="cl-steer-note" data-flow-queued={note.id} key={note.id}><span>{note.text}</span><Button type="button" variant="outline" size="xs" onClick={() => remove(note, true)}>Now</Button><Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove “${note.text}”`} onClick={() => remove(note)}><X /></Button></li>)}</ul></div>}
      {!done && <form onSubmit={event => { event.preventDefault(); submit(); }}>
        <div className="cl-steer-compose"><Textarea ref={composer} value={draft} rows={2} aria-label="Steer the agent" aria-describedby={hint} placeholder="Steer the agent…" onChange={event => setDraft(event.target.value)} onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Escape') { event.preventDefault(); setDraft(''); }
          if (event.key === 'Enter' && !event.shiftKey && !event.altKey) { event.preventDefault(); submit(event.metaKey || event.ctrlKey); }
        }} /><Button type="submit" size="icon-sm" aria-label="Queue note" disabled={!draft.trim()}><ArrowUp /></Button></div>
        <p className="cl-flow-muted cl-steer-hint" id={hint}><Kbd>↵</Kbd> next step <Kbd>⌘/Ctrl</Kbd><Kbd>↵</Kbd> interrupt now</p>
      </form>}
      <span className="sr-only" role="status">{announcement}</span>
    </Card>
    {!miniature && <div className="cl-flow-actions"><Button type="button" variant="outline" size="sm" disabled={done || paused} onClick={advance}>{step >= plan.length - 1 ? 'Finish run' : 'Next step'}</Button></div>}
  </section>;
}

type State = { id: string; label: string; x: number; y: number; kind?: 'waiting' | 'final' | 'error'; visits?: number; time?: number; note?: string };
const states: State[] = [
  { id: 'plan', label: 'Planning', x: 28, y: 64, visits: 4, time: 6, note: 'Breaks the request into steps and decides what to do next.' },
  { id: 'memory', label: 'Recalling memory', x: 28, y: 168, visits: 1, time: 3 },
  { id: 'delegate', label: 'Delegating', x: 28, y: 272, visits: 1, time: 38 },
  { id: 'tool', label: 'Calling tool', x: 220, y: 64, visits: 3, time: 12, note: 'Runs a tool and retries on a timeout.' },
  { id: 'wait', label: 'Waiting for you', x: 220, y: 168, kind: 'waiting', visits: 1, time: 41, note: 'The run needs approval before calling the next tool.' },
  { id: 'results', label: 'Reading results', x: 412, y: 64, visits: 3, time: 7 },
  { id: 'tests', label: 'Running tests', x: 412, y: 168, visits: 1, time: 13 },
  { id: 'fix', label: 'Fixing error', x: 412, y: 272, kind: 'error' },
  { id: 'answer', label: 'Writing answer', x: 604, y: 64 },
  { id: 'done', label: 'Done', x: 604, y: 168, kind: 'final' },
];
type Edge = [from: string, to: string, label: string, count: number, path: string, x: number, y: number, note?: string];
const edges: Edge[] = [
  ['plan', 'memory', 'recall', 1, 'M80 120V168', 80, 144],
  ['memory', 'plan', 'found notes', 1, 'M122 168V120', 122, 144],
  ['plan', 'tool', 'needs data', 1, 'M172 92H220', 196, 92],
  ['tool', 'tool', 'timeout, retry', 1, 'M316 64V48Q316 40 308 40H276Q268 40 268 48V64', 292, 40, 'The tool timed out; the run retried the same call.'],
  ['tool', 'results', 'tool result', 2, 'M364 92H412', 388, 92],
  ['results', 'plan', 'not enough', 2, 'M480 64V22H96V64', 388, 22],
  ['plan', 'wait', 'needs approval', 1, 'M158 120V144H250V168', 196, 144],
  ['wait', 'tool', 'approved', 0, 'M306 168V120', 306, 144],
  ['wait', 'plan', 'rejected', 0, 'M220 207H190V114H172', 190, 184],
  ['plan', 'delegate', 'assign work', 1, 'M43 120V130H14V300H28', 14, 252],
  ['delegate', 'results', 'report back', 1, 'M172 300H377V115H412', 354, 300],
  ['results', 'tests', 'verify', 1, 'M484 120V168', 484, 144],
  ['tests', 'fix', 'tests fail', 0, 'M458 224V272', 458, 248],
  ['fix', 'tests', 'retry tests', 0, 'M510 272V224', 510, 248],
  ['results', 'answer', 'ready', 0, 'M556 92H604', 580, 92],
  ['answer', 'done', 'answered', 0, 'M676 120V168', 676, 144],
];
const stateLabel = (id: string) => states.find(s => s.id === id)?.label ?? id;

function StateMachine({ miniature }: PreviewProps) {
  const marker = useId();
  const detailsId = useId();
  const details = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const keyboard = useRef(false);
  const [current, setCurrent] = useState('wait');
  const [selected, select] = useState<State | Edge>();
  const [highlight, setHighlight] = useState<string>();
  const decision = current === 'tool' ? 'approved' : current === 'plan' ? 'rejected' : undefined;
  const state = Array.isArray(selected) ? undefined : selected;
  const edge = Array.isArray(selected) ? selected : undefined;
  const waiting = state?.id === current && state.kind === 'waiting';
  const count = (e: Edge) => e[2] === decision ? 1 : e[3];
  useEffect(() => {
    if (selected && keyboard.current) (details.current?.querySelector<HTMLButtonElement>('[data-flow-approve]') ?? details.current)?.focus();
  }, [selected]);

  function close(restore = true) {
    select(undefined);
    if (restore) trigger.current?.focus({ preventScroll: true });
  }
  function open(event: MouseEvent<HTMLButtonElement>, item: State | Edge) {
    if (selected === item) { close(false); return; }
    trigger.current = event.currentTarget;
    keyboard.current = event.detail === 0;
    select(item);
  }
  return <section className="cl-flow cl-machine" aria-label="Agent State Machine" onKeyDown={event => { if (event.key === 'Escape' && selected) { event.preventDefault(); close(); } }}>
    <Card className="cl-flow-panel cl-machine-card">
      <header className="cl-flow-head"><GitFork size={17} aria-hidden="true" /><strong>Atlas</strong><span className="cl-flow-muted">Claude Opus 5.5</span><span className="cl-machine-count cl-flow-muted">{edges.reduce((sum, e) => sum + count(e), 0)} transitions</span><Badge role="status" dot size="sm" variant={current === 'wait' ? 'warning' : 'primary'}>{current === 'wait' ? 'Waiting' : 'Running'} · {stateLabel(current)}</Badge></header>
      <section className="cl-machine-scroll" aria-label="State diagram" tabIndex={0}>
        <div className="cl-machine-canvas" data-highlight={highlight !== undefined}>
          <svg viewBox="0 0 768 344" className="cl-machine-wires" aria-hidden="true">
            <defs><marker id={marker} viewBox="0 0 8 8" markerWidth="6" markerHeight="6" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="context-stroke" /></marker></defs>
            <path d="M8 92H28" className="cl-machine-wire" markerEnd={`url(#${marker})`} />
            {edges.map(e => <g key={e[2]} data-related={!highlight || e[0] === highlight || e[1] === highlight}><path d={e[4]} className="cl-machine-wire" data-used={count(e) > 0} markerEnd={`url(#${marker})`} />{decision === e[2] && !miniature && <path d={e[4]} pathLength="100" className="cl-machine-pulse" />}</g>)}
          </svg>
          {states.map(s => <Button key={s.id} type="button" ping={false} variant="outline" className="cl-machine-node" style={{ left: s.x, top: s.y }} data-kind={s.kind} data-current={s.id === current} aria-current={s.id === current || undefined} aria-expanded={s === state} aria-controls={s === state ? detailsId : undefined} aria-label={`${s.label}${s.id === current ? ' – current state' : ''}, ${s.visits ? `entered ${s.visits} ${s.visits === 1 ? 'time' : 'times'}, ${s.time}s` : 'not reached yet'}`} onPointerEnter={() => setHighlight(s.id)} onPointerLeave={() => setHighlight(undefined)} onClick={event => open(event, s)}>
            <strong><span aria-hidden="true">{s.kind === 'waiting' ? '◇' : s.kind === 'final' ? '◎' : s.kind === 'error' ? '⊗' : '●'}</span> {s.label}</strong><small>{s.visits ? `${s.time}s · ${s.visits}×` : 'Not reached'}</small>
          </Button>)}
          {edges.map(e => <Button key={e[2]} type="button" variant="outline" ping={false} size="xs" className="cl-machine-edge" style={{ left: e[5], top: e[6] }} aria-expanded={e === edge} aria-controls={e === edge ? detailsId : undefined} aria-label={`${e[2]}: ${stateLabel(e[0])} to ${stateLabel(e[1])}, ${count(e)} ${count(e) === 1 ? 'time' : 'times'}`} onClick={event => open(event, e)}>{count(e)}×</Button>)}
        </div>
      </section>
      {selected && <Card key={state?.id ?? edge?.[2]} ref={node => { details.current = node; enterInspector(node); }} id={detailsId} tabIndex={-1} role="group" aria-label={state ? 'State details' : 'Transition details'} className="cl-flow-inspector" variant="raised">
        <Button type="button" variant="ghost" size="icon-sm" className="cl-flow-close" aria-label="Close details" onClick={() => close()}><X /></Button>
        <CardLabel>{state ? 'State' : 'Transition'}</CardLabel>
        <CardTitle asChild><h3>{state?.label ?? edge?.[2]}</h3></CardTitle>
        {state && <><p>{state.note}</p><dl><dt>Time here</dt><dd>{state.time ?? 0}s</dd><dt>Entered</dt><dd>{state.visits ?? 0}×</dd></dl><ul>{edges.filter(e => e[0] === state.id).map(e => <li key={e[2]}>{e[2]} → {stateLabel(e[1])} · {count(e)}×</li>)}</ul></>}
        {edge && <><p>{stateLabel(edge[0])} → {stateLabel(edge[1])} · {count(edge)}×</p>{edge[7] && <p>{edge[7]}</p>}</>}
        {waiting && <div className="cl-flow-actions"><Button type="button" size="sm" data-flow-approve onClick={() => { setCurrent('tool'); close(); }}>Approve</Button><Button type="button" size="sm" variant="outline" onClick={() => { setCurrent('plan'); close(); }}>Reject</Button></div>}
      </Card>}
    </Card>
    {!miniature && <div className="cl-flow-actions"><Button type="button" variant="outline" size="sm" onClick={() => { setCurrent('wait'); close(false); }}>Reset run</Button></div>}
  </section>;
}

const files = [
  { id: 'budget', name: 'budget-q4.xlsx', meta: '48 KB', kind: 'Spreadsheet' },
  { id: 'brief', name: 'kickoff-brief.docx', meta: '6 pages', kind: 'Document' },
  { id: 'contract', name: 'vendor-contract.pdf', meta: '12 pages', kind: 'PDF' },
];
const tools = [
  { id: 'gmail', name: 'Gmail', scope: 'Read & send · ryan@lumen.co', last: 'Sent the weekly digest', when: '2h ago', icon: Mail },
  { id: 'calendar', name: 'Google Calendar', scope: 'Read & book · Work', last: 'Moved the design review', when: 'Yesterday', icon: CalendarDays },
  { id: 'drive', name: 'Google Drive', scope: 'Read & share · Finance', last: 'Found the Q3 report', when: 'Mon', icon: Triangle },
];
const activity = [
  { at: 'user', text: 'Reading Ryan’s request' },
  { at: 'files', text: 'Reading budget-q4.xlsx' },
  { at: 'calendar', text: 'Checking Marc’s calendar next week' },
  { at: 'gmail', text: 'Sending Marc the Q4 budget' },
];

function Workbench({ miniature }: PreviewProps) {
  const id = useId();
  const root = useRef<HTMLElement>(null);
  const anchor = useRef<HTMLButtonElement>(null);
  const [frame, setFrame] = useState(0);
  const [selected, select] = useState<string>();
  const active = activity[frame];
  const history = activity.slice(0, frame + 1).reverse();
  useEffect(() => {
    if (!selected) return;
    function outside(event: PointerEvent) {
      const el = event.target;
      if (!(el instanceof Element) || !root.current?.contains(el) || !el.closest('[data-flow-trigger], .cl-flow-inspector')) select(undefined);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [selected]);
  function close() { select(undefined); anchor.current?.focus({ preventScroll: true }); }
  function inspect(key: string, label: string) {
    return {
      'data-flow-trigger': true,
      'aria-label': `${label} – details`,
      'aria-expanded': selected === key,
      'aria-controls': selected === key ? id : undefined,
      onClick: (event: MouseEvent<HTMLButtonElement>) => { anchor.current = event.currentTarget; select(selected === key ? undefined : key); },
    };
  }
  function panel(name: string, content: ReactNode) {
    return <Card id={id} ref={enterInspector} className="cl-flow-inspector cl-work-inspector" role="group" aria-label="Workbench details" variant="raised">
      <Button type="button" variant="ghost" size="icon-sm" className="cl-flow-close" aria-label="Close details" onClick={close}><X /></Button>
      <CardTitle asChild><h3>{name}</h3></CardTitle>{content}
    </Card>;
  }
  function status(key: string) { return active?.at === key ? 'Calling' : history.some(item => item.at === key) ? 'Used' : 'Ready'; }
  return <section ref={root} className="cl-flow cl-workbench" aria-label="Agent Workbench" onKeyDown={event => { if (event.key === 'Escape' && selected) { event.preventDefault(); close(); } }}>
    <div className="cl-work-top">
      <Card className="cl-flow-panel cl-work-request">
        <div className="cl-work-title"><Avatar size="sm" aria-hidden="true"><AvatarFallback>RB</AvatarFallback></Avatar><strong>Ryan Brooks</strong></div>
        <p>Find 30 minutes with Marc next week and send him the Q4 budget before we meet.</p>
      </Card>
      <span className="cl-work-link" data-live={!miniature && active?.at === 'user'} aria-hidden="true" />
      <Card className="cl-flow-panel cl-work-agent">
        <div className="cl-work-agent-head"><Button type="button" variant="ghost" ping={false} className="cl-work-agent-trigger" {...inspect('agent', 'Assistant')}><Zap aria-hidden="true" /><span><strong>Assistant</strong><small>Works in your Google account</small></span></Button><Badge role="status" size="sm" dot={active && !miniature ? 'pulse' : false} variant={active ? 'primary' : 'success'}>{active ? 'Working' : 'Done'}</Badge></div>
        <ul className="cl-work-history" aria-label="Recent steps" aria-live="polite">{history.slice(0, 3).map(item => <li key={item.text} data-current={item === active}><span aria-hidden="true">{item === active ? <CircleDashed className={miniature ? '' : 'cl-flow-spin'} /> : <Check />}</span>{item.text}</li>)}</ul>
        {selected === 'agent' && panel('Assistant', <><p>Account · ryan@lumen.co</p><CardLabel>Steps</CardLabel><ul>{history.map(item => <li key={item.text}>{item.text}</li>)}</ul></>)}
      </Card>
      <span className="cl-work-link" data-live={!miniature && active?.at === 'files'} aria-hidden="true" />
      <Card className="cl-flow-panel cl-work-files"><div className="cl-work-title"><FolderOpen size={18} aria-hidden="true" /><div><strong>Uploaded files</strong><small>{files.length} files</small></div></div>
        <ul>{files.map(file => <li key={file.id}><Button type="button" variant="ghost" ping={false} className="cl-work-file" data-reading={active?.at === 'files' && file.id === 'budget'} {...inspect(file.id, file.name)}><FileText aria-hidden="true" /><span>{file.name}</span><small>{file.meta}</small></Button>{selected === file.id && panel(file.name, <p>{file.kind} · {file.meta}</p>)}</li>)}</ul>
      </Card>
    </div>
    <svg className="cl-work-branches" viewBox="0 0 600 52" preserveAspectRatio="none" aria-hidden="true">
      {tools.map((tool, i) => { const x = 100 + i * 200; const path = x === 300 ? 'M300 0V52' : `M300 0V14Q300 24 ${300 + Math.sign(x - 300) * 10} 24H${x - Math.sign(x - 300) * 10}Q${x} 24 ${x} 34V52`; return <g key={tool.id}><path d={path} />{!miniature && active?.at === tool.id && <path d={path} pathLength="100" className="cl-work-light" />}</g>; })}
    </svg>
    <div className="cl-work-tools">
      {tools.map(tool => { const value = status(tool.id); const calls = history.filter(item => item.at === tool.id); return <Card key={tool.id} className="cl-flow-panel cl-work-tool"><Button type="button" variant="ghost" ping={false} className="cl-work-tool-trigger" {...inspect(tool.id, tool.name)}>
        <span className="cl-work-tool-head"><tool.icon size={18} aria-hidden="true" /><span><strong>{tool.name}</strong><small>{tool.scope}</small></span><Badge variant={value === 'Calling' ? 'primary' : value === 'Used' ? 'success' : 'neutral'} size="sm">{value}</Badge></span>
        <span className="cl-work-last"><span>{calls[0]?.text ?? tool.last}</span>{!calls.length && <small>{tool.when}</small>}</span>
      </Button>{selected === tool.id && panel(tool.name, <><p>{tool.scope}</p><CardLabel>This request</CardLabel>{calls.length ? <ul>{calls.map(item => <li key={item.text}>{item.text}</li>)}</ul> : <p>Not called yet</p>}</>)}</Card>; })}
    </div>
    {!miniature && <div className="cl-flow-actions"><Button type="button" variant="outline" size="sm" disabled={!active} onClick={() => setFrame(value => value + 1)}>Next activity</Button><Button type="button" variant="ghost" size="sm" onClick={() => { setFrame(0); select(undefined); }}>Reset run</Button></div>}
  </section>;
}

export default { 'agent-steering': Steering, 'agent-state-machine': StateMachine, 'agent-workbench': Workbench };
