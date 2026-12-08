import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-ledger',
  title: 'Agent Ledger',
  description: 'A newest-first record of every change an agent made across your systems, each with its before and after and an Undo that is upfront about what goes with it and what cannot be taken back.',
  whenToUse: [
    'An agent acts in real tools – repos, billing, CRM, docs, chat – and people need to see what changed and reverse it',
    'An audit trail beside a run, where every row carries its before and after',
    'Anywhere undo has knock-on effects: changes that depend on each other, and actions like a sent email that stay done',
  ],
  whenNotToUse: [
    'Signing off on a change before it happens – reach for an Approval Card or Review Center',
    'Seeing where the time of a run went – a Trace Waterfall answers that',
    'One decision the agent should not take by itself – use a Decision Tree',
  ],
  api: [
    {
      name: 'AgentLedger',
      props: [
        { prop: 'entries', type: 'LedgerEntry[]', description: '{ id, action, target?, system, icon?, at, change?, detail?, reversible?, dependsOn? } in any order; the newest is shown on top.' },
        { prop: 'change', type: '[before, after]', description: 'Per entry – rendered as the struck-through before, an arrow, then the after. Use detail for a single line instead.' },
        { prop: 'dependsOn', type: 'string[]', description: 'Per entry – ids it builds on. Undoing one of them also undoes this entry when it can be undone.' },
        { prop: 'reversible', type: 'boolean', default: 'true', description: 'Per entry – false hides Undo and flags the row "Can\'t undo" when something it builds on is being undone.' },
        { prop: 'agent', type: 'string', description: 'Name of the agent, shown after the title.' },
        { prop: 'now', type: 'number', description: 'Epoch ms used for the relative times; without it the ledger refreshes its own clock every second.' },
        { prop: 'undone / defaultUndone', type: 'string[]', description: 'Ids that are undone, controlled or uncontrolled.' },
        { prop: 'onUndo / onRedo', type: '(ids: string[]) => void', description: 'Called with the change plus its reversible dependents, so you can revert or reapply them.' },
        { prop: 'pointAt', type: 'string | null', description: 'Highlights a change and its chain as if its Undo were hovered – handy for guided tours.' },
        { prop: 'title', type: 'string', default: '"Ledger"', description: 'Heading in the bar.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root element.' },
      ],
    },
  ],
  accessibility: [
    'Rows form an ordered list named by the title, newest first',
    'Each Undo button names its change and how many changes build on it; Redo names its change',
    'Before and after are real text; the arrow is hidden and announced as "to"',
    'Tab walks the Undo / Redo buttons and focusing Undo previews its chain; Enter or Space acts on it',
  ],
  motion: [
    'A new change opens a row at the top (520ms height) and its content then fades down into place',
    'Pointing at or focusing Undo tints the row blue, marks dependents "Also undone" and irreversible ones "Can\'t undo" in amber',
    'Undo draws a line through the title of each undone row while its logo greys out and its text quiets',
    'Rows keep one height – time, Undo / Redo and flags share a single slot',
    'prefers-reduced-motion turns every animation and transition off',
  ],
  responsive: [
    'Container query under 480px: totals wrap onto their own line, the system name is dropped and Undo / Redo become round icon buttons',
    'On devices without hover Undo / Redo replace the time on every row',
    'Light and dark follow a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Button'],
};
