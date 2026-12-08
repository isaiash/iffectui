import type { AgentMeta } from '../../types';

export const meta: AgentMeta = {
  slug: 'agent-workbench',
  title: 'Agent Workbench',
  description: 'One agent on one request, laid out as a desk: the person who asked, the agent with its work area, the files it was handed and its tools as cards, tied together by soft connectors with a light on the one in use.',
  whenToUse: [
    'Showing a single agent handling a single request – who asked, what it reads, which tool it calls and what it is doing now',
    'An assistant that acts inside someone\'s apps (mail, calendar, files) where people want to see exactly what it touches',
    'A live panel beside a chat, or a static diagram of how one agent is wired to its tools',
  ],
  whenNotToUse: [
    'Several agents passing work between each other – Agent Crew or Agent Tree fit better',
    'Everything an agent can reach or remembers – use a memory graph',
    'Inspecting each tool call with its arguments and result – use a tool-call list',
  ],
  api: [
    {
      name: 'AgentWorkbench',
      props: [
        { prop: 'user', type: '{ name, message, photo?, avatar? }', description: 'The requester on the left: a round photo (or your own avatar node) beside the name, and their message clamped to four lines. Without a usable photo the person\'s pixel mark is shown.' },
        { prop: 'agent', type: '{ id, name, subtitle?, details? }', description: 'The agent in the middle. Its pixel mark comes from the id and twinkles while it works; clicking the card opens an info card with the details plus what it does now, how many steps are done and how many tools it used.' },
        { prop: 'tools', type: 'WorkbenchTool[]', description: 'Tool cards below the agent: { id, name, logo?, scope?, last?, when?, details? }. Up to four; with more, the fourth spot reads "+N more tools".' },
        { prop: 'WorkbenchTool.scope / last / when', type: 'string', description: 'What it may do and where, its last action and when. While the tool is being called the running step text replaces last.' },
        { prop: 'files', type: 'WorkbenchFile[]', description: 'Files the agent was given, listed under a folder: { id, name, logo?, meta?, details? }. Up to four, then "+N more". No logo gives a plain page.' },
        { prop: 'steps', type: 'WorkbenchStep[]', description: 'Oldest first: { id, text?, at?, running? }. The latest three fill the work area, newest on top. at is a tool id, "files" or "user" and picks the lit connector.' },
        { prop: 'reading', type: 'string', description: 'Id of the file being read right now; its row is highlighted.' },
        { prop: 'done', type: 'boolean', default: 'false', description: 'The run is finished: the status reads Done and nothing animates.' },
        { prop: 'title', type: 'string', default: '"Agent workbench"', description: 'Accessible name of the section.' },
        { prop: 'onOpenChange', type: '(id: string | null) => void', description: 'Called with the agent, tool or file id whose info card opened, and null when it closes.' },
        { prop: 'className', type: 'string', description: 'Extra class on the root – override the --awb-* colour variables there.' },
      ],
    },
  ],
  accessibility: [
    'The work area is an ordered list in a polite live region, so each new step is announced.',
    'Connectors, ports and logos are hidden from assistive tech; all status is spelled out (Idle, Working, Done, Ready, Calling, Used).',
    'The agent, each tool and each file is a button named "<name> – details" with aria-expanded; Enter or Space opens its info card.',
    'Only one info card is open at a time; clicking its button again, clicking outside or pressing Escape closes it, and Escape returns focus to the button.',
    'Focus rings appear for keyboard focus only, tuned per theme.',
  ],
  motion: [
    'A light runs along the active connector every 700ms – eight stacked dashes so the front is bright and the tail fades out.',
    'New steps slide in from above at the top of the work area (320ms); the running step and the called tool\'s line shimmer.',
    'The agent mark twinkles pixel by pixel and the Working spinner turns while the run is live; the file being read lights up.',
    'Info cards fade and rise in under their card in 180ms and leave faster; the active connector and its ports brighten over 300ms.',
    'prefers-reduced-motion: no light, shimmer, twinkle or entrance animations – everything simply appears.',
  ],
  responsive: [
    'Fills its container: requester, agent and files in one row (1 : 1.45 : 1.1), tools in a row underneath, joined by rounded elbow connectors with hollow ports.',
    'Under 720px the cards stack in reading order and the connectors are dropped.',
    'Names, scopes, file names and steps truncate with an ellipsis and keep the full text in a title; the message stops at four lines.',
    'One or two tools keep their card width and centre instead of stretching.',
    'The work area always keeps three equal rows, so the card never changes height as steps arrive.',
    'Missing data degrades gently: no steps reads "Waiting for a request", a step without text says Working… or Done, a tool without a last action says Nothing yet.',
  ],
  primitives: ['Popover', 'Badge', 'Avatar'],
};
