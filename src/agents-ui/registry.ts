import { lazy, type ComponentType } from 'react';
import type { AgentMeta, DemoModule, Evaluation, Theme } from './types';

/** Every "Agent *" component on affectui.com/components (Dec 2026), in library order. */
export const AGENT_SLUGS = [
  'agent-activity-log', 'agent-board', 'agent-branches', 'agent-checkpoints', 'agent-crew', 'agent-cursors',
  'agent-finder', 'agent-findings', 'agent-flame-graph', 'agent-fleet', 'agent-graph', 'agent-handoff',
  'agent-inbox', 'agent-issue-stack', 'agent-lanes', 'agent-ledger', 'agent-loop', 'agent-metro-map',
  'agent-monitor', 'agent-org-chart', 'agent-overlap-map', 'agent-plan', 'agent-queue', 'agent-recap',
  'agent-router', 'agent-sequence', 'agent-state-machine', 'agent-steering', 'agent-time-split', 'agent-timing',
  'agent-trail', 'agent-tree', 'agent-workbench',
] as const;
export type AgentSlug = typeof AGENT_SLUGS[number];

const titleOf = (slug: string) => slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

const metas = import.meta.glob<AgentMeta>('./components/*/meta.ts', { eager: true, import: 'meta' });
const demos = import.meta.glob<DemoModule>('./components/*/demo.tsx');
const sources = import.meta.glob<string>('./components/*/*.tsx', { query: '?raw', import: 'default' });
const evaluations = import.meta.glob<Evaluation>('./components/*/evaluation.json', { eager: true, import: 'default' });

const folder = (slug: string) => `./components/${slug}`;

export type AgentEntry = AgentMeta & { built: boolean; evaluation?: Evaluation };

export const entries: AgentEntry[] = AGENT_SLUGS.map((slug) => {
  const meta = metas[`${folder(slug)}/meta.ts`];
  return {
    slug,
    title: titleOf(slug),
    description: '',
    ...meta,
    built: Boolean(demos[`${folder(slug)}/demo.tsx`]),
    evaluation: evaluations[`${folder(slug)}/evaluation.json`],
  };
});

export const findEntry = (slug: string) => entries.find((e) => e.slug === slug);

const lazyDemos = new Map<string, ComponentType<{ theme: Theme }>>();
export function demoFor(slug: string) {
  const load = demos[`${folder(slug)}/demo.tsx`];
  if (!load) return undefined;
  if (!lazyDemos.has(slug)) lazyDemos.set(slug, lazy(load));
  return lazyDemos.get(slug)!;
}

/** Raw source of the component file (not the demo) for the Code tab. */
export function sourceFor(slug: string) {
  const load = sources[`${folder(slug)}/${slug}.tsx`];
  return load ? load() : Promise.resolve('');
}
