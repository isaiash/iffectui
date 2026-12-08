import { useCallback, useEffect, useState } from 'react';
import type { Theme } from '../../types';
import { AgentFinder, type FinderAction, type FinderAgent, type FinderFile } from './agent-finder';

/* The run from the affectUI preview: shipping v2.4 with an invoice rounding fix. */
const RUN: FinderAgent[] = [
  {
    id: 'planner', name: 'Planner', status: 'running', model: 'Claude Opus 5.5', logo: 'claude', mark: '000111111',
    task: 'Ship v2.4 – the invoice rounding fix, its changelog and the help article.', tokens: 48210, cost: 1.42, updated: 'Now', progress: 0.38,
    children: [
      {
        id: 'researcher', name: 'Researcher', status: 'done', model: 'Claude Sonnet 5.5', logo: 'claude',
        task: 'Find why invoice totals sometimes differ by a cent.', tokens: 18240, cost: 0.21, updated: 'Today, 09:12',
        files: [
          { id: 'search-code', name: 'search_code.json', logo: 'github', tool: 'github.search_code', detail: '“round(” in billing/ – 14 matches in 6 files.', size: '18 KB', duration: '1.2 s', updated: 'Today, 09:04',
            request: '{\n  "q": "round( path:billing/",\n  "repo": "acme/app"\n}',
            response: '{\n  "total_count": 14,\n  "items": [\n    "billing/totals.ts:42",\n    "billing/totals.ts:88",\n    "billing/tax.ts:17",\n    "…11 more"\n  ]\n}' },
          { id: 'billing-thread', name: '#billing thread.pdf', logo: 'slack', tool: 'slack.read_thread', detail: 'Three customers reporting a cent off since the 2.3 release.', size: '96 KB', duration: '0.8 s', updated: 'Today, 09:06',
            request: '{ "channel": "#billing", "ts": "1764058210.4" }',
            response: '3 customers: “Invoice says $48.01, the PDF says $48.00.”\nFirst report: Nov 18, the day 2.3 shipped.' },
          { id: 'billing-rules', name: 'Billing rules.pdf', logo: 'notion', tool: 'notion.fetch_page', detail: 'How taxes and discounts round today.', size: '1.4 MB', duration: '1.6 s', updated: 'Today, 09:09',
            request: '{ "page": "Billing rules" }',
            response: 'Taxes are added per line, then rounded.\nDiscounts are applied before tax.' },
        ],
      },
      {
        id: 'spec-writer', name: 'Spec Writer', status: 'done', model: 'Claude Sonnet 5.5', logo: 'claude',
        task: 'Write the spec for rounding once per invoice.', tokens: 9120, cost: 0.11, updated: 'Today, 09:24',
        files: [
          { id: 'rounding-spec', name: 'Rounding spec.md', logo: 'notion', tool: 'notion.create_page', detail: 'Round once per invoice, half to even, after tax.', size: '8 KB', duration: '1.1 s', updated: 'Today, 09:24',
            request: '{\n  "parent": "Specs",\n  "title": "Rounding spec"\n}',
            response: 'Round once per invoice, after tax,\nhalf to even. Lines keep full precision.' },
        ],
      },
    ],
    files: [
      { id: 'release-plan', name: 'Release plan.pdf', logo: 'notion', tool: 'notion.create_page', detail: 'Five steps from the fix to production, with who signs off.', size: '212 KB', duration: '2.1 s', updated: 'Today, 08:58',
        request: '{\n  "parent": "Launch v2.4",\n  "title": "Release plan"\n}',
        response: 'Created page “Release plan”\n1. Fix rounding – Coder\n2. Changelog & help – Writer\n3. Review PR #482 – Reviewer\n4. Backfill 4,812 invoices – Migrator\n5. Staging, then production – Release' },
      { id: 'bil-482', name: 'BIL-482.json', logo: 'linear', tool: 'linear.get_issue', detail: 'Invoice totals off by 1¢ when a line has three decimals.', size: '6 KB', duration: '0.4 s', updated: 'Today, 08:52',
        request: '{ "id": "BIL-482" }',
        response: '{\n  "title": "Invoice total off by 1¢",\n  "priority": "High",\n  "reports": 3,\n  "label": "billing"\n}' },
    ],
  },
  {
    id: 'coder', name: 'Coder', status: 'running', model: 'GPT-5.5 Codex', logo: 'openai', mark: '101101010',
    task: 'Round once per invoice instead of per line, with tests.', tokens: 126400, cost: 2.864, updated: 'Now', progress: 0.51,
    children: [
      {
        id: 'test-runner', name: 'Test Runner', status: 'running', model: 'GPT-5.5 mini', logo: 'openai',
        task: 'Run the billing suite on every change.', tokens: 12880, cost: 0.075, updated: 'Now', progress: 0.7,
        files: [
          { id: 'billing-suite', name: 'billing-suite.log', logo: 'shell', tool: 'shell.run', detail: 'npm test billing – 312 passed, running the last 24.', size: '64 KB', duration: '38 s', updated: 'Now',
            request: '$ npm test -- billing',
            response: 'PASS billing/totals.test.ts (88)\nPASS billing/tax.test.ts (64)\nPASS billing/invoice.test.ts (160)\nRUNS billing/backfill.test.ts …' },
        ],
      },
      {
        id: 'linter', name: 'Linter', status: 'done', model: 'GPT-5.5 mini', logo: 'openai',
        task: 'Keep the diff clean.', tokens: 2410, cost: 0.01, updated: 'Today, 10:02',
        files: [
          { id: 'lint-report', name: 'lint-report.json', logo: 'github', tool: 'github.check_run', detail: 'No problems in the changed files.', size: '3 KB', duration: '4.2 s', updated: 'Today, 10:02',
            request: '{ "check": "lint", "ref": "fix/invoice-rounding" }',
            response: '{ "conclusion": "success", "problems": 0 }' },
        ],
      },
      {
        id: 'migrator', name: 'Migrator', status: 'waiting', model: 'GPT-5.5', logo: 'openai',
        task: 'Backfill rounded totals for 4,812 open invoices – waiting for your OK.', tokens: 6720, cost: 0.09, updated: '4 min ago',
        children: [
          {
            id: 'schema-diff', name: 'Schema Diff', status: 'done', model: 'GPT-5.5 mini', logo: 'openai',
            task: 'Compare the invoices table before and after.', tokens: 1880, cost: 0.01, updated: 'Today, 10:11',
            files: [
              { id: 'invoices-diff', name: 'invoices.diff', logo: 'github', tool: 'github.compare', detail: 'One new column, rounded_total, nullable.', size: '2 KB', duration: '0.6 s', updated: 'Today, 10:11',
                request: '{ "base": "main", "head": "fix/invoice-rounding", "path": "db/schema" }',
                response: '+ rounded_total numeric(12, 2) NULL' },
            ],
          },
        ],
        files: [
          { id: 'backfill-plan', name: 'Backfill plan.pdf', logo: 'linear', tool: 'linear.create_issue', detail: 'BIL-490 – 4,812 open invoices, in batches of 500.', size: '148 KB', duration: '0.9 s', updated: '4 min ago',
            request: '{\n  "team": "BIL",\n  "title": "Backfill rounded totals"\n}',
            response: 'Created BIL-490\n4,812 open invoices, 10 batches of 500.\nNeeds your OK before it writes.' },
        ],
      },
    ],
    files: [
      { id: 'pr-482', name: 'PR 482.diff', logo: 'github', tool: 'github.create_pull_request', detail: 'billing/totals.ts and 4 tests – +128 −41.', size: '24 KB', duration: '2.8 s', updated: 'Today, 10:06',
        request: '{\n  "head": "fix/invoice-rounding",\n  "base": "main",\n  "title": "Round once per invoice"\n}',
        response: '{\n  "number": 482,\n  "files": 5,\n  "additions": 128,\n  "deletions": 41\n}' },
    ],
  },
  {
    id: 'writer', name: 'Writer', status: 'waiting', model: 'Gemini 3 Pro', logo: 'gemini', mark: '111000111',
    task: 'The changelog entry and the help article – waiting for the two screenshots the Screenshot Bot couldn\'t take.', tokens: 22650, cost: 0.34, updated: 'Today, 10:47',
    children: [
      {
        id: 'translator', name: 'Translator', status: 'done', model: 'Gemini 3 Flash', logo: 'gemini',
        task: 'German, French and Japanese.', tokens: 15200, cost: 0.06, updated: 'Today, 10:52',
        files: [
          { id: 'hilfeartikel', name: 'Hilfeartikel.md', logo: 'notion', tool: 'notion.create_page', detail: 'German.', size: '13 KB', duration: '1.2 s', updated: 'Today, 10:49',
            request: '{ "title": "Warum sich Ihre Rechnungssumme geändert hat" }',
            response: 'Created – 452 words.' },
          { id: 'help-ja', name: 'ヘルプ記事.md', logo: 'notion', tool: 'notion.create_page', detail: 'Japanese.', size: '15 KB', duration: '1.4 s', updated: 'Today, 10:52',
            request: '{ "title": "請求書の合計が変わった理由" }',
            response: 'Created – 1,210 characters.' },
        ],
      },
      {
        id: 'screenshot-bot', name: 'Screenshot Bot', status: 'failed', model: 'Gemini 3 Flash', logo: 'gemini',
        task: 'Capture the new invoice view – the staging login expired.', tokens: 3110, cost: 0.02, updated: 'Today, 10:47',
        files: [
          { id: 'staging-login', name: 'staging-login.log', logo: 'browser', tool: 'browser.open', detail: 'staging.example.com/login – the session expired, 401.', size: '4 KB', duration: '12 s', updated: 'Today, 10:47', failed: true,
            request: 'GET https://staging.example.com/invoices/INV-2041',
            response: '401 Unauthorized\nThe session expired at 10:41.\nScreenshot not taken – sign in again and retry.' },
        ],
      },
    ],
    files: [
      { id: 'help-article', name: 'Help article.md', logo: 'notion', tool: 'notion.update_page', detail: '“Why your invoice total changed” – 420 words.', size: '12 KB', duration: '1.3 s', updated: 'Today, 10:40',
        request: '{ "page": "Why your invoice total changed" }',
        response: 'Updated – 420 words, 2 screenshots missing.' },
    ],
  },
  { id: 'reviewer', name: 'Reviewer', status: 'waiting', model: 'Claude Opus 5.5', logo: 'claude', mark: '101010101', task: 'Review PR #482 once the tests pass.', tokens: 0, cost: 0, updated: 'Queued' },
  {
    id: 'release', name: 'Release', status: 'idle', model: 'Claude Sonnet 5.5', logo: 'claude', mark: '111101000',
    task: 'Deploy to staging, then production after sign-off.', tokens: 0, cost: 0, updated: 'Not started',
    children: [
      { id: 'deploy-bot', name: 'Deploy Bot', status: 'idle', model: 'Claude Sonnet 5.5', logo: 'claude', task: 'Vercel – staging and production.', tokens: 0, cost: 0, updated: 'Not started' },
    ],
  },
  { id: 'support', name: 'Support Agent', status: 'idle', model: 'Gemini 3 Flash', logo: 'gemini', mark: '111111000', task: 'Answer billing questions after the release.', tokens: 0, cost: 0, updated: 'Not started' },
];

