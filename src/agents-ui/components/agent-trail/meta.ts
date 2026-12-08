import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-trail',
  title: 'Agent Trail',
  description: 'One quiet vertical trail of the steps an agent works through: finished steps with their time, the current one branching into live sub-steps, and approval gates marked with a dashed ring.',
  whenToUse: [
    'Showing where an agent stands in a task while it runs – what is finished, what it is doing now and what is still to come',
    'A chat reply, side panel or task card that should carry the agent\'s progress without a full trace',
    'Plans that contain a step someone must approve first – merging, sending, paying – so the pause is visible ahead of time',
  ],
  whenNotToUse: [
    'Reviewing or editing a plan before anything runs – use Agent Plan',
    'Timing or comparing long runs on a shared time axis – a waterfall or Agent Lanes reads better',
    'Many agents working at once – one trail follows one agent on one task',
  ],
  api: [
    {
      name: 'AgentTrail',
      props: [
        { prop: 'steps', type: 'TrailStep[]', description: 'In the order the agent walks them: { id, title, state, duration?, status?, startedAt?, gate?, tool?, substeps?, ask? }.' },
        { prop: 'title', type: 'string', description: 'The task, shown in a header with the done count ("3/5"). Leave it out for no header.' },
        { prop: 'agent', type: '{ name: string; logo?: ReactNode }', description: 'The agent or model working on it – a small chip in the header before the count.' },
        { prop: 'TrailStep.state', type: '"done" | "running" | "pending" | "waiting" | "failed" | "declined"', description: 'done: tinted check and its time; running: spinning arc, shimmering status and a live timer; waiting: orange pause disc and "Needs you"; failed: red cross; declined: gray dash with the title struck through.' },
        { prop: 'TrailStep.duration', type: 'number | string', description: 'Time a done step took – ms are formatted as 12s, 1m 4s, 1h 2m or 3d 4h; a string is shown as is.' },
        { prop: 'TrailStep.status / startedAt', type: 'string / number', description: 'One present-tense word for what a running step does now ("Testing") and when it began (Date.now()) for the timer.' },
        { prop: 'TrailStep.gate', type: 'boolean', description: 'The step needs approval – a dashed orange ring and "Approval" until it is reached, then "Needs you" while waiting.' },
        { prop: 'TrailStep.tool', type: '{ logo: ReactNode; name: string }', description: 'Where the step works (GitHub, Linear, Notion …): a 20px logo disc before the title, faded while the step is still ahead.' },
        { prop: 'TrailStep.substeps', type: '{ id?, title, state?, detail? }[]', description: 'What happens inside a step – done by default, running or pending – with a short fact on the right. Lists longer than six fold to five rows around the running one.' },
        { prop: 'TrailStep.ask', type: 'string', description: 'What a waiting step asks you to approve, shown above Approve and Decline.' },
        { prop: 'expanded / onExpandedChange', type: 'string[] / (ids: string[]) => void', description: 'Controls which steps show their sub-steps. Uncontrolled, the running step opens by itself and the others open on click.' },
        { prop: 'onApprove / onDecline', type: '(step: TrailStep) => void', description: 'With either one, "Needs you" turns into a button that opens the answer panel under the row.' },
        { prop: 'labels', type: 'Partial<AgentTrailLabels>', default: 'English', description: 'Every word: title, running, approval, waiting, failed, declined, done, pending, empty, untitled, earlier, more, fewer, approve, decline.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root – override the --at-* colour variables (accent, wash, loop speed) there.' },
      ],
    },
  ],
  accessibility: [
    'An ordered list named after the task; the running step and its running sub-step carry aria-current="step".',
    'The header count reads "2 of 5 steps done"; each row reads its title, tool and state, e.g. "Read the bug report (Linear) – Done, 8s".',
    'Steps with sub-steps are buttons with aria-expanded (Enter or Space toggles); closed sub-steps are inert so they are skipped.',
    '"Needs you" opens Approve and Decline and moves focus to Approve; Escape closes the panel and returns focus to "Needs you".',
    'A polite live region announces when a step finishes, fails, waits for you or is declined. Focus rings show for the keyboard only, in both themes.',
  ],
  motion: [
    'A short light with a fading tail runs from the running step down its branch to the running sub-step every 2.4s; that dot rings as the light lands.',
    'The running arc turns every 0.9s and the status shimmers (1.3s); the timer counts up.',
    'A finished step\'s disc pops from half size (380ms) and its check draws in (360ms, 120ms delay); the line to the next step fills.',
    'Sub-steps fold open and closed over 420ms with the branch fading along; new sub-steps and the answer panel slide 4px into place.',
    'prefers-reduced-motion: everything switches at once and the light stays off.',
  ],
  responsive: [
    'Rows have fixed heights – 32px per step, 24px per sub-step – so a changing timer, status or detail never shifts another row.',
    'Long sub-step lists fold to five rows around the running one with "+N earlier" and "+N more"; "Show fewer" folds them back.',
    'Long titles truncate with an ellipsis and keep the full text on hover; the right side takes at most 40% of the row and long details keep their end.',
    'With no steps the header stays and "No steps yet" fills the list; a step without a title reads "Untitled step".',
    'Dark mode follows a .dark or data-theme="dark" ancestor.',
  ],
  primitives: ['Collapsible', 'Badge', 'Button'],
};
