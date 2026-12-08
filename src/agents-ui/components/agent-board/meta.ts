import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-board',
  title: 'Agent Board',
  description:
    'A three-row map of your agents, the projects they touch and what the work produces, with a line per agent–project pair and red cards where a person has to sign off.',
  whenToUse: [
    'A team or a person runs several agents across a handful of projects and wants one overview of who touched what.',
    'You want to show where work ends up (PRs, tickets, docs, replies) next to where it happened.',
    'Some steps need a human sign-off and should stand out on the same screen as the activity.',
  ],
  whenNotToUse: [
    'Many projects or agents (more than about five per row) – the lines become unreadable; use a list or a table.',
    'You need the full history of each update – pair it with an activity log instead.',
    'A single agent on a single project – a simple feed says more.',
  ],
  api: [
    {
      name: 'AgentBoard',
      props: [
        { prop: 'agents', type: 'BoardAgent[]', description: '{ id, name, logo?, tone?, status? } – the top row. tone colours the agent’s lines, sparks and bars; a missing logo falls back to a pixel mark.' },
        { prop: 'projects', type: 'BoardProject[]', description: '{ id, name, source?, logo?, needs? } – the middle row. needs { agent?, text } flips the card to its red “Needs you” state with a Review button.' },
        { prop: 'outputs', type: 'BoardOutput[]', default: '[]', description: '{ id, name, icon? } – the bottom row. Leave it empty for a two-row board.' },
        { prop: 'updates', type: 'BoardUpdate[]', description: '{ id, agent, project, text, output?, ref? } – oldest first. They create the lines, counts, crew avatars and activity bars; new entries arrive as sparks.' },
        { prop: 'onReview', type: '(project: BoardProject) => void', description: 'Called when Review is pressed on a project that waits for a person.' },
        { prop: 'title', type: 'string', default: '"Agent board"', description: 'Accessible name of the board.' },
        { prop: 'className', type: 'string', description: 'Extra classes on the root element.' },
      ],
    },
  ],
  accessibility: [
    'Each row is a list labelled Agents, Projects or Outputs, and every card can be reached with Tab.',
    'Cards carry a summary as their accessible name, e.g. “Claude Code: working, 4 updates” or “Pull requests: 3, latest #603”.',
    'Review is a real button; new updates are read out through a polite live region.',
    'Lines, ports, sparks and activity bars are hidden from assistive technology.',
  ],
  motion: [
    'Lines draw in once (700 ms) and their end ports fade in after them.',
    'A new update travels as a glowing spark with a fading tail from the agent through the project into the output (about 1.8 s).',
    'On arrival the project note and counters blur out upwards and the new value blurs in from below; a new activity bar grows up.',
    'Prefers-reduced-motion lands updates instantly with no sparks or swaps.',
  ],
  responsive: [
    'Fills its container; each row splits the width into equal columns.',
    'Under 600 px the lines are dropped, agents and outputs go two per row and projects stack.',
    'Long names and notes are truncated; the full text is kept in a native title hint.',
    'Light and dark follow a .dark or [data-theme=dark] ancestor.',
  ],
  primitives: ['Button', 'Avatar'],
};
