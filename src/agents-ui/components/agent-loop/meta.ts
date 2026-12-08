import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-loop',
  title: 'Agent Loop',
  description: 'A run of agents moving through fixed steps – Plan, Build, QA, Review, Security – shown as a row of cards, with every time the run had to go back drawn as a counted arc underneath and the run\'s screenshots and logs tied to the step that made them.',
  whenToUse: [
    'Watching a pipeline of agents that works in set stages and returns to an earlier stage when one fails',
    'Answering "how often did this go back, and why?" at a glance – e.g. QA sent it back to Build twice',
    'Keeping a run\'s outputs – browser screenshots, build and scan logs – right beside the step that produced them',
  ],
  whenNotToUse: [
    'A single agent hopping freely between states – an Agent State Machine fits better',
    'Seeing how long each step took on a timeline – use a Trace Waterfall',
    'Agents that spawn sub-agents in a tree – use an Agent Tree',
  ],
  api: [
    {
      name: 'AgentLoop',
      props: [
        { prop: 'steps', type: 'LoopStep[]', description: 'The steps in order – { id, label, status, agent?, model?, logo?, summary?, time?, tokens?, progress?, runs?, tools? }.' },
        { prop: 'status', type: '"queued" | "running" | "done" | "failed"', description: 'Per step – running gets a soft blue wash and a progress bar, failed a red edge, queued is dimmed.' },
        { prop: 'agent', type: '{ id?, name?, color?, mark? }', description: 'Per step – who does it. The 3×3 pixel mark is derived from the id (or given as nine 0/1 characters) and drawn in the colour; colours default to a quiet palette.' },
        { prop: 'model / logo', type: 'string / ReactNode', description: 'Per step – the model and its maker\'s logo. Narrow cards show only the logo; the name is in the card.' },
        { prop: 'tools', type: '{ name, logo? }[]', description: 'Per step – overlapping logo tiles on the card, listed by name in its card.' },
        { prop: 'time / tokens / runs', type: 'number', description: 'Per step – ms spent, tokens used and how often it ran. Tokens are shortened (4.8K, 48K, 1.2M).' },
        { prop: 'progress', type: 'number', description: 'Per step – 0–1 on the running step; without it the bar sweeps.' },
        { prop: 'loops', type: 'LoopBack[]', description: '{ from, to, count, label?, reasons?, id? } – a return from a later step to an earlier (or the same) one, drawn as an arc with a count. count 0 draws it dashed.' },
        { prop: 'artifacts', type: 'LoopArtifact[]', description: '{ id, title, kind: "screenshot" | "log", step?, status?, src?, preview?, lines?, meta?, logo? } – tiles under the row, each tied to its step.' },
        { prop: 'title / subtitle / logo', type: 'string / string / ReactNode', default: '"Agent loop"', description: 'Header text; the logo sits before the grey subtitle (e.g. the repo).' },
        { prop: 'iteration', type: 'number', description: 'Shown in the header; defaults to 1 plus every time the run went back.' },
        { prop: 'onSelect', type: '(sel: { step } | { loop } | { artifact } | null) => void', description: 'Called when a card is opened or closed.' },
        { prop: 'formatTime', type: '(ms) => string', description: 'Time formatter – 12s, 2m 05s by default.' },
        { prop: 'children', type: 'ReactNode', description: 'Rendered under the artifacts.' },
      ],
    },
  ],
  accessibility: [
    'Every step, count and artifact is a real button with aria-expanded; its card is a labelled dialog',
    'A step is read as its name, position, status, model, summary, time and tokens, how often it ran and its tools',
    'A count is read as its trigger and route – "checks failed: QA back to Build, 2 times"',
    'The run state (Running · Build, Done, Failed) sits in a polite live region',
    'Tab goes through the steps, then the counts, then the artifacts; ←/→ (↑/↓ when stacked), Home and End move between steps',
    'A card opened from the keyboard takes focus; Esc closes it and focus returns to its button',
    'Lines, arcs and sparks are decorative and hidden from assistive tech; focus rings appear for keyboard use only',
  ],
  motion: [
    'Cards settle in one after another, taken arcs draw themselves and the counts pop in',
    'The running card shimmers, its agent mark twinkles, and its bar fills with a sheen and a bright leading edge',
    'Short blue sparks travel along the arcs the run has taken now and then; when the run goes back, one runs at once and the count rolls up',
    'Hovering a step fades unrelated arcs, counts and artifacts; hovering a count fades the steps it does not join',
    'prefers-reduced-motion switches every animation and transition off',
  ],
  responsive: [
    'Cards share the width between 124 and 260px each; when space runs out the gaps shrink first, then the row scales down – it never scrolls sideways',
    'Below about 560px the steps stack vertically and the arcs run down the right-hand side',
    'Each card keeps three fixed lines so nothing shifts as values change; long text is truncated',
    'Artifacts flow in a wrapping grid of 118–150px tiles',
    'Dark mode follows a .dark or data-theme="dark" ancestor',
  ],
  primitives: ['Popover', 'Badge', 'Button'],
};
