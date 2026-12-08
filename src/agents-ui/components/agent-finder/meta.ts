import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-finder',
  title: 'Agent Finder',
  description: 'A multi-agent run shown as a macOS Finder window: each agent is a folder holding its subagents, each tool call is a document, and Quick Look opens what the tool was sent and what it answered.',
  whenToUse: [
    'Letting people browse a run the way they browse files – open an agent to see its subagents and the documents its tool calls produced',
    'Auditing what happened after the fact: select a document to read the call in the preview, press Space to see the full request and response',
    'Runs people want to arrange and steer themselves – drag folders around, and pause, start, restart or retry from the right-click menu',
  ],
  whenNotToUse: [
    'Showing who works when and where work changes hands – Handoff Swimlanes or Agent Metro Map tell that story better',
    'Seeing the whole hierarchy at a glance without clicking into folders – use Agent Tree or Agent Org Chart',
    'Reading every message and tool call in the order it happened – use Agent Sequence or a trace waterfall',
  ],
  api: [
    {
      name: 'AgentFinder',
      props: [
        { prop: 'agents', type: 'FinderAgent[]', description: 'What the top folder holds: { id, name, status?, model?, logo?, task?, tokens?, cost?, updated?, progress?, children?, files?, mark? }. Pass a new array when something changes.' },
        { prop: 'status', type: '"running" | "waiting" | "failed" | "done" | "idle"', description: 'Per agent. Its Finder tag: blue, orange, red or green; idle has no tag. Running agents twinkle and show a progress bar.' },
        { prop: 'progress', type: 'number', description: 'Per agent, 0–1. Fills the bar under a running folder; leave it out and the bar shimmers.' },
        { prop: 'children / files', type: 'FinderAgent[] / FinderFile[]', description: 'A folder’s contents. Subagents are listed before documents, like Finder keeps folders on top.' },
        { prop: 'FinderFile', type: 'object', description: '{ id, name, type?, logo?, tool?, detail?, size?, duration?, updated?, failed?, request?, response? } – type falls back to the file extension.' },
        { prop: 'logo', type: '"claude" | "openai" | "gemini" | "github" | "slack" | "notion" | "linear" | "shell" | "browser" | ReactNode', description: 'Mark for a model (agents) or a tool (files).' },
        { prop: 'title / subtitle', type: 'string', description: 'Name of the top folder and the line under it, such as when the run started and how long it has gone on.' },
        { prop: 'defaultView', type: '"icons" | "list"', default: '"icons"', description: 'View the window opens in.' },
        { prop: 'onOpen / onOpenFile', type: '(agent) => void / (file, agent) => void', description: 'A folder or document was opened by double-click, Enter or the menu.' },
        { prop: 'onSelect', type: '(agent | null, file?) => void', description: 'The selection changed: an agent, or a document plus the agent that owns it.' },
        { prop: 'onAction', type: '(action, agent, file?) => void', description: 'A right-click menu choice: open, info, quick-look, pause, start, restart, duplicate, copy-id, retry, copy-request, copy-response or remove. Apply the change to your data.' },
        { prop: 'onArrange', type: '(positions, folder | null) => void', description: 'Icons were moved inside a folder; positions holds { x, y } in pixels for every icon there.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root element.' },
      ],
    },
  ],
  accessibility: [
    'Icon view is a listbox and list view a treegrid; only one item sits in the tab order and the arrow keys move between items',
    'In icon view the arrows jump to the nearest icon in that direction, wherever icons were dragged; Home and End go to the first and last in reading order',
    'Enter opens, Space opens Quick Look, Backspace or ⌘↑ goes up a level, ⌘[ and ⌘] go back and forward; in the list → and ← expand and collapse',
    '⌥ plus an arrow moves the selected icon one place, the keyboard alternative to dragging',
    'Shift F10, the menu key or a long press opens the right-click menu, which is navigable with arrows and closes on Esc with focus returned',
    'Each item is announced with its name, status and contents, e.g. “Writer, Waiting, 2 subagents, 1 document, 1 failed tool call”',
    'Quick Look and the Get Info sheet are dialogs that trap focus and hand it back on close; focus rings appear only for keyboard use',
  ],
  motion: [
    'Opening a folder fades the view in and pops the icons in one after another (24 ms apart)',
    'A running agent’s pixel stamp twinkles in a diagonal wave; its progress bar eases to each new value over 600 ms',
    'Dragged icons follow the pointer and stay where they are dropped; re-laid-out icons glide',
    'The menu and Quick Look scale in; reduced motion switches all of this off',
  ],
  responsive: [
    'Fills its container; the preview pane shows from 800 px wide and below that Get Info opens as a sheet',
    'The list drops the Model column first, then Tokens, so names keep their room',
    'Icons reflow to the width; ones that were placed by hand are pulled back in when the window gets narrower',
    'Long names wrap to two lines under icons and truncate in the list; very large token counts are shortened there',
  ],
  primitives: ['Button', 'ToggleGroup', 'Input', 'Progress', 'DropdownMenu', 'Dialog', 'Sheet'],
};
