import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-metro-map',
  title: 'Agent Metro Map',
  description: 'A run with several agents drawn like a transit map: each agent rides its own coloured line, each step is a station, and lines meet at interchanges where work changes hands.',
  whenToUse: [
    'Several agents work in parallel and people want to see at a glance who is where, where their work meets and what is still to come',
    'A release, launch or onboarding that reads naturally as a route with stops',
    'A run with a stop where a person has to sign off – the approval happens right on the map',
  ],
  whenNotToUse: [
    'The states of a single agent and how often it moved between them – an Agent State Machine fits better',
    'Who does what over time, lane by lane – use Handoff Swimlanes',
    'Every message and tool call in order – an Agent Sequence shows that',
  ],
  api: [
    {
      name: 'AgentMetroMap',
      props: [
        { prop: 'stations', type: 'MetroStation[]', description: '{ id, label, col, row, labelSide?, status?, detail?, tools?, duration? } – col and row put the station on the grid.' },
        { prop: 'labelSide', type: '"below" | "above" | "left" | "right"', default: '"below"', description: 'Per station – preferred spot for its name; when a line leaves on that side or another name is there it takes the next free spot of eight around the station.' },
        { prop: 'status (station)', type: '"waiting" | "failed"', description: 'Waiting goes amber, breathes and gets Approve / Reject in its card; failed goes red. Passed and current follow from the trains.' },
        { prop: 'lines', type: 'MetroLine[]', description: '{ id, name, stations, at?, status?, color?, model?, logo?, mark? } – one line per agent with its stations in order.' },
        { prop: 'at', type: 'string', description: 'Per line – the station its train is at. Behind it the line is solid, ahead of it faint.' },
        { prop: 'status (line)', type: '"running" | "done" | "idle"', default: '"running"', description: 'Idle: not started, no train. Done: arrived, the whole line solid and the train gone.' },
        { prop: 'color / model / logo / mark', type: 'string / string / ReactNode / string', description: 'Line colour (blue first, then a palette), the model and its maker\'s logo for the legend and card, and a 3×3 pixel mark for the train ("#" on, "." off).' },
        { prop: 'onApprove / onReject', type: '(station) => void', description: 'Adds Approve and Reject to the card of a waiting station; the card closes after either.' },
        { prop: 'onSelect', type: '({ station } | { line } | null) => void', description: 'Called when a station or line card opens or closes.' },
        { prop: 'title / className', type: 'string', default: '"Metro map"', description: 'Heading and accessible name of the section; extra class on the root.' },
      ],
    },
  ],
  accessibility: [
    'Stations and legend lines are buttons with aria-expanded; Enter or Space opens their card',
    'A station is announced with its name, whether it is an interchange, its lines and its state, e.g. "Review – interchange, Planner and Coder lines, a train is here"',
    'A legend line is announced with agent, model, current station and progress, e.g. "Coder line, GPT-5.5 Codex – at Tests, 3 of 5 stations"',
    'A card opened from the keyboard moves focus inside (to Approve on a waiting station, otherwise to Close); Esc closes it and focus returns to what opened it',
    'Rails, trains and the running light are hidden from assistive tech – a line\'s card lists its stops',
    'Focus rings appear for keyboard focus only',
  ],
  motion: [
    'On first render the lines fade in one after another (80ms + 90ms each), then the stations (0.4s, 300ms delay)',
    'When a train moves on it glides along the hop in 1.3s (cubic-bezier(0.45, 0, 0.3, 1)), the rail fills in behind it over 1.1s and a short light runs ahead',
    'Running trains twinkle their 3×3 pixel mark; an arrived train shows its agent\'s mark and fades out; a waiting station breathes its ring every 2s',
    'Pointing at or focusing a line or station brings it forward and fades the rest (lines 25%, stations 35%, legend 45%)',
    'prefers-reduced-motion turns all of it off and trains jump straight to their station',
  ],
  responsive: [
    'Fills its container: columns spread out to fill the width, capped at a comfortable spacing',
    'When the columns would get too tight the whole map scales down to fit instead of scrolling sideways',
    'Lines run straight between neighbouring grid points and otherwise take a 45° run and a rounded bend',
    'Names sit on a patch of the card colour and end in … when long',
    'Cards open under what was clicked and flip above near the bottom of the screen',
    'Light and dark follow a .dark or [data-theme=dark] ancestor',
  ],
  primitives: ['Button', 'Popover'],
};
