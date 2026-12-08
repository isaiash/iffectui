import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import './agent-inbox.css';

export type AgentTaskStatus = 'waiting' | 'failed' | 'running' | 'done';
export type AgentInboxView = 'board' | 'list';
export interface AgentTask {
  id: string;
  title: string;
  description?: string;
  agent: string;
  status: AgentTaskStatus;
  /** Unix time in milliseconds (or a Date). */
  startedAt?: number | Date;
  /** Elapsed seconds for a task without a live start time. */
  elapsed?: number;
  tools?: number;
  sources?: number;
  steps?: readonly { label: string; time?: string }[];
}
export interface AgentInboxProps {
  tasks: readonly AgentTask[];
  title?: string;
  view?: AgentInboxView;
  defaultView?: AgentInboxView;
  onViewChange?: (view: AgentInboxView) => void;
  onApprove?: (task: AgentTask) => void;
  onReject?: (task: AgentTask) => void;
  onRetry?: (task: AgentTask) => void;
  onOpen?: (task: AgentTask) => void;
  className?: string;
  variant?: 'classic' | 'clean';
  defaultExpandedId?: string;
}

const lanes = [
  { label: 'Needs you', matches: (t: AgentTask) => t.status === 'waiting' || t.status === 'failed' },
  { label: 'Running', matches: (t: AgentTask) => t.status === 'running' },
  { label: 'Done', matches: (t: AgentTask) => t.status === 'done' },
];
const statusLabel = { waiting: 'Waiting for you', failed: 'Failed', running: 'Running', done: 'Done in' };
const active = (task: AgentTask) => task.status === 'running' || task.status === 'waiting';

function formatElapsed(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}

function Glyph({ kind, size = 14 }: { kind: 'spark' | 'search' | 'tool' | 'board' | 'list'; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'spark' && <path fill="currentColor" stroke="none" d="M7 2c.5 3.1 1.6 4.2 4.7 4.7C8.6 7.2 7.5 8.3 7 11.4 6.5 8.3 5.4 7.2 2.3 6.7 5.4 6.2 6.5 5.1 7 2Zm5.5 8.1c.2 1.1.6 1.5 1.7 1.7-1.1.2-1.5.6-1.7 1.7-.2-1.1-.6-1.5-1.7-1.7 1.1-.2 1.5-.6 1.7-1.7Z" />}
    {kind === 'search' && <><circle cx="6.5" cy="6.5" r="3.7" /><path d="m9.2 9.2 3.1 3.1" /></>}
    {kind === 'tool' && <path d="M9.1 6.9 3.7 12.3a1.3 1.3 0 0 0 1.8 1.8l5.4-5.4a3.1 3.1 0 0 0 3-3.9l-2.1 2.1-1.5-1.5 2.1-2.1a3.1 3.1 0 0 0-3.3 3.6Z" />}
    {kind === 'board' && <><rect x="2.5" y="3" width="4" height="10" rx="1" /><rect x="9.5" y="3" width="4" height="7" rx="1" /></>}
    {kind === 'list' && <path d="M3 4.5h10M3 8h10m-10 3.5h10" />}
  </svg>;
}

