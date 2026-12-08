import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-router',
  title: 'Agent Router',
  description: 'A routing agent in the middle of a support queue: each request drops into it, a light carries it on to the agent – or person – it picks, and the confidence, every score and the reason are one click away.',
  whenToUse: [
    'Help desks, support inboxes and other queues where one agent decides who handles each incoming request',
    'Making the routing decision visible and explainable: how sure the router was, how each agent scored and why',
    'Live views where requests keep arriving and you watch them get read and handed on',
  ],
  whenNotToUse: [
    'A lead agent splitting one job among helpers – Agent Crew or Agent Tree fit better',
    'Following a single run message by message – use Agent Sequence',
    'Reading and answering the requests themselves – use Agent Inbox',
    'One task travelling from agent to agent – use Agent Handoff',
  ],
  api: [
    {
      name: 'AgentRouter',
      props: [
        { prop: 'router', type: 'RouterAgent', description: 'The routing agent in the middle – { id, name, model?, status?, activity? }; its meter shows the confidence for the request it reads or last sent on.' },
        { prop: 'agents', type: 'RouterAgent[]', description: 'Where requests can go – { id, name, model?, status?, activity?, load?, queue?, human?, color?, modelLogo?, mark? }. A human: true entry gets no card but a fading line with a Human tag.' },
        { prop: 'requests', type: 'RouterRequest[]', description: 'Newest first – { id, title, from?, channel?, icon?, preview?, status, to?, confidence?, scores?, reason?, tags? }.' },
        { prop: 'requests[].status', type: '"new" | "routing" | "routed" | "escalated" | "done"', description: 'routing runs the light into the router; routed or escalated with to runs it on to that agent and lights its card up.' },
        { prop: 'requests[].channel', type: '"email" | "chat" | "ticket" | "call" | "slack"', description: 'Picks the icon in the card tile; icon replaces it with your own node.' },
        { prop: 'requests[].tags', type: '(string | { label, color? })[]', description: 'Up to three small tags on the card in a task queue, neutral or tinted.' },
        { prop: 'layout', type: '"lanes" | "columns"', default: '"lanes"', description: 'lanes: request on top, router below, agents side by side with their task queues.' },
        { prop: 'max', type: 'number', default: '4', description: 'How many requests the columns layout lists.' },
        { prop: 'onReroute', type: '(request, agentId) => void', description: 'Turns every agent row in an open request into a button that sends it there.' },
        { prop: 'onSelect', type: '(request) => void', description: 'Called when a request is opened.' },
        { prop: 'title', type: 'string', description: 'Heading, followed by the routing / needs you / routed counts.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root element.' },
      ],
    },
  ],
  accessibility: [
    'The whole map is one tab stop; arrow keys move between the incoming request, the router, each agent and the items in its task queue, Home and End jump to the ends',
    'Each card has a spoken summary such as "Refund for order #4821, from maria@northwind.io, in Billing\'s inbox, 94% sure"',
    'Enter or Space opens a request as a dialog (with onReroute its agent rows are toggle buttons) or focuses one agent and fades the rest; Esc undoes either',
    'A polite live region announces where each request was sent; connectors and the light are hidden from assistive tech',
    'Focus rings only appear for keyboard focus, tuned for light and dark',
  ],
  motion: [
    'A comet of light runs down the connector into the router, then along the bent connector to the chosen agent, bright in the middle and fading at both ends',
    'The card it reaches glows with a Gradient Floor in the agent\'s colour, and the request drops into that agent\'s task queue',
    'While reading, the router\'s pixel mark twinkles, its activity line shimmers and the confidence meter eases to the new value',
    'Escalations run out of the router\'s right side and flash the Human tag orange while its counter slides open',
    'prefers-reduced-motion turns off the light, glows and transitions; states change at once',
  ],
  responsive: [
    'Takes the container width up to 760px; agents share the row equally',
    'Task queues keep one height and fade out at the bottom',
    'Long titles and lines truncate with an ellipsis and show the full text on hover',
    'Light and dark follow a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Popover', 'Button'],
};
