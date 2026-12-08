import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-time-split',
  title: 'Agent Time Split',
  description: 'Shows how an agent spent its time – working, calling tools, waiting on you, idle – as a row of thin ticks under the running total, with each part\'s time and share listed underneath.',
  whenToUse: [
    'Answering "where did the agent\'s day or week go?" – and how much of it was spent waiting for a person',
    'A compact tile in a dashboard, sitting beside the other agent chart cards',
  ],
  whenNotToUse: [
    'Comparing how long each agent of one run took – use Agent Timing',
    'Following a single run step by step through time – a trace waterfall fits better',
  ],
  api: [
    {
      name: 'AgentTimeSplit',
      props: [
        { prop: 'slices', type: 'TimeSlice[]', description: '{ id, label, ms, color? } in reading order. Colours fall back to blue, purple, pink, amber and finally gray.' },
        { prop: 'live', type: 'boolean', description: 'The agent is busy right now: the last tick of the first part gets a light running up it.' },
        { prop: 'ticks', type: 'number', default: '60', description: 'Number of ticks in the strip, clamped to 12–160. A part with any time always keeps at least one.' },
        { prop: 'title', type: 'string', default: '"Agent Time Split"', description: 'Heading in the frame.' },
        { prop: 'icon', type: 'ReactNode', description: 'Small mark before the title; a purple stopwatch by default.' },
        { prop: 'actionLabel / onAction', type: 'string / () => void', default: '"Open"', description: 'Top-right button; only rendered when onAction is passed.' },
        { prop: 'formatDuration', type: '(ms: number) => string', default: '"45h 00m"', description: 'Formats the total and every part. The default switches to days ("4d 12h") past 100 hours.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root – override --ats-c0 … --ats-c4 there to recolour the parts.' },
      ],
    },
  ],
  accessibility: [
    'Each part is a focusable list item named "Label: time, share%"; the list itself is named after the title and total.',
    'The tick strip and the legend are hidden from assistive tech – the parts carry all of their information.',
    'Shares are rounded with the largest-remainder method so they always add up to 100%; a non-zero sliver reads "<1%".',
    'Tab order: the Open button, then the parts in reading order. Focus rings are blue and drawn outside the element in both themes.',
  ],
  motion: [
    'On mount the ticks grow up from the baseline one after another (9ms apart, 420ms each) with a fade.',
    'While live, the last tick of the first part has a white glint sweeping up it every 1.3s.',
    'Hovering or focusing a part dims the other ticks to 22% and the other parts and legend entries to 40% over 200ms.',
    'The Open arrow nudges 2px to the right on hover. With prefers-reduced-motion nothing animates.',
  ],
  responsive: [
    'The card fills its container (500px in the preview) and keeps a fixed height like the other agent chart cards.',
    'A container query hides the legend below 420px and lets each part print its own name instead; very long names do the same at any width.',
    'More than four slices collapse into the three largest plus a gray "Other (n)".',
    'Long titles and values truncate with an ellipsis.',
  ],
  primitives: ['Button'],
};
