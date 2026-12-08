import React, { useId, useRef, useState } from 'react';
import './agents.css';

export type AgentStatus = 'working' | 'idle' | 'paused';
export type Agent = {
  id: string; name: string; role: string; color: string; model: string; status: AgentStatus;
  doing?: string; lastRun?: string; runs: number; cost: number; daily?: number[];
  owner?: string; instructions?: string; skills?: string[]; apps?: string[];
  recent?: { title: string; state: string; at: string }[];
};
export type AgentsProps = {
  agents: readonly Agent[]; defaultView?: View; defaultOpen?: string | null;
  onPause?: (agent: Agent, paused: boolean) => void; onMessage?: (agent: Agent) => void;
  onCreate?: (agent: Agent) => void; onNavigate?: (label: string) => void;
  loading?: boolean; empty?: boolean; className?: string;
};
type View = 'grid' | 'list';
type Filter = 'all' | AgentStatus;
const filters: [Filter, string][] = [['all', 'All agents'], ['working', 'Working'], ['idle', 'Idle'], ['paused', 'Paused']];
const views = ['grid', 'list'] as const;
const modelNames = ['Opus 5.5', 'Sonnet 5.5', 'Haiku 5.5', 'GPT-6', 'GPT-6 mini', 'Gemini 3.8 Pro', 'Gemini 3.8 Flash', 'Grok 5'];
const colors = [['Blue','#0099ff'], ['Purple','#a64bed'], ['Teal','#0baf9f'], ['Pink','#ef3899'], ['Orange','#f98429'], ['Yellow','#e9aa00']];
const primaryNav = [['◉','Thread'], ['⊡','Inbox'], ['♧','Agents'], ['☷','Tasks'], ['◎','Memory'], ['✧','Skills']];
const workspaceNav = [['▦','Schedules'], ['▤','Activity'], ['▥','Usage'], ['♢','Permissions'], ['⚙','Settings']];
const statusLabel = (status: AgentStatus) => status[0].toUpperCase() + status.slice(1);
const activity = (agent: Agent) => agent.status === 'working' ? agent.doing || 'Working' : statusLabel(agent.status);
const panelIcon = <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"><rect x="2" y="2" width="12" height="12" rx="2"/><path d="M6 2v12M3.5 5h1M3.5 7h1"/></svg>;
const viewIcons = {
  grid: <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor"><rect x="2.5" y="2.5" width="4" height="4" rx="1"/><rect x="9.5" y="2.5" width="4" height="4" rx="1"/><rect x="2.5" y="9.5" width="4" height="4" rx="1"/><rect x="9.5" y="9.5" width="4" height="4" rx="1"/></svg>,
  list: <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor"><path d="M2.5 4H4m2 0h7.5M2.5 8H4m2 0h7.5M2.5 12H4m2 0h7.5"/></svg>,
};

function Mark({ color }: { color: string }) {
  return <span className="ags-mark" style={{ color }} aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M1 1h3v3H1zm4.5 0h3v3h-3zM10 1h3v3h-3zM5.5 5.5h3v3h-3zM1 10h3v3H1zm9 0h3v3h-3z" /></svg></span>;
}

function Model({ name }: { name: string }) {
  const brand = /^(Opus|Sonnet|Haiku)/.test(name) ? 'claude' : name.startsWith('Gemini') ? 'gemini' : name.startsWith('GPT') ? 'gpt' : 'grok';
  return <><span aria-hidden="true" className="ags-model-icon" data-brand={brand}>{{ claude: '✺', gemini: '✦', gpt: '◎', grok: '𝕏' }[brand]}</span>{name}</>;
}

function RunChart({ values }: { values: number[] }) {
  const max = Math.max(10, ...values);
  return <div className="ags-chart" aria-hidden="true">
    <div className="ags-chart-labels"><span>{max}</span><span>{Math.floor(max / 2)}</span><span>0</span></div>
    <div className="ags-chart-bars">{values.map((value, i) => <span key={i} style={{ height: `${Math.max(value / max * 100, 0)}%`, animationDelay: `${i * 24}ms` }} />)}</div>
    <div className="ags-chart-period"><span>2 weeks ago</span><span>Today</span></div>
  </div>;
}

