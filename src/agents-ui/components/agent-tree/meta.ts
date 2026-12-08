import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-tree',
  title: 'Agent Tree',
  description: 'An orchestrator and the sub-agents it started, drawn as a live tree: every card carries its status, spend and running time, branches add up their costs, and any branch folds down to one line.',
  whenToUse: [
    'Runs where an orchestrator splits a job across sub-agents that may start helpers of their own',
    'Spotting at a glance which branch is still busy, which one is waiting for a person and which one costs the most',
    'A compact overview beside a chat or a log, with cards that open what an agent did',
  ],
  whenNotToUse: [
    'Showing what happened in time order – Agent Lanes reads better',
    'The steps of a single agent – use Agent Plan or Agent Steering',
    'Assigning work to agents yourself – use a delegate board',
  ],
  api: [
    {
      name: 'AgentTree',
      props: [
        { prop: 'root', type: 'TreeAgent', description: 'The whole tree: { id, name, task, model?, avatar?, tools?, status, ask?, error?, cost?, started?, ended?, children? }. Pass a fresh tree on every change – ids keep cards in place and new ids grow in.' },
        { prop: 'TreeAgent.status', type: '"queued" | "running" | "waiting" | "done" | "failed" | "stopped"', description: '"waiting" reads "Needs you"; queued and stopped cards and their connectors are dimmed.' },
        { prop: 'TreeAgent.cost', type: 'number', description: 'The agent\'s own spend. Cards with children show the sum of their branch, the bar shows the total.' },
        { prop: 'TreeAgent.tools', type: '{ name, icon }[]', description: 'Small marks stacked as overlapping tiles in front of the task.' },
        { prop: 'TreeAgent.ask / error', type: 'string', description: 'What a waiting agent wants decided, or what broke for a failed one – shown in the window behind "needs you" and "failed".' },
        { prop: 'collapsed / defaultCollapsed', type: 'string[]', default: '[]', description: 'Ids of folded branches, controlled or uncontrolled.' },
        { prop: 'onCollapsedChange', type: '(collapsed: string[]) => void', description: 'Called when a branch is folded or opened.' },
        { prop: 'onResolve', type: '(agent, action: "approve" | "reject" | "retry" | "dismiss") => void', description: 'An answer picked in the needs-you or failed window; update the agent in your data.' },
        { prop: 'onSelect', type: '(agent: TreeAgent) => void', description: 'Makes cards clickable (and focusable); called on click or Enter.' },
        { prop: 'now', type: 'number', default: 'Date.now()', description: 'Clock for running times. Without it the tree ticks once a second while anything runs.' },
        { prop: 'formatCost', type: '(amount: number) => string', default: '"$0.42"', description: 'Formats every amount; tiny amounts read "<$0.01".' },
        { prop: 'title', type: 'string', default: '"Agents"', description: 'Heading of the bar.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root – override the --agt-* colour variables there.' },
      ],
    },
  ],
  accessibility: [
    'Built as a tree: every agent is a treeitem named "Name: Status", branches carry aria-expanded and their sub-agents sit in groups.',
    'Fold buttons say what they will do – "Fold the sub-agents of Coder", "Show 2 sub-agents of Researcher" – and work with Enter or Space.',
    '"needs you" and "failed" are buttons with aria-expanded that open a dialog; its main answer gets focus and Escape closes it, returning focus to the button.',
    'The totals (agents, running, needs you, failed) are read out politely when they change.',
    'Keyboard-only focus rings in both themes; status is always spelled out next to its colour and glyph.',
  ],
  motion: [
    'A new agent\'s connector draws out of its parent\'s dot (420ms), then the card rises 6px into place (360ms); several new agents follow 60ms apart.',
    'When the layout changes every card glides to its new spot over 420ms and the connectors are re-measured each frame so they follow.',
    'Agents that go away – a folded branch, a restarted run – fade and sink 4px over 280ms, bottom first, while their connectors pull back.',
    'Running agents spin a small loader; costs that are still climbing carry a light shimmer.',
    'prefers-reduced-motion: cards and connectors simply appear and disappear.',
  ],
  responsive: [
    'From 560px wide the first level sits side by side under the root and deeper levels hang below their parent, every card the same width.',
    'Narrower, every level is indented under its parent with the connectors running down the left; cards shrink together so the deepest level still fits.',
    'Connectors are measured from the rendered cards, so any width or zoom lines up.',
    'Long names, models and tasks truncate (tasks after two lines) and keep the full text in a title.',
  ],
  primitives: ['Popover', 'Button', 'Badge'],
};
