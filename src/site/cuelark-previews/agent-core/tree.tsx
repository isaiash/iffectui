import { useRef, useState } from 'react';
import { Badge } from '@cuelark/ui/badge';
import { Button } from '@cuelark/ui/button';
import { Card } from '@cuelark/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@cuelark/ui/collapsible';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from '@cuelark/ui/dialog';
import { Bot, ChevronRight } from 'lucide-react';
import type { AgentStatus, TreeAgent } from '../../../agent-management/agent-tree';
import { agentRoot } from './fixtures';

const statusLabel = { queued: 'Queued', running: 'Running', waiting: 'Needs you', done: 'Done', failed: 'Failed', stopped: 'Stopped' };
const tone = { queued: 'neutral', running: 'primary', waiting: 'warning', done: 'success', failed: 'destructive', stopped: 'neutral' } as const;
const cost = (value: number) => `$${value.toFixed(2)}`;
function rollup(agent: TreeAgent, totals: Map<string, number>, list: TreeAgent[]): number {
  list.push(agent);
  const total = (agent.cost ?? 0) + (agent.children ?? []).reduce((sum, child) => sum + rollup(child, totals, list), 0);
  totals.set(agent.id, total);
  return total;
}

function Resolve({ agent, status, onResolve }: { agent: TreeAgent; status: 'waiting' | 'failed'; onResolve: (status: AgentStatus) => void }) {
  const [open, setOpen] = useState(false);
  const first = useRef<HTMLButtonElement>(null);
  const label = statusLabel[status];
  function resolve(next: AgentStatus) {
    setOpen(false);
    onResolve(next);
  }
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button size="xs" variant="secondary">{label}</Button></DialogTrigger>
    <DialogContent size="sm" showClose={false} className="cl-agent-dialog" onOpenAutoFocus={event => { event.preventDefault(); first.current?.focus(); }}>
      <DialogTitle>{agent.name}: {label}</DialogTitle>
      <DialogDescription>{status === 'waiting' ? agent.ask : agent.error}</DialogDescription>
      <DialogFooter>
        <Button variant="outline" onClick={() => resolve('stopped')}>{status === 'waiting' ? 'Reject' : 'Dismiss'}</Button>
        <Button ref={first} onClick={() => resolve('running')}>{status === 'waiting' ? 'Approve' : 'Retry'}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

export function TreePreview() {
  const [folded, setFolded] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<Record<string, AgentStatus>>({});
  const totals = new Map<string, number>();
  const agents: TreeAgent[] = [];
  const total = rollup(agentRoot, totals, agents);
  const count = (status: AgentStatus) => agents.filter(agent => (statuses[agent.id] ?? agent.status) === status).length;

  function node(agent: TreeAgent) {
    const children = agent.children ?? [];
    const open = !folded.includes(agent.id);
    const status = statuses[agent.id] ?? agent.status;
    const seconds = agent.started == null ? null : Math.floor(((agent.ended ?? 44_000) - agent.started) / 1000);
    return <Collapsible key={agent.id} role="treeitem" aria-label={`${agent.name}, ${statusLabel[status]}`} aria-expanded={children.length ? open : undefined} open={open} onOpenChange={next => setFolded(previous => next ? previous.filter(id => id !== agent.id) : [...previous, agent.id])}>
      <Card className="cl-tree-node">
        <div className="cl-tree-identity"><Bot size={18} aria-hidden="true" /><div><strong>{agent.name}</strong><small>{agent.model}</small></div>
          {status === 'waiting' || status === 'failed' ? <Resolve agent={agent} status={status} onResolve={next => setStatuses(previous => ({ ...previous, [agent.id]: next }))} /> : <Badge dot size="sm" variant={tone[status]}>{statusLabel[status]}</Badge>}
        </div>
        <p>{agent.tools?.length ? <span aria-hidden="true" className="cl-tree-tools">{agent.tools.join(' · ')} </span> : null}{agent.task}</p>
        <div className="cl-tree-foot"><span className="font-mono">{cost(totals.get(agent.id) ?? 0)}{seconds != null && <small> · {seconds}s</small>}</span>
          {!!children.length && <CollapsibleTrigger asChild><Button size="xs" variant="ghost" aria-label={`${open ? 'Hide' : 'Show'} ${children.length} sub-agents of ${agent.name}`}>{children.length}<ChevronRight className={open ? 'rotate-90' : ''} aria-hidden="true" /></Button></CollapsibleTrigger>}
        </div>
      </Card>
      {!!children.length && <CollapsibleContent className="cl-agent-fold" inert={!open}><div role="group" className="cl-tree-group">{children.map(node)}</div></CollapsibleContent>}
    </Collapsible>;
  }

  return <section className="cl-agent cl-tree">
    <header className="cl-agent-header"><h2>Agents</h2><div className="cl-agent-actions" aria-live="polite">
      <Badge size="sm">{agents.length} agents</Badge>{count('running') > 0 && <Badge size="sm" variant="primary" dot>{count('running')} running</Badge>}
      {count('waiting') > 0 && <Badge size="sm" variant="warning">{count('waiting')} needs you</Badge>}
      {count('failed') > 0 && <Badge size="sm" variant="destructive">{count('failed')} failed</Badge>}
      <strong className="font-mono">{cost(total)}</strong>
    </div></header>
    <div role="tree" aria-label="Agents" className="cl-tree-body">{node(agentRoot)}</div>
  </section>;
}
