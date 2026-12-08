import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-org-chart',
  title: 'Agent Org Chart',
  description: 'An org chart where people and AI agents sit in one tree: people own agents, lines show who reports to whom, and when an agent gets stuck its request climbs the lines to the person responsible.',
  whenToUse: [
    'Teams where humans and agents work together and you need to see who is accountable for which agent',
    'Making escalations visible – which agent is blocked, and which person it is waiting on',
    'The overview of an agent platform: span of control, sub-agents and what is running right now',
  ],
  whenNotToUse: [
    'Showing how agents call each other inside a single run – an Agent Tree or Agent Graph fits better',
    'A live list of agents with per-agent controls – use Agent Fleet',
    'Actually signing off on what an agent asks for – Approval Gates handle that; this chart only shows the ask',
  ],
  api: [
    {
      name: 'AgentOrgChart',
      props: [
        { prop: 'nodes', type: 'OrgNode[]', description: '{ id, kind, name, parent?, role?, avatar?, model?, logo?, tools?, status?, task?, color?, mark? }. kind is "person" or "agent"; parent is the manager, owner, or the agent a sub-agent runs under – nodes without one form the top row. People use role and avatar; agents use model with a 12px maker logo, tools ({ name, logo? } – three white tiles, then +N), status (working | waiting | idle), task, an accent color and an optional 3×3 pixel mark.' },
        { prop: 'escalations', type: 'OrgEscalation[]', description: 'Open requests – { id, from, to?, label? }. from is the agent; to defaults to the nearest person above it. A new id travels up the lines, marks its agent waiting and gives its person an amber strip with the request.' },
        { prop: 'onApprove', type: '(escalation) => void', description: 'Adds Approve to each request in the person\'s details – drop the escalation from the list to resolve it.' },
        { prop: 'onReply', type: '(escalation) => void', description: 'Adds Reply next to Approve.' },
        { prop: 'title', type: 'string', default: '"Org chart"', description: 'Name shown in the bar.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root; override the palette there with --ui-aocc-p1 … --ui-aocc-p5.' },
      ],
    },
  ],
  accessibility: [
    'The chart is a role="tree"; every card is a treeitem with its level, position among siblings and a spoken summary (name, role or model, status or agents owned, tools, waiting requests)',
    'One Tab stop: arrow keys walk the tree (up to the manager, down to the first report, left/right between siblings), Home and End jump to the first and last card; in the narrow list layout up/down move row by row',
    'Enter or Space opens the details dialog – when a request is waiting focus lands on Approve; Esc closes it and returns focus to the card',
    'New escalations are announced in a polite live region ("Refunds asks Noah Bennett: …")',
    'Focus rings appear for keyboard focus only (:focus-visible)',
  ],
  motion: [
    'Cards grow in one after another (50ms apart) while the lines draw from the hollow port dot down to their arrowheads',
    'An escalation runs up the lines as a comet – bright head, fading tail – leaving an amber trail; the comet keeps looping while the request is open',
    'On arrival an amber ring pulses once around the person\'s card and a sheen crosses the request strip',
    'Working agents twinkle their pixel mark in a diagonal wave and the Working label shimmers; the counts in the bar roll',
    'Pointing at, focusing or opening a card lifts it and keeps its chain to the top bright while everything else fades to 45%',
    'prefers-reduced-motion stops every animation – an escalation then simply appears as an amber line and the request',
  ],
  responsive: [
    'Lays out as a top-down tree when it fits, otherwise as an indented list with the same cards and elbow lines',
    'Cards keep a fixed 182×80 size; long names are truncated with an ellipsis',
    'Light and dark follow a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Popover', 'Button'],
};
