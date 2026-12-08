import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-crew',
  title: 'Agent Crew',
  description: 'A lead agent and its sub-agents laid out as a live tree of cards – each card shows the current activity, context use and tools, and handoffs travel as lights along the connectors.',
  whenToUse: [
    'A multi-agent run where you want every agent on screen at once – who is busy, who is resting and who passed what to whom',
    'A dashboard or side panel that needs, per agent, the current activity, how full its context window is and the last thing it received',
    'Keeping an eye on the crews of several projects from one place, switching between them and stepping in when an agent asks for you',
  ],
  whenNotToUse: [
    'Agents that are spawned and dropped all the time, with cost, time and approvals on every card – Agent Tree suits that better',
    'Following the steps of a single agent – use Agent Trail',
    'Showing the whole conversation between agents – use a collaboration stream',
  ],
  api: [
    {
      name: 'AgentCrew',
      props: [
        { prop: 'root', type: 'CrewAgent', description: 'The lead. Its children sit side by side underneath it; their children hang below them as compact cards.' },
        { prop: 'CrewAgent.status', type: '"active" | "idle" | "paused" | "waiting" | "done" | "failed"', description: 'active animates the pixel mark and shimmers the activity line; waiting and failed take their colour; the rest stay calm. Cards never fade out.' },
        { prop: 'CrewAgent.activity', type: 'string', description: 'One short line – what the agent is doing now, or what it did last.' },
        { prop: 'CrewAgent.context / contextLimit', type: 'number / number', description: 'Context fill (0–1) drawn as a thin bar in the agent colour – orange from 80 %, red from 95 % – and the window size in tokens for “136k / 200k”.' },
        { prop: 'CrewAgent.model / tools / last', type: 'string / { logo, name }[] / { from, text }', description: 'Model under the name, tools as small tiles (more than four collapse to three plus “+N”) and the last thing handed to it.' },
        { prop: 'CrewAgent.task / modelLogo / started / ended / cost', type: 'string / ReactNode / number / number / number', description: 'Shown in the details panel: the task, the model with its logo, elapsed time (ticking while active), cost and tokens.' },
        { prop: 'CrewAgent.logo / mark / color', type: 'ReactNode / string / string', description: 'A custom mark instead of the 3×3 pixel pattern, a fixed pattern ("101111010"), or a colour that overrides the palette.' },
        { prop: 'handoffs', type: '{ id, from, to, label? }[]', description: 'Each new id sends a light hop by hop along the connectors – through any agents in between – and lights the receiving card with a Gradient Floor from the edge it arrived at. Ids present on mount do not animate.' },
        { prop: 'title', type: 'string', description: 'Header name, next to the counts of working agents, agents that need you and the total.' },
        { prop: 'projects / project / onProjectChange', type: '{ id, name, working?, needsYou? }[] / string / (id) => void', description: 'Replaces the title with a project switcher. Pass the chosen project’s crew as root – its cards rise in and the connectors draw again.' },
        { prop: 'onSteer', type: '(agent, action, message?) => void', description: 'Adds steering to the details panel: Message always, Pause and Stop while working, Stop and Resume when paused, Decline / Approve when waiting, Retry when failed; the forward action is the filled one, and Send stays disabled until the message has text. Update your data in response.' },
        { prop: 'onSelect', type: '(agent) => void', description: 'Called on click or Enter on a card; the details panel opens too.' },
        { prop: 'formatCost', type: '(amount) => string', default: '"$0.52" / "<$0.01"', description: 'Formats the cost in the details panel.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root; set the --acr-* colour variables here.' },
      ],
    },
  ],
  accessibility: [
    'The crew is a tree with one Tab stop; arrow keys walk the cards, Home and End jump to the lead and the last card, Enter or Space toggles the details',
    'Each card is labelled with its name, status, activity and context (“Coder: Working, Editing cart.ts, context 38%”) and announces that it opens a dialog',
    'The details panel is a dialog named after the agent; Esc closes the message field first, then the panel, and focus returns to the card',
    'The project switcher is a button that opens a listbox with the current project marked selected; arrow keys and Enter pick, Esc closes',
    'A polite live region reads every handoff and steering action',
  ],
  motion: [
    'Handoffs run as a short light in the parent colour along each connector, brightest in the middle and fading at both ends',
    'The receiving card gets a Gradient Floor in its colour that rises from the entry edge and fades out over ~950 ms',
    'Working agents ripple their pixel mark diagonally and shimmer their activity line; context bars ease to their new width',
    'A new crew rises in (380 ms) while its connectors draw themselves; the details panel pops open under the card, or above it near the bottom',
    'prefers-reduced-motion turns all of it off – handoffs then only update the cards',
  ],
  responsive: [
    'Up to three sub-agents sit side by side when they fit; more, or a narrow container, switch to an indented list with full-width cards',
    'Card rows have fixed heights, so changing text or numbers never moves a card or a connector',
    'The details panel floats in a portal as wide as its card and flips to stay inside the crew',
    'Long names, activities, tasks and messages truncate with the full text on hover; out-of-range context and NaN costs are clamped or hidden',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Popover', 'Button', 'Input'],
};
