import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-timing',
  title: 'Agent Timing',
  description: 'A multi-agent run drawn like a timing diagram: each agent gets a signal line that steps up while it thinks, higher while it calls a tool, and hand-offs drop straight from one row to the next.',
  whenToUse: [
    'Runs where the question is when each agent was busy, for how long, and where it sat waiting',
    'Hunting for lost time – slow tool calls, idle agents, or the whole run blocked on a person',
    'A live picture of a running crew beside its chat or log',
  ],
  whenNotToUse: [
    'Reading the conversation message by message – Agent Sequence shows who asked whom',
    'Nested spans of a single trace – a trace waterfall fits better',
    'Agents working on unrelated tasks side by side – use Agent Lanes',
  ],
  api: [
    {
      name: 'AgentTiming',
      props: [
        { prop: 'participants', type: 'TimingParticipant[]', description: 'One row each, top to bottom: { id, name, kind?, color? }. A person gets the full pixel mark in ink; agents get their own mark – blue for the first, then the palette.' },
        { prop: 'segments', type: 'TimingSegment[]', description: 'What each row did: { who, state, start, end?, label?, id? }, times in seconds from the start. thinking is a low step, tool a high one named after the tool, waiting a dashed amber step. Without end (or with end still ahead of now) a step runs to the now line.' },
        { prop: 'handoffs', type: 'TimingHandoff[]', default: '[]', description: 'Hand-offs: { from, to, at, label?, id? }. A thin dashed wire between the two rows that draws itself as now passes it.' },
        { prop: 'now', type: 'number', description: 'Seconds since the run began – places the now line and grows running steps. Leave it out for a finished run: the rows then show how long each agent was busy.' },
        { prop: 'duration', type: 'number', description: 'Seconds the axis covers. Defaults to the run length plus a little room.' },
        { prop: 'title', type: 'string', description: 'Run name in the header; next to it the running tool calls, a “Waiting on you” tag and the clock.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root – override the --atg-* colour variables (e.g. --atg-gutter) there.' },
      ],
    },
  ],
  accessibility: [
    'Steps and hand-offs form one list with a single tab stop; each item reads who, what, when and how long, e.g. “Coder, tool call, edit_file, from 0:17 for 5.5s”.',
    'Left/Right move along a row, Up/Down jump to the nearest step in the row above or below, Home/End go to the row’s ends; each focused step shows its card, Escape hides it.',
    'Waiting on a person is spelled out in the header and the names column, not only shown in amber.',
    'Focus rings appear for keyboard users only (:focus-visible), in both themes.',
  ],
  motion: [
    'A starting step glides up (or down) to its level, and back to the baseline when it ends – all computed from now, so any render rate is fine.',
    'A running step stretches to the now line and ends in a dot with a slow 1.8s pulse; a working agent’s mark twinkles.',
    'Hand-offs draw their dashed wire as now passes them, then a small ringed dot fades in where they land.',
    'Opening a card fades every other step and hand-off to 30% over 200ms.',
    'prefers-reduced-motion: no pulse, no twinkle, no fades – steps still follow now.',
  ],
  responsive: [
    'The axis fits the width with a tick roughly every 90px, labelled in seconds, minutes or hours.',
    'The names column is a fixed 120px gutter (--atg-gutter); long names and statuses truncate.',
    'A step only names itself when it is at least 40px wide; its card always has the full text.',
    'Dark mode follows a .dark or [data-theme=dark] ancestor.',
  ],
  primitives: ['Popover'],
};
