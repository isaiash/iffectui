import type { Theme } from '../../types';
import { AgentBranches, type BranchAgent, type BranchTask } from './agent-branches';

const agents: BranchAgent[] = [
  { id: 'lead', name: 'Report lead', tone: 'blue', base: 2_000, mark: '000111101' },
  { id: 'research', name: 'Market research', parent: 'lead', tone: 'purple', summary: 3_000, mark: '000111111' },
  { id: 'competitors', name: 'Competitors', parent: 'lead', tone: 'teal', summary: 2_500, mark: '000111111' },
  { id: 'voice', name: 'Customer voice', parent: 'lead', tone: 'orange', summary: 1_500, mark: '000111101' },
  { id: 'facts', name: 'Fact check', parent: 'lead', tone: 'pink', summary: 2_000, mark: '111101000' },
  { id: 'style', name: 'Style edit', parent: 'lead', tone: 'green', summary: 1_000, mark: '101000111' },
];

const tasks: BranchTask[] = [
  { id: 'plan', agent: 'lead', label: 'Plan', start: 0, end: 6, tokens: 5_000 },
  { id: 'search', agent: 'research', label: 'Search', start: 8, end: 14, tool: 'web.search', tokens: 8_000 },
  { id: 'read', agent: 'research', label: 'Read 12 sources', start: 14, end: 22, tool: 'web.fetch', tokens: 108_000 },
  { id: 'sum-r', agent: 'research', label: 'Sum up', start: 22, end: 25, tokens: 3_000 },
  { id: 'crawl', agent: 'competitors', label: 'Crawl 5 sites', start: 8, end: 18, tool: 'browser', tokens: 55_000 },
  { id: 'compare', agent: 'competitors', label: 'Compare pricing', start: 18, end: 28, tokens: 22_000 },
  { id: 'sum-c', agent: 'competitors', label: 'Sum up', start: 28, end: 32, tokens: 4_000 },
  { id: 'crm', agent: 'voice', label: 'Query CRM', start: 8, end: 13, tool: 'crm.query', tokens: 21_000 },
  { id: 'cluster', agent: 'voice', label: 'Cluster 1,284 tickets', start: 13, end: 23, tokens: 34_000 },
  { id: 'draft', agent: 'lead', label: 'Write the draft', start: 35, end: 46, tokens: 14_500 },
  { id: 'claims', agent: 'facts', label: 'Check 18 claims', start: 48, end: 55, tool: 'web.search', tokens: 30_000 },
  { id: 'tone', agent: 'style', label: 'Tone', start: 48, end: 52, tokens: 11_000 },
  { id: 'final', agent: 'lead', label: 'Final edit', start: 58, end: 64, tokens: 5_000 },
];

export default function Demo({ theme: _theme }: { theme: Theme }) {
  return (
    <div className="flex min-h-[448px] w-full items-center">
      <div className="w-full px-4">
        <AgentBranches title="Q4 market report" agents={agents} tasks={tasks} />
      </div>
    </div>
  );
}
