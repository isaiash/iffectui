import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-recap',
  title: 'Agent Recap',
  description: 'A catch-up for someone coming back to agents that kept working – the hours away as a small chart with a peak per event, then three lanes of what needs them, what failed and what got done, each handled right on its card.',
  whenToUse: [
    'The first screen after time away – a morning, a long meeting, a weekend – while agents carried on',
    'When a handful of decisions should be made first, and made in place',
    'To show that work happened without asking anyone to read every step',
  ],
  whenNotToUse: [
    'Following agents live as they work – Agent Monitor or Agent Lanes fit that',
    'A complete change history with undo on each entry – reach for Agent Ledger',
    'Only the open decisions, without the rest of the night – a Decision Inbox is leaner',
  ],
  api: [
    {
      name: 'AgentRecap',
      props: [
        { prop: 'events', type: 'RecapEvent[]', description: 'Everything that happened, in any order: { id, at, kind, title, detail?, logo?, count?, action?, doneLabel? }.' },
        { prop: 'kind', type: '"needs" | "failed" | "done"', description: 'Per event – waiting on a person (with its action), failed (with Retry) or finished by an agent.' },
        { prop: 'since / until', type: 'Date | string | number', description: 'When the person left and when they came back; the chart spans the two. until falls back to the moment of first render.' },
        { prop: 'onAction', type: '(event, action: "primary" | "review") => void | Promise', description: 'Main action (Approve, Retry …) or Review. A returned promise keeps the card working until it settles; a rejection reopens it.' },
        { prop: 'onUndo / onRedo', type: '(event) => void', description: 'Undo on a handled card or on something an agent did; Redo brings an undone done card back.' },
        { prop: 'limit', type: 'number', default: '3', description: 'Most cards per lane. Each lane reserves room for this many so the three always line up.' },
        { prop: 'replay', type: 'number', default: '1800', description: 'Length of the opening replay in ms; 0 shows everything at once.' },
        { prop: 'title', type: 'string', default: '"While you were away"', description: 'Heading and accessible name of the section.' },
        { prop: 'locale', type: 'string', description: 'Locale for times and numbers.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root element.' },
      ],
    },
  ],
  accessibility: [
    'A section named after its heading; every lane has its own heading with a count of everything in it, including cards past the limit',
    'Buttons name both the verb and the task ("Approve: Refund $240 to Acme Corp"), so repeated actions stay distinguishable',
    'Finished, undone and redone actions are read out in a polite live region; keyboard focus moves to Undo, then back to the card\'s action',
    'Pointing at or focusing a card lights its dot on the chart; the chart itself is hidden from assistive tech since every fact on it is in the cards',
    'Times are <time> elements carrying the full date; an empty lane says so in words',
  ],
  motion: [
    'On open the line draws from left to right (ease-out over the replay time); dots pop onto their peaks as the line reaches them, cards fade up out of a slight blur and the summary counts tick along',
    'Over the chart a hairline follows the pointer and snaps to an event within 18px – the dot grows, its card lights up and a tip names it',
    'Working actions show a small spinner and dim the buttons; the result swaps in as a green tag with Undo',
    'prefers-reduced-motion shows the finished state straight away',
  ],
  responsive: [
    'Every card has the same height and ends on the same row of tag and buttons, so acting on one never shifts the board',
    'Below 640px of container width the lanes stack',
    'Follows dark mode from a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Button'],
};
