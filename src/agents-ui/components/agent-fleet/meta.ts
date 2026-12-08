import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-fleet',
  title: 'Agent Fleet',
  description: 'A column of main agents, each card adding up its sub-agents – click one and its tree of sub-agents opens beside it while the previous tree folds back into its card.',
  whenToUse: [
    'Several orchestrators running side by side – a launch, a support queue, a release – each with its own helpers',
    'Spotting at a glance which agent waits for you, which one failed and what the whole fleet has spent, without opening every tree',
    'A dashboard overview that keeps one tree open and the rest folded to a single card each',
  ],
  whenNotToUse: [
    'A single run with one orchestrator – Agent Tree shows it better',
    'Following what happened in time order – use Agent Lanes',
    'Assigning work to agents yourself – use a delegation board',
  ],
  api: [
    {
      name: 'AgentFleet',
      props: [
        { prop: 'agents', type: 'FleetAgent[]', description: 'The main agents: { id, name, task, model?, avatar?, tools?, status, steps?, cost?, started?, ended?, ask?, error?, children? }. Pass the whole list again whenever something changes – ids keep cards in place.' },
        { prop: 'FleetAgent.status', type: '"queued" | "running" | "waiting" | "done" | "failed" | "stopped"', description: '"waiting" reads “Needs you”. Queued and stopped sub-agents are dimmed and get a grey connector.' },
        { prop: 'FleetAgent.cost', type: 'number', description: 'The agent’s own spend. A main agent shows its whole branch, the header the whole fleet; costs that still climb shimmer.' },
        { prop: 'FleetAgent.steps', type: '{ title, status?, tool?, took? }[]', description: 'The tasks a sub-agent worked through, shown in a small window under its card. A step without a status counts as done and shows how long it took.' },
        { prop: 'FleetAgent.ask / error', type: 'string', description: 'What a waiting sub-agent needs you to decide, or what went wrong for a failed one – shown at the top of its window above Reject / Approve or Dismiss / Retry.' },
        { prop: 'open / defaultOpen', type: 'string | null', default: 'the first agent', description: 'Id of the main agent whose tree is open, controlled or uncontrolled; null folds every tree.' },
        { prop: 'onOpenChange', type: '(id: string | null) => void', description: 'A main agent was opened, or folded again with a second click.' },
        { prop: 'onResolve', type: '(agent, action: "approve" | "reject" | "retry" | "dismiss") => void', description: 'An answer for a sub-agent that needs you or failed. Without it those cards get no Answer / Resolve shortcut and no buttons.' },
        { prop: 'onSelect', type: '(agent) => void', description: 'A click on a sub-agent card; makes every sub-agent card focusable and clickable.' },
        { prop: 'now', type: 'number', default: 'Date.now()', description: 'Clock for running times. Without it the component ticks once a second while anything runs.' },
        { prop: 'formatCost', type: '(amount: number) => string', default: '"$0.42", "$13"', description: 'Formats every cost.' },
        { prop: 'title', type: 'string', default: '"Agents"', description: 'Heading of the summary bar.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root; override the --afl-* variables here (e.g. --afl-link, --afl-dim).' },
      ],
    },
  ],
  accessibility: [
    'Each main agent is a button with aria-expanded and aria-controls pointing at the open tree; the column has a single Tab stop and ↑ / ↓ / Home / End move between agents',
    'The open tree is a tree labelled “Sub-agents of …”, each sub-agent a treeitem named after its name and status',
    'Sub-agents with tasks, an answer to give or onSelect are focusable; Enter or Space opens their window, Esc closes it and returns focus to the card',
    'The task window is a dialog labelled “Tasks of …” (or “Writer: Needs you”); with an answer pending, Approve or Retry receives focus',
    'Status is always spelled out, and the phrase under each main agent says what its progress ring shows; header totals are announced politely when they change',
    'The small Answer / Resolve button is a pointer shortcut hidden from assistive tech – the card itself opens the same window',
  ],
  motion: [
    'The open agent stays at full strength while the others fade to half (320 ms); hovering or focusing one brings it to 85 %',
    'Switching trees: the old cards leave bottom first while their connectors pull back, then the new connectors draw out (420 ms, staggered) and the cards rise in one by one',
    'The tree centres on its agent as far as the column allows and glides when it changes size',
    'Running costs and running steps carry a soft shimmer; the task window drops in with its rows fading in after one another',
    'prefers-reduced-motion switches trees instantly and stops every animation',
  ],
  responsive: [
    'When the column, the gap and the deepest tree fit, the tree opens to the right of the column',
    'In a narrower container the tree opens under its card and pushes the agents below down',
    'Every card has fixed rows – one line of task, one line of numbers – so status changes never move anything',
    'Long names and tasks truncate with the full text on hover',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Popover', 'Button', 'Badge'],
};
