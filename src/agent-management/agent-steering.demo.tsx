import { useState } from 'react';
import { AgentSteering, type SteerNote, type SteerStep } from './agent-steering';

const plan = ['Read schema and 14 migrations', 'Plan the split into accounts and profiles', 'Write migration 0042 for Postgres 16', 'Dry run on staging', 'Open a pull request for review'];
const start = () => Date.now();
export default function SteeringDemo() {
  const [dark, setDark] = useState(false);
  const [startedAt] = useState(start);
  const [steps, setSteps] = useState<SteerStep[]>(() => plan.map((title, i) => ({ id: String(i), title, status: i === 0 ? 'done' : i === 1 ? 'active' : 'pending', ...(i === 0 ? { duration: 1400 } : i === 1 ? { startedAt } : {}) })));
  const [queue, setQueue] = useState<SteerNote[]>([]);
  const [pausedAt, setPausedAt] = useState<number>();
  const [runStart, setRunStart] = useState(startedAt);
  const active = steps.findIndex(step => step.status === 'active');
  const done = active < 0;
  const pause = pausedAt != null;
  const remove = (id: string) => setQueue(current => current.filter(note => note.id !== id));
  function advance() {
    if (done || pause) return;
    const now = Date.now();
    if (active + 1 < steps.length) setQueue([]);
    setSteps(current => current.map((step, i) => i === active ? { ...step, status: 'done', duration: now - Number(step.startedAt), notes: active + 1 === steps.length ? [...(step.notes ?? []), ...queue.map(note => ({ ...note, picked: 'next' as const }))] : step.notes } : i === active + 1 ? { ...step, status: 'active', startedAt: now, notes: queue.map(note => ({ ...note, picked: 'next' })) } : step));
    if (active + 1 === steps.length) setQueue([]);
  }
  function resume() {
    if (pausedAt == null) return;
    const delay = Date.now() - pausedAt;
    setRunStart(time => time + delay);
    setSteps(current => current.map((step, i) => i === active && step.startedAt != null ? { ...step, startedAt: Number(step.startedAt) + delay } : step));
    setPausedAt(undefined);
  }
  return <main data-theme={dark ? 'dark' : 'light'} className="ifs-demo">
    <a href="/">Gallery</a><h1>Agent Steering</h1>
    <label><input type="checkbox" checked={dark} onChange={event => setDark(event.target.checked)} /> Dark</label>
    <div className="ifs-stage"><AgentSteering title="Migrate users table" agent="Opus 5.5" startedAt={runStart} steps={steps} queue={queue} status={done ? 'done' : pause ? 'paused' : 'running'}
      onQueue={text => setQueue(current => [...current, { id: crypto.randomUUID(), text }])} onRemove={remove}
      onInterrupt={(text, id) => { if (id) remove(id); const note: SteerNote = { id: id ?? crypto.randomUUID(), text, picked: 'interrupt' }; setSteps(current => current.map((step, i) => i === active ? { ...step, notes: [...(step.notes ?? []), note] } : step)); }}
      onPause={() => setPausedAt(Date.now())} onResume={resume} />
      <button type="button" className="ifs-next" onClick={advance} disabled={pause || done}>{active === steps.length - 1 ? 'Finish run' : 'Next step'}</button>
    </div>
  </main>;
}
