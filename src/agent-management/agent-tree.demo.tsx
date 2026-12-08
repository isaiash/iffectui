import { useState } from 'react';
import { AgentTree } from './agent-tree';
import type { TreeAgent, AgentStatus } from './agent-tree';

const root: TreeAgent = { id: 'lead', name: 'Orchestrator', model: 'Opus 5.5', task: 'Launch the new pricing page by Friday', status: 'running', cost: .49, started: 0, tools: ['▦', 'N', '◇'], children: [
  { id: 'research', name: 'Researcher', model: 'Sonnet 5.5', task: 'Compare the pricing of five competitors', status: 'running', cost: .14, started: 7000, tools: ['N', '▦'], children: [
    { id: 'scraper', name: 'Scraper', model: 'Gemini 3.8 Flash', task: 'Read competitor pricing pages', status: 'done', cost: .03, started: 11000, ended: 33000, tools: ['N'] },
    { id: 'analyst', name: 'Analyst', model: 'Sonnet 5.5', task: 'Summarize 120 G2 reviews that mention price', status: 'waiting', ask: 'Include anonymized quotes in the pricing brief?', cost: .07, started: 21000, tools: ['◇', 'N'] },
  ] },
  { id: 'writer', name: 'Writer', model: 'Sonnet 5.5', task: 'Write the copy for the three plans', status: 'running', cost: .11, started: 12000, tools: ['N', '▦'] },
  { id: 'coder', name: 'Coder', model: 'GPT-6 Sol', task: 'Build the page and wire up checkout', status: 'running', cost: .17, started: 16000, tools: ['◇', '▦'], children: [
    { id: 'tester', name: 'Tester', model: 'GPT-6 Mini', task: 'Write and run the checkout tests', status: 'running', cost: .02, started: 29000, tools: ['◇'] },
  ] },
] };

export default function AgentTreeDemo() {
  const [dark, setDark] = useState(false);
  const [statuses, setStatuses] = useState<Record<string, AgentStatus>>({});
  const update = (agent: TreeAgent): TreeAgent => ({ ...agent, status: statuses[agent.id] ?? agent.status, children: agent.children?.map(update) });
  return <main data-theme={dark ? 'dark' : 'light'} className="iat-demo">
    <a href="/">Gallery</a><h1>Agent Tree</h1><label><input type="checkbox" checked={dark} onChange={e => setDark(e.target.checked)} /> Dark</label>
    <div className="iat-stage"><AgentTree root={update(root)} now={44000} onResolve={(agent, action) => setStatuses(prev => ({ ...prev, [agent.id]: action === 'approve' || action === 'retry' ? 'running' : 'stopped' }))} /></div>
  </main>;
}
