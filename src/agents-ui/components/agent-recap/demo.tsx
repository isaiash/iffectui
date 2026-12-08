import type { Theme } from '../../types';
import { AgentRecap, type RecapAction, type RecapEvent } from './agent-recap';

/* Brand marks: GitHub, Linear and Google Drive paths from Simple Icons (CC0); Slack is the official four-colour mark. */
const SLACK: [string, string][] = [
  ['#E01E5A', 'M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z'],
  ['#36C5F0', 'M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z'],
  ['#2EB67D', 'M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z'],
  ['#ECB22E', 'M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z'],
];
const Slack = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">{SLACK.map(([c, d]) => <path key={c} d={d} fill={c} />)}</svg>
);
const GitHub = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" style={{ fill: 'var(--rc-title)' }}>
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);
const Linear = () => (
  <svg viewBox="0 0 24 24" fill="#5E6AD2" aria-hidden="true">
    <path d="M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z" />
  </svg>
);
const Drive = () => (
  <svg viewBox="0 0 24 24" fill="#1FA463" aria-hidden="true">
    <path d="M12.01 1.485c-2.082 0-3.754.02-3.743.047.01.02 1.708 3.001 3.774 6.62l3.76 6.574h3.76c2.081 0 3.753-.02 3.742-.047-.005-.02-1.708-3.001-3.775-6.62l-3.76-6.574zm-4.76 1.73a789.828 789.861 0 0 0-3.63 6.319L0 15.868l1.89 3.298 1.885 3.297 3.62-6.335 3.618-6.33-1.88-3.287C8.1 4.704 7.255 3.22 7.25 3.214zm2.259 12.653-.203.348c-.114.198-.96 1.672-1.88 3.287a423.93 423.948 0 0 1-1.698 2.97c-.01.026 3.24.042 7.222.042h7.244l1.796-3.157c.992-1.734 1.85-3.23 1.906-3.323l.104-.167h-7.249z" />
  </svg>
);

/* The night: left at 6:40 PM, back at 8:10 AM. */
const at = (day: number, h: number, m: number) => new Date(2026, 11, day, h, m);
const SINCE = at(7, 18, 40);
const UNTIL = at(8, 8, 10);

const EVENTS: RecapEvent[] = [
  { id: 'refund', at: at(8, 2, 14), kind: 'needs', title: 'Refund $240 to Acme Corp', detail: 'Support agent · over the $200 auto-approve limit', logo: <Slack />, action: 'Approve', doneLabel: 'Approved' },
  { id: 'merge', at: at(8, 4, 37), kind: 'needs', title: 'Merge the checkout fix', detail: 'All 212 tests green · needs a code owner', logo: <GitHub />, action: 'Merge', doneLabel: 'Merged' },
  { id: 'sync', at: at(8, 3, 2), kind: 'failed', title: 'Contact sync to the CRM', detail: 'Token expired after 1,284 of 3,900 contacts', logo: <Drive /> },
  { id: 'tickets', at: at(7, 19, 5), kind: 'done', title: 'Answered support tickets', detail: 'first reply in 2 min', count: 38, logo: <Slack /> },
  { id: 'prs', at: at(7, 20, 10), kind: 'done', title: 'Closed stale pull requests', count: 6, logo: <GitHub /> },
  { id: 'issues', at: at(7, 22, 30), kind: 'done', title: 'Triaged new issues', detail: '4 marked urgent', count: 17, logo: <Linear /> },
];

/** How long the preview's agents take to act on a decision (ms) – a retry takes longer. */
const WORK = { needs: 900, failed: 1400 } as const;

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const act = (event: RecapEvent, action: RecapAction) => {
    if (action === 'review') return;
    return new Promise<void>((resolve) => window.setTimeout(resolve, event.kind === 'failed' ? WORK.failed : WORK.needs));
  };
  return (
    <div className="-my-0.5 w-full">
      <AgentRecap events={EVENTS} since={SINCE} until={UNTIL} onAction={act} />
    </div>
  );
}
