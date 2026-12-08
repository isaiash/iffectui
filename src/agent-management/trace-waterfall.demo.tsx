import { useEffect, useState } from 'react';
import { TraceWaterfall } from './trace-waterfall';
import type { TraceSpan } from './trace-waterfall';

const tool = (id: string, name: string, detail: string, start: number, end: number, cost?: number): TraceSpan => ({ id, name, detail, kind: 'tool', status: 'done', start, end, cost, icon: '⌕' });
const llm = (id: string, name: string, model: string, start: number, end?: number, cost?: number, tokensIn?: number, tokensOut?: number): TraceSpan => ({ id, name, model, kind: 'llm', status: end === undefined ? 'running' : 'done', start, end, cost, tokensIn, tokensOut, icon: '✳' });
const root: TraceSpan = { id: 'root', name: 'Orchestrator', model: 'Opus 5.5', icon: '✳', input: 'Launch the new pricing page by Friday', kind: 'agent', status: 'running', start: 0, children: [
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

export default function TraceWaterfallDemo() {
  const [dark, setDark] = useState(false);
  const [now, setNow] = useState(31000);
  useEffect(() => {
    const timer = setInterval(() => setNow(t => Math.min(t + 250, 44000)), 250);
    return () => clearInterval(timer);
  }, []);
  return <main className="itw-demo" data-theme={dark ? 'dark' : 'light'}>
    <a href="/">Gallery</a><h1>Trace Waterfall</h1><label><input type="checkbox" checked={dark} onChange={e => setDark(e.target.checked)} /> Dark</label>
    <div className="itw-stage"><TraceWaterfall root={root} now={now} /></div>
  </main>;
}
