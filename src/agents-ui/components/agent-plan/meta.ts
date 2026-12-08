import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-plan',
  title: 'Agent Plan',
  description: 'The steps an agent intends to take, laid out for review – people can rename, reorder, drop or add steps before pressing Run, then follow the same card as each step spins, ticks off with its time, or fails with a way to retry.',
  whenToUse: [
    'Before an agent starts a multi-step job, so someone can agree to the order and contents first',
    'Runs where a wasted or misplaced step is costly – tool calls, outgoing mail, writes to real systems',
    'Following the approved plan as it executes: which step is busy, how long each one took, where it stopped',
  ],
  whenNotToUse: [
    'One action that only needs a yes or no – an Approval Card is enough',
    'Showing the model thinking without steps anyone can change – use a Thinking State',
    'A person\'s own to-do or onboarding checklist – a Progress Tracker fits better',
  ],
  api: [
    {
      name: 'AgentPlan',
      props: [
        { prop: 'steps', type: 'PlanStep[]', description: 'Controlled list: { id, title, detail?, tool?, status?, duration?, error? }. Use with onChange.' },
        { prop: 'defaultSteps', type: 'PlanStep[]', default: '[]', description: 'Starting list when uncontrolled; edits stay inside the component.' },
        { prop: 'status', type: '"draft" | "running" | "done"', default: '"draft"', description: 'Reviewing, executing or finished. Steps can only be edited in draft.' },
        { prop: 'onChange', type: '(steps: PlanStep[]) => void', description: 'Fires on every review edit – rename, remove, move, add.' },
        { prop: 'onRun', type: '(steps: PlanStep[]) => void', description: 'Run plan (and Run again once done) – receives the steps in their edited order; switch status to "running" here.' },
        { prop: 'onCancel', type: '() => void', description: 'Adds a Cancel button beside Run plan.' },
        { prop: 'onRetry', type: '(stepId: string) => void', description: 'Adds "Retry from here" under a failed step.' },
        { prop: 'title', type: 'string', description: 'What the plan is for – the heading and the list\'s accessible name.' },
        { prop: 'estimate', type: 'string', description: 'Expected run time shown while reviewing, e.g. "~2 min".' },
        { prop: 'className', type: 'string', description: 'Extra class on the root element.' },
      ],
    },
  ],
  accessibility: [
    'Steps form an ordered list named after the plan; in review each step is focusable and points to a hidden hint with its shortcuts',
    '↑ / ↓ move focus, Alt + ↑ / ↓ move the step, Enter renames (Enter saves, Esc cancels), Delete removes',
    'Moves, renames, removals, additions, finished and failed steps are read out through a polite live region',
    'While running every step carries its state as text and the busy one has aria-current="step"; the folded Add step is inert',
    'Remove buttons are labelled with the step they remove; focus rings appear for keyboard focus only',
  ],
  motion: [
    'Order changes glide into place (420ms FLIP); a dragged step follows the pointer while the others slide aside',
    'Removed steps fold shut, new ones rise into place',
    'A step\'s number gives way to a ray spinner, then pops into a blue disc whose check draws itself; the rail below fills blue',
    'Starting a run folds away Add step and swaps the footer for a shimmering "Running · 3 of 5" with a live clock, then "Done in 10s"',
    'prefers-reduced-motion switches all of it off',
  ],
  responsive: [
    'Takes the container width up to 440px; titles and details wrap, tool chips never break',
    'Container query: the footer hint drops under 400px and the gutters tighten under 340px',
    'Without hover (touch) the grip and remove button stay visible',
    'Light and dark follow a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Button'],
};
