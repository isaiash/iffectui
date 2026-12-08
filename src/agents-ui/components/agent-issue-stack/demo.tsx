import { useState } from 'react';
import type { Theme } from '../../types';
import { ToggleGroup, ToggleGroupItem } from '../../../components/ui/toggle-group';
import { AgentIssueStack, type AgentIssue, type AgentIssueStackVariant } from './agent-issue-stack';

/* Tile glyphs drawn for this demo (24-unit grid). */
const KeyIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="8" cy="15.5" r="4" /><path d="m11 12.5 8.5-8.5M16.6 7l2.4 2.4M14.4 9.2l2 2" />
  </svg>
);
const CardIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="4.5" width="20" height="15" rx="3" fill="currentColor" />
    <path d="M2 9.6h20" stroke="#fff" strokeWidth="2" /><path d="M6.2 15h3.8" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
const UpgradeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 18.5V6.2M6.6 11.6 12 6.2l5.4 5.4M5 21h14" />
  </svg>
);
const DocIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 2.5h8.2l4.8 4.8V20.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z" fill="currentColor" />
    <path d="M8.5 8.6h3M8.5 12h7M8.5 15.4h7" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);
const LoopIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4" /><path d="M19.5 4.6v4h-4" />
  </svg>
);
const ReceiptIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 3.5h14v17l-2.3-1.5-2.4 1.5-2.3-1.5-2.3 1.5-2.4-1.5L5 20.5z" fill="currentColor" />
    <path d="M8.5 8.5h7M8.5 12h7M8.5 15.4h4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

function issuesFor(theme: Theme): AgentIssue[] {
  return [
    {
      id: 'i412', title: 'Fix sign-up after the auth key rotation', icon: <KeyIcon />, color: '#EE3E9E',
      text: 'New accounts failed to create sessions once the signing key rotated. Triage found the cause and is testing the fix.',
      ref: { kind: 'pr', label: '#412' }, time: '4 min ago', priority: 'high', users: 78,
      owner: { id: 'triage', name: 'Triage', working: true, color: theme === 'dark' ? 'rgba(77, 141, 255, 0.85)' : 'rgba(0, 96, 226, 0.78)', pixels: [3, 5, 6, 7, 8] },
    },
    {
      id: 'csv', title: 'Add CSV export to the billing page', icon: <CardIcon />, color: '#F28A2E',
      text: 'Customers asked to download their invoices in bulk. Coder is adding an export with date range and currency.',
      ref: { kind: 'branch', label: 'feat/csv-export' }, time: '18 min ago', priority: 'medium', diff: { add: 214, del: 12 },
      owner: { id: 'coder', name: 'Coder', working: true, color: 'rgba(166, 81, 240, 0.85)', pixels: [0, 2, 3, 5, 7] },
    },
    {
      id: 'i415', title: 'Upgrade the app to React 19.2', icon: <UpgradeIcon />, color: '#0190FE',
      text: 'Moves the forms to actions and drops two polyfills. Waiting on a review before it goes to staging.',
      ref: { kind: 'pr', label: '#415' }, time: '32 min ago', priority: 'medium', diff: { add: 96, del: 131 },
      owner: { id: 'upkeep', name: 'Upkeep', color: 'rgba(242, 138, 46, 0.9)', pixels: [0, 2, 6, 7, 8] },
    },
    {
      id: 'i405', title: 'API docs updated for v2.4', icon: <DocIcon />, color: '#22A55B',
      text: 'Every new endpoint has an example now, and the old pagination guide points to the cursor version.',
      ref: { kind: 'merged', label: '#405' }, time: '1 h ago', priority: 'low', diff: { add: 540, del: 310 },
      owner: { id: 'docs', name: 'Docs', color: 'rgba(34, 165, 91, 0.9)', pixels: [0, 1, 2, 4, 6, 7, 8] },
    },
    {
      id: 'backoff', title: 'Researcher loops on a rate-limited tool', icon: <LoopIcon />, color: '#A651F0',
      text: 'github.search_code returns 429 and the Researcher retries without backing off – 2,400 calls in ten minutes.',
      ref: { kind: 'branch', label: 'fix/tool-backoff' }, time: 'Just now', priority: 'urgent',
      owner: { id: 'watchdog', name: 'Watchdog', working: true, color: 'rgba(232, 72, 85, 0.85)', pixels: [0, 2, 3, 4, 5] },
    },
    {
      id: 'i409', title: 'Round invoice totals once, not per line', icon: <ReceiptIcon />, color: '#13B3A0',
      text: 'Some totals were a cent off from the PDF. The fix rounds the sum and adds tests for 14 currencies.',
      ref: { kind: 'pr', label: '#409' }, time: '2 h ago', priority: 'medium', users: 207,
      owner: { id: 'ledger', name: 'Ledger', working: true, color: 'rgba(19, 179, 160, 0.9)', pixels: [0, 1, 2, 3, 4, 5, 6, 8] },
    },
  ];
}

const opt =
  'h-6 min-w-0 flex-none rounded-[6px] border-0 px-3 text-[12px] leading-4 font-medium shadow-none first:rounded-[6px] last:rounded-[6px] ' +
  'text-[rgba(0,0,0,0.5)] hover:bg-transparent hover:text-[rgba(0,0,0,0.7)] data-[state=on]:bg-white data-[state=on]:text-[rgba(0,0,0,0.88)] ' +
  'data-[state=on]:shadow-[0_0_0_0.5px_rgba(0,0,0,0.06),0_1px_2px_0_rgba(0,0,0,0.08)] ' +
  'dark:text-[rgba(255,255,255,0.5)] dark:hover:text-[rgba(255,255,255,0.7)] dark:data-[state=on]:bg-[rgba(255,255,255,0.12)] dark:data-[state=on]:text-[rgba(255,255,255,0.9)] dark:data-[state=on]:shadow-none ' +
  'focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[rgba(0,96,226,0.7)] dark:focus-visible:outline-[rgba(77,141,255,0.8)]';

export default function Demo({ theme }: { theme: Theme }) {
  const [variant, setVariant] = useState<AgentIssueStackVariant>('stack');
  return (
    // the preview centres the demo in a 408px tall frame
    <div className="grid h-[408px] w-full content-center justify-center">
      <div className="grid grid-cols-[360px] justify-center gap-6 px-4">
        <ToggleGroup
          type="single"
          aria-label="Layout"
          value={variant}
          onValueChange={(v) => { if (v) setVariant(v as AgentIssueStackVariant); }}
          className="mx-auto h-7 w-auto gap-0.5 rounded-[8px] bg-[rgba(0,0,0,0.04)] p-0.5 shadow-none dark:bg-[rgba(255,255,255,0.06)]"
        >
          <ToggleGroupItem value="stack" className={opt}>Stack</ToggleGroupItem>
          <ToggleGroupItem value="cycle" className={opt}>Cycle</ToggleGroupItem>
        </ToggleGroup>
        <AgentIssueStack key={variant} variant={variant} issues={issuesFor(theme)} label="Issues the agents found" />
      </div>
    </div>
  );
}
