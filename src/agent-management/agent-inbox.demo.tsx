import React, { useState } from 'react';
import { AgentInbox, type AgentTask } from './agent-inbox';

function fixtures(): AgentTask[] {
  const now = Date.now();
  return [
    { id: 'migration', title: 'Migrate users table', description: 'Split users into accounts and profiles on Postgres 17. The dry run on staging passed.',
      agent: 'Opus 5.5', status: 'waiting', startedAt: now - 372_000, sources: 9, tools: 14, steps: [
        { label: 'Read schema and 14 migrations', time: '6m ago' },
        { label: 'Wrote migration 0042_split_users', time: '4m ago' },
        { label: 'Dry run on staging – no errors', time: '2m ago' },
        { label: 'Wants to run it on production', time: '1m ago' },
      ] },
    { id: 'contacts', title: 'Clean up CRM contacts', description: 'Matched 1,312 likely duplicates, then the merge hit the API rate limit.',
      agent: 'Haiku 5.5', status: 'failed', sources: 2, tools: 6, steps: [
        { label: 'Loaded 18,240 contacts', time: '9m ago' },
        { label: 'Matched 1,312 likely duplicates', time: '8m ago' },
        { label: 'Merge stopped – API rate limit (429)', time: '7m ago' },
      ] },
    { id: 'pr-review', title: 'Review PR #482', description: 'Billing webhooks: reading the diff and the test run, writing comments.',
      agent: 'Sonnet 5.5', status: 'running', startedAt: now - 220_000, sources: 12, tools: 21, steps: [
        { label: 'Read 12 changed files', time: '2m ago' },
        { label: 'Ran the test suite – 214 passed', time: '1m ago' },
        { label: 'Writing review comments', time: 'now' },
      ] },
    { id: 'release', title: 'Release notes v2.4', description: 'Grouping 23 merged pull requests into features and fixes.',
      agent: 'Sonnet 5.5', status: 'running', startedAt: now - 78_000, sources: 23, tools: 5, steps: [
        { label: 'Collected 23 merged pull requests', time: '1m ago' },
        { label: 'Drafting the highlights', time: 'now' },
      ] },
    { id: 'metrics', title: 'Weekly metrics digest', description: 'Pulled numbers from three dashboards and posted the summary to #metrics.',
      agent: 'Haiku 5.5', status: 'done', elapsed: 252, sources: 3, tools: 8, steps: [
        { label: 'Pulled numbers from 3 dashboards', time: '22m ago' },
        { label: 'Posted to #metrics', time: '18m ago' },
      ] },
  ];
}

export default function AgentInboxDemo() {
  const [tasks, setTasks] = useState(fixtures);
  const params = new URLSearchParams(location.search);
  const [variant, setVariant] = useState<'clean' | 'classic'>(() => params.get('variant') === 'classic' ? 'classic' : 'clean');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => params.get('theme') === 'dark' ? 'dark' : 'light');
  const [message, setMessage] = useState('');
  function update(task: AgentTask, action: 'approve' | 'reject' | 'retry') {
    setMessage('');
    setTasks(previous => previous.map(current => {
      if (current.id !== task.id) return current;
      const label = action === 'approve' ? 'Approved by you – running on production' :
        action === 'reject' ? 'Rejected by you' : 'Retrying with a slower pace';
      return { ...current, status: action === 'reject' ? 'failed' : 'running',
        startedAt: action === 'reject' ? undefined : Date.now() - (action === 'approve' ? 360_000 : 0),
        steps: [...(current.steps ?? []), { label, time: 'now' }],
      };
    }));
  }
  return <main className="ai-demo" data-theme={theme}>
    <div className="ai-demo-wrap">
      {params.get('embed') !== '1' && <div className="ai-demo-controls">
        <a href="/">← Gallery</a>
        <div role="radiogroup" aria-label="Style">
          {(['clean', 'classic'] as const).map(value => <label key={value}><input type="radio" name="inbox-style" checked={variant === value} onChange={() => setVariant(value)} />{value === 'clean' ? 'Clean' : 'Classic'}</label>)}
        </div>
        <div role="radiogroup" aria-label="Preview theme">
          {(['light', 'dark'] as const).map(value => <label key={value}><input type="radio" name="inbox-theme" checked={theme === value} onChange={() => setTheme(value)} />{value === 'light' ? 'Light' : 'Dark'}</label>)}
        </div>
      </div>}
      <AgentInbox tasks={tasks} variant={variant} defaultExpandedId="migration"
        onApprove={task => update(task, 'approve')} onReject={task => update(task, 'reject')} onRetry={task => update(task, 'retry')}
        onOpen={task => setMessage(`Opened ${task.title} (demo only).`)} />
      <p className="ai-demo-event" role="status" aria-label="Demo action">{message}</p>
    </div>
  </main>;
}
