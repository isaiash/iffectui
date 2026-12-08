import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-cursors',
  title: 'Agent Cursors',
  description: 'Agents edit a document the way teammates do in a multiplayer editor: named pointers move between letters, changes are typed in as suggestions, and comments sit in pins beside the text.',
  whenToUse: [
    'Watching agents write or revise a brief, spec or doc – text, images, code and comments – and wanting to see who is working where',
    'Several agents touching the same text at once, where every change should stay a suggestion in its author\'s ink until someone accepts it',
    'Making agent work feel familiar by borrowing the live pointers people already know from shared design and writing tools',
  ],
  whenNotToUse: [
    'A single agent rewriting one reply – an inline diff or writing assistant is simpler',
    'Edits to source files or a repository – show a diff or change summary instead',
    'Explaining which agent started which – use Agent Tree',
  ],
  api: [
    {
      name: 'AgentCursors',
      props: [
        { prop: 'agents', type: 'CursorAgent[]', description: '{ id, name, color?, avatar?, tint?, cost? } – everyone who may appear. Without a color all agents share one ink (near-black, light in dark mode) and their logos tell them apart.' },
        { prop: 'blocks', type: 'DocBlock[]', description: '{ id, kind?, text?, … } – title, heading, paragraph, item (consecutive items form a list), code, image ({ width 0–1, height | ratio, float, loading, src, alt }) and table ({ rows of cells, first row is the header; a cell with a tone renders as a status pill }).' },
        { prop: 'cursors', type: 'Record<string, AgentCursor | null>', description: 'Per agent { block, at?, in?, select?, point?, doing?, typing? }: a block, cell or comment id, a character offset (inside a suggestion when `in` is set), a selected range or true to hold an image, corner/middle for images, the activity shown on the flag and whether it is typing. null or missing means the agent left.' },
        { prop: 'comments', type: 'DocComment[]', description: '{ id, agent, block, at?, x?, y?, text, open? } – a pin beside a block (or at x across the page). open keeps the window expanded, e.g. while the agent writes; otherwise it is a round pin that opens on hover or focus.' },
        { prop: 'suggestions', type: 'DocSuggestion[]', default: '[]', description: '{ id, agent, block, at, remove?, insert?, note? } – pending changes: removed text struck through, new text underlined in the agent\'s ink.' },
        { prop: 'onAccept / onReject', type: '(s: DocSuggestion) => void', description: 'Buttons in the window that opens on a suggestion. Use acceptSuggestion() to write it into your blocks.' },
        { prop: 'onAcceptAll', type: '() => void', description: '"Accept all" in the header, enabled once two or more suggestions wait.' },
        { prop: 'onResolveComment', type: '(c: DocComment) => void', description: 'The check button in a comment window.' },
        { prop: 'onReply', type: '(c: DocComment, text: string) => void', description: 'Enter in the reply field of a comment.' },
        { prop: 'height', type: 'number', description: 'Fixed page height in px; the document fades out towards the bottom.' },
        { prop: 'tabs / tab / onTabChange', type: '{ id, label }[] / string / (id) => void', description: 'Views above the page; you swap blocks and agents when the tab changes.' },
        { prop: 'following / onFollowingChange', type: 'string | null', description: 'The agent you follow (controlled or not); other pointers, selections and suggestions fade back.' },
        { prop: 'formatCost', type: '(n: number) => string', default: '"$0.42"', description: 'Formats agent costs on the flags and the total in the header.' },
        { prop: 'title', type: 'string', default: '"Untitled"', description: 'Document name in the header.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root.' },
        { prop: 'acceptSuggestion', type: '(blocks, suggestions, id) => { blocks, suggestions }', description: 'Helper: applies one suggestion and shifts the offsets of the others in that block.' },
      ],
    },
  ],
  accessibility: [
    'The document is real headings, paragraphs, lists, code and table markup; pointers, carets, flags and selections are aria-hidden decoration',
    'The struck and the added text of a suggestion are separate tab stops ("Researcher suggests removing: …" / "… suggests adding: …"); keyboard focus opens the "Suggestion from …" dialog with Reject and Accept, Esc closes it',
    'Header faces are toggle buttons (aria-pressed) named "Follow …" or "Stop following …" plus the agent\'s activity; Enter or Space toggles. A small name tip shows on hover only and is hidden from screen readers',
    'A polite live region announces new suggestions with their note and who is writing a comment',
  ],
  motion: [
    'Pointers glide (560 ms, soft ease-out) to their next spot, follow every typed letter in 110 ms steps, pop in where they arrive and fade out where they leave',
    'The activity line slides open under the name on the flag; selections fade in behind the text; inserted text fills in softly',
    'A spinning arc in the agent\'s ink circles its face while it is in the document',
    'Comment pins grow into their window on hover and fold back, the logo sliding to the corner; loading images shimmer, held images show handles and their size while resizing smoothly',
    'Switching tabs fades and lifts the new view in; added table rows slide down; prefers-reduced-motion removes all of it',
  ],
  responsive: [
    'All positions are measured from the rendered text, so pointers stay on their letters through wraps, zoom and resizing',
    'Floated images let the next paragraph run beside them and reflow live while they are resized',
    'Flags sit to the lower right of the pointer and are clipped at the page edge rather than moved',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Tabs', 'Popover', 'Button', 'Input'],
};
