import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import './agent-tree.css';

export type AgentStatus = 'queued' | 'running' | 'waiting' | 'done' | 'failed' | 'stopped';
export type TreeAgent = { id: string; name: string; task: string; status: AgentStatus; model?: string; avatar?: ReactNode; tools?: ReactNode[]; ask?: string; error?: string; cost?: number; started?: number; ended?: number; children?: TreeAgent[] };
type Resolution = 'approve' | 'reject' | 'retry' | 'dismiss';
export type AgentTreeProps = { root: TreeAgent; collapsed?: string[]; defaultCollapsed?: string[]; onCollapsedChange?: (ids: string[]) => void; onResolve?: (agent: TreeAgent, action: Resolution) => void; onSelect?: (agent: TreeAgent) => void; now?: number; formatCost?: (amount: number) => string; title?: string; className?: string };
const statusLabel: Record<AgentStatus, string> = { queued: 'Queued', running: 'Running', waiting: 'Needs you', done: 'Done', failed: 'Failed', stopped: 'Stopped' };
const glyph = { queued: '◌', running: '◔', waiting: '◷', done: '✓', failed: '!', stopped: '■' };

export function AgentTree({ root, collapsed, defaultCollapsed = [], onCollapsedChange, onResolve, onSelect, now, formatCost = (n) => `$${n.toFixed(2)}`, title = 'Agents', className = '' }: AgentTreeProps) {
  const [folded, setFolded] = useState(defaultCollapsed);
  const [clock, setClock] = useState(Date.now);
  const [prompt, setPrompt] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const closed = collapsed ?? folded;
  const totals = new Map<string, number>();
  const agents = new Map<string, TreeAgent>();
  let running = 0, waiting = 0, failed = 0;
  function sum(agent: TreeAgent): number {
    agents.set(agent.id, agent);
    if (agent.status === 'running') running++;
    if (agent.status === 'waiting') waiting++;
    if (agent.status === 'failed') failed++;
    const total = (agent.cost ?? 0) + (agent.children ?? []).reduce((s, a) => s + sum(a), 0);
    totals.set(agent.id, total);
    return total;
  }
  const cost = sum(root);
  const asked = prompt ? agents.get(prompt) : undefined;
  const actionable = asked?.status === 'waiting' || asked?.status === 'failed';
  useEffect(() => {
    if (now !== undefined || !running) return;
    const interval = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [now, running]);
  useEffect(() => {
    if (actionable && !dialog.current?.open) dialog.current?.showModal();
  }, [actionable, prompt]);
  const close = () => { setPrompt(null); trigger.current?.focus(); };
  function card(agent: TreeAgent) {
    const hasChildren = Boolean(agent.children?.length);
    const open = !closed.includes(agent.id);
    const age = agent.started === undefined ? undefined : Math.max(0, Math.floor(((agent.ended ?? now ?? clock) - agent.started) / 1000));
    const status = statusLabel[agent.status];
    const statusContent = <><span aria-hidden="true">{glyph[agent.status]}</span> {status}</>;
    const openPrompt = agent.status === 'waiting' || agent.status === 'failed';
    return <div className="iat-node" role="treeitem" key={agent.id} aria-label={`${agent.name}, ${status}`} aria-expanded={hasChildren ? open : undefined} data-status={agent.status}>
      <div className="iat-card">
        <div className="iat-head"><span className="iat-avatar" aria-hidden="true">{agent.avatar ?? '✦'}</span>
          <div className="iat-identity">{onSelect ? <button className="iat-select" onClick={() => onSelect(agent)}>{agent.name}</button> : <strong>{agent.name}</strong>}{agent.model && <small>{agent.model}</small>}</div>
          {openPrompt ? <button className="iat-status" data-status={agent.status} aria-expanded={prompt === agent.id} aria-haspopup="dialog" onClick={(e) => { trigger.current = e.currentTarget; setPrompt(agent.id); }}>{statusContent}</button> : <span className="iat-status" data-status={agent.status}>{statusContent}</span>}
        </div>
        <p>{agent.tools?.length ? <span className="iat-tools" aria-hidden="true">{agent.tools.map((tool, i) => <span key={i}>{tool}</span>)}</span> : null}{agent.task}</p>
        <div className="iat-foot"><span>{formatCost(totals.get(agent.id) ?? 0)}{age !== undefined && <small> · {age}s</small>}</span>
          {hasChildren && <button aria-label={`${open ? 'Hide' : 'Show'} ${agent.children!.length} sub-agents of ${agent.name}`} onClick={() => { const next = open ? [...closed, agent.id] : closed.filter(id => id !== agent.id); if (collapsed === undefined) setFolded(next); onCollapsedChange?.(next); }}>{agent.children!.length} <span aria-hidden="true">{open ? '⌄' : '›'}</span></button>}
        </div>
      </div>
      {hasChildren && open && <div role="group" className="iat-children">{agent.children!.map(card)}</div>}
    </div>;
  }
  return <section className={`iat ${className}`}>
    <header><strong><span aria-hidden="true">✦</span> {title}</strong><div aria-live="polite"><span>{agents.size} {agents.size === 1 ? 'agent' : 'agents'}</span>{running > 0 && <span className="iat-live">{running} running</span>}{waiting > 0 && <span>{waiting} needs you</span>}{failed > 0 && <span>{failed} failed</span>}<b>{formatCost(cost)}</b></div></header>
    <div role="tree" aria-label={title} className="iat-tree">{card(root)}</div>
    {asked && actionable && <dialog ref={dialog} aria-label={`${asked.name}: ${statusLabel[asked.status]}`} onCancel={(e) => { e.preventDefault(); dialog.current?.close(); close(); }}>
      <strong>{asked.name}: {statusLabel[asked.status]}</strong>
      <p>{asked.status === 'waiting' ? asked.ask : asked.error}</p>
      <div className="iat-actions">{(asked.status === 'waiting' ? ['approve', 'reject'] as const : ['retry', 'dismiss'] as const).map((action, i) => <button key={action} autoFocus={i === 0} onClick={() => { dialog.current?.close(); close(); onResolve?.(asked, action); }}>{action[0].toUpperCase() + action.slice(1)}</button>)}</div>
    </dialog>}
  </section>;
}