/** What the running agents add on every tick of the 1.6 s clock; the loop restarts after 18 ticks. */
const LIVE: Record<string, { progress: number; tokens: number; cost: number }> = {
  planner: { progress: 0.03, tokens: 312, cost: 0.01 },
  coder: { progress: 0.017, tokens: 1240, cost: 0.029 },
  'test-runner': { progress: 0.015, tokens: 220, cost: 0.001 },
};
const TICK_MS = 1600;
const TICKS = 18;

const baseOf = new Map<string, FinderAgent>();
(function index(list: FinderAgent[]) { for (const a of list) { baseOf.set(a.id, a); index(a.children ?? []); } })(RUN);

function mapTree(list: FinderAgent[], fn: (a: FinderAgent) => FinderAgent | null): FinderAgent[] {
  const out: FinderAgent[] = [];
  for (const a of list) {
    const m = fn(a);
    if (!m) continue;
    out.push(m.children ? { ...m, children: mapTree(m.children, fn) } : m);
  }
  return out;
}

export default function Demo({ theme }: { theme: Theme }) {
  const [agents, setAgents] = useState<FinderAgent[]>(RUN);

  // Live run: progress bars grow and tokens count up while agents run.
  useEffect(() => {
    let k = 0;
    const id = window.setInterval(() => {
      k = (k + 1) % TICKS;
      setAgents((list) => mapTree(list, (a) => {
        const live = LIVE[a.id], base = baseOf.get(a.id);
        if (!live || !base || a.status !== 'running') return a;
        return { ...a, progress: (base.progress ?? 0) + live.progress * k, tokens: (base.tokens ?? 0) + live.tokens * k, cost: (base.cost ?? 0) + live.cost * k };
      }));
    }, TICK_MS);
    return () => clearInterval(id);
  }, []);

  const onAction = useCallback((action: FinderAction, agent: FinderAgent | null, file?: FinderFile) => {
    if (!agent) return;
    setAgents((list) => {
      if (file) {
        if (action === 'remove') return mapTree(list, (a) => (a.id === agent.id ? { ...a, files: a.files?.filter((f) => f.id !== file.id) } : a));
        if (action === 'retry') return mapTree(list, (a) => (a.id === agent.id ? { ...a, files: a.files?.map((f) => (f.id === file.id ? { ...f, failed: false } : f)) } : a));
        return list;
      }
      switch (action) {
        case 'pause': return mapTree(list, (a) => (a.id === agent.id ? { ...a, status: 'idle' } : a));
        case 'start': return mapTree(list, (a) => (a.id === agent.id ? { ...a, status: 'running', updated: 'Now' } : a));
        case 'restart': return mapTree(list, (a) => (a.id === agent.id ? { ...a, status: 'running', progress: 0, updated: 'Now' } : a));
        case 'retry': return mapTree(list, (a) => (a.id === agent.id ? { ...a, status: 'running', progress: undefined, updated: 'Now' } : a));
        case 'remove': return mapTree(list, (a) => (a.id === agent.id ? null : a));
        case 'duplicate': {
          const copy: FinderAgent = { ...agent, id: `${agent.id}-copy-${Date.now().toString(36)}`, name: `${agent.name} copy`, status: 'idle', children: undefined, files: undefined, tokens: 0, cost: 0, progress: undefined, updated: 'Not started' };
          const insert = (l: FinderAgent[]): FinderAgent[] => l.flatMap((a) => (a.id === agent.id ? [a, copy] : [a.children ? { ...a, children: insert(a.children) } : a]));
          return insert(list);
        }
        default: return list;
      }
    });
  }, []);

  return (
    <div data-theme={theme} className="grid h-[488px] w-full content-center">
      <AgentFinder
        agents={agents}
        title="Launch v2.4"
        subtitle="Started today, 08:52 · running for 1 h 48 min"
        onAction={onAction}
      />
    </div>
  );
}
