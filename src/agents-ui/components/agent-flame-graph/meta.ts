import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-flame-graph',
  title: 'Agent Flame Graph',
  description: 'The call stack of a multi-agent run drawn as a flame graph – the orchestrator across the top, subagents, LLM calls and tool calls stacked underneath, each block as wide as the time, tokens or money it used.',
  whenToUse: [
    'Answering “where did this run go?” – the widest block on every row is where the time, tokens or dollars went',
    'Drilling into one branch of a run: click an agent to stretch it across the full width, the breadcrumb takes you back up',
    'Finding every call to a given model or tool – the search highlights the matches and tells you what share of the run they account for',
    'Keeping an eye on a run while it is still going – the right edge grows with the clock and a failed call can be retried from its card',
  ],
  whenNotToUse: [
    'Reading the input and output of every call one by one – a trace waterfall fits better',
    'Finding the critical path through work that ran in parallel – use a critical-path view',
    'Showing which agent called which tool as a network – use a tool-calls network',
    'Showing only who spawned whom, without any numbers – use Agent Tree',
  ],
  api: [
    {
      name: 'AgentFlameGraph',
      props: [
        { prop: 'root', type: 'FlameNode', description: 'The whole run as a tree: { id, name, kind, start, end?, status?, tokens?, cost?, model?, tool?, detail?, error?, icon?, mark?, color?, children? }.' },
        { prop: 'FlameNode.kind', type: '"agent" | "llm" | "tool"', description: 'Agents are neutral gray with a 3×3 pixel mark, LLM calls indigo, tool calls teal; a failed block turns red whatever its kind.' },
        { prop: 'FlameNode.start / end', type: 'number', description: 'Milliseconds from the start of the run. Omit end (or set status "running") while a block is still going – it then reaches to the current clock.' },
        { prop: 'FlameNode.tokens / cost', type: 'number', description: 'What this block spent itself; agents show the sum of their children on top. NaN and negative values are treated as zero.' },
        { prop: 'FlameNode.model / tool / detail / error', type: 'string', description: 'Shown in the card: “Agent · model”, “Tool call · service”, a one-line detail and, for failed blocks, the error.' },
        { prop: 'FlameNode.icon / mark', type: 'ReactNode / string', description: 'A 12px logo of the model maker or tool (also used in the breadcrumb and card), or the agent’s pixel pattern ("101111010").' },
        { prop: 'now / startedAt', type: 'number', description: 'The clock in ms since the run began, or the epoch ms it started at to let the graph run its own clock.' },
        { prop: 'metric / defaultMetric / onMetricChange', type: '"time" | "tokens" | "cost"', default: '"time"', description: 'What decides a block’s width.' },
        { prop: 'zoomId / defaultZoomId / onZoomChange', type: 'string | null', default: 'null', description: 'The block stretched across the full width; null shows the whole run.' },
        { prop: 'query / defaultQuery / onQueryChange', type: 'string', description: 'Search text – matched against names, models, tools and details (agents by name only).' },
        { prop: 'onRetry', type: '(block: FlameNode) => void', description: 'Adds Retry to the card of failed blocks, and the R key on a focused failed block.' },
        { prop: 'title / rootLabel', type: 'string', default: 'root.name / "Run"', description: 'The heading and the first crumb of the breadcrumb.' },
        { prop: 'formatCost', type: '(amount: number) => string', default: '"$0.61" / "$0.005"', description: 'Formats every cost in the header, pills and card.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root.' },
      ],
    },
  ],
  accessibility: [
    'The graph is a tree with a single tab stop; each block is announced with its name, kind, status, duration, tokens and cost',
    'Left and Right walk along a row, Up goes to the parent, Down to the first child and Home back to the zoomed block',
    'Enter or Space zooms into the focused block, or back out of the zoomed one; Esc and Backspace step out one level from anywhere except the search field',
    'Keyboard focus opens the block’s card; on a failed block Tab moves to Retry, Shift+Tab or Esc returns, and R retries straight away',
    'Time / Tokens / Cost is a radio group driven by the arrow keys; the breadcrumb is a nav with the current level marked and the match count is a polite live region',
  ],
  motion: [
    'Blocks reveal from left to right as they appear',
    'Zooming, switching the metric and a rescaling axis glide every block to its new position and width (450 ms)',
    'Running blocks carry a sweeping sheen and a breathing right edge, running agents’ pixel marks twinkle, and the header total shimmers while live',
    'The card fades and scales in, crumbs slide in from the left',
    'prefers-reduced-motion removes all of it',
  ],
  responsive: [
    'Fills its container and never scrolls sideways; the graph keeps a fixed height of ten rows and deeper trees scroll inside it',
    'Blocks narrower than 40px hide their text, names truncate with an ellipsis and the value pill appears from 150px',
    'While live, the axis ends on a round value just above the clock and steps up as it is reached; once finished it fits the run exactly',
    'The card floats in a portal and flips or shifts to stay on screen',
    'Dark mode follows a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['ToggleGroup', 'Popover', 'Button', 'Badge', 'Kbd'],
};
