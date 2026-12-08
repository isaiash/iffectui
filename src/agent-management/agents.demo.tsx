import React, { useState } from 'react';
import { Agents, type Agent } from './agents';

const sample: Agent[] = [
  { id: 'builder', name: 'Builder', role: 'Writes and ships code', status: 'working', doing: 'Running the migration on staging', color: '#0099ff', model: 'Opus 5.5', runs: 38, cost: 46.20, daily: [2,5,3,4,2,2,5,9,3,8,8,3,4,3], apps: ['GitHub','Linear','Slack'], instructions: 'Work in the Fieldwork monorepo. Keep changes small and write tests before shipping. Ask for approval before deploying to production. Dry-run migrations against staging and share the results before touching user data.', skills: ['Code review','Release notes','Spreadsheet analysis'], recent: [{ title: 'Migrate users table', state: 'working', at: 'now' }, { title: 'Fix flaky checkout test', state: 'done', at: '3 hours ago' }, { title: 'Billing webhooks', state: 'done', at: 'yesterday' }] },
  { id: 'reviewer', name: 'Reviewer', role: 'Reviews pull requests', status: 'working', doing: 'Writing comments on PR #482', color: '#ad4bff', model: 'Sonnet 5.5', runs: 64, cost: 22, apps: ['GitHub','Slack'] },
  { id: 'writer', name: 'Writer', role: 'Drafts posts, emails and notes', status: 'working', doing: 'Drafting the release highlights', color: '#ef3899', model: 'Sonnet 5.5', runs: 27, cost: 12, apps: ['Drive','Slack','Gmail'] },
  { id: 'ops', name: 'Ops', role: 'Keeps data and tools tidy', status: 'idle', color: '#0aaf9f', model: 'GPT-6 mini', runs: 112, cost: 9, apps: ['HubSpot','Stripe','GitHub'], lastRun: 'Today' },
  { id: 'researcher', name: 'Researcher', role: 'Reads widely, writes cited briefs', status: 'idle', color: '#f98429', model: 'Gemini 3.8 Pro', runs: 9, cost: 32, apps: ['Notion','Drive'], lastRun: 'Yesterday' },
  { id: 'support', name: 'Support', role: 'Answers customer questions', status: 'paused', color: '#aaa', model: 'Grok 5', runs: 0, cost: 0, apps: ['Gmail','Slack'] },
].map(agent => ({ owner: 'Alex Morgan', ...agent })) as Agent[];
const modes = ['Data', 'Loading', 'Empty'] as const;

export default function AgentsDemo() {
  const [agents, setAgents] = useState(sample);
  const [mode, setMode] = useState<typeof modes[number]>('Data');
  const [dark, setDark] = useState(false);
  const [notice, setNotice] = useState('');
  return <div className="ags-demo" data-theme={dark ? 'dark' : 'light'}>
    <Agents agents={mode === 'Empty' ? agents.filter(agent => !sample.some(item => item.id === agent.id)) : agents} loading={mode === 'Loading'}
      onCreate={agent => setAgents(items => [...items, agent])}
      onPause={(agent, paused) => setAgents(items => items.map(item => item.id === agent.id ? { ...item, status: paused ? 'paused' : 'idle' } : item))}
      onMessage={agent => setNotice(`Message ${agent.name} (demo only)`)} onNavigate={label => setNotice(`${label} (demo only)`)} />
    <footer className="ags-demo-controls">
      <div role="group" aria-label="Demo state">{modes.map(item => <button type="button" key={item} aria-pressed={mode === item} onClick={() => { setMode(item); setNotice(''); }}>{item}</button>)}</div>
      <div role="group" aria-label="Theme">{[false, true].map(value => <button key={String(value)} type="button" aria-pressed={dark === value} onClick={() => setDark(value)}>{value ? 'Dark' : 'Light'}</button>)}</div>
      {notice && <output className="ags-demo-notice">{notice} <button type="button" onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></output>}
    </footer>
  </div>;
}
