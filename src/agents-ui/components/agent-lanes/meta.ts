import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-lanes',
  title: 'Agent Lanes',
  description: 'A live timeline with one lane per agent: tasks grow towards “now”, dashed curves show hand-offs between agents, and approvals sit right on the waiting block.',
  whenToUse: [
    'Several agents work side by side and people need to see at a glance who is busy with what, and for how long',
    'Pipelines where work passes from agent to agent – research, then writing, then review',
    'A control room view where the one agent that is stuck or waiting for a decision should stand out without opening every run',
  ],
  whenNotToUse: [
    'A queue of background jobs sorted by state – Agent Inbox fits better',
    'The individual steps of a single run – use Agent Plan or Agent Steering',
    'Planning future work on a calendar – the lanes only cover the recent past up to now',
  ],
  api: [
    {
      name: 'AgentLanes',
      props: [
        { prop: 'agents', type: 'LaneAgent[]', description: 'One lane per agent: { id, name, model?, avatar? }. avatar is a logo node on a small tile; without it the initials show. Agents with nothing running get an Idle tag, agents with a waiting task a Needs you tag.' },
        { prop: 'tasks', type: 'LaneTask[]', description: '{ id, agentId, title, status, start, end?, handoffTo?, ask?, summary?, tools? }. status is "done", "running", "waiting" or "failed". A task without end reaches now.' },
        { prop: 'span', type: 'number', default: '30 minutes', description: 'Width of the time window in ms.' },
        { prop: 'now', type: 'number', description: 'Clock you drive (e.g. a sped-up one for demos). Without it the lanes follow real time and update every second.' },
        { prop: 'onApprove / onReject', type: '(task) => void', description: 'Approve or Reject in the decision of a waiting task. Without handlers the block switches to running or failed by itself.' },
        { prop: 'onOpen', type: '(task) => void', description: 'Adds an Open link to the tooltip of blocks that are not waiting.' },
        { prop: 'title', type: 'string', default: '"Agents"', description: 'Heading in the top bar.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root; override the --alc-* colour variables here.' },
      ],
    },
  ],
  accessibility: [
    'Each lane is a list named after its agent; each block is a button whose label gives agent, task, state and duration',
    'Tab walks the blocks lane by lane; Enter opens the tooltip of a block, or the decision of a waiting one',
    'The decision is a labelled dialog controlled by its block (aria-expanded); Approve takes focus, Esc closes it and returns focus to the block',
    'A polite live region announces how many tasks need someone, or how many run',
  ],
  motion: [
    'Blocks and hand-off curves are positioned from the same clock, so the whole window slides together; at the left edge blocks fade out under a mask',
    'Running blocks carry a slow shimmer, a live hand-off curve flows towards the next agent, waiting flags and the Needs you dot pulse',
    'Idle / Needs you tags fold in and out (320 ms); tooltips fade in from 3 px (180 ms)',
    'With prefers-reduced-motion nothing animates – the lanes only update',
  ],
  responsive: [
    'Fills its container up to 760 px',
    'Below 520 px the names column collapses to the avatars',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Avatar', 'Badge', 'Button'],
};
