import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-steering',
  title: 'Agent Steering',
  description: 'Correct an agent while it keeps working: write a note, queue it for the next step or push it in right away, and watch it slide from the queue into the step that took it in.',
  whenToUse: [
    'A long run where someone spots a needed change mid-way and does not want to stop the agent for it',
    'Cases where nudging the next step is cheaper than starting the whole run over',
    'Keeping a record of which instruction landed in which step, so the run can be followed afterwards',
  ],
  whenNotToUse: [
    'Checking a plan before anything has started – Agent Plan fits better',
    'Watching many background runs side by side – use Agent Inbox',
    'A single approve-or-deny decision before an action – an approval card is simpler',
  ],
  api: [
    {
      name: 'AgentSteering',
      props: [
        { prop: 'title', type: 'string', description: 'The task the agent is on, shown as the header.' },
        { prop: 'agent', type: 'string', description: 'Agent or model name, shown under the title and used in announcements.' },
        { prop: 'steps', type: 'SteerStep[]', description: 'The plan: { id, title, status?, duration?, startedAt?, notes? }, status being "done", "active" or "pending".' },
        { prop: 'queue', type: 'SteerNote[]', description: 'Notes waiting for the next step: { id, text }. To hand one over, drop it from queue and add it to a step\'s notes with the same id and picked set – it glides across.' },
        { prop: 'status', type: '"running" | "paused" | "done"', default: '"running"', description: 'Clocks only tick while running; done locks the field.' },
        { prop: 'startedAt', type: 'number | Date', description: 'Start of the run – the header clock counts from it.' },
        { prop: 'onQueue', type: '(text: string) => void', description: 'Enter in the field (or the send button): queue the note for the next step.' },
        { prop: 'onInterrupt', type: '(text: string, queuedId?: string) => void', description: '⌘/Ctrl + Enter in the field, or Now on a queued note. Also turns on the shortcut hint and the Now buttons.' },
        { prop: 'onRemove', type: '(id: string) => void', description: 'The ✕ on a queued note.' },
        { prop: 'onPause / onResume', type: '() => void', description: 'Show a Pause button while running and Resume while paused.' },
        { prop: 'draft / onDraftChange', type: 'string / (text: string) => void', description: 'Optional controlled field text, e.g. for a suggested note.' },
        { prop: 'placeholder', type: 'string', default: '"Steer the agent…"', description: 'Shown while the field is empty.' },
        { prop: 'className', type: 'string', description: 'Extra classes on the root.' },
      ],
    },
  ],
  accessibility: [
    'The plan is an ordered list named "Plan" and the running step carries aria-current="step"',
    'A polite live region reads out queued notes and every note the agent picks up',
    'The field is labelled "Steer the agent" and points at the shortcut hint with aria-describedby',
    'Icon-only buttons have names: Pause the run, Resume the run, Remove “…”, Queue for the next step',
    'Enter queues, ⌘/Ctrl + Enter interrupts, Shift + Enter adds a line, Escape clears; Tab reaches Pause, Now, ✕ and send',
  ],
  motion: [
    'A note the agent takes in slides from its queue chip (or the field) into its step over 620 ms, then glows briefly',
    'The card animates its height and the rows below shift over 480 ms, so the queue opening or closing never jumps',
    'The active step spins and its title shimmers; a finished step pops its check in',
    'prefers-reduced-motion turns all of it into instant changes and stops the shimmer',
  ],
  responsive: [
    'Takes the container width up to 460 px; titles and notes truncate or wrap instead of overflowing',
    'Light and dark follow a .dark class or data-theme="dark" on any ancestor',
  ],
  primitives: ['Button', 'Textarea', 'Kbd', 'Badge'],
};
