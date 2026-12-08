import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-issue-stack',
  title: 'Agent Issue Stack',
  description: 'One issue at a time from what your agents are working on – kind of work, pull request or branch, priority, reach and the agent on it – shown as a stack of cards or a cycling strip that moves on by itself.',
  whenToUse: [
    'A small corner of a dashboard, sidebar or landing page that should say what the agents are busy with without showing a whole list',
    'Mixed work – fixes, features, upgrades, docs – where each item has a pull request or branch, a priority and an agent attached',
    'Ambient status that may rotate on its own while people glance at it',
  ],
  whenNotToUse: [
    'Browsing, sorting or filtering every issue – a list or Agent Inbox fits better',
    'Items that wait for a person to approve or reject – use Approval Gates',
    'Following one agent step by step – use Agent Sequence or a trace waterfall',
  ],
  api: [
    {
      name: 'AgentIssueStack',
      props: [
        { prop: 'issues', type: 'AgentIssue[]', description: '{ id, title, text?, icon?, color?, ref?, time?, priority?, users?, diff?, owner? }, in the order they should come up.' },
        { prop: 'variant', type: '"stack" | "cycle"', default: '"stack"', description: 'Stack: cards behind peek out above the front one. Cycle: slim strips above and below the open card.' },
        { prop: 'autoPlay', type: 'boolean', default: 'true', description: 'Moves on to the next issue by itself; hover, keyboard focus, a hidden tab and reduced motion pause it.' },
        { prop: 'interval', type: 'number', default: '3200', description: 'Milliseconds each issue stays in front; never less than 1200.' },
        { prop: 'label', type: 'string', default: '"Issues"', description: 'Accessible name of the carousel region.' },
        { prop: 'onChange', type: '(issue, index) => void', description: 'Called when the front issue changes, by autoplay or by the user.' },
        { prop: 'icon / color', type: 'ReactNode / string', description: 'Glyph for the kind of work and the tint of its tile; the glyph inherits the colour.' },
        { prop: 'ref', type: '{ kind: "pr" | "merged" | "branch"; label }', description: 'Where the work lives, with a matching git glyph, beside the tile and on the strip.' },
        { prop: 'priority', type: '"urgent" | "high" | "medium" | "low"', default: '"medium"', description: 'Signal bars with one to three lit; urgent lights all three in red-orange.' },
        { prop: 'users / diff', type: 'number / { add, del }', description: 'People affected or size of the change; large numbers shorten (12.4K).' },
        { prop: 'owner', type: '{ id, name, color?, working?, pixels? }', description: 'The agent on it: a 3×3 pixel mark derived from the id (or given as pixels) in its colour; working makes it twinkle and reads "Name is on it".' },
        { prop: 'className', type: 'string', description: 'Extra class on the root.' },
      ],
    },
  ],
  accessibility: [
    'A region with aria-roledescription "carousel" and the given label; each card is a slide named like "2 of 6: Add CSV export to the billing page"',
    'The region is a single tab stop: arrow keys move to the next or previous issue, Home and End jump to the first and last',
    'Hover or keyboard focus pauses autoplay; a polite live region announces the front issue only while paused',
    'Previous issue / Next issue buttons; focus rings appear only for keyboard focus',
    'Priority, users and diff carry text next to their glyphs plus a title with the full wording',
  ],
  motion: [
    'Stack: the front card slides 28px down, shrinks to 96% and fades (0.42s, cubic-bezier(0.32, 0.72, 0, 1)), then joins the back while the next card rises; cards behind sit 10px higher, 5% smaller and fainter per step',
    'Cycle: the strip above grows into the open card while the open one folds into the strip below (0.64s); the card content blurs in after 0.18s',
    'A working agent’s pixels twinkle in a diagonal wave (1.2s, 120ms per diagonal)',
    'Swiping the front stack card sideways moves on (left) or back (right)',
    'Reduced motion removes transitions and the twinkle and stops autoplay',
  ],
  responsive: [
    'Up to 360px wide and narrower in a smaller container; cards have a fixed height so nothing jumps',
    'Titles end in an ellipsis, the description clamps to two lines, long branch names shorten before the time',
    'Below 320px the cycle strips keep only tile and title',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Button', 'ToggleGroup (demo)'],
};
