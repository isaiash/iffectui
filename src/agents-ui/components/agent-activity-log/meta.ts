import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-activity-log',
  title: 'Agent Activity Log',
  description: 'A run told as a readable story: each step is one sentence with its file or tool as a chip, sub-agents run on side lanes of a drawn rail and join back in, and questions wait inline for an answer.',
  whenToUse: [
    'Narrating what an agent did during a run – reading, editing, calling tools, running tests – in plain sentences',
    'Runs that delegate to sub-agents, where each helper should get its own lane that merges back into the main line',
    'Keeping a person involved: notes show up as quotes and approvals can be given right inside the log',
  ],
  whenNotToUse: [
    'Going back to an earlier point of a run to retry – Agent Checkpoints fits better',
    'Showing who spawned whom as a hierarchy – use Agent Tree',
    'Comparing step durations on a time axis – use a waterfall view',
  ],
  api: [
    {
      name: 'AgentActivityLog',
      props: [
        { prop: 'entries', type: 'ActivityEntry[]', description: 'Steps in the order they happened: { id, kind, agent?, action, chip?, after?, quote?, badge?, status?, answer?, at?, group?, thread?, merges? }. Pass a new array when one is added or changes.' },
        { prop: 'kind', type: '"read" | "edit" | "tool" | "message" | "test" | "ask" | "done" | "error"', description: 'Per entry. Spoken first to screen readers; ask shows Approve / Not now, error gets a red dot.' },
        { prop: 'chip', type: '{ label, icon?, href? }', description: 'Per entry. The file, tool, channel or PR; with href it is a link that opens a new tab.' },
        { prop: 'thread', type: 'string', description: 'Per entry. Puts the entry on a sub-agent lane that forks off the main entry just before it.' },
        { prop: 'merges', type: 'string[]', description: 'Per main entry. Threads whose lanes bend back into this entry; unmerged lanes stay open.' },
        { prop: 'status', type: '"running" | "done" | "failed"', default: '"done"', description: 'Per entry. running pulses its dot and sweeps its row; failed turns the dot red and tints the badge.' },
        { prop: 'agents', type: 'ActivityAgent[]', description: '{ id, name, color?, person?, mark? } – pixel mark and name in front of each sentence. Without a color an agent is blue; a person is a full ink mark.' },
        { prop: 'onAnswer', type: '(entry, answer: "approved" | "denied") => void', description: 'Called by Approve / Not now on a question. Without it questions have no buttons.' },
        { prop: 'task', type: 'string', description: 'What the run is about, next to the title.' },
        { prop: 'formatTime', type: '(at: Date) => string', default: '9:12 AM', description: 'Formats each entry time.' },
        { prop: 'title', type: 'string', default: '"Activity"', description: 'Card title.' },
        { prop: 'empty', type: 'string', default: '"Nothing happened yet"', description: 'Shown when there are no entries.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root.' },
      ],
    },
  ],
  accessibility: [
    'The scrolling log is a labelled, focusable region (Tab, then arrow keys scroll); focus rings the whole card',
    'Each entry starts with a visually hidden kind such as "Edit:" or "Question:" and reads as one sentence',
    'Times are <time> elements with ISO datetimes',
    'The event count, or "Working" while something runs, sits in a polite live region',
    'The rail is aria-hidden; failures carry a text badge and answers are written out, so nothing relies on colour',
  ],
  motion: [
    'New entries blur up into place (420 ms); the rail segment to the new dot draws itself in 700 ms with a fading spark at its tip, and the dot pops in as the line arrives',
    'Existing lines never move; forks curve out under a short stem and merges curve back in just above the merging dot',
    'A running entry gets a pulsing ring around its dark-blue dot, a single light sweep across its row and a twinkling mark; the header says "Working" with a shimmer',
    'prefers-reduced-motion shows everything without animation',
  ],
  responsive: [
    'Sentences wrap and the rail is measured from the rendered rows, so dots follow quotes and long lines',
    'Past 440 px the log scrolls inside the card with faded edges and keeps following new entries unless the reader scrolled up',
    'In narrow containers the task is hidden and the time drops below the sentence',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['ScrollArea', 'Button', 'Badge'],
};
