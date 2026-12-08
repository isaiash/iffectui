import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-handoff',
  title: 'Agent Handoff',
  description: 'A relay of agents in a row with a column between each pair: every handoff lands there as a card saying what went along – and what got dropped on the way.',
  whenToUse: [
    'Agents that work one after another – research, then writing, then review – where people want to see what each one passed on',
    'Finding where context went missing in a multi-agent pipeline',
    'Letting someone push a task further down the relay and watch it travel',
  ],
  whenNotToUse: [
    'Agents running in parallel – Agent Lanes shows that better',
    'Who spawned whom – use Agent Tree',
  ],
  api: [
    {
      name: 'AgentHandoff',
      props: [
        { prop: 'agents', type: 'HandoffAgent[]', description: 'The relay, left to right: { id, name, model?, avatar?, description?, cost? }. Each card shows what the agent is for and the task it is on (from tasks).' },
        { prop: 'handoffs', type: 'Handoff[]', description: '{ id, from, to, task, items } – each one becomes a card in the column between from and to, newest on top. A new id sends a streak of light down its line before the card drops in.' },
        { prop: 'Handoff.items', type: 'HandoffItem[]', description: '{ id, label, kind?: "file" | "source" | "fact" | "decision" | "note", lost?, why? } – lost items are struck through and open to show why.' },
        { prop: 'tasks', type: 'HandoffTask[]', description: '{ id, title, logo?, status: "todo" | "working" | "done" | "warning", agent?, note? } – cards find their task by title for the logo and its current state; a working task without an agent reads “Handing on”. The first agent shows the first todo task as Up next.' },
        { prop: 'onAssign', type: '(task, agent) => void', description: 'A card was dragged (or double-clicked, then given) to an agent right of its column. Update tasks and handoffs yourself – cards only travel down the relay.' },
        { prop: 'onRestore', type: '(handoff, item) => void', description: 'Shows “Add back” under a lost item’s reason.' },
        { prop: 'formatCost', type: '(amount: number) => string', default: '"$1.24"', description: 'Formats agent costs.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root; the --ah-* variables can be overridden there.' },
      ],
    },
  ],
  accessibility: [
    'Each column is a section and a list labelled “Handed from … to …”; each card’s items are a labelled list',
    'Cards are buttons with aria-expanded; lost items are buttons with aria-expanded that reveal the reason and Add back',
    'No dragging needed: double-click a card to pick it up (aria-pressed), then click or press Enter on a highlighted agent; Esc puts it back',
    'Agents are buttons named after the agent and its task; Enter or Space opens a small summary of that task',
    'Status is spelled out (Working / Idle, Handing on, With Writer, Looks good …) next to every icon',
  ],
  motion: [
    'A handoff sends a 48px streak of light with a soft glow down the rounded line into the column (1 s), the card drops in as it arrives, and the light carries on up to the next agent',
    'Status words, the agent’s current task and a card’s state swap with a short rise-and-blur (380 ms)',
    'Cards already in a column glide down to make room; an opened card unfolds its items with a staggered fade',
    'Running costs and notes shimmer; spinners turn while a task is on the move',
    'With prefers-reduced-motion cards and words simply appear and the light is left out',
  ],
  responsive: [
    'Agents and columns share one grid – two tracks per agent – so lines and cards stay aligned at any width',
    'Below 760px the agent status keeps only its icon; below 620px the relay stacks: agent, its handoffs, the next agent',
    'Every card keeps a fixed height – one line of task on an agent, three lines on a handoff – and columns fade out at the bottom',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Collapsible', 'Popover', 'Badge', 'Button'],
};
