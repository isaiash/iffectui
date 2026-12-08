import { useState } from 'react';
import { AgentHandoff } from './agent-handoff';
import type { Handoff, HandoffAgent, HandoffTask } from './agent-handoff';

const agents: HandoffAgent[] = [
  { id: 'research', name: 'Researcher', model: 'Opus 5.5', description: 'Finds the sources, pulls the facts and decides the angle.', avatar: '✳', cost: 1.33 },
  { id: 'write', name: 'Writer', model: 'GPT-5', description: 'Turns the brief into a first draft in the team’s voice.', avatar: '◎', cost: .57 },
  { id: 'review', name: 'Reviewer', model: 'Gemini Pro', description: 'Checks every claim against its source before it ships.', avatar: '✦', cost: .30 },
];
const titles = ['Onboarding email', 'API release notes', 'Support macro for refunds'];
const items = [[['first-run.md', 'Where teams drop off', 'One step only'], ['Email draft', 'Tone: friendly']], [['endpoints.yaml', '3 examples', 'Write for integrators'], ['Draft v2', '3 examples']], [['50 good replies', 'refund-policy.md', '2 edge cases'], ['Macro draft', 'Tone: warm']]];
const initialHandoffs: Handoff[] = titles.flatMap((task, i) => items[i].map((labels, lane) => ({
  id: `${i}-${lane}`, task, from: agents[lane].id, to: agents[lane + 1].id,
  items: labels.map((label, j) => ({ id: `${i}-${lane}-${j}`, label, kind: label.includes('.') ? 'file' : 'note', ...(label === '2 edge cases' ? { lost: true, why: 'The edge cases still needed verification.' } : {}) })),
})));
const initialTasks: HandoffTask[] = [
  { id: 'reply', title: 'Reply to churned team', logo: '▦', status: 'working', agent: 'research', note: 'Reading sources' },
  { id: 'changelog', title: 'Changelog v2', status: 'todo', note: 'Waiting for the research brief' },
  { id: 'guide', title: 'Migration guide', status: 'todo' },
  { id: 'release', title: 'Release announcement', status: 'todo' },
  ...titles.map((title, i): HandoffTask => ({ id: `task-${i}`, title, logo: ['▤', '◈', '▦'][i], status: 'done' })),
];

export default function AgentHandoffDemo() {
  const [dark, setDark] = useState(false);
  const [handoffs, setHandoffs] = useState(initialHandoffs);
  const [tasks, setTasks] = useState(initialTasks);
  return <main className="iah-demo" data-theme={dark ? 'dark' : 'light'}>
    <a href="/">Gallery</a><h1>Agent Handoff</h1><label><input type="checkbox" checked={dark} onChange={e => setDark(e.target.checked)} /> Dark</label>
    <div className="iah-stage"><AgentHandoff agents={agents} handoffs={handoffs} tasks={tasks}
      onAssign={(task, agent) => setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: 'working', agent: agent.id, note: 'Just assigned' } : t.agent === agent.id && (t.status === 'working' || t.status === 'warning') ? { ...t, status: 'todo', agent: undefined } : t))}
      onRestore={(handoff, item) => setHandoffs(prev => prev.map(h => h.id === handoff.id ? { ...h, items: h.items.map(i => i.id === item.id ? { ...i, lost: false } : i) } : h))} /></div>
  </main>;
}