export function AgentInbox({ tasks, title = 'Agent inbox', view, defaultView = 'board', onViewChange,
  onApprove, onReject, onRetry, onOpen, className, variant = 'clean', defaultExpandedId }: AgentInboxProps) {
  const [localView, setLocalView] = useState(defaultView);
  const [expanded, setExpanded] = useState(defaultExpandedId);
  const [overrides, setOverrides] = useState<Record<string, { task: AgentTask; status: AgentTaskStatus; startedAt?: number }>>({});
  const [now, setNow] = useState(Date.now);
  const id = useId();
  const layout = view ?? localView;
  const cardNodes = useRef(new Map<string, HTMLLIElement>());
  const rects = useRef(new Map<string, DOMRect>());
  const previousLanes = useRef(new Map<string, number>());
  const restoreFocus = useRef<string | undefined>(undefined);
  const entries = tasks.map(task => {
    const override = Object.hasOwn(overrides, task.id) ? overrides[task.id] : undefined;
    if (override?.task !== task) return task;
    return { ...task, status: override.status, startedAt: override.startedAt ?? task.startedAt };
  });
  const grouped = lanes.map(lane => entries.filter(lane.matches));
  const ticking = entries.some(task => active(task) && task.startedAt != null);

  useEffect(() => {
    if (!ticking) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [ticking]);

  useLayoutEffect(() => {
    const positions = new Map<string, DOMRect>();
    const laneById = new Map<string, number>();
    grouped.forEach((group, index) => group.forEach(task => laneById.set(task.id, index)));
    const moved = [...laneById].some(([key, index]) => previousLanes.current.has(key) && previousLanes.current.get(key) !== index);
    const motion = moved && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const [key, node] of cardNodes.current) {
      const rect = node.getBoundingClientRect();
      positions.set(key, rect);
      const old = rects.current.get(key);
      if (motion && old && (old.x !== rect.x || old.y !== rect.y)) {
        node.animate([{ transform: `translate(${old.x - rect.x}px, ${old.y - rect.y}px)`, zIndex: '1' },
          { transform: 'translate(0, 0)', zIndex: '1' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
      }
    }
    previousLanes.current = laneById;
    rects.current = positions;
    if (restoreFocus.current) {
      cardNodes.current.get(restoreFocus.current)?.querySelector('button')?.focus({ preventScroll: true });
      restoreFocus.current = undefined;
    }
  });

  function decide(task: AgentTask, action: 'approve' | 'reject' | 'retry') {
    const handler = { approve: onApprove, reject: onReject, retry: onRetry }[action];
    restoreFocus.current = task.id;
    // Also focus immediately if a controlled callback does not render a new task.
    cardNodes.current.get(task.id)?.querySelector('button')?.focus({ preventScroll: true });
    if (handler) return handler(task);
    const source = tasks.find(entry => entry.id === task.id)!;
    const startedAt = action === 'retry' ? Date.now() : undefined;
    if (startedAt != null) setNow(startedAt);
    setOverrides(previous => ({ ...previous, [task.id]: { task: source, status: action === 'reject' ? 'failed' : 'running', startedAt: startedAt ?? previous[task.id]?.startedAt } }));
  }

  function choose(next: AgentInboxView) {
    if (layout === next) return;
    setLocalView(next);
    onViewChange?.(next);
  }

  return <div className={['agent-inbox', className].filter(Boolean).join(' ')} data-variant={variant}>
    <div className="ai-inner" data-view={layout}>
      <header className="ai-bar">
        <div className="ai-heading"><span>Agents</span><span aria-hidden="true">/</span><h2>{title}</h2></div>
        <div className="ai-views" role="radiogroup" aria-label="Inbox view" onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === 'Home' ? 'board' : event.key === 'End' ? 'list' : layout === 'board' ? 'list' : 'board';
          event.currentTarget.querySelectorAll('button')[next === 'board' ? 0 : 1].focus();
          choose(next);
        }}>
          {(['board', 'list'] as const).map(item => <button key={item} type="button" role="radio" aria-checked={layout === item} tabIndex={layout === item ? 0 : -1} onClick={() => choose(item)}>
            <Glyph kind={item} />{item === 'board' ? 'Board' : 'List'}
          </button>)}
        </div>
      </header>
      <div className="ai-lanes">{lanes.map(({ label }, index) => <section className="ai-lane" key={label} aria-label={label}>
        <h3 className="ai-lane-head"><Glyph kind="spark" /><span>{label}</span><b>{grouped[index].length}</b></h3>
        <ul className="ai-cards">{grouped[index].map(task => {
          const open = task.id === expanded;
          const detailsId = `${id}-${encodeURIComponent(task.id)}`;
          const elapsed = active(task) && task.startedAt != null ? (now - Number(task.startedAt)) / 1000 : task.elapsed;
          const time = elapsed == null ? '' : formatElapsed(elapsed);
          const steps = task.steps?.slice(-4);
          return <li className="ai-card" key={task.id} data-status={task.status} data-open={open}
            ref={node => { if (node) cardNodes.current.set(task.id, node); else cardNodes.current.delete(task.id); }}
            onKeyDown={event => {
              if (event.key !== 'Escape' || !open) return;
              event.stopPropagation();
              setExpanded(undefined);
              event.currentTarget.querySelector('button')?.focus();
            }}>
            <button type="button" className="ai-card-main" aria-expanded={open} aria-controls={detailsId} onClick={() => setExpanded(open ? undefined : task.id)}>
              <span className="ai-title"><Glyph kind="spark" size={16} /><span title={task.title}>{task.title}</span></span>
              {task.description && <span className="ai-description">{task.description}</span>}
              <span className="ai-foot">
                <span className="ai-status"><i aria-hidden="true" /><span>{task.status === 'failed' ? 'Failed' : time && layout === 'board' ? <><span className="ai-state-word">{statusLabel[task.status]}{task.status !== 'done' && ' · '}</span>{time}</> : `${statusLabel[task.status]}${time ? `${task.status === 'done' ? ' ' : ' · '}${time}` : ''}`}</span></span>
                {(task.sources != null || task.tools != null) && <span className="ai-meta">
                  {task.sources != null && <span aria-label={`${task.sources} sources`}><Glyph kind="search" size={12} />{task.sources}</span>}
                  {task.tools != null && <span aria-label={`${task.tools} tools`}><Glyph kind="tool" size={12} />{task.tools}</span>}
                </span>}
              </span>
            </button>
            <div className="ai-fold" id={detailsId} inert={!open} aria-hidden={!open}>
              <div className="ai-clip"><div className="ai-details">
                <div className="ai-agent">{task.agent}</div>
                {!!steps?.length && <ol className="ai-steps">{steps.map(({ label: step, time: stepTime }, stepIndex) => <li key={stepIndex}><span>{step}</span>{stepTime && <span>{stepTime}</span>}</li>)}</ol>}
                <div className="ai-actions">
                  {task.status === 'waiting' && <><button type="button" onClick={() => decide(task, 'reject')}>Reject</button><button type="button" data-primary onClick={() => decide(task, 'approve')}>Approve</button></>}
                  {task.status === 'failed' && <button type="button" data-primary onClick={() => decide(task, 'retry')}>Retry</button>}
                  {(task.status === 'running' || task.status === 'done') && onOpen && <button type="button" onClick={() => onOpen(task)}>Open</button>}
                </div>
              </div></div>
            </div>
          </li>;
        })}</ul>
      </section>)}</div>
      <span className="ai-sr" role="status">{grouped[0].length} {grouped[0].length === 1 ? 'needs' : 'need'} you, {grouped[1].length} running</span>
    </div>
  </div>;
}
