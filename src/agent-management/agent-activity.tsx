import React, { useLayoutEffect, useRef, useState } from 'react';
import { AgentShell, editing, mobileSheet, moveTab } from './agent-shell';

const apps = {
  Gmail: ['M', '#bd4337'], Stripe: ['S', '#6654ec'], Slack: ['#', '#78619c'], GitHub: ['◈', '#393b41'], Calendar: ['31', '#2167cb'], Drive: ['△', '#18764a'],
} as const;
type App = keyof typeof apps;
type Step = { id: string; day: 'Today' | 'Yesterday'; time: string; app: App; text: string; task: string; taskId: string; approval: 'auto' | 'approved'; how?: string; final?: string; undone?: boolean };
const sample: Step[] = [
  { id: 'weekly', day: 'Today', time: '12:38', app: 'Gmail', text: 'Sent the weekly update to Priya Shah', task: 'Weekly update', taskId: '2', approval: 'approved', how: 'Recalls the email – it’s still unread' },
  { id: 'refund', day: 'Today', time: '12:12', app: 'Stripe', text: 'Refunded 38 € to Hannah Kim', task: 'Billing webhooks', taskId: '4', approval: 'auto', final: 'A refund that has already been issued can’t be reversed.' },
  { id: 'staging', day: 'Today', time: '11:46', app: 'Slack', text: 'Posted the staging link in #platform', task: 'Billing webhooks', taskId: '4', approval: 'auto', how: 'Removes the message from #platform' },
  { id: 'pull', day: 'Today', time: '11:15', app: 'GitHub', text: 'Opened pull request #482 – Retry failed billing webhooks', task: 'Billing webhooks', taskId: '4', approval: 'auto', how: 'Closes pull request #482' },
  { id: 'booked', day: 'Today', time: '09:50', app: 'Calendar', text: 'Booked a review call with Tom Becker for Thursday 10:30', task: 'Onboarding emails', taskId: '3', approval: 'approved', how: 'Cancels the calendar event' },
  { id: 'document', day: 'Today', time: '08:50', app: 'Drive', text: 'Created “Northwind – ingest design” in Clients', task: 'Ingest pipeline', taskId: '0', approval: 'auto', how: 'Moves the document to the trash' },
  { id: 'merged', day: 'Yesterday', time: '10:50', app: 'GitHub', text: 'Merged #479 – Move our apps to API v2', task: 'API migration', taskId: '5', approval: 'approved', final: 'The change has already been merged.' },
  { id: 'reminder', day: 'Yesterday', time: '07:50', app: 'Gmail', text: 'Sent an invoice reminder to Lumen Studio', task: 'Billing webhooks', taskId: '4', approval: 'approved', undone: true },
  { id: 'keys', day: 'Yesterday', time: '05:50', app: 'Slack', text: 'Asked Tom Becker for the staging keys', task: 'Billing webhooks', taskId: '4', approval: 'approved', final: 'The message has already been read.' },
];
const filters = ['All', 'On its own', 'You approved', 'Undone'];
const matches = (step: Step, filter: number) => [true, step.approval === 'auto', step.approval === 'approved', !!step.undone][filter];
const rule = (step: Step) => step.approval === 'auto' ? 'On its own' : 'You approved';
function AppMark({app}: {app: App}) {
  const [letter, color] = apps[app];
  return <span className="ag-app-mark" aria-hidden="true" style={{'--app-color': color} as React.CSSProperties}>{letter}</span>;
}
function Approval({step}: {step: Step}) { return <span><span className="ag-dot" data-approved={step.approval === 'approved'} aria-hidden="true" />{rule(step)}</span>; }

