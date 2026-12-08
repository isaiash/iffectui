import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Badge } from '@cuelark/ui/badge';
import { Button } from '@cuelark/ui/button';
import { Card } from '@cuelark/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@cuelark/ui/collapsible';
import { gsap, motionScale } from '@cuelark/motion';
import { LayoutGrid, List, Search, Sparkles, Wrench } from 'lucide-react';
import type { AgentTask, AgentInboxView } from '../../../agent-management/agent-inbox';
import type { Variant } from '../../catalog';
import { inboxTasks } from './fixtures';

const lanes = { 'Needs you': ['waiting', 'failed'], Running: ['running'], Done: ['done'] };
const state = { waiting: 'Waiting for you', failed: 'Failed', running: 'Running', done: 'Done in' };
const tone = { waiting: 'warning', failed: 'destructive', running: 'signal', done: 'success' } as const;
const actions = { approve: 'Approved by you – running on production', reject: 'Rejected by you', retry: 'Retrying with a slower pace' };
function elapsed(s: number) {
  const seconds = Math.max(0, Math.floor(s));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
}

export function InboxPreview({ variant, miniature }: { variant: Variant; miniature?: boolean }) {
  const [tasks, setTasks] = useState(inboxTasks);
  const [open, setOpen] = useState<string | null>('migration');
  const [view, setView] = useState<AgentInboxView>('board');
  const [now, setNow] = useState(Date.now);
  const [message, setMessage] = useState('');
  const cards = useRef(new Map<string, HTMLDivElement>());
  const positions = useRef<Map<string, DOMRect> | null>(null);
  const focus = useRef<string | null>(null);
  useEffect(() => {
    if (miniature) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [miniature]);
  useLayoutEffect(() => {
    if (focus.current) cards.current.get(focus.current)?.querySelector('button')?.focus({ preventScroll: true });
    focus.current = null;
    const before = positions.current;
    positions.current = null;
    if (!before) return;
    const animation = gsap.context(() => {
      for (const [id, node] of cards.current) {
        const old = before.get(id);
        const next = node.getBoundingClientRect();
        if (old && motionScale(node) && (old.x !== next.x || old.y !== next.y)) {
          gsap.fromTo(node, { x: old.x - next.x, y: old.y - next.y }, { x: 0, y: 0, duration: .32, ease: 'cue', clearProps: 'transform' });
        }
      }
    });
    return () => animation.revert();
  }, [tasks]);

  function decide(task: AgentTask, action: keyof typeof actions) {
    const time = Date.now();
    const moving = action !== 'reject';
    if (moving) positions.current = new Map([...cards.current].map(([id, node]) => [id, node.getBoundingClientRect()]));
    focus.current = task.id;
    setNow(time);
    setMessage('');
    setTasks(previous => previous.map(current => current.id !== task.id ? current : {
      ...current, status: moving ? 'running' : 'failed',
      startedAt: moving ? time - (action === 'approve' ? 360_000 : 0) : undefined,
      steps: [...(current.steps ?? []), { label: actions[action], time: 'now' }],
    }));
  }
  const needs = tasks.filter(task => lanes['Needs you'].some(status => task.status === status)).length;
  const running = tasks.filter(task => task.status === 'running').length;
  return <section className="cl-agent cl-inbox" data-variant={variant}>
    <header className="cl-agent-header">
      <h2>Agent inbox</h2>
      <div className="cl-inbox-views" role="radiogroup" aria-label="Inbox view" onKeyDown={event => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 'board' : event.key === 'End' ? 'list' : view === 'board' ? 'list' : 'board';
        event.currentTarget.querySelectorAll('button')[next === 'board' ? 0 : 1]?.focus();
        setView(next);
      }}>
        {(['board', 'list'] as const).map(item => {
          const Icon = item === 'board' ? LayoutGrid : List;
          return <Button key={item} size="xs" variant={view === item ? 'secondary' : 'ghost'} role="radio" aria-checked={view === item} tabIndex={view === item ? 0 : -1} onClick={() => setView(item)}><Icon aria-hidden="true" />{item === 'board' ? 'Board' : 'List'}</Button>;
        })}
      </div>
    </header>
    <div className="cl-inbox-lanes" data-view={view}>{Object.entries(lanes).map(([lane, statuses]) => {
      const entries = tasks.filter(task => statuses.includes(task.status));
      return <section aria-label={lane} key={lane} className="cl-inbox-lane">
        <h3 className="cue-label">{lane} <Badge size="sm" mono>{entries.length}</Badge></h3>
        <ul className="cl-agent-list">{entries.map(task => {
          const expanded = open === task.id;
          const duration = task.startedAt == null ? task.elapsed : (now - Number(task.startedAt)) / 1000;
          const status = state[task.status];
          return <li key={task.id}>
            <Collapsible open={expanded} onOpenChange={next => setOpen(next ? task.id : null)}>
              <Card variant={variant === 'classic' ? 'raised' : 'outline'} ref={node => { if (node) cards.current.set(task.id, node); else cards.current.delete(task.id); }} className="min-w-0 gap-0 py-0" onKeyDown={event => {
                if (event.key !== 'Escape' || !expanded) return;
                event.stopPropagation();
                setOpen(null);
                cards.current.get(task.id)?.querySelector('button')?.focus();
              }}>
                <CollapsibleTrigger className="cl-inbox-summary">
                  <strong><Sparkles size={15} aria-hidden="true" />{task.title}</strong>
                  <span>{task.description}</span>
                  <span className="cl-inbox-meta">
                    <Badge size="sm" variant={tone[task.status]} dot>{status}{duration == null ? '' : `${task.status === 'done' ? ' ' : ' · '}${elapsed(duration)}`}</Badge>
                    <span aria-label={`${task.sources} sources`}><Search size={12} aria-hidden="true" /> {task.sources}</span>
                    <span aria-label={`${task.tools} tools`}><Wrench size={12} aria-hidden="true" /> {task.tools}</span>
                  </span>
                </CollapsibleTrigger>
                <CollapsibleContent className="cl-agent-fold" inert={!expanded}>
                  <div className="cl-inbox-details"><span className="cue-label">{task.agent}</span>
                    <ol>{task.steps?.slice(-4).map(({ label, time }, index) => <li key={index}><span>{label}</span><small>{time}</small></li>)}</ol>
                    <div className="cl-agent-actions">
                      {task.status === 'waiting' && <><Button size="sm" variant="outline" onClick={() => decide(task, 'reject')}>Reject</Button><Button size="sm" onClick={() => decide(task, 'approve')}>Approve</Button></>}
                      {task.status === 'failed' && <Button size="sm" onClick={() => decide(task, 'retry')}>Retry</Button>}
                      {(task.status === 'running' || task.status === 'done') && <Button size="sm" variant="outline" onClick={() => setMessage(`Opened ${task.title} (demo only).`)}>Open</Button>}
                    </div>
                  </div>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          </li>;
        })}</ul>
      </section>;
    })}</div>
    <span className="sr-only" role="status">{needs} {needs === 1 ? 'needs' : 'need'} you, {running} running</span>
    <div className="cl-inbox-event" role="status" aria-label="Demo action">{message}</div>
  </section>;
}
