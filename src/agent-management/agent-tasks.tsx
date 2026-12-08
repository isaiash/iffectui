import React, { useLayoutEffect, useRef, useState } from 'react';
import { AgentShell, editing, mobileSheet, moveTab } from './agent-shell';

type Task = { title: string; project: string; status: string; steps: string; time: string; artifacts: string[]; question?: string; done?: boolean; fresh?: boolean };
const projects = ['Northwind', 'Platform', 'Evalkit'];
const make = (project: number, title: string, status: string, steps: string, time: string, artifacts: string[], question?: string): Task => ({ project: projects[project], title, status, steps, time, artifacts, question, done: status.startsWith('Done') });
const tasks = [
  make(0, 'Ingest pipeline', 'Picking a queue', '2/4', '4m', ['ingest-design.md', 'load-test-results.csv', 'event-schema.json', 'staging'], 'Which queue should the ingest service use?'),
  make(0, 'Client dashboard', 'Choosing an empty state', '1/3', '18m', ['dashboard.md', 'empty-state.png', 'metrics.csv'], 'Which empty state should the dashboard use?'),
  make(0, 'Weekly update', 'Ready to send', '2/3', '42m', ['weekly-update.md'], 'Is the weekly update ready to send?'),
  make(0, 'Onboarding emails', 'Writing the draft', '1/3', '12m', ['onboarding.md']),
  make(1, 'Billing webhooks', 'Deploying to staging', '3/4', '6m', ['webhooks.md', 'staging']),
  make(1, 'API migration', 'Deciding the v1 end date', '2/4', '3h', ['migration.md', 'clients.csv'], 'When should v1 end?'),
  make(1, 'Support triage', 'Rolling out to all queues', '2/3', '25m', ['triage.md', 'queues.csv']),
  make(2, 'Launch post', 'Picking the tone', '1/4', '1h', ['launch.md', 'brief.md'], 'Which tone should the launch post use?'),
  make(2, 'Benchmark suite', 'Running the evals', '3/5', '2m', ['results.csv']),
  make(0, 'Usage page', 'Done · Sat', '3/3', '2d', ['usage.md']),
  make(1, 'Auth refactor', 'Done · Yesterday', '2/2', '1d', ['auth.md']),
  make(1, 'Rate limits', 'Done · Thu', '2/2', '4d', ['limits.md']),
  make(2, 'Docs site', 'Done · Fri', '3/3', '3d', ['docs.md']),
];
const designText = "# Ingest design\n\nKeep a day of Northwind order events so they can be replayed after a bad deploy.";
function Ring({task}: {task: Task}) {
  const [n, total] = task.steps.split('/').map(Number);
  return <span aria-hidden="true" className="ag-ring" data-plan={task.fresh} data-waits={!!task.question} style={{ '--progress': `${total ? n / total * 100 : 0}%` } as React.CSSProperties} />;
}

