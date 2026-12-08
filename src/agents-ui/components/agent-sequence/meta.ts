import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-sequence',
  title: 'Agent Sequence',
  description: 'A single agent run drawn as a sequence diagram: one dashed lifeline per person, agent and tool, solid calls and dashed replies between them, busy bars while someone works, and boxes around parallel or retried steps.',
  whenToUse: [
    'Making a multi-agent run readable message by message – who asked whom, and what came back',
    'Debugging the shape of a run: which call was still waiting, what overlapped, where a retry or a failure happened',
    'Watching a run live, with each new message drawing itself in as it arrives',
  ],
  whenNotToUse: [
    'Comparing how long steps took on a shared time axis – a trace waterfall reads better',
    'Many agents over hours, one lane each – use Agent Lanes',
    'Showing how a crew is organised rather than what it said – use Agent Crew or Agent Tree',
  ],
  api: [
    {
      name: 'AgentSequence',
      props: [
        { prop: 'participants', type: 'SeqParticipant[]', description: 'Columns from left to right: { id, name, kind?, logo?, color?, model?, description? }. Each gets a chip on top that opens its card.' },
        { prop: 'SeqParticipant.kind', type: '"person" | "agent" | "tool"', default: '"agent"', description: 'A person shows a full pixel mark in ink, an agent its own mark that twinkles while it works, a tool its logo.' },
        { prop: 'SeqParticipant.color', type: 'string', description: 'Any CSS colour. Agents otherwise take blue, purple, cyan … in order.' },
        { prop: 'messages', type: 'SeqMessage[]', description: 'In order, top to bottom: { id, from, to, label, kind?, replyTo?, status?, at?, frame?, detail? }. Every new id draws itself in.' },
        { prop: 'SeqMessage.kind / replyTo', type: '"call" | "reply" / string', default: '"call"', description: 'A call is solid and starts a busy bar on the receiver; a reply naming it in replyTo is dashed and ends that bar. from === to draws a loop.' },
        { prop: 'SeqMessage.status', type: '"failed" | "waiting"', description: 'failed turns the message red with a cross where it lands; waiting (a person is needed) turns it amber.' },
        { prop: 'SeqMessage.at', type: 'number', description: 'ms since the run started – shown in the left gutter and used for the durations in the cards.' },
        { prop: 'SeqMessage.frame', type: 'string', description: 'Neighbouring messages with the same value share one box tagged with it, e.g. "par" or "retry".' },
        { prop: 'SeqMessage.detail', type: 'string', description: 'Arguments, result or error shown in the message\'s card.' },
        { prop: 'title', type: 'string', description: 'Header name; next to it the number working (or failed), the message count and the run time.' },
        { prop: 'running', type: 'boolean', default: 'true', description: 'Set false when the run is over – open bars stop their sweep and marks stop twinkling.' },
        { prop: 'times', type: 'boolean', description: 'Forces the time gutter on or off. By default it shows while empty and whenever a message has a time.' },
        { prop: 'onSelect', type: '(message: SeqMessage | null) => void', description: 'Called when a message card opens (click, Enter or Space) and with null when it closes.' },
        { prop: 'formatTime', type: '(ms: number) => string', default: 'm:ss', description: 'Formats gutter and card times.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root – override the --sq-* colour variables there.' },
      ],
    },
  ],
  accessibility: [
    'Messages are an ordered list with one tab stop; each item is named "Sender to Receiver: label, status, time" and announces that it opens a dialog.',
    'Arrow Up/Down walk the messages, Home/End jump to the ends, Enter or Space toggle the card, Escape closes it and returns focus.',
    'Participant chips are buttons that open their own dialog card; every card has a Close button in the tab order.',
    'A polite live region reads each new message. Meaning never rests on colour alone: replies are dashed, failures carry a cross and a "Failed" tag, frames are labelled.',
    'Keyboard-only focus rings: outside the chips, inside the message rows, in both themes.',
  ],
  motion: [
    'A new line is revealed from the sender over 460ms with a blurred light running to its tip, then a 620ms ripple where it lands; its tag rises 4px into place.',
    'Lines fade from faint at the sender to full at the receiver; a self-message loop draws along its path with the same fade.',
    'Busy bars grow down from the call (scaleY, 420ms) and stretch with a 360ms height transition; open bars get a slow light sweep and working agents twinkle.',
    'Cards pop in next to a message tag or under a chip; opening one dims unrelated messages to 28%.',
    'prefers-reduced-motion: messages, bars and cards simply appear.',
  ],
  responsive: [
    'Columns split the width evenly with a 40px time gutter; below 100px per column the diagram scrolls sideways instead of squeezing.',
    'Rows have fixed heights, so new messages only add to the bottom and never shift older ones.',
    'Long labels truncate with an ellipsis and keep the full text in a title and in the card.',
    'Cards stay inside the diagram: a message card flips to the left of its tag when the right side has no room.',
    'Messages that reference unknown participants are skipped; a missing time leaves the gutter blank.',
  ],
  primitives: ['Popover'],
};
