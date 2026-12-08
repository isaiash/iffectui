import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-branches',
  title: 'Agent Branches',
  description: 'A git-graph style view of one agent run: the lead forks work out to sub-agents on their own coloured lanes, they run in parallel, and the lead waits at the join until all are back.',
  whenToUse: [
    'An orchestrator splits a job across parallel sub-agents and merges their results',
    'You want the waiting time at a join to be visible – the dashed stretch until the slowest sub-agent returns',
    'Explaining why delegating keeps the lead’s context small: sub-agents read the bulk, the lead only gets short summaries',
  ],
  whenNotToUse: [
    'A fixed team working side by side for the whole run – use Agent Lanes',
    'Work handed from one agent to the next in sequence – use a handoff relay',
    'A per-call breakdown of latency or cost – use a trace waterfall',
  ],
  api: [
    {
      name: 'AgentBranches',
      props: [
        { prop: 'title', type: 'string', description: 'Run name shown in the header bar' },
        { prop: 'agents', type: 'BranchAgent[]', description: '{ id, name, parent?, start?, end?, tone?, base?, summary?, mark? } – the agent without a parent is the lead; summary is the tokens handed back at the join; mark is a 9-character 0/1 string for its 3x3 icon' },
        { prop: 'tasks', type: 'BranchTask[]', description: '{ id, agent, label, start, end, failed?, tool?, tokens? } – times in seconds from the start of the run' },
        { prop: 'duration', type: 'number', description: 'Run length in seconds; defaults to the last task end' },
        { prop: 'window', type: 'number', description: 'Seconds visible in the card; defaults to 75% of the run' },
        { prop: 'startAt', type: 'number', description: 'Clock position on mount; defaults to the middle of the first fork' },
        { prop: 'contextLimit', type: 'number', default: '200000', description: 'Context window size used for every agent’s bar' },
        { prop: 'speed', type: 'number', default: '4', description: 'Playback speed relative to real time' },
        { prop: 'onTime', type: '(seconds: number) => void', description: 'Called as the clock advances' },
        { prop: 'autoPlay', type: 'boolean', default: 'true', description: 'Loop the run with the window sliding along; off under reduced motion' },
        { prop: 'className', type: 'string', description: 'Extra class on the root element' },
      ],
    },
  ],
  accessibility: [
    'Agent names are buttons; hovering or focusing one highlights its branch and dims the rest, and the label states whether it is working, waiting or done',
    'Tab order: Pause/Play, the lead, then the sub-agents of the run currently playing – the copies sliding out on the left are skipped',
    'Each context bar is a labelled progress bar with its token count and window, flagged when over the limit',
    'A polite live region announces when a fork’s sub-agents are all back and when the run completes',
    'Focus rings appear only for keyboard focus',
  ],
  motion: [
    'The timeline slides left with the clock; “now” stays on the right edge and the past fades out on the left; the run loops',
    'Fork lines drop from the parent with rounded corners and draw in with a spark; at the join they rise back into the lead together',
    'The running task grows into “now” with a soft shimmer, a working agent’s mark twinkles, context bars fill as tokens are read',
    'Reduced motion stops playback and removes sparks, shimmer and twinkle',
  ],
  responsive: [
    'Fills the container width; lanes are reused after a join, so the height follows the most agents active at once',
    'On narrow tracks only the marks and coloured blocks remain on the lanes and the context list collapses to one column',
    'Long names and task labels truncate with an ellipsis; token counts read 2k, 119k or 1.3M',
    'Light and dark themes via a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Button', 'Progress'],
};
