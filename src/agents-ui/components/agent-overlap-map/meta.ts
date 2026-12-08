import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-overlap-map',
  title: 'Agent Overlap Map',
  description: 'A map of where the AI agents of different people get in each other’s way: every agent is a chip, every open conflict a badge in the middle with a curve to each agent it involves, coloured by how urgent it is.',
  whenToUse: [
    'Several people each run their own coding agents and you need to see where they touch the same files, contradict each other or duplicate work',
    'A team overview that separates what needs a decision now from what is only worth knowing',
    'Letting someone open one conflict, or one person’s agent, and see everything connected to it',
  ],
  whenNotToUse: [
    'People or agents editing one document together in real time – Agent Cursors fits better',
    'Passing a task from one agent to the next – use Agent Handoff',
    'A status board of every agent without the conflicts between them – use Agent Fleet',
  ],
  api: [
    {
      name: 'AgentOverlapMap',
      props: [
        { prop: 'people', type: 'OverlapPerson[]', description: '{ id, name, note? } for the whole team. The note (what they work on) shows in their agent’s card; anyone without a conflict is listed as in sync.' },
        { prop: 'conflicts', type: 'OverlapConflict[]', description: '{ id, label, title, severity, sides } – label is the short badge text, title the full sentence. Any order: the map sorts them to keep curves from crossing.' },
        { prop: 'severity', type: '"high" | "medium" | "low"', description: 'Per conflict – red needs a decision and breathes, amber is a heads-up, low draws a grey dashed curve.' },
        { prop: 'sides', type: '{ personId, agentName, harness?, mark? }[]', description: 'Per conflict – one agent per person + agent name, so a person with two agents shows twice. mark { pattern, color } pins the pixel mark; otherwise it is derived from the name.' },
        { prop: 'harnesses', type: 'Record<string, { name?, logo? }>', description: 'Logo per harness key, drawn before the agent name.' },
        { prop: 'selectedConflictId / selectedPersonId', type: 'string | null', description: 'Which card is open, controlled. Leave out to let the map manage it.' },
        { prop: 'highlightedConflictId', type: 'string | null', description: 'Lights one conflict from outside – its curves go to full colour and the rest fades back.' },
        { prop: 'onSelectConflict / onSelectPerson / onHighlightConflict', type: '(id: string | null) => void', description: 'Fired when a card opens or closes and when pointer or keyboard focus moves over conflicts.' },
        { prop: 'height', type: 'number', description: 'Minimum map height in px; it grows with the number of agents and conflicts.' },
        { prop: 'title', type: 'string', default: '"Agent overlaps"', description: 'Heading and accessible name of the section.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root – override the --aom-* colour variables there.' },
      ],
    },
  ],
  accessibility: [
    'Agents and conflicts are buttons with aria-expanded; Enter or Space opens the card',
    'Agents are announced like "Priya Nair’s Claude Code, 3 overlaps", conflicts as label plus full sentence',
    'Esc closes the card and returns focus to its button; clicking elsewhere closes it too',
    'Keyboard focus lights a conflict or agent exactly like pointing at it, with a blue ring only for keyboard focus',
    'Curves and pixel marks are aria-hidden; severity is always spelled out in words, not colour alone',
  ],
  motion: [
    'On mount the curves draw from the agents to the badges (720ms) and badges pop in one by one, 50ms apart',
    'Pointing at a conflict or agent raises its curves to full colour and fades everything unrelated to 40% – nothing changes size',
    'Pixel marks of the involved agents twinkle in a diagonal wave; badges that need a decision pulse softly every 2.4s',
    'Cards fade in with a 4px drop over 200ms',
    'prefers-reduced-motion switches every animation and transition off',
  ],
  responsive: [
    'Fills its container: agents on both sides, badges in the centre column',
    'Under 560px every agent moves to the left, badges sit at the right edge and chips show only the first name and logo',
    'Cards open below their button when they fit, otherwise above, and stay inside the map’s width; long text ends in …',
    'No conflicts shows "No overlaps right now – everyone’s agents are in sync" without the legend',
    'Light and dark follow a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Button', 'Badge'],
};