function Details({ agent, onPause, onMessage, onNavigate }: { agent: Agent } & Pick<AgentsProps, 'onPause' | 'onMessage' | 'onNavigate'>) {
  const [expanded, setExpanded] = useState(false);
  return <section className="ags-detail-body">
    <div className="ags-detail-header">
      <span className="ags-identity"><Mark color={agent.color} /><span><h2>{agent.name}</h2><span className="ags-role">{agent.role}</span></span></span>
      <button type="button" className="ags-primary" onClick={() => onMessage ? onMessage(agent) : onNavigate?.('Thread')} disabled={!onMessage && !onNavigate}><span aria-hidden="true">◉ </span>Message</button>
      <button type="button" className="ags-icon ags-outlined" aria-label={agent.status === 'paused' ? 'Resume' : 'Pause'} title={agent.status === 'paused' ? 'Resume' : 'Pause'} onClick={() => onPause?.(agent, agent.status !== 'paused')} disabled={!onPause}>{agent.status === 'paused' ? '▷' : 'Ⅱ'}</button>
    </div>
    <dl className="ags-facts">
      <dt>Status</dt><dd><i className="ags-dot" data-status={agent.status}/>{activity(agent)}{agent.status !== 'working' && agent.lastRun ? ` · ${agent.lastRun}` : ''}</dd>
      <dt>Model</dt><dd><Model name={agent.model} /></dd>
      {agent.owner && <><dt>Reports to</dt><dd><span className="ags-avatar" aria-hidden="true">{agent.owner.split(' ').map(word => word[0]).slice(0, 2).join('')}</span>{agent.owner}</dd></>}
    </dl>
    <div className="ags-detail-section"><header>Runs <span>{agent.runs} this week · €{agent.cost.toFixed(2)}</span></header>{agent.daily?.length ? <RunChart values={agent.daily} /> : null}</div>
    {agent.instructions && <div className="ags-detail-section"><header>Instructions</header><div className="ags-instructions"><p data-expanded={expanded}>{agent.instructions}</p>{agent.instructions.length > 140 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Show less' : 'Show all'}</button>}</div></div>}
    {agent.skills?.length ? <div className="ags-detail-section"><header>Skills {onNavigate && <button type="button" onClick={() => onNavigate('Skills')}>Skills ›</button>}</header><div className="ags-chips">{agent.skills.map(skill => <span key={skill}>✧ {skill}</span>)}</div></div> : null}
    <div className="ags-detail-section"><header>Can use {onNavigate && <button type="button" onClick={() => onNavigate('Permissions')}>Permissions ›</button>}</header><div className="ags-chips">{agent.apps?.length ? agent.apps.map(app => <span key={app}>{app}</span>) : <span>No apps yet</span>}</div></div>
    {agent.recent?.length ? <div className="ags-detail-section"><header>Recent tasks</header><ul className="ags-recent">{agent.recent.map(({title, state, at}) => <li key={`${title}-${at}`}><i className="ags-dot" data-status={state}/>{title}<span>{at}</span></li>)}</ul></div> : null}
  </section>;
}

function CreateAgent({ onClose, onCreate }: { onClose: () => void; onCreate: (agent: Agent) => void }) {
  const title = useId();
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [model, setModel] = useState(modelNames[1]);
  const [color, setColor] = useState(colors[0][1]);
  const form = useRef<HTMLFormElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  return <dialog ref={element => { if (element && !element.open) element.showModal(); dialog.current = element; }} className="ags-dialog" aria-labelledby={title} onClose={onClose} onKeyDown={event => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); form.current?.requestSubmit(); }
  }}>
    <form ref={form} onSubmit={event => {
      event.preventDefault();
      if (!name.trim()) return;
      onCreate({ id: globalThis.crypto.randomUUID(), name: name.trim(), role: role.trim(), model, color, status: 'idle', runs: 0, cost: 0, apps: [] });
      dialog.current?.close();
    }}>
      <header><Mark color={color} /><div><h2 id={title}>New agent</h2><p>Give it a job – then the apps it may use</p></div><button type="button" className="ags-icon" aria-label="Close dialog" onClick={() => dialog.current?.close()}>×</button></header>
      <div className="ags-form-fields">
        <label>Name<input autoFocus required maxLength={80} placeholder="e.g. Scout" value={name} onChange={event => setName(event.target.value)} /></label>
        <label>What does it do?<textarea maxLength={280} placeholder="e.g. Finds leads that look like our best customers" value={role} onChange={event => setRole(event.target.value)} /></label>
        <fieldset><legend>Model</legend><div className="ags-model-options">{modelNames.map(item => <button type="button" key={item} aria-pressed={item === model} onClick={() => setModel(item)}><Model name={item}/></button>)}</div></fieldset>
        <fieldset><legend>Color</legend><div className="ags-colors">{colors.map(([label, value]) => <button type="button" key={value} aria-label={label} aria-pressed={value === color} style={{ backgroundColor: value, color: value }} onClick={() => setColor(value)} />)}</div></fieldset>
      </div>
      <footer><button type="button" onClick={() => dialog.current?.close()}>Cancel</button><button className="ags-primary" disabled={!name.trim()}>Create agent</button></footer>
    </form>
  </dialog>;
}

