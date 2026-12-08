import registry from '../../vendor/affectui/registry-index.json';

export const sections = ['components', 'screens', 'blocks', 'illustrations', 'motion'] as const;
export type Section = typeof sections[number];
export type Theme = 'light' | 'dark';
export type Variant = 'clean' | 'classic';
export type Entry = { slug: string; section: Section; title: string; description: string; styles: string[]; demo?: boolean; screen?: boolean };
export const labels: Record<Section, string> = { components: 'Components', screens: 'Screens', blocks: 'Blocks', illustrations: 'Illustrations', motion: 'Motion' };
const sources = import.meta.glob('../../vendor/affectui/{components,blocks,illustrations,motion}/*.tsx');
const sourceText = import.meta.glob('../../vendor/affectui/{components,blocks,illustrations,motion}/*.tsx', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;
const byName = Object.fromEntries(Object.keys(sources).map((path) => [path.split('/').at(-1)!.slice(0, -4), path]));
const entries = new Map<string, Entry>();
for (const item of registry.items) {
  const slug = item.name.replace(/-clean$/, '');
  const section = byName[item.name].split('/').at(-2) as Section;
  const entry = entries.get(slug) ?? { slug, section, title: item.title.replace(/ \(Clean\)$/, ''), description: item.description, styles: [] };
  entry.styles.push(item.name);
  if (item.name === slug) { entry.title = item.title; entry.description = item.description; }
  entries.set(slug, entry);
}
const agentDemos = [
  ['components', 'agent-inbox', 'Agent Inbox', 'Review background tasks, approvals and failures in one place.'],
  ['components', 'agent-tree', 'Agent Tree', 'Follow agent branches, inspect their work and see what each branch costs.'],
  ['components', 'agent-handoff', 'Agent Handoff', 'Pass a task and its context between agents.'],
  ['components', 'agent-state-machine', 'Agent State Machine', 'Explore run states, transitions and approval gates.'],
  ['components', 'agent-steering', 'Agent Steering', 'Queue a note for an agent or interrupt its current step.'],
  ['components', 'agent-workbench', 'Agent Workbench', 'See the people, files and tools an agent is working with.'],
  ['components', 'trace-waterfall', 'Trace Waterfall', 'Inspect model calls, tool calls and sub-agents on a shared timeline.'],
  ['screens', 'agents', 'Agent / Agents', 'Browse agents, open a profile and create an agent.'],
  ['screens', 'agent-run-detail', 'Agent / Run Detail', 'See what happened on an agent run and inspect each step.'],
  ['screens', 'agent-step-inspector', 'Agent / Step Inspector', 'Compare input and output, and review the result for one item.'],
  ['screens', 'agent-tasks', 'Agent / Tasks', 'Browse agent work and open task artifacts.'],
  ['screens', 'agent-activity', 'Agent / Activity', 'Review agent actions over time.'],
] as const;
for (const [section, slug, title, description] of agentDemos) entries.set(slug, { section, slug, title, description, styles: [], demo: true, screen: section === 'screens' });
export const catalog = Array.from(entries.values());
export const findEntry = (slug: string) => entries.get(slug);
export const hrefFor = (entry: Entry) => `/${entry.section}/${entry.slug}`;
export const selectedName = (entry: Entry, variant: Variant) => variant === 'clean' && entry.styles.includes(`${entry.slug}-clean`) ? `${entry.slug}-clean` : entry.styles.includes(entry.slug) ? entry.slug : entry.styles[0];
export const loadSource = (name: string) => sourceText[byName[name]]?.();
export const loadComponent = (name: string) => sources[byName[name]]?.() as Promise<Record<string, any>> | undefined;
export const featured = ['agent-inbox', 'tool-call-card', 'thinking-loader', 'agent-tree', 'decision-inbox', 'trace-waterfall', 'agent-handoff', 'agent-steering', 'agent-workbench'];
export const ordered = (items: Entry[]) => [...items].sort((a, b) => { const rank = (item: Entry) => featured.includes(item.slug) ? featured.indexOf(item.slug) : featured.length; return rank(a) - rank(b) || a.title.localeCompare(b.title); });
