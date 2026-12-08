import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-state-machine',
  title: 'Agent State Machine',
  description: 'One agent drawn as a UML-style state diagram: a card per state, a line per transition with how often the run took it, loops for retries and a glow on the state the agent is in right now.',
  whenToUse: [
    'Showing where an agent is at this moment together with every state it could move to',
    'Reviewing a finished run – which paths it took, how often it went back, where the time went',
    'Runs that stop for a person, so the approval happens right on the state that is waiting',
  ],
  whenNotToUse: [
    'Listing every message and tool call in order – use Agent Sequence',
    'Several agents passing work between each other – use a swimlane or handoff view',
    'Comparing step durations on a shared time axis – a trace waterfall reads better',
  ],
  api: [
    {
      name: 'AgentStateMachine',
      props: [
        { prop: 'states', type: 'MachineState[]', description: 'Every state: { id, label, kind?, description?, color?, tools?, time?, visits?, col?, row? }. The first one is where the start dot points.' },
        { prop: 'MachineState.kind', type: '"normal" | "waiting" | "error" | "final"', default: '"normal"', description: 'waiting turns amber and offers Approve / Reject in its card while current; error turns red; final draws a bullseye and turns green once reached.' },
        { prop: 'MachineState.tools', type: '{ name, logo?, note? }[]', description: 'Tools used in the state – overlapping logo tiles on the card (two and +n past three), listed with their note in the state\'s card.' },
        { prop: 'MachineState.time / visits', type: 'number', description: 'ms spent in the state and how often it was entered – shown as "12s · 3×".' },
        { prop: 'MachineState.col / row', type: 'number', description: 'Pin a state to a grid cell. Unpinned states take the column of their distance from the first state.' },
        { prop: 'transitions', type: 'MachineTransition[]', description: '{ from, to, label, count?, detail?, id? } – forward lines run right, lines back go over the top (or underneath), from === to draws a loop.' },
        { prop: 'current', type: 'string', description: 'The state the agent is in. When a count goes up (or current moves along a transition) a light runs once along that line.' },
        { prop: 'agent', type: '{ id?, name, model?, logo? }', description: 'Header: the agent\'s pixel mark, its name and the model with its maker\'s logo.' },
        { prop: 'onApprove / onReject', type: '(state) => void', description: 'Adds Approve and Reject to the card of the waiting state the agent is in; the card closes after either.' },
        { prop: 'onSelect', type: '({ state } | { transition } | null) => void', description: 'Called when a state\'s or a count\'s card opens, and with null when it closes.' },
        { prop: 'formatTime', type: '(ms: number) => string', default: '12s, 2m 05s', description: 'Formats the time spent in a state.' },
        { prop: 'title / className', type: 'string', description: 'A heading instead of the agent\'s name, and an extra class on the root.' },
      ],
    },
  ],
  accessibility: [
    'Every state and every count is a button with aria-expanded and aria-haspopup="dialog"; Enter or Space opens its card.',
    'A state is named by its label, whether it is current, how often it was entered and the time spent; a count by its trigger, the two states and how often it was taken.',
    'The header badge is a status region, so a change of state is announced once.',
    'Opening a card with the keyboard moves focus into it (straight to Approve on a waiting state); Escape closes it from anywhere and focus returns to its button.',
    'Lines, dots and the running light are aria-hidden – each state\'s card lists where it leads instead. Focus rings show for keyboard use only, in both themes.',
  ],
  motion: [
    'On mount the cards scale in one after another (60ms apart), the lines draw themselves (560ms) with their heads fading in, and the counts pop in after 700ms.',
    'When the agent moves, a short comet runs once along the transition (520ms), the line stays in the agent\'s colour and its count rolls up.',
    'The current state glows with a slow sheen and a twinkling pixel mark; a waiting state breathes amber, an error turns red, a finished run green.',
    'Hovering or focusing a state brings its lines, counts and neighbours forward and fades the rest; cards pop in under their button in 180ms.',
    'prefers-reduced-motion turns all of it off – states and counts simply change.',
  ],
  responsive: [
    'Fills its container: spare width widens the gaps between columns; short of room the gaps shrink to 30px, then the diagram scales down to fit instead of scrolling.',
    'State names and long tool lists truncate (two tiles and +n), never the time or the count; full text stays in the card.',
    'Counts get thousands separators, and visits on a card shorten from 10,000 (12K×); a missing time is left out.',
    'Transitions to unknown states and repeated ids are dropped; states nothing leads to go in a column after the rest.',
    'Cards open below what was clicked and flip above it near the bottom of the screen.',
  ],
  primitives: ['Popover', 'Button'],
};