function navigateKeys(event: React.KeyboardEvent, index: number, size: number, move: (index: number) => void, reverse: string[], forward: string[]) {
  const key = event.key.toLowerCase();
  const delta = reverse.includes(key) ? -1 : forward.includes(key) ? 1 : 0;
  if (!delta && key !== 'home' && key !== 'end') return;
  event.preventDefault();
  move(key === 'home' ? 0 : key === 'end' ? size - 1 : (index + delta + size) % size);
}

export function Agents({ agents, defaultView = 'grid', defaultOpen = 'builder', className, loading, empty, onPause, onMessage, onCreate, onNavigate }: AgentsProps) {
  const id = useId();
  const [view, setView] = useState(defaultView);
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState(defaultOpen);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [nav, setNav] = useState<'default' | 'open' | 'collapsed'>('default');
  const [creating, setCreating] = useState(false);
  const [newId, setNewId] = useState<string | null>(null);
  const activation = useRef<HTMLButtonElement | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const tabNodes = useRef<(HTMLButtonElement | null)[]>([]);
  const viewNodes = useRef<(HTMLButtonElement | null)[]>([]);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const visible = empty || loading ? [] : agents;
  const filtered = filter === 'all' ? visible : visible.filter(item => item.status === filter);
  const agent = visible.find(item => item.id === open);
  const counts = { all: visible.length, working: 0, idle: 0, paused: 0 };
  for (const item of visible) counts[item.status]++;
  const select = (agentId: string, trigger?: HTMLButtonElement) => { detailTrigger.current = trigger ?? null; setOpen(agentId); setMobileDetail(true); };
  const close = () => { detailTrigger.current?.focus(); setOpen(null); setMobileDetail(false); };
  const newButton = (compact: boolean) => <button type="button" className={`ags-primary${compact ? ' ags-create' : ''}`} aria-label="New agent" disabled={!onCreate || loading} onClick={event => { activation.current = event.currentTarget; setCreating(true); }}><span aria-hidden="true">＋</span> <span>New agent</span></button>;
  const navItems = (items: string[][]) => items.map(([icon, label]) => <button type="button" key={label} aria-current={label === 'Agents' ? 'page' : undefined} title={label} onClick={() => onNavigate?.(label)}><span aria-hidden="true">{icon}</span><span>{label}</span>{label === 'Inbox' && <small>2</small>}</button>);
  return <div className={['ags', className].filter(Boolean).join(' ')} data-nav={nav} data-detail={Boolean(agent || loading || visible.length === 0)} data-mobile-detail={mobileDetail && Boolean(agent)}>
    <nav className="ags-sidebar" aria-label="Workspace">
      <header><button type="button" title="Fieldwork" onClick={() => onNavigate?.('Workspace')}><span className="ags-workspace-mark">F</span><strong>Fieldwork</strong><small>⌄</small></button><button type="button" title={nav === 'collapsed' ? 'Expand sidebar' : 'Collapse sidebar'} aria-label={nav === 'collapsed' ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setNav(nav === 'collapsed' ? 'default' : 'collapsed')}>{panelIcon}</button></header>
      <button className="ags-search" type="button" title="Search" onClick={() => onNavigate?.('Search')}><span aria-hidden="true">⌕</span><span>Search…</span><kbd>⌘K</kbd></button>
      <div className="ags-nav-group">{navItems(primaryNav)}</div><div className="ags-nav-group"><p>Workspace</p>{navItems(workspaceNav)}</div>
      <button className="ags-user" type="button" title="Alex Morgan" onClick={() => onNavigate?.('Profile')}><span className="ags-avatar">AM</span><span>Alex Morgan</span><small>⌄</small></button>
    </nav>
    <main className="ags-main" aria-label="Agents" aria-busy={loading || undefined}>
      <div className="ags-toolbar">
        <div className="ags-filters" role="tablist" aria-label="Agent status">{filters.map(([key, label], i) => <button type="button" key={key} ref={node => { tabNodes.current[i] = node; }} role="tab" id={`${id}-${key}`} aria-controls={`${id}-agents`} aria-selected={key === filter} tabIndex={key === filter ? 0 : -1} onClick={() => setFilter(key)} onKeyDown={event => navigateKeys(event, i, filters.length, next => { setFilter(filters[next][0]); tabNodes.current[next]?.focus(); }, ['arrowleft'], ['arrowright'])}>{label}{!loading && <> <small>{counts[key]}</small></>}</button>)}</div>
        <div className="ags-tools">
          <button type="button" className="ags-icon ags-mobile-nav" aria-label={nav === 'open' ? 'Close sidebar' : 'Open sidebar'} onClick={() => setNav(nav === 'open' ? 'default' : 'open')}>{panelIcon}</button>
          <div className="ags-view-switch" role="radiogroup" aria-label="View">{views.map((value, i) => <button type="button" key={value} ref={node => { viewNodes.current[i] = node; }} role="radio" aria-checked={view === value} aria-label={value === 'grid' ? 'Grid' : 'List'} title={value === 'grid' ? 'Grid' : 'List'} tabIndex={value === view ? 0 : -1} onClick={() => setView(value)} onKeyDown={event => navigateKeys(event, i, views.length, next => { setView(views[next]); viewNodes.current[next]?.focus(); }, ['arrowleft', 'arrowup'], ['arrowright', 'arrowdown'])}>{viewIcons[value]}</button>)}</div>
          {newButton(true)}
          <button type="button" className="ags-icon ags-mobile-detail" aria-label="Open agent" disabled={!agent && !visible.length} onClick={event => { const id = agent?.id ?? visible[0]?.id; if (id) select(id, event.currentTarget); }}>{panelIcon}</button>
        </div>
      </div>
      <div className="ags-scroll" role="tabpanel" id={`${id}-agents`} aria-labelledby={`${id}-${filter}`}>
        {loading ? <><span className="ags-sr-only">Loading agents</span><div className="ags-cards ags-grid" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <div className="ags-placeholder" key={i}><i/><i/><i/></div>)}</div></> : filtered.length ? <ul className={`ags-cards ags-${view}`}>
          {filtered.map((item, i) => <li key={item.id}><button type="button" ref={node => { cards.current[i] = node; }} className="ags-card" data-status={item.status} data-new={newId === item.id || undefined} onAnimationEnd={event => { if (event.target === event.currentTarget && newId === item.id) setNewId(null); }} aria-current={item.id === open ? 'true' : undefined} aria-label={`${item.name}${item.role ? `, ${item.role}` : ''}. ${activity(item)}`} onClick={event => select(item.id, event.currentTarget)} onKeyDown={event => navigateKeys(event, i, filtered.length, next => cards.current[next]?.focus(), ['k', 'arrowleft', 'arrowup'], ['j', 'arrowright', 'arrowdown'])}>
            <span className="ags-identity"><Mark color={item.color} /><span><strong>{item.name}</strong><span className="ags-role">{item.role}</span></span></span>
            <span className="ags-badge" data-status={item.status}>{statusLabel(item.status)}</span>
            <span className="ags-apps"><span className="ags-app-icons" aria-hidden="true">{item.apps?.slice(0, 3).map(app => <i key={app} data-app={app} title={app}>{({ GitHub: '◕', Linear: '◒', Slack: '✣', Drive: '▲', Gmail: 'Ⓜ', HubSpot: '❉', Stripe: '$', Notion: 'ℕ' } as Record<string, string>)[app] ?? app.slice(0, 1)}</i>)}</span>Access to {item.apps?.length ?? 0} apps</span>
            <span className="ags-stats"><span className="ags-model"><Model name={item.model} /></span><span className="ags-numbers">{item.runs} runs<span className="ags-cost">€{Math.round(item.cost)}</span></span></span>
          </button></li>)}
        </ul> : <div className="ags-empty"><strong>{visible.length ? `No ${filter} agents` : 'No agents yet'}</strong>{!visible.length && <><p>An agent works for you in the background – give it a job, the apps it may use, and it reports back here.</p>{newButton(false)}</>}</div>}
      </div>
      <span className="ags-sr-only" aria-live="polite">{!loading && `${counts.working} working, ${counts.idle} idle, ${counts.paused} paused`}</span>
    </main>
    {(agent || loading || !visible.length) && <aside className="ags-detail" aria-label="Agent details"><header><span>{agent ? <>♧ &nbsp;{agent.name}</> : 'Agent'}</span>{agent && <button type="button" className="ags-icon" aria-label="Close agent" title="Close agent" onClick={close}>×</button>}</header>
      {loading ? <div className="ags-detail-body ags-placeholder" aria-hidden="true"><i/><i/><i/><i/><i/></div> : agent ? <Details key={agent.id} agent={agent} onPause={onPause} onMessage={onMessage} onNavigate={onNavigate} /> : <div className="ags-empty"><strong>Nothing open</strong><p>Pick an agent to see what it does, what it can use and what it worked on.</p></div>}
    </aside>}
    {creating && <CreateAgent onClose={() => { setCreating(false); activation.current?.focus(); }} onCreate={item => { onCreate?.(item); setFilter('all'); setNewId(item.id); select(item.id, activation.current ?? undefined); }} />}
  </div>;
}
