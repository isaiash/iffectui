import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-inbox',
  title: 'Agent Inbox',
  description: 'Background agent tasks sorted into Needs you, Running and Done – each card shows its status and clock, and opens in place to its latest steps with Approve, Reject, Retry or Open.',
  whenToUse: [
    'Products where several agent jobs run unattended and people drop in to see what finished, what broke and what is waiting on them',
    'A dashboard or home view that gathers approvals from many runs on one quiet board instead of a modal per agent',
    'Any job queue – imports, syncs, evals – where a job has a one-line purpose, a short history and a single next action',
  ],
  whenNotToUse: [
    'One approval inside a chat turn – an Approval Card fits better',
    'Following one run step by step – use Agent Plan, or a tool call card for a single call',
    'Hundreds of jobs – the board suits a few dozen; page or search larger queues in a table',
  ],
  api: [
    {
      name: 'AgentInbox',
      props: [
        { prop: 'tasks', type: 'AgentTask[]', description: '{ id, title, description?, agent, status, startedAt?, elapsed?, tools?, sources?, steps? }. status is "running", "waiting", "done" or "failed"; steps are { label, time? }, oldest first – an open card shows the last four.' },
        { prop: 'onApprove', type: '(task) => void', description: 'Approve on a waiting task. Without it the card turns running by itself.' },
        { prop: 'onReject', type: '(task) => void', description: 'Reject on a waiting task. Without it the card turns failed.' },
        { prop: 'onRetry', type: '(task) => void', description: 'Retry on a failed task. Without it the card runs again with a fresh clock.' },
        { prop: 'onOpen', type: '(task) => void', description: 'Adds an Open button to running and done cards.' },
        { prop: 'title', type: 'string', default: '"Agent inbox"', description: 'Heading after “Agents /” in the bar.' },
        { prop: 'view / defaultView', type: '"board" | "list"', default: '"board"', description: 'Layout, controlled or uncontrolled.' },
        { prop: 'onViewChange', type: '(view) => void', description: 'Board or List was picked.' },
        { prop: 'open / defaultOpen', type: 'string | null', default: 'null', description: 'Id of the card that is unfolded; only one at a time.' },
        { prop: 'onOpenChange', type: '(id: string | null) => void', description: 'A card was opened or closed.' },
        { prop: 'now', type: 'number', default: 'Date.now()', description: 'Clock for running and waiting tasks; without it the board ticks every second.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root; override the --aib-* colour variables here.' },
      ],
    },
  ],
  accessibility: [
    'Every column is a section labelled Needs you, Running or Done',
    'Each card is a button with aria-expanded and aria-controls; the folded details are inert until the card opens',
    'Board / List is a radio group labelled “Layout”',
    'Tab moves through the layout switch, the cards and the buttons of the open card; Enter or Space opens a card or presses a button; Esc closes the open card and puts focus back on it',
    'A polite live region announces how many tasks need you and how many run',
  ],
  motion: [
    'Running tasks spin a small ring and their clocks tick every second',
    'A status change shows in place first; about 0.9 s later the card glides to its new column (FLIP, 560 ms)',
    'Cards unfold to their latest steps by animating the row height (460 ms); the status glyph pops in when it changes',
    'With prefers-reduced-motion cards switch columns and unfold without movement',
  ],
  responsive: [
    'Three columns from about 620 px; narrower containers get the list and the switch disappears',
    'In the list each card spans the width and its description shows on one line',
    'Descriptions clamp to two lines on the board and show in full once the card is open',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['ToggleGroup', 'Button', 'Badge'],
};
