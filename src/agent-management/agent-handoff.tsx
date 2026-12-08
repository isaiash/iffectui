import { useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import './agent-handoff.css';

export type HandoffAgent = { id: string; name: string; model?: string; avatar?: ReactNode; description?: string; cost?: number };
export type HandoffItem = { id: string; label: string; kind?: 'file' | 'source' | 'fact' | 'decision' | 'note'; lost?: boolean; why?: string };
export type Handoff = { id: string; from: string; to: string; task: string; items: HandoffItem[] };
export type HandoffTask = { id: string; title: string; logo?: ReactNode; status: 'todo' | 'working' | 'done' | 'warning'; agent?: string; note?: string };
export type AgentHandoffProps = { agents: HandoffAgent[]; handoffs: Handoff[]; tasks: HandoffTask[]; onAssign?: (task: HandoffTask, agent: HandoffAgent) => void; onRestore?: (handoff: Handoff, item: HandoffItem) => void; className?: string };
const marks = { file: '▤', source: '↗', fact: '◇', decision: '✓', note: '≡' };

export function AgentHandoff({ agents, handoffs, tasks, onAssign, onRestore, className = '' }: AgentHandoffProps) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [explained, setExplained] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [openTask, setOpenTask] = useState<string | null>(null);
  const pickupTrigger = useRef<HTMLButtonElement>(null);
  const targets = useRef(new Map<string, HTMLButtonElement>());
  const order = new Map(agents.map((a, i) => [a.id, i]));
  const taskFor = (handoff?: Handoff) => handoff && tasks.find(t => t.title === handoff.task);
  const pickedHandoff = handoffs.find(h => h.id === picked);
  const pickedTask = taskFor(pickedHandoff);
  const eligible = (handoff: Handoff, agent: HandoffAgent) => {
    const target = order.get(agent.id), source = order.get(handoff.from), receiver = order.get(handoff.to);
    const current = order.get(taskFor(handoff)?.agent ?? '');
    return target !== undefined && source !== undefined && receiver !== undefined && target > source && target >= receiver && (current === undefined || target >= current);
  };
  const assign = (id: string, agent: HandoffAgent) => {
    const handoff = handoffs.find(h => h.id === id);
    const task = taskFor(handoff);
    if (handoff && task && eligible(handoff, agent)) {
      // The target control disappears after assignment; send focus to the persistent agent heading.
      targets.current.get(agent.id)?.closest('section')?.querySelector<HTMLElement>('h3')?.focus();
      setPicked(null);
      onAssign?.(task, agent);
    }
  };
  const waiting = tasks.filter(t => t.status === 'todo' && !t.agent);
  const columns = agents.slice(0, -1).map((from, index) => ({ from, to: agents[index + 1], entries: handoffs.filter(h => order.get(h.from) === index && (order.get(h.to) ?? -1) > index) }));
  return <section className={`iah ${className}`} onKeyDown={e => { if (e.key === 'Escape' && picked) { setPicked(null); pickupTrigger.current?.focus(); } }}>
    <div className="iah-relay" style={{ '--count': agents.length } as CSSProperties}>
      {agents.map((agent, index) => {
        const task = tasks.find(t => t.agent === agent.id && (t.status === 'working' || t.status === 'warning'));
        const target = Boolean(onAssign && pickedTask && pickedHandoff && eligible(pickedHandoff, agent));
        const status = task?.status === 'warning' ? 'Warning' : task ? 'Working' : 'Idle';
        return <section key={agent.id} aria-label={agent.name} className="iah-agent" data-target={target} style={{ '--slot': index + 1, '--mobile-order': index * 2 } as CSSProperties}
          onDragOver={e => { if (target) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } }} onDrop={e => { if (picked && target) { e.preventDefault(); assign(picked, agent); } }}>
          <div className="iah-agent-head"><span className="iah-avatar" aria-hidden="true">{agent.avatar ?? '✦'}</span><div className="iah-identity"><h3 tabIndex={-1}>{agent.name}</h3>{agent.model && <small>{agent.model}</small>}</div>{agent.cost !== undefined && <small>${agent.cost.toFixed(2)}</small>}<span className="iah-status" data-status={status}><span aria-hidden="true">{task ? '◔' : '○'}</span><span>{status}</span></span></div>
          {agent.description && <p>{agent.description}</p>}
          {task ? <button className="iah-task" aria-expanded={openTask === task.id} onClick={() => setOpenTask(openTask === task.id ? null : task.id)}><span>{task.logo} {task.title}</span>{task.note && <small>{task.note}</small>}</button> : <div className="iah-task iah-idle">Ready for a task</div>}
          {task && openTask === task.id && <p className="iah-task-note">{task.note ?? task.title}</p>}
          {index === 0 && waiting.length > 0 && <div className="iah-next">Up next <button aria-expanded={openTask === waiting[0].id} onClick={() => setOpenTask(openTask === waiting[0].id ? null : waiting[0].id)}>{waiting[0].title}</button>{waiting.length > 1 && ` +${waiting.length - 1}`}{openTask === waiting[0].id && waiting[0].note && <p>{waiting[0].note}</p>}</div>}
          {target && <button className="iah-target" ref={el => { if (el) targets.current.set(agent.id, el); else targets.current.delete(agent.id); }} onClick={() => assign(picked!, agent)}>Assign {pickedTask!.title} to {agent.name}</button>}
        </section>;
      })}
      {columns.map(({ from, to, entries }, index) => <div className="iah-column" key={from.id} style={{ '--slot': index + 1, '--mobile-order': index * 2 + 1 } as CSSProperties}>
        <div className="iah-wire" aria-hidden="true"><svg viewBox="0 0 200 72" preserveAspectRatio="none"><path d="M1 0 V27 Q1 36 10 36 H79 Q89 36 89 46 V71 M199 0 V27 Q199 36 190 36 H121 Q111 36 111 46 V71" /></svg></div>
        <div className="iah-column-head"><span>{from.name} <span aria-hidden="true">→</span> {to.name}</span><b>{entries.length}</b></div>
        <ul className="iah-entries" aria-label={`${from.name} to ${to.name}`}>
          {[...entries].reverse().map(handoff => {
            const task = taskFor(handoff);
            const open = expanded === handoff.id;
            const canPick = Boolean(onAssign && task && agents.some(a => eligible(handoff, a)));
            const lost = handoff.items.filter(i => i.lost).length;
            const receiver = agents.find(a => a.id === handoff.to);
            return <li key={handoff.id} className="iah-entry" data-picked={picked === handoff.id} draggable={canPick} onDragStart={e => { if (!canPick) return; e.dataTransfer.setData('text/plain', handoff.id); e.dataTransfer.effectAllowed = 'move'; setPicked(handoff.id); }} onDragEnd={() => setPicked(null)}>
              <button className="iah-summary" aria-expanded={open} onClick={() => { setExpanded(open ? null : handoff.id); setExplained(null); }} onDoubleClick={canPick ? () => { setPicked(handoff.id); setExpanded(handoff.id); } : undefined}>
                <span aria-hidden="true">{task?.logo ?? '▤'}</span><span><strong>{handoff.task}</strong><small>{handoff.items.filter(i => !i.lost).map(i => i.label).join(', ') || 'No context passed'}</small><span className="iah-result" data-warning={task?.status === 'warning'}>{task?.status === 'warning' ? 'Needs review' : 'Looks good'}</span></span>
              </button>
              {open && <div className="iah-expanded">
                {receiver && receiver.id !== to.id && <small>Sent to {receiver.name}</small>}
                <ul aria-label={`${handoff.task} items`}>{handoff.items.map(item => <li key={item.id}>
                  {item.lost ? <><button className="iah-lost" aria-label={`${item.label}, lost`} aria-expanded={explained === item.id} title={item.why} onClick={() => setExplained(explained === item.id ? null : item.id)}><span aria-hidden="true">{marks[item.kind ?? 'note']}</span> <s>{item.label}</s></button>{explained === item.id && <div className="iah-why">{item.why && <p>{item.why}</p>}{onRestore && <button onClick={e => { e.currentTarget.closest('.iah-entry')?.querySelector<HTMLElement>('.iah-summary')?.focus(); setExplained(null); onRestore(handoff, item); }}>Add back</button>}</div>}</> : <span><span aria-hidden="true">{marks[item.kind ?? 'note']}</span> <span>{item.label}</span></span>}
                </li>)}</ul>
                {lost > 0 && <small>{lost} lost</small>}
                {canPick && <button className="iah-pick" ref={pickupTrigger} aria-pressed={picked === handoff.id} onClick={() => { setPicked(picked === handoff.id ? null : handoff.id); if (picked !== handoff.id) requestAnimationFrame(() => targets.current.get(agents.find(a => eligible(handoff, a))!.id)?.focus()); }}>Pick up {handoff.task}</button>}
              </div>}
            </li>;
          })}
        </ul>
      </div>)}
    </div>
    <div className="iah-sr" aria-live="polite">{pickedTask ? `Picked up ${pickedTask.title}. Choose a later agent, or press Escape to cancel.` : ''}</div>
  </section>;
}
