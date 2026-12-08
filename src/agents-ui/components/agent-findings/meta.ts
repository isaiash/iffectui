import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-findings',
  title: 'Agent Findings',
  description: 'Several agents checking the same thing side by side – a quiet row per agent with its progress, and whatever they turn up sliding into a short feed of findings.',
  whenToUse: [
    'A handful of agents audit, test or verify something in parallel and people want to watch along without reading every step',
    'Security reviews, code audits, test runs or data checks – any job that produces findings while it is still running',
  ],
  whenNotToUse: [
    'When it matters which agent started which – use Agent Tree',
    'When the order in time is the point – use Agent Lanes or Trace Waterfall',
  ],
  api: [
    {
      name: 'AgentFindings',
      props: [
        { prop: 'agents', type: 'FindingAgent[]', description: 'One row per agent: id, name, the current step, checks done and the total, and an optional logo. status is running until done reaches total, then done (the bar turns grey and stops shimmering).' },
        { prop: 'findings', type: 'Finding[]', description: 'Everything the agents found: id, agent id, severity ("critical" | "warning" | "note"), title, where (file and line) and at (epoch ms). The newest sit on top of the feed.' },
        { prop: 'title', type: 'string', default: '"Verification"', description: 'The heading in the top bar, followed by the overall “n of m checks” and the critical / warning totals.' },
        { prop: 'rows', type: 'number', default: '4', description: 'The most findings the feed shows at once. It grows to that height as findings arrive; older ones fade out below.' },
        { prop: 'now', type: 'number', description: 'Your own clock for the “now / 12s / 3m” labels. Leave it out and they follow real time.' },
        { prop: 'onOpen', type: '(finding: Finding) => void', description: 'Called when a finding in the feed is clicked or activated with the keyboard.' },
        { prop: 'className / style', type: 'string / CSSProperties', description: 'Extra class or inline style on the root.' },
      ],
    },
  ],
  accessibility: [
    'Agent rows are toggle buttons (aria-pressed): pressing one narrows the feed to that agent, pressing it again – or the chip next to “Latest findings” – shows everyone again.',
    'The feed is a polite live region, so new findings are read out as they come in.',
    'Each severity carries a visually hidden text label (Critical, Warning, Note) as well as its colour and mark; the counts have spoken labels such as “1 critical, 2 warnings”.',
    'Tab walks through the agents, the filter chip and the findings; Enter or Space toggles an agent or opens a finding. Focus shows as a 2px ring inside the row.',
  ],
  motion: [
    'Progress bars ease to their new width over 700ms; while an agent runs a soft sheen travels through the bar (1.5s) and its leading edge breathes (1.1s).',
    'New findings drop in from above with a short blur (560ms) while the rows below slide down (520ms); the one pushed past the row limit fades out.',
    'Counts roll in from above when they change, and a new step line fades up in place. With reduced motion all of this is instant.',
  ],
  responsive: [
    'Below 480px the check counts and file locations are dropped so every row keeps to one line.',
    'Light and dark come from CSS variables on the root and follow a .dark or [data-theme=dark] ancestor.',
  ],
  primitives: ['Toggle', 'Button', 'Avatar', 'Progress (Radix)'],
};
