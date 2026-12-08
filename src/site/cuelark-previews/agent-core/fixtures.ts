import type { AgentTask } from '../../../agent-management/agent-inbox';

export function inboxTasks(): AgentTask[] {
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

import type { TreeAgent } from '../../../agent-management/agent-tree';

export const agentRoot: TreeAgent = { id: 'lead', name: 'Orchestrator', model: 'Opus 5.5', task: 'Launch the new pricing page by Friday', status: 'running', cost: .49, started: 0, tools: ['▦', 'N', '◇'], children: [
  { id: 'research', name: 'Researcher', model: 'Sonnet 5.5', task: 'Compare the pricing of five competitors', status: 'running', cost: .14, started: 7000, tools: ['N', '▦'], children: [
    { id: 'scraper', name: 'Scraper', model: 'Gemini 3.8 Flash', task: 'Read competitor pricing pages', status: 'done', cost: .03, started: 11000, ended: 33000, tools: ['N'] },
    { id: 'analyst', name: 'Analyst', model: 'Sonnet 5.5', task: 'Summarize 120 G2 reviews that mention price', status: 'waiting', ask: 'Include anonymized quotes in the pricing brief?', cost: .07, started: 21000, tools: ['◇', 'N'] },
  ] },
  { id: 'writer', name: 'Writer', model: 'Sonnet 5.5', task: 'Write the copy for the three plans', status: 'running', cost: .11, started: 12000, tools: ['N', '▦'] },
  { id: 'coder', name: 'Coder', model: 'GPT-6 Sol', task: 'Build the page and wire up checkout', status: 'running', cost: .17, started: 16000, tools: ['◇', '▦'], children: [
    { id: 'tester', name: 'Tester', model: 'GPT-6 Mini', task: 'Write and run the checkout tests', status: 'running', cost: .02, started: 29000, tools: ['◇'] },
  ] },
] };

import type { Handoff, HandoffAgent, HandoffTask } from '../../../agent-management/agent-handoff';

export const relayAgents: HandoffAgent[] = [
  { id: 'research', name: 'Researcher', model: 'Opus 5.5', description: 'Finds the sources, pulls the facts and decides the angle.', avatar: '✳', cost: 1.33 },
  { id: 'write', name: 'Writer', model: 'GPT-5', description: 'Turns the brief into a first draft in the team’s voice.', avatar: '◎', cost: .57 },
  { id: 'review', name: 'Reviewer', model: 'Gemini Pro', description: 'Checks every claim against its source before it ships.', avatar: '✦', cost: .30 },
];
const titles = ['Onboarding email', 'API release notes', 'Support macro for refunds'];
const items = [[['first-run.md', 'Where teams drop off', 'One step only'], ['Email draft', 'Tone: friendly']], [['endpoints.yaml', '3 examples', 'Write for integrators'], ['Draft v2', '3 examples']], [['50 good replies', 'refund-policy.md', '2 edge cases'], ['Macro draft', 'Tone: warm']]];
export const initialHandoffs: Handoff[] = titles.flatMap((task, i) => items[i].map((labels, lane) => ({
  id: `${i}-${lane}`, task, from: relayAgents[lane].id, to: relayAgents[lane + 1].id,
  items: labels.map((label, j) => ({ id: `${i}-${lane}-${j}`, label, kind: label.includes('.') ? 'file' : 'note', ...(label === '2 edge cases' ? { lost: true, why: 'The edge cases still needed verification.' } : {}) })),
})));
export const initialTasks: HandoffTask[] = [
  { id: 'reply', title: 'Reply to churned team', logo: '▦', status: 'working', agent: 'research', note: 'Reading sources' },
  { id: 'changelog', title: 'Changelog v2', status: 'todo', note: 'Waiting for the research brief' },
  { id: 'guide', title: 'Migration guide', status: 'todo' },
  { id: 'release', title: 'Release announcement', status: 'todo' },
  ...titles.map((title, i): HandoffTask => ({ id: `task-${i}`, title, logo: ['▤', '◈', '▦'][i], status: 'done' })),
];

import type { TraceSpan } from '../../../agent-management/trace-waterfall';

const tool = (id: string, name: string, detail: string, start: number, end: number, cost?: number): TraceSpan => ({ id, name, detail, kind: 'tool', status: 'done', start, end, cost, icon: '⌕' });
const llm = (id: string, name: string, model: string, start: number, end?: number, cost?: number, tokensIn?: number, tokensOut?: number): TraceSpan => ({ id, name, model, kind: 'llm', status: end === undefined ? 'running' : 'done', start, end, cost, tokensIn, tokensOut, icon: '✳' });
export const traceRoot: TraceSpan = { id: 'root', name: 'Orchestrator', model: 'Opus 5.5', icon: '✳', input: 'Launch the new pricing page by Friday', kind: 'agent', status: 'running', start: 0, children: [
  llm('plan', 'Plan the launch', 'Opus 5.5', 900, 7800, .12, 14000, 3400),
  { id: 'research', name: 'Researcher', model: 'Sonnet 5.5', kind: 'subagent', status: 'running', start: 8100, children: [
    tool('linear', 'web_search', 'Linear pricing', 9000, 14400, .005), tool('notion', 'web_search', 'Notion pricing', 9200, 16400, .005), tool('usage', 'Query plan usage', 'Postgres', 9800, 13300), tool('reviews', 'Read G2 reviews', '120 pages', 15000, 28000, .02), llm('summary', 'Summarize findings', 'Gemini 3.8 Flash', 28000, undefined, .009, 12200, 2400),
  ] },
  { id: 'writer', name: 'Writer', model: 'Sonnet 5.5', kind: 'subagent', status: 'running', start: 11400, children: [
    tool('voice', 'Read brand voice', 'Notion', 12000, 15600), tool('frames', 'Read pricing frames', 'Figma', 12300, 17400), llm('copy', 'Draft plan copy', 'Sonnet 5.5', 18000, undefined, .06, 20200, 4200),
  ] },
  { id: 'coder', name: 'Coder', model: 'GPT-6 Sol', kind: 'subagent', status: 'running', start: 15600, children: [
    tool('branch', 'Create branch', 'GitHub', 16200, 18300), { ...llm('write', 'Write pricing page', 'GPT-6 Sol', 18800, undefined, .12, 18400, 6100), input: 'Brand frames, plan copy and the existing pricing page' },
  ] },
] };
