import type { ComponentType } from 'react';

export type Theme = 'light' | 'dark';

/** Documentation shown on the showcase detail page. Written in our own words from the public demo behaviour. */
export type AgentMeta = {
  slug: string;
  title: string;
  description: string;
  whenToUse?: string[];
  whenNotToUse?: string[];
  api?: { name: string; props: { prop: string; type: string; default?: string; description: string }[] }[];
  accessibility?: string[];
  motion?: string[];
  responsive?: string[];
  /** shadcn/ui primitives the component is built on (for the docs page). */
  primitives?: string[];
};

export type Evaluation = {
  slug: string;
  round: number;
  verdict: 'match' | 'close' | 'off';
  score: number; // 0-100
  date: string;
  notes: string[];
};

export type DemoModule = { default: ComponentType<{ theme: Theme }> };
