import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-graph',
  title: 'Agent Graph',
  description: 'Agents and the tools they reach drawn as a small live network – every call runs a pulse down its link and its answer runs back, and an agent that needs you lights up amber.',
  whenToUse: [
    'An at-a-glance picture of a multi-agent system: who is running, which tools and data they touch, and how busy each link is',
    'Seeing straight away which agent waits on a person, which call failed and where calls (and money) flow',
    'A hero or status panel beside a log or chat – clicking a node shows what it is doing and its latest calls',
  ],
  whenNotToUse: [
    'Who spawned whom, with status and cost per sub-agent – Agent Tree fits better',
    'The order in which things happened – use Agent Lanes',
    'Inspecting one tool call in depth – use a tool call card',
    'Dozens of agents – the two orbits suit a handful of agents and up to about a dozen tools',
  ],
  api: [
    {
      name: 'AgentGraph',
      props: [
        { prop: 'nodes', type: 'GraphNode[]', description: '{ id, name, kind, short?, icon?, detail?, status?, doing?, cost?, lead? } for every agent, tool and person. Send the full list on each change; ids keep nodes in place and new ids grow in.' },
        { prop: 'GraphNode.kind', type: '"agent" | "tool" | "user"', description: 'Agents ring the lead on the inner orbit; tools and the person sit on the outer orbit next to the agent they mostly talk to.' },
        { prop: 'GraphNode.status', type: '"idle" | "working" | "waiting" | "error" | "done"', description: 'Working agents breathe; waiting (“Needs you”) and error get a tinted fill, a sweeping shine, a running edge stroke, a badge and a chip in the bar; done gets a check.' },
        { prop: 'GraphNode.short', type: 'string', description: 'Shorter label used when the graph is narrow, e.g. "Search".' },
        { prop: 'GraphNode.icon', type: 'ReactNode', description: 'Logo or mark. Without it the node shows initials (a person glyph for the user).' },
        { prop: 'GraphNode.detail / doing', type: 'string', description: 'The model or what a tool is (under the name and in the card), and the current activity (in the card).' },
        { prop: 'GraphNode.cost', type: 'number', description: 'Spend so far; the bar adds up every node.' },
        { prop: 'GraphNode.lead', type: 'boolean', default: 'first agent', description: 'The agent placed in the middle.' },
        { prop: 'calls', type: 'GraphCall[]', default: '[]', description: '{ id, from, to, at, status?, label?, ms? }, newest last. A new id sends a pulse from → to; when status becomes "ok" a green answer runs back, "error" runs back red and flashes the link. Calls create the links they need.' },
        { prop: 'edges', type: '[string, string][]', default: '[]', description: 'Links that exist before any call goes over them.' },
        { prop: 'now', type: 'number', default: 'Date.now()', description: 'Clock for calls per minute. Without it the graph ticks once a second.' },
        { prop: 'heatWindow', type: 'number', default: '20000', description: 'Accepted for parity with other styles; links all share one light 1.5px line here.' },
        { prop: 'onSelect', type: '(node: GraphNode | null) => void', description: 'A node’s card opened, or null when it closed.' },
        { prop: 'height', type: 'number', default: 'from the width', description: 'Fixed graph height. By default about 0.6 × the width (360–520px) when wide, 1.2 × when narrow.' },
        { prop: 'formatCost', type: '(amount: number) => string', default: '"$0.42"', description: 'Formats every cost.' },
        { prop: 'title', type: 'string', default: '"Agent graph"', description: 'Heading of the bar.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root; override the --agr-* variables there.' },
      ],
    },
  ],
  accessibility: [
    'Every node is a button named with its name, kind, status, current activity and calls in the last minute; aria-expanded says whether its card is open',
    'Tab walks the “needs you” / “failed” chips and then every node; a focused node highlights its neighbours',
    'Enter or Space toggles the card; the card is a dialog whose Close button takes focus, and Esc closes it and returns focus to the node',
    'A visually hidden list repeats the picture as text: each node, its status, whom it called how often in the last minute and its cost',
    'Chips sit in a polite live region, and status never relies on colour alone – badges (clock, exclamation, check) and a text line under the name back it up',
  ],
  motion: [
    'First draw: the lead pops in, then the agents, then the outer nodes clockwise from the top; each link draws itself towards the node it reaches',
    'Each call sends a short fading streak with a soft glow along its link – blue for a call, green for an answer, amber when you are involved, red for a failure – and the node it reaches ripples once',
    'Links are one even 1.5px light line with a single rounded right-angle turn; only the moving streaks carry colour',
    'Working agents breathe with a soft ring, waiting ones breathe faster in amber with a turning edge stroke',
    'When nodes come or go everything glides on a spring – a new tool slides out of its agent, a leaving one shrinks while its link pulls back',
    'One requestAnimationFrame loop drives gliding and pulses and pauses off screen; with prefers-reduced-motion nothing glides or travels and the target just ripples',
  ],
  responsive: [
    'Width is measured with a ResizeObserver and orbits, node sizes and label room follow from it',
    'Under 520px the graph turns taller than wide, nodes shrink, labels use short names, the model line is dropped and the card docks to the bottom',
    'Links that share a side of a node run 8px apart, centred and ordered so they never cross; a link that would run through a node turns the other way round',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Button', 'Badge'],
};
