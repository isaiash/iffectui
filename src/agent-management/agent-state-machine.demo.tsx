import { useState } from 'react';
import { AgentStateMachine, type MachineState, type MachineTransition } from './agent-state-machine';

const states: MachineState[] = [
  { id: 'plan', label: 'Planning', col: 0, row: 0, time: 6000, visits: 4, color: '#946aff', description: 'Breaks the request into steps and decides what to do next.' },
  { id: 'memory', label: 'Recalling memory', col: 0, row: 1, time: 3000, visits: 1 },
  { id: 'tool', label: 'Calling tool', col: 1, row: 0, time: 12000, visits: 3, description: 'Runs a tool and retries on a timeout.', tools: [{ name: 'GitHub' }, { name: 'Linear' }, { name: 'Slack' }] },
  { id: 'wait', label: 'Waiting for you', kind: 'waiting', col: 1, row: 1, time: 41000, visits: 1, description: 'The run needs approval before calling the next tool.' },
  { id: 'delegate', label: 'Delegating', col: 0, row: 2, time: 38000, visits: 1 },
  { id: 'results', label: 'Reading results', col: 2, row: 0, time: 7000, visits: 3, color: '#1ba99b' },
  { id: 'tests', label: 'Running tests', col: 2, row: 1, time: 13000, visits: 1 },
  { id: 'fix', label: 'Fixing error', kind: 'error', col: 2, row: 2 },
  { id: 'answer', label: 'Writing answer', col: 3, row: 0, color: '#d45085' },
  { id: 'done', label: 'Done', kind: 'final', col: 3, row: 1 },
];
const edges: MachineTransition[] = [
  { from: 'plan', to: 'memory', label: 'recall', count: 1 },
  { from: 'memory', to: 'plan', label: 'found notes', count: 1 },
  { from: 'plan', to: 'tool', label: 'needs data', count: 1 },
  { from: 'tool', to: 'tool', label: 'timeout, retry', count: 1, detail: 'The tool timed out; the run retried the same call.' },
  { from: 'tool', to: 'results', label: 'tool result', count: 2 },
  { from: 'results', to: 'plan', label: 'not enough', count: 2 },
  { from: 'plan', to: 'wait', label: 'needs approval', count: 1 },
  { from: 'wait', to: 'tool', label: 'approved', count: 0 },
  { from: 'wait', to: 'plan', label: 'rejected', count: 0 },
  { from: 'plan', to: 'delegate', label: 'assign work', count: 1 },
  { from: 'delegate', to: 'results', label: 'report back', count: 1 },
  { from: 'results', to: 'tests', label: 'verify', count: 1 },
  { from: 'tests', to: 'fix', label: 'tests fail', count: 0 },
  { from: 'fix', to: 'tests', label: 'retry tests', count: 0 },
  { from: 'results', to: 'answer', label: 'ready', count: 0 },
  { from: 'answer', to: 'done', label: 'answered', count: 0 },
];
export default function StateMachineDemo() {
  const [current, setCurrent] = useState('wait');
  const [dark, setDark] = useState(false);
  const decision = current === 'wait' ? undefined : current === 'tool' ? 'approved' : 'rejected';
  return <main data-theme={dark ? 'dark' : 'light'}>
    <a href="/">Gallery</a><h1>Agent State Machine</h1>
    <label><input type="checkbox" checked={dark} onChange={event => setDark(event.target.checked)} /> Dark</label>{' '}
    <button type="button" onClick={() => setCurrent('wait')}>Reset run</button>
    <div className="ifm-demo-stage"><AgentStateMachine agent={{ name: 'Atlas', model: 'Claude Opus 5.5', logo: '✳' }} states={states} transitions={edges.map(edge => edge.label === decision ? { ...edge, count: 1 } : edge)} current={current} onApprove={() => setCurrent('tool')} onReject={() => setCurrent('plan')} /></div>
  </main>;
}
