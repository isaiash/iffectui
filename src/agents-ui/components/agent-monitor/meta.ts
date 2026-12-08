import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-monitor',
  title: 'Agent Monitor',
  description: 'A compact card that keeps one working agent in view: what it is doing now, how long it has run and what it has cost, every finished step with the logo of the tool it used, and the exact command when it needs your go-ahead.',
  whenToUse: [
    'A side panel or dashboard tile that follows one agent while people get on with other work',
    'Agents that have to ask before touching something real – a release, a deploy, a refund – where the card shows the command and takes Allow or Decline from the keyboard',
    'Runs where it matters which tool ate the time: the time strip and the step logos answer that at a glance',
  ],
  whenNotToUse: [
    'You need every tool call with its full input and output – a trace waterfall fits better',
    'Several agents work side by side – reach for Agent Lanes or Agent Tree',
    'A single "thinking…" line is all you need – a shimmering label will do',
  ],
  api: [
    {
      name: 'AgentMonitor',
      props: [
        { prop: 'state', type: '"idle" | "running" | "waiting" | "paused" | "finished" | "failed" | "cancelled"', default: '"idle"', description: 'Where the run stands, shown as a small tag beside the cost: blue Running, amber Needs you, green Finished, red Failed, grey otherwise.' },
        { prop: 'agent', type: '{ name: string; role?: string; mark?: ReactNode }', default: '{ name: "Agent" }', description: 'Who is working – a name, a role or model line, and a 14px logo (the first letter of the name without one).' },
        { prop: 'steps', type: 'AgentRunStep[]', description: 'All steps, oldest first: { id, label, state: "queued" | "running" | "done" | "failed", kind?, icon?, since?, took?, tool?, detail?, output? }. The running one fills the well, finished ones become bars and rows (three rows tall, then it scrolls), queued ones count toward "3/6".' },
        { prop: 'current', type: '{ label: string; kind?; icon? }', description: 'Replaces what the well shows while running; defaults to the running step.' },
        { prop: 'since / until', type: 'number', description: 'Start and end of the run in ms; the clock counts between them.' },
        { prop: 'pausedFor', type: 'number', default: '0', description: 'Time spent paused (ms), kept out of the clock.' },
        { prop: 'cost', type: 'number', description: 'Dollars spent so far; it shimmers while the agent is busy.' },
        { prop: 'ask', type: '{ title: string; command?: string; icon?: ReactNode }', description: 'While waiting: a short title, the exact command as code and the logo of the tool it is about to use.' },
        { prop: 'outcome', type: '{ added?; removed?; files?; note? }', description: 'Once finished: what changed, shown after "Finished in 19s".' },
        { prop: 'error', type: 'string', description: 'Once failed: what went wrong, in a few words.' },
        { prop: 'onAllow / onDecline', type: '() => void', description: 'Answer the ask; Enter and Escape do the same while focus is inside the card.' },
        { prop: 'onPause / onResume / onCancel', type: '() => void', description: 'Steer a running or paused run from the two small buttons in the foot.' },
        { prop: 'onRetry', type: '() => void', description: 'Try again after a failure.' },
        { prop: 'onOpenLog', type: '() => void', description: 'The Log button, to jump to the full trace.' },
        { prop: 'defaultFolded', type: 'boolean', default: 'false', description: 'Start as the small folded bar.' },
        { prop: 'now', type: 'number', description: 'Optional clock source (ms) – without it the card ticks on its own while busy.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root.' },
      ],
    },
  ],
  accessibility: [
    'The card is a labelled region that names the agent, its state and its current step; folded, it is one button with the same name',
    'The time strip is a single image whose label lists every step with its time; the steps are a list and the logos are decorative',
    'Cost and clock carry spoken labels ("Cost so far $0.035", "Running for 6s")',
    'Each row is a button with aria-expanded; its info card is a labelled dialog that closes on Escape or a press outside and hands focus back to the row',
    'Tab order: Fold away, the step list when it scrolls (arrow keys scroll it), then the controls in the foot',
  ],
  motion: [
    'A new step rolls into the well from below, and the state tag rolls the same way',
    'Finished steps drop in at the top of the list; past three rows the list scrolls with a soft fade on the side that has more',
    'The running bar grows live with a moving sheen; waiting adds a short amber bar that breathes; finished turns the strip green',
    'Pointing at a bar or a row lights its partner and fades the rest; clicking opens the info card with a small drop-in',
    'Controls, cost and clock swap with a soft fade-and-shrink; folded, the clock shimmers like the cost',
    'With prefers-reduced-motion everything appears at once',
  ],
  responsive: [
    '340px wide, shrinking with its container; long steps and commands end in an ellipsis',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Button', 'Kbd', 'Popover'],
};
