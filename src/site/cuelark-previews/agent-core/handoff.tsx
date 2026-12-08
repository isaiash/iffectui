import { useLayoutEffect, useRef, useState } from 'react';
import { Badge } from '@cuelark/ui/badge';
import { Button } from '@cuelark/ui/button';
import { Card } from '@cuelark/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@cuelark/ui/collapsible';
import { ArrowRight, FileText, GripVertical } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Handoff, HandoffAgent, HandoffItem } from '../../../agent-management/agent-handoff';
import { initialHandoffs, initialTasks, relayAgents } from './fixtures';

export function HandoffPreview() {
  const [handoffs, setHandoffs] = useState(initialHandoffs);
  const [tasks, setTasks] = useState(initialTasks);
  const [open, setOpen] = useState<string | null>(null);
  const [explained, setExplained] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [openTask, setOpenTask] = useState<string | null>(null);
  const headings = useRef(new Map<string, HTMLHeadingElement>());
  const targets = useRef(new Map<string, HTMLButtonElement>());
  const pickup = useRef<HTMLButtonElement>(null);
  const focusTarget = useRef(false);
  const order = relayAgents.map(agent => agent.id);
  const pickedEntry = handoffs.find(entry => entry.id === picked);
  const taskFor = (entry: Handoff) => tasks.find(task => task.title === entry.task);
  const working = (agent: HandoffAgent) => tasks.find(task => task.agent === agent.id && (task.status === 'working' || task.status === 'warning'));
  const waiting = tasks.filter(task => task.status === 'todo' && !task.agent);

  useLayoutEffect(() => {
    if (picked && focusTarget.current) targets.current.values().next().value?.focus();
    focusTarget.current = false;
  }, [picked]);

  function eligible(entry: Handoff, agent: HandoffAgent) {
    const task = taskFor(entry);
    const target = order.indexOf(agent.id);
    return !!task && target > order.indexOf(entry.from) && target >= order.indexOf(entry.to) && target >= order.indexOf(task.agent ?? '');
  }
  function assign(entry: Handoff, agent: HandoffAgent) {
    if (!eligible(entry, agent)) return;
    const task = taskFor(entry);
    const existing = working(agent);
    headings.current.get(agent.id)?.focus();
    setPicked(null);
    setTasks(previous => previous.map(current => current.id === task?.id ? { ...current, status: 'working', agent: agent.id, note: 'Just assigned' } : current.id === existing?.id ? { ...current, status: 'todo', agent: undefined } : current));
  }
  function restore(entry: Handoff, item: HandoffItem) {
    setHandoffs(previous => previous.map(current => current.id !== entry.id ? current : { ...current, items: current.items.map(context => context.id !== item.id ? context : { ...context, lost: false }) }));
    setExplained(null);
  }
  return <section className="cl-agent cl-handoff" onKeyDown={event => {
    if (event.key !== 'Escape' || !picked) return;
    event.stopPropagation();
    setPicked(null);
    pickup.current?.focus();
  }}>
    <header className="cl-agent-header"><h2>Handoff relay</h2><Badge size="sm" mono>{handoffs.length} handoffs</Badge></header>
    <div className="cl-relay">
      {relayAgents.map((agent, index) => {
        const task = working(agent);
        const target = pickedEntry && eligible(pickedEntry, agent);
        return <section aria-label={agent.name} key={agent.id} className="cl-relay-agent" style={{ '--slot': index + 1 } as CSSProperties} onDragOver={event => { if (target) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; } }} onDrop={event => {
          if (!target || !pickedEntry || event.dataTransfer.getData('text/plain') !== pickedEntry.id) return;
          event.preventDefault();
          assign(pickedEntry, agent);
        }}>
          <Card variant={target ? 'raised' : 'outline'} className="cl-relay-card" data-target={Boolean(target)}>
            <div className="cl-tree-identity"><span className="cl-relay-avatar" aria-hidden="true">{agent.avatar}</span><div>
              <h3 tabIndex={-1} ref={element => { if (element) headings.current.set(agent.id, element); else headings.current.delete(agent.id); }}>{agent.name}</h3><small>{agent.model}</small>
            </div><Badge size="sm" dot variant={task?.status === 'warning' ? 'warning' : task ? 'primary' : 'neutral'}>{task?.status === 'warning' ? 'Warning' : task ? 'Working' : 'Idle'}</Badge></div>
            <p>{agent.description}</p><span className="font-mono text-xs">${agent.cost?.toFixed(2)}</span>
            {task ? <Collapsible open={openTask === task.id} onOpenChange={next => setOpenTask(next ? task.id : null)}>
              <CollapsibleTrigger asChild><Button size="xs" variant="secondary" className="cl-relay-task"><span>{task.logo} {task.title}</span></Button></CollapsibleTrigger>
              <CollapsibleContent className="cl-agent-fold"><p>{task.note ?? task.title}</p></CollapsibleContent>
            </Collapsible> : <span className="cl-relay-task">Ready for a task</span>}
            {index === 0 && waiting[0] && <Collapsible open={openTask === waiting[0].id} onOpenChange={next => setOpenTask(next ? waiting[0].id : null)}>
              <span className="cue-label">Up next </span><CollapsibleTrigger asChild><Button size="xs" variant="ghost">{waiting[0].title}</Button></CollapsibleTrigger>{waiting.length > 1 && <small>+{waiting.length - 1}</small>}
              <CollapsibleContent className="cl-agent-fold"><p>{waiting[0].note}</p></CollapsibleContent>
            </Collapsible>}
            {target && pickedEntry && <Button className="cl-relay-assign" size="sm" ref={element => { if (element) targets.current.set(agent.id, element); else targets.current.delete(agent.id); }} onClick={() => assign(pickedEntry, agent)} aria-label={`Assign ${pickedEntry.task} to ${agent.name}`}>Assign to {agent.name}</Button>}
          </Card>
        </section>;
      })}
      {relayAgents.slice(0, -1).map((from, index) => {
        const to = relayAgents[index + 1];
        const entries = handoffs.filter(entry => entry.from === from.id).reverse();
        return <div key={from.id} className="cl-relay-column" style={{ '--slot': index + 1 } as CSSProperties}>
          <div className="cl-relay-wire" aria-hidden="true"><ArrowRight size={15} /></div>
          <h3 className="cue-label">{from.name} <ArrowRight size={13} aria-hidden="true" /> {to.name} <Badge size="sm">{entries.length}</Badge></h3>
          <ul className="cl-agent-list" aria-label={`${from.name} to ${to.name}`}>{entries.map(entry => {
            const expanded = open === entry.id;
            const canPick = relayAgents.some(agent => eligible(entry, agent));
            const lost = entry.items.filter(item => item.lost).length;
            return <li key={entry.id} draggable={canPick} onDragStart={event => {
              if (!canPick) return;
              event.dataTransfer.setData('text/plain', entry.id);
              event.dataTransfer.effectAllowed = 'move';
              setPicked(entry.id);
            }} onDragEnd={() => setPicked(null)}>
              <Card variant={picked === entry.id ? 'raised' : 'outline'} className="cl-relay-entry">
                <Collapsible open={expanded} onOpenChange={next => { setOpen(next ? entry.id : null); setExplained(null); if (picked && picked !== entry.id) setPicked(null); }}>
                  <CollapsibleTrigger className="cl-relay-summary" onDoubleClick={canPick ? () => { setOpen(entry.id); setPicked(entry.id); } : undefined}>
                    <GripVertical aria-hidden="true" size={14} /><span><strong>{entry.task}</strong><small>{entry.items.filter(item => !item.lost).map(item => item.label).join(', ') || 'No context passed'}</small><Badge size="sm" variant="success">Looks good</Badge></span>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="cl-agent-fold" inert={!expanded}><div className="cl-relay-details">
                    <ul aria-label={`${entry.task} items`}>{entry.items.map(item => <li key={item.id}>
                      {item.lost ? <Collapsible open={explained === item.id} onOpenChange={next => setExplained(next ? item.id : null)}>
                        <CollapsibleTrigger asChild><Button size="xs" variant="ghost" aria-label={`${item.label}, lost`}><s>{item.label}</s></Button></CollapsibleTrigger>
                        <CollapsibleContent className="cl-agent-fold" inert={explained !== item.id}><p>{item.why}</p><Button size="xs" variant="outline" onClick={event => {
                          event.currentTarget.closest('.cl-relay-entry')?.querySelector('button')?.focus();
                          restore(entry, item);
                        }}>Add back</Button></CollapsibleContent>
                      </Collapsible> : <span className="cl-relay-context"><FileText size={13} aria-hidden="true" />{item.label}</span>}
                    </li>)}</ul>
                    <div className="cl-agent-actions">{lost > 0 && <Badge size="sm" variant="warning">{lost} lost</Badge>}
                      {canPick && <Button ref={expanded ? pickup : undefined} size="xs" variant="outline" aria-pressed={picked === entry.id} onClick={() => {
                        focusTarget.current = picked !== entry.id;
                        setPicked(picked === entry.id ? null : entry.id);
                      }}>Pick up {entry.task}</Button>}
                    </div>
                  </div></CollapsibleContent>
                </Collapsible>
              </Card>
            </li>;
          })}</ul>
        </div>;
      })}
    </div>
    <div className="sr-only" aria-live="polite">{pickedEntry ? `Picked up ${pickedEntry.task}. Choose a later agent, or press Escape to cancel.` : ''}</div>
  </section>;
}