export function AgentActivity() {
  const [items, setItems] = useState(sample);
  const [filter, setFilter] = useState(0);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(mobileSheet() ? '' : sample[0].id);
  const [focus, setFocus] = useState('');
  const [notice, setNotice] = useState('');
  const [permissions, showPermissions] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const visible = items.filter(item => matches(item, filter) && `${item.text} ${item.app} ${item.task} ${rule(item)}`.toLowerCase().includes(query.trim().toLowerCase()));
  const active = items.find(item => item.id === selected);
  function focusRow(id: string) { rows.current?.querySelector<HTMLButtonElement>(`[data-step="${id}"]`)?.focus(); }
  function open(id: string) { setSelected(id); showPermissions(false); }
  function close() { setSelected(''); focusRow(selected); }
  function undo(step?: Step) {
    if (!step?.how || step.undone || step.final) return;
    if (document.activeElement?.getAttribute('aria-label') === `Undo: ${step.text}` && visible.some(item => item.id === step.id)) focusRow(step.id);
    setItems(old => old.map(item => item.id === step.id ? {...item, undone: true} : item));
    setNotice(`Undone: ${step.text}`);
  }
  useLayoutEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || editing(e.target)) return;
      if (e.key === '/') { e.preventDefault(); search.current?.focus(); }
      const direction = { j: 1, k: -1, arrowdown: 1, arrowup: -1 }[e.key.toLowerCase() as 'j' | 'k' | 'arrowdown' | 'arrowup'];
      if (direction && visible.length && (e.key.length === 1 || (e.target instanceof HTMLElement && !!e.target.closest('[data-step]')))) {
        e.preventDefault();
        const index = visible.findIndex(item => item.id === (document.activeElement instanceof HTMLElement ? document.activeElement.dataset.step : undefined));
        focusRow(visible[index === -1 ? (direction > 0 ? 0 : visible.length - 1) : Math.max(0, Math.min(visible.length - 1, index + direction))].id);
      }
      if (e.key.toLowerCase() === 'u') { e.preventDefault(); undo(items.find(item => item.id === (document.activeElement instanceof HTMLElement ? document.activeElement.dataset.step : undefined)) || active); }
      if (e.key === 'Escape' && selected && mobileSheet()) close();
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });
  const focusedRow = visible.some(item => item.id === focus) ? focus : visible[0]?.id;
  return <AgentShell screen="Activity">
    <section className="ag-list" aria-label="Activity feed">
      <header className="ag-toolbar"><h1>Activity</h1>
        <div role="tablist" aria-label="Activity filters">{filters.map((label, index) => <button key={label} role="tab" aria-selected={filter === index} tabIndex={filter === index ? 0 : -1} onClick={() => setFilter(index)} onKeyDown={e => moveTab(e, index, filters.length, setFilter)}>{label} <span className="ag-count">{items.filter(item => matches(item, index)).length}</span></button>)}</div>
        <input ref={search} className="ag-end ag-activity-search" type="search" aria-label="Search activity" aria-keyshortcuts="/" placeholder="Search activity" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); setQuery(''); } if (e.key === 'ArrowDown' && visible[0]) { e.preventDefault(); focusRow(visible[0].id); } }} />
      </header>
      <div className="ag-content" ref={rows}>{(['Today','Yesterday'] as const).map(day => {
        const group = visible.filter(item => item.day === day);
        if (!group.length) return null;
        return <section key={day}><h2 className="ag-day">{day} <span className="ag-count">{group.length}</span></h2>{group.map(step => <div key={step.id} className="ag-activity-item" data-open={selected === step.id}>
          <button className="ag-row" data-step={step.id} tabIndex={step.id === focusedRow ? 0 : -1} aria-current={selected === step.id ? 'true' : undefined} aria-label={`${step.time}, ${step.text}, ${step.app}, ${step.task}, ${rule(step)}${step.undone ? ', Undone' : step.final ? ', Final' : ''}`} onFocus={() => setFocus(step.id)} onClick={() => open(step.id)}>
            <span className="ag-time">{step.time}</span><AppMark app={step.app} /><span className="ag-grow ag-ellipsis"><span className="ag-ellipsis ag-sentence" title={step.text} data-undone={step.undone}>{step.text}</span><span className="ag-meta"><Approval step={step} /> · {step.task}</span></span></button>
          {step.undone ? <span className="ag-meta ag-undone">Undone</span> : step.final ? <span className="ag-meta">♙ Final</span> : <button className="ag-action ag-undo" aria-label={`Undo: ${step.text}`} aria-keyshortcuts="U" onClick={() => undo(step)}><span aria-hidden="true">↶ </span><span className="ag-undo-label">Undo</span></button>}
        </div>)}</section>;
      })}{visible.length === 0 && <p className="ag-notice">No matching activity</p>}</div>
      <span className="ag-sr" role="status">{notice}</span>
    </section>
    {active && <aside className="ag-detail" aria-label="Step details">
      <div className="ag-tabs"><span className="ag-chip ag-ellipsis ag-step-tab">{active.text}</span><button className="ag-end" aria-label="Close step" onClick={close}>×</button></div>
      <div className="ag-inspect">
        <div className="ag-inline"><AppMark app={active.app} /><div><h2>{active.text}</h2><div className="ag-meta">{active.app}{active.app === 'Gmail' ? ' · alex@fieldwork.co' : ''}</div></div></div>
        <dl><dt>When</dt><dd>{active.day} {active.time}{active.id === 'weekly' && <span className="ag-meta"> · 12 minutes ago</span>}</dd><dt>Task</dt><dd><a href={`/agents/agent-tasks?task=${active.taskId}`} aria-label={`Open task: ${active.task}`}>{active.task} ›</a></dd>{active.id === 'weekly' && <><dt>Cost</dt><dd>€0.04</dd></>}</dl>
        <h3>What happened</h3><div className="ag-box">{active.id === 'weekly' ? <><dl><dt>To</dt><dd>priya.shah@northwind.com</dd><dt>Subject</dt><dd>Northwind – week 46</dd></dl><div className="ag-preview">Hi Priya – three things shipped this week, and one needs your answer: the v1 end date. Details below.</div></> : active.text}</div>
        <h3>Why it could</h3><div className="ag-box"><Approval step={active} />{active.id === 'weekly' && <p className="ag-meta">You approved it 14 minutes ago</p>}<div className="ag-inline"><span>{active.id === 'weekly' ? 'Send email to clients' : `Use ${active.app}`}</span><button className="ag-end" onClick={() => showPermissions(value => !value)}>Permissions ›</button></div>{permissions && <p className="ag-meta" role="note">Permissions is outside this local demo.</p>}</div>
        <h3>Taking it back</h3><div className="ag-box">{active.undone ? 'Undone' : active.final ? <><strong>Final</strong><div>{active.final}</div></> : <div className="ag-inline"><div className="ag-grow">{active.how}{active.id === 'weekly' && <div className="ag-meta">Possible for 18 more minutes</div>}</div><button className="ag-primary" aria-label={`Undo: ${active.text}`} onClick={() => undo(active)}>↶ Undo</button></div>}</div>
      </div>
    </aside>}
  </AgentShell>;
}