export function AgentTasks() {
  const [entries, setEntries] = useState(tasks.map((task, id) => ({...task, id: String(id)})));
  const [view, setView] = useState(0);
  const [fold, setFold] = useState<string[]>([]);
  const [focus, setFocus] = useState('group-Northwind');
  const [selected, setSelected] = useState(!mobileSheet() ? new URLSearchParams(location.search).get('task') || '0' : new URLSearchParams(location.search).get('task') || '');
  const [artifact, setArtifact] = useState('');
  const [openArtifacts, setOpenArtifacts] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState('');
  const [project, setProject] = useState(projects[0]);
  const [notice, setNotice] = useState('');
  const [handoff, setHandoff] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const newButton = useRef<HTMLButtonElement>(null);
  const tree = useRef<HTMLDivElement>(null);
  const groups = projects.map(name => ({ name, rows: entries.filter(t => t.project === name && !!t.done === !!view) })).filter(g => g.rows.length);
  const visible = groups.flatMap(g => [`group-${g.name}`, ...(fold.includes(g.name) ? [] : g.rows.map(r => r.id))]);
  const selectedTask = entries.find(t => t.id === selected);
  const setGroup = (name: string, closed: boolean) => setFold(old => closed ? [...old, name] : old.filter(x => x !== name));
  const focusItem = (id: string) => { setFocus(id); tree.current?.querySelector<HTMLElement>(`[data-key="${id}"]`)?.focus(); };
  function open(id: string) { if (id !== selected) { setArtifact(''); setOpenArtifacts([]); setHandoff(''); } setSelected(id); }
  function close() { setSelected(''); setArtifact(''); setOpenArtifacts([]); setHandoff(''); if (visible.includes(selected)) focusItem(selected); }
  function newTask() { setView(0); setCreating(true); requestAnimationFrame(() => input.current?.focus()); }
  function create() {
    if (!draft.trim()) return;
    setEntries(old => [{ id: `new-${old.length}`, title: draft.trim(), project, status: 'Planning', steps: '', artifacts: [], time: 'Now', fresh: true }, ...old]);
    setGroup(project, false); setDraft(''); setNotice(`Task created in ${project}`); input.current?.focus();
  }
  useLayoutEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || editing(e.target)) return;
      if (/^[cn]$/i.test(e.key)) { e.preventDefault(); newTask(); }
      if (/^[jk]$/i.test(e.key)) {
        const rows = visible.filter(id => !id.startsWith('group-'));
        if (rows.length) { e.preventDefault(); const i = rows.indexOf(rows.includes(focus) ? focus : selected); focusItem(rows[Math.max(0, Math.min(rows.length - 1, i + (e.key.toLowerCase() === 'j' ? 1 : -1)))]); }
      }
      if (e.key === 'Escape' && selected && mobileSheet()) close();
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });
  function treeKey(e: React.KeyboardEvent, id: string, name: string, isGroup: boolean) {
    const i = visible.indexOf(id);
    let next: string | undefined;
    if (e.key === 'ArrowDown') next = visible[i + 1];
    else if (e.key === 'ArrowUp') next = visible[i - 1];
    else if (e.key === 'Home') next = visible[0];
    else if (e.key === 'End') next = visible.at(-1);
    else if (e.key === 'ArrowLeft') { if (!isGroup) next = `group-${name}`; else setGroup(name, true); }
    else if (e.key === 'ArrowRight' && isGroup) { if (fold.includes(name)) setGroup(name, false); else next = visible[i + 1]; }
    else return;
    e.preventDefault(); if (next) focusItem(next);
  }
  function showArtifact(name: string) { setOpenArtifacts(old => old.includes(name) ? old : [...old, name]); setArtifact(name); }
  function closeArtifact(name: string) { setOpenArtifacts(old => old.filter(a => a !== name)); if (name === artifact) setArtifact(''); }
  const currentFocus = visible.includes(focus) ? focus : visible[0];
  return <AgentShell screen="Tasks" inbox={entries.filter(t => t.question).length}>
    <section className="ag-list" aria-label="Task list">
      <header className="ag-toolbar"><h1>Tasks <span className="ag-count">{groups.reduce((n, g) => n + g.rows.length, 0)}</span></h1>
        <div role="tablist" aria-label="Task status">{['Active','Done'].map((tab, index) => <button key={tab} role="tab" tabIndex={view === index ? 0 : -1} aria-selected={view === index} onClick={() => { setView(index); setCreating(false); }} onKeyDown={e => moveTab(e, index, 2, n => { setView(n); setCreating(false); })}>{tab}</button>)}</div>
        <button ref={newButton} className="ag-action ag-end" aria-label="New task" aria-keyshortcuts="C N" onClick={newTask}>＋ New task</button></header>
      {creating && <form className="ag-form" onSubmit={e => { e.preventDefault(); create(); }} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setCreating(false); setDraft(''); newButton.current?.focus(); } }}>
        <textarea ref={input} rows={1} aria-label="New task title" placeholder="Describe what you want done…" value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); create(); } }} />
        <select aria-label="Project for new task" value={project} onChange={e => setProject(e.target.value)}>{projects.map(p => <option key={p}>{p}</option>)}</select><button className="ag-primary" disabled={!draft.trim()}>Create</button>
      </form>}
      <div role="tree" aria-label="Tasks by project" className="ag-content" ref={tree}>{groups.map(({name, rows}) => {
        const id = `group-${name}`;
        const closed = fold.includes(name);
        return <div key={name} role="none"><button role="treeitem" aria-level={1} aria-expanded={!closed} className="ag-group" data-key={id} tabIndex={currentFocus === id ? 0 : -1} onFocus={() => setFocus(id)} onClick={() => setGroup(name, !closed)} onKeyDown={e => treeKey(e, id, name, true)}><span aria-hidden="true">{closed ? '›' : '⌄'} ◫ </span>{name}<span className="ag-count">{rows.length}</span></button>
          {!closed && <div role="group">{rows.map(t => <button key={t.id} className={`ag-row ${t.fresh ? 'ag-new-row' : ''}`} data-key={t.id} data-open={selected === t.id} tabIndex={currentFocus === t.id ? 0 : -1} role="treeitem" aria-level={2} aria-selected={selected === t.id} aria-label={`${t.title}, ${t.status}${t.question ? ', Needs you' : ''}${t.steps ? `, ${t.steps} steps` : ''}, ${t.artifacts.length} artifacts, ${t.time}`} onFocus={() => setFocus(t.id)} onClick={() => open(t.id)} onKeyDown={e => treeKey(e, t.id, name, false)}>
            <Ring task={t} /><span className="ag-grow ag-ellipsis" title={t.title}>{t.title} <span className="ag-meta ag-task-status">{t.status}</span></span>
            {t.question && <span className="ag-needs" onClick={e => { e.stopPropagation(); open(t.id); setHandoff('Inbox'); }}>Needs you</span>}
            <span className="ag-metric">{t.steps}</span><span className="ag-metric">{t.artifacts.length || ''}</span><span className="ag-metric">{t.time}</span>
          </button>)}</div>}</div>;
      })}</div>
      <span className="ag-sr" role="status">{notice}</span>
    </section>
    {selectedTask && <aside className="ag-detail" aria-label="Task details">
      <div className="ag-tabs"><div role="tablist" aria-label="Task panel tabs" className="ag-wrap">{['', ...openArtifacts].map((key, i, tabs) => <div className="ag-tab-unit" key={key}>
        <button role="tab" className="ag-ellipsis" aria-selected={key === artifact} tabIndex={key === artifact ? 0 : -1} onClick={() => setArtifact(key)} onKeyDown={e => { if (e.key === 'Delete') { key ? closeArtifact(key) : close(); } else moveTab(e, i, tabs.length, n => setArtifact(tabs[n])); }}>{key || selectedTask.title}</button>
        {key && <button aria-label={`Close ${key}`} onClick={() => closeArtifact(key)}>×</button>}
      </div>)}</div>{selectedTask.artifacts.length > 0 && <button aria-label="New artifact tab" onClick={() => showArtifact('New tab')}>＋</button>}<button className="ag-end" aria-label="Close task" onClick={close}>×</button></div>
      <div role="tabpanel" className="ag-inspect">{artifact ? <><h2>{artifact}</h2>{artifact === 'New tab' ? <div className="ag-wrap">{selectedTask.artifacts.map(name => <button key={name} className="ag-chip" onClick={() => showArtifact(name)}>{name}</button>)}</div> : <textarea className="ag-artifact" rows={8} aria-label={`Edit ${artifact}`} value={edits[artifact] ?? (artifact === 'ingest-design.md' ? designText : '')} placeholder="Local artifact preview" onChange={e => setEdits({...edits, [artifact]: e.target.value})} />}</> : <>
        <h2>{selectedTask.title}</h2>
        {selectedTask.id === '0' && <p className="ag-muted">Take in Northwind’s order events and keep a day of them to replay after a bad deploy.</p>}
        {selectedTask.question && <div className="ag-box ag-inline"><div className="ag-grow"><span className="ag-needs">Needs you</span> <span className="ag-meta">1 decision waiting</span><div>{selectedTask.question}</div></div><button className="ag-primary" aria-label={`Decide: ${selectedTask.question}`} onClick={() => setHandoff('Inbox')}>Decide</button></div>}
        <dl><dt>Status</dt><dd className="ag-inline"><Ring task={selectedTask} />{selectedTask.status} <span className="ag-meta">{selectedTask.steps}</span></dd><dt>Project</dt><dd>{selectedTask.project}</dd>{selectedTask.id === '0' && <><dt>Started</dt><dd>Mon, Nov 3</dd></>}</dl>
        {selectedTask.id === '0' && <><h3>Steps</h3><ul className="ag-box ag-stack"><li>✓ Draft the event schema</li><li>✓ Load test at 20k a minute</li><li>◔ Pick a queue <span className="ag-needs">Waiting on you</span></li><li>○ Deploy to staging</li></ul><h3>What happened so far</h3><ul className="ag-stack ag-meta"><li>• Asked you which queue to use</li><li>• Load test passed at 20k events a minute</li><li>• Wrote the design doc and the event schema</li></ul></>}
        {selectedTask.artifacts.length > 0 && <><h3>Artifacts <span className="ag-count">{selectedTask.artifacts.length}</span></h3><div className="ag-wrap">{selectedTask.artifacts.map(name => <button className="ag-chip" key={name} onClick={() => showArtifact(name)}>{name}</button>)}</div></>}
        {selectedTask.id === '0' && <><h3>Decided</h3><div className="ag-box">Which format for the events?<br /><span className="ag-meta">JSON with a version field · 3 days ago</span></div></>}
        <div className="ag-footer"><button onClick={() => setHandoff('Agent Orchestration')}>Show agents ›</button></div>
        {handoff && <p className="ag-notice" role="note">{handoff} is outside this local demo.</p>}
      </>}</div>
    </aside>}
  </AgentShell>;
}
