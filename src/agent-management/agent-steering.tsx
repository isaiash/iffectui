import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import './agent-steering.css';

export type SteerNote = { id: string; text: string; picked?: 'next' | 'interrupt' };
export type SteerStep = { id: string; title: string; status?: 'done' | 'active' | 'pending'; duration?: number; startedAt?: number | Date; notes?: SteerNote[] };
export type AgentSteeringProps = {
  title: string; agent?: string; steps: SteerStep[]; queue?: SteerNote[];
  status?: 'running' | 'paused' | 'done'; startedAt?: number | Date;
  onQueue?: (text: string) => void; onInterrupt?: (text: string, queuedId?: string) => void;
  onRemove?: (id: string) => void; onPause?: () => void; onResume?: () => void;
  draft?: string; onDraftChange?: (text: string) => void; placeholder?: string; className?: string;
};

function elapsed(start: number | Date, now: number) { return Math.max(0, now - Number(start)); }
function clock(ms: number) {
  const sec = Math.floor(ms / 1000);
  return sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s`;
}

export function AgentSteering({ title, agent, steps, queue = [], status = 'running', startedAt, onQueue, onInterrupt, onRemove, onPause, onResume, draft, onDraftChange, placeholder = 'Steer the agent…', className = '' }: AgentSteeringProps) {
  const titleId = useId();
  const [localDraft, setDraft] = useState('');
  const [now, setNow] = useState(Date.now);
  const active = steps.findIndex(step => step.status === 'active');
  const live = status === 'running' && (startedAt != null || steps[active]?.startedAt != null);
  const root = useRef<HTMLElement>(null);
  const queuedRects = useRef(new Map<string, DOMRect>());
  useEffect(() => {
    if (!live) return;
    const tick = () => setNow(Date.now());
    tick();
    const interval = window.setInterval(tick, 100);
    return () => window.clearInterval(interval);
  }, [live]);
  useLayoutEffect(() => {
    if (!root.current) return;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const node of root.current.querySelectorAll<HTMLElement>('[data-steer-picked]')) {
        const before = queuedRects.current.get(node.dataset.steerPicked!);
        if (!before) continue;
        const after = node.getBoundingClientRect();
        node.animate([{ transform: `translate(${before.left - after.left}px, ${before.top - after.top}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.75,.25,1)' });
      }
    }
    queuedRects.current = new Map(Array.from(root.current.querySelectorAll<HTMLElement>('[data-steer-queued]'), node => [node.dataset.steerQueued!, node.getBoundingClientRect()]));
  });
  const text = draft ?? localDraft;
  function edit(value: string) { if (draft === undefined) setDraft(value); onDraftChange?.(value); }
  function send(interrupt = false) {
    const callback = interrupt ? onInterrupt : onQueue;
    if (!text.trim() || !callback) return;
    callback(text.trim());
    edit('');
  }
  const pause = status === 'paused';
  const toggle = pause ? onResume : onPause;
  const picked = steps.flatMap(step => step.notes ?? []);
  return <section ref={root} className={`ifs-steering ${className}`} aria-labelledby={titleId}>
    <header className="ifs-head">
      <div><h2 id={titleId}>{title}</h2><div className="ifs-muted">{[agent, active >= 0 ? `Step ${active + 1} of ${steps.length}` : null].filter(Boolean).join(' · ')}</div></div>
      <div className="ifs-run"><span className="ifs-status" data-status={status}>{pause ? 'Paused' : status === 'done' ? 'Done' : 'Running'}{startedAt != null && ` · ${clock(elapsed(startedAt, now))}`}</span>
        {status !== 'done' && toggle && <button type="button" aria-label={pause ? 'Resume the run' : 'Pause the run'} onClick={toggle}>{pause ? '▶' : 'Ⅱ'}</button>}
      </div>
    </header>
    <ol aria-label="Plan" className="ifs-plan">{steps.map(step => <li key={step.id} data-status={step.status ?? 'pending'} aria-current={step.status === 'active' ? 'step' : undefined}>
      <span className="ifs-dot" aria-hidden="true">{step.status === 'done' && '✓'}</span><div className="ifs-step"><div className="ifs-step-row"><span>{step.title}</span>{(step.duration != null || step.startedAt != null) && <span className="ifs-muted">{((step.duration ?? elapsed(step.startedAt!, now)) / 1000).toFixed(1)}s</span>}</div>
        {step.notes?.map(note => <div key={note.id} data-steer-picked={note.id} className="ifs-note"><span aria-hidden="true">↪</span> <span>{note.text}</span><strong>{note.picked === 'interrupt' ? 'Interrupted' : 'Picked up'}</strong></div>)}
      </div></li>)}</ol>
    {queue.length > 0 && <ul className="ifs-queue" aria-label="Queued notes">{queue.map(note => <li key={note.id} className="ifs-note" data-steer-queued={note.id}><span>{note.text}</span>{onInterrupt && status !== 'done' && <button type="button" onClick={() => onInterrupt(note.text, note.id)}>Now</button>}{onRemove && <button type="button" aria-label={`Remove “${note.text}”`} onClick={() => onRemove(note.id)}>×</button>}</li>)}</ul>}
    {status !== 'done' && (onQueue || onInterrupt) && <form className="ifs-compose" onSubmit={event => { event.preventDefault(); send(!onQueue); }}>
      <div className="ifs-input"><textarea rows={2} aria-label="Steer the agent" placeholder={placeholder} value={text} onChange={event => edit(event.target.value)} onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Escape') { event.preventDefault(); edit(''); }
        if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(event.metaKey || event.ctrlKey); }
      }} /><button type="submit" aria-label={onQueue ? 'Queue note' : 'Interrupt now'} disabled={!text.trim()}>↑</button></div>
      <div className="ifs-muted">{onQueue && <><kbd>↵</kbd> next step </>}{onInterrupt && <><kbd>⌘/Ctrl</kbd> <kbd>↵</kbd> interrupt now</>}</div>
    </form>}
    <span className="ifs-sr" role="status">{picked.length > 0 ? `${picked.length} ${picked.length === 1 ? 'note' : 'notes'} applied` : ''}</span>
  </section>;
}
