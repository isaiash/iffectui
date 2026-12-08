import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-checkpoints',
  title: 'Agent Checkpoints',
  description: 'A run drawn as a line of saved points, like commits: rewind to any of them and the next try forks onto its own lane while the abandoned one stays, greyed out.',
  whenToUse: [
    'Long runs where one bad step should not throw away everything – go back to the last good point and retry',
    'Making it visible that nothing was lost: abandoned attempts remain in the list, faded, and can be returned to',
    'Coding or research agents that persist their state after each step',
  ],
  whenNotToUse: [
    'Steps that are still to come – Agent Plan shows those',
    'Measuring step time against an estimate – use Plan vs Actual',
    'Watching many agents side by side – use Agent Fleet',
  ],
  api: [
    {
      name: 'AgentCheckpoints',
      props: [
        { prop: 'checkpoints', type: 'Checkpoint[]', description: '{ id, title, icon?, parent?, status?, at?, files?, cost? } in the order they were saved. Pass a new array whenever one is added or changes; icon is a small mark (e.g. a tool logo) before the title.' },
        { prop: 'parent', type: 'string', description: 'Per checkpoint: the one it continues from. If that parent already has a child, this checkpoint opens a new attempt lane.' },
        { prop: 'status', type: '"running" | "done" | "failed" | "stopped"', default: '"done"', description: 'Per checkpoint. running shimmers the title, failed adds a badge, stopped marks work interrupted by a rewind.' },
        { prop: 'head', type: 'string', default: 'last checkpoint', description: 'Where the agent currently stands. The path to it is blue; everything off that path fades.' },
        { prop: 'onRewind', type: '(checkpoint: Checkpoint) => void', description: 'Rewind was chosen. Add a checkpoint with this one as parent and move head to it. Without it there is no Rewind button.' },
        { prop: 'task', type: 'string', description: 'What the run is for, shown beside the title.' },
        { prop: 'formatTime', type: '(ms: number) => string', default: '0:42', description: 'Formats each checkpoint time.' },
        { prop: 'formatCost', type: '(amount: number) => string', default: '"$0.42"', description: 'Formats the total cost in the header.' },
        { prop: 'title', type: 'string', default: '"Checkpoints"', description: 'Header title.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root.' },
      ],
    },
  ],
  accessibility: [
    'An ordered list with a single tab stop; ↑/↓ move between checkpoints, Home/End jump to the ends',
    'Enter or Space on a row rewinds to it; the hover-only Rewind button is just a pointer shortcut',
    'Each row is labelled with its title, attempt, status and whether it is current or left behind; the current one carries aria-current="step"',
    'The header count is a polite live region',
    'Status never relies on colour alone: failed rows carry a text badge, stopped and left-behind rows say so in their label, and left-behind dots turn into hollow rings',
  ],
  motion: [
    'New checkpoints rise in (180 ms), their dot pops and the segment to them draws down (220 ms) while the list height eases open',
    'A rewind bends a new lane out of the chosen checkpoint (380 ms draw); the abandoned attempt turns grey and fades',
    'Each new dot gets one short shine sweeping across it; a running title shimmers',
    'prefers-reduced-motion shows every change instantly',
  ],
  responsive: [
    'Rows have a fixed 30 px height so finishing or failing never shifts the layout; on hover a Rewind button takes the place of files and time',
    'Beyond fourteen checkpoints the list scrolls inside the card and keeps the head visible',
    'In narrow containers the task and file counts are hidden first',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['ScrollArea', 'Button', 'Badge'],
};
