import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ToolCallCard as Clean } from '../vendor/affectui/components/tool-call-card-clean';
import { ToolCallCard as Classic } from '../vendor/affectui/components/tool-call-card';
import { DecisionInbox as CleanInbox } from '../vendor/affectui/components/decision-inbox-clean';
import { DecisionInbox as ClassicInbox } from '../vendor/affectui/components/decision-inbox';
import { ThinkingLoader as CleanLoader } from '../vendor/affectui/components/thinking-loader-clean';
import { ThinkingLoader as ClassicLoader } from '../vendor/affectui/components/thinking-loader';
import registry from '../vendor/affectui/registry-index.json';
import './gallery.css';
import { Website } from './site/site';

const agentDemos = import.meta.glob('./agent-management/*.demo.tsx', { eager: true, import: 'default' }) as Record<string, React.ComponentType>;
const demoSlugs = Object.keys(agentDemos).map((file) => file.split('/').at(-1)!.replace('.demo.tsx', '')).sort();
const demo = /^\/agents\/([a-z0-9-]+)\/?$/.exec(location.pathname)?.[1];

const preferred = ['tool-call-card-clean', 'tool-call-card', 'decision-inbox-clean', 'decision-inbox', 'thinking-loader-clean', 'thinking-loader', 'agent-team'];
const names = registry.items.map(({name}) => name);
const items = [...preferred, ...names.filter((name) => !preferred.includes(name)).sort()];

function Gallery() {
  const [classic, setClassic] = useState(false);
  const [dark, setDark] = useState(false);
  const Tool = classic ? Classic : Clean;
  const Inbox = classic ? ClassicInbox : CleanInbox;
  const [decisionEvent, setDecisionEvent] = useState({ text: '', count: 0 });
  const Loader = classic ? ClassicLoader : CleanLoader;
  const [phase, setPhase] = useState(0);
  const [done, setDone] = useState(false);
  return <main data-theme={dark ? 'dark' : 'light'}>
    <h1>iffectui</h1>

    <label><input type="checkbox" checked={classic} onChange={(e) => setClassic(e.target.checked)} /> Classic</label>{' '}
    <label><input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} /> Dark</label>
    <h2>Agent tools</h2>
    <section data-testid="tool-preview" aria-label="Tool call preview">
      <Tool name="lookup_inventory" status="success" duration={960} args={{sku: 'A17'}} result={{inStock: true}} />
    </section>
    <h2>Decisions</h2>
    <section data-testid="decision-preview" aria-label="Decision preview">
      <Inbox decisions={[{ id: 'review', title: 'Review inventory report?', detail: 'A17 · ready', primary: 'Approve', secondary: 'Reject' }]}
        onDecide={(decision, answer) => setDecisionEvent((prev) => ({ text: `${decision.id}:${answer}`, count: prev.count + 1 }))} />
      <span data-testid="decision-event" hidden>{`${decisionEvent.text}:${decisionEvent.count}`}</span>
    </section>
    <h2>Working state</h2>
    <section data-testid="thinking-preview" aria-label="Thinking preview">
      <Loader phases={['Thinking', 'Reading']} phase={phase} done={done} doneLabel="Ready" />
      <div><button onClick={() => setPhase(1)}>Next phase</button>{' '}
      <button onClick={() => setDone(true)}>Finish</button></div>
    </section>
    {demoSlugs.length > 0 && <><h2>Agent management</h2><nav aria-label="Agent management">{demoSlugs.map((slug) => <a key={slug} href={`/agents/${slug}`}>{slug}</a>)}</nav></>}
    <h2>Installable source</h2>
    <ul>{items.map((name) => <li key={name}><a data-registry-item href={`/r/${name}.json`}>{name}</a></li>)}</ul>
  </main>;
}

const Demo = demo ? agentDemos[`./agent-management/${demo}.demo.tsx`] : undefined;
const query = new URLSearchParams(location.search);
if (Demo && ['light', 'dark'].includes(query.get('theme') ?? '')) {
  document.documentElement.dataset.theme = query.get('theme')!;
  document.documentElement.style.colorScheme = query.get('theme')!;
}
if (Demo && query.get('embed') === '1') document.documentElement.dataset.embedded = 'true';
createRoot(document.getElementById('root')!).render(Demo ? <Demo /> : location.pathname === '/lab' ? <Gallery /> : <Website />);
