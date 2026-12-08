import { useEffect, useRef, useState } from 'react';
import { AgentRunDetail, type TraceRun, type TraceStep } from './agent-run-detail';

const sample: TraceRun = {
  id: 'migration', title: 'Migrate users table', agent: { id: 'builder', name: 'Builder', color: '#2997ff' },
  model: 'Opus 5.5', startedAt: '12:49', total: 69.7, steps: [
    { id: 'plan', label: 'Plan the migration', kind: 'llm', start: 0, duration: 3.2, cost: .09, tokens: { in: 4200, out: 600 }, input: 'Plan a backward-compatible schema migration.', output: 'Split account data and preserve existing reads.' },
    { id: 'schema', label: 'Read the schema', kind: 'tool', app: 'GitHub', start: 3.2, duration: 1.4, input: 'db/schema.sql', output: 'Read the users table and its foreign keys.' },
    { id: 'history', label: 'Read 14 migrations', kind: 'tool', app: 'GitHub', start: 4.6, duration: 3.2 },
    { id: 'write', label: 'Write migration 0042', kind: 'llm', start: 7.8, duration: 6.3, cost: .41, tokens: { in: 18640, out: 2104 }, input: 'Write 0042_split_users with an up and a down step.\nCopy in batches of 5,000 and keep a view named users for old reads.', output: 'CREATE TABLE accounts (…);\n-- Copy existing rows in batches.\nCREATE VIEW users AS SELECT …;' },
    { id: 'pr', label: 'Open pull request #491', kind: 'tool', app: 'GitHub', start: 14.1, duration: .9 },
    { id: 'reviewer', label: 'Reviewer checks the diff', kind: 'agent', agent: 'Reviewer', start: 15.5, duration: 7.4 },
    { id: 'tests', label: 'Run the test suite', kind: 'tool', app: 'GitHub', start: 16, duration: 5.2, depth: 1 },
    { id: 'review', label: 'Write the review', kind: 'llm', start: 21.2, duration: 1.6, depth: 1 },
    { id: 'stage', label: 'Dry run on staging', kind: 'tool', app: 'Postgres', start: 24, duration: 5.1, failed: true, error: 'The staging migration timed out while waiting for a lock.', input: 'Dry-run migration 0042 against staging.', output: 'Lock timeout; transaction rolled back.' },
    { id: 'retry', label: 'Dry run on staging · retry', kind: 'tool', app: 'Postgres', start: 30.5, duration: 9.6 },
    { id: 'index', label: 'Add the missing index', kind: 'llm', start: 40.1, duration: 2.5 },
    { id: 'update', label: 'Update pull request #491', kind: 'tool', app: 'GitHub', start: 42.6, duration: .9 },
    { id: 'tests-again', label: 'Run the test suite again', kind: 'tool', app: 'GitHub', start: 44, duration: 5.4 },
    { id: 'guard', label: 'Guard checks the data rules', kind: 'agent', agent: 'Guard', start: 50, duration: 7.4 },
    { id: 'logs', label: 'Scan the logs for personal data', kind: 'tool', app: 'Postgres', start: 50.2, duration: 3.4, depth: 1 },
    { id: 'access', label: 'Check the access rules', kind: 'tool', app: 'GitHub', start: 53.6, duration: 3.2, depth: 1 },
    { id: 'final', label: 'Dry run on staging · final', kind: 'tool', app: 'Postgres', start: 62, duration: 7.7 },
  ] satisfies TraceStep[],
};

export default function RunDetailDemo() {
  const params = new URLSearchParams(location.search);
  const mode = params.get('state');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const offset = useRef(14.5);
  const [elapsed, setElapsed] = useState<number | undefined>(mode === null && !reduced() ? offset.current : undefined);
  const [replays, setReplays] = useState(0);
  const live = elapsed !== undefined;
  useEffect(() => {
    if (!live) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const next = offset.current + (performance.now() - start) / 1000;
      setElapsed(next < sample.total! ? next : undefined);
    }, 100);
    return () => window.clearInterval(timer);
  }, [live]);
  return <div data-theme={params.get('theme') === 'dark' ? 'dark' : undefined}>
    <AgentRunDetail run={sample} elapsed={elapsed} loading={mode === 'loading'} empty={mode === 'empty'} onStop={() => setElapsed(undefined)} onRerun={() => {
      if (reduced()) { setReplays(count => count + 1); return; }
      offset.current = 0;
      setElapsed(0);
    }} />
    <span className="ard-sr" aria-live="polite">{replays > 0 && `Run replayed (${replays}).`}</span>
  </div>;
}
