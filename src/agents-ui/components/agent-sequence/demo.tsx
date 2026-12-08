import { useEffect, useRef, useState } from 'react';
import type { Theme } from '../../types';
import { AgentSequence, type SeqMessage, type SeqParticipant } from './agent-sequence';

/* Brand marks: GitHub (Octicons mark-github, MIT) and Vercel (Simple Icons, CC0). */
function GitHubLogo() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}
function VercelLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 1.608 12 20.784H0Z" /></svg>
  );
}

const PARTICIPANTS: SeqParticipant[] = [
  { id: 'you', name: 'You', kind: 'person', description: 'Asked for the fix and merges it' },
  { id: 'lead', name: 'Lead', model: 'Claude Opus', description: 'Splits the fix into steps and hands them out' },
  { id: 'researcher', name: 'Researcher', model: 'Claude Sonnet', description: 'Finds where and why empty carts crash the checkout' },
  { id: 'coder', name: 'Coder', model: 'Claude Sonnet', description: 'Writes the patch, deploys a preview and opens the pull request' },
  { id: 'github', name: 'GitHub', kind: 'tool', logo: <GitHubLogo />, description: 'MCP server – code search, branches and pull requests in shop/web' },
  { id: 'vercel', name: 'Vercel', kind: 'tool', logo: <VercelLogo />, description: 'MCP server – preview deployments' },
];

const RUN: SeqMessage[] = [
  { id: 'm1', from: 'you', to: 'lead', label: 'Fix the checkout crash', at: 0 },
  { id: 'm2', from: 'lead', to: 'lead', label: 'Plan: find, patch, preview', at: 2000, detail: '1. Find the cause (Researcher)\n2. Prepare a branch (Coder)\n3. Patch, preview, open a PR' },
  { id: 'm3', from: 'lead', to: 'researcher', label: 'Find the cause', at: 3000, frame: 'par', detail: 'Checkout crashes when the cart is empty – find where and why' },
  { id: 'm4', from: 'lead', to: 'coder', label: 'Prepare a branch', at: 3000, frame: 'par' },
  { id: 'm5', from: 'researcher', to: 'github', label: 'search_code("emptyCart")', at: 5000, frame: 'par', detail: '{ "query": "emptyCart", "repo": "shop/web" }' },
  { id: 'm6', from: 'github', to: 'researcher', label: '3 matches', kind: 'reply', replyTo: 'm5', at: 6000, frame: 'par', detail: 'src/cart.ts:42\nsrc/checkout.ts:118\ntest/cart.test.ts:9' },
  { id: 'm7', from: 'coder', to: 'lead', label: 'fix/empty-cart ready', kind: 'reply', replyTo: 'm4', at: 8000, frame: 'par' },
  { id: 'm8', from: 'researcher', to: 'lead', label: 'Null total in cart.ts:42', kind: 'reply', replyTo: 'm3', at: 11000, frame: 'par', detail: 'total() returns undefined for an empty cart; checkout reads total.amount' },
  { id: 'm9', from: 'lead', to: 'coder', label: 'Guard empty carts', at: 12000, detail: 'Return 0 for an empty cart in total(), add a test, open a PR' },
  { id: 'm10', from: 'coder', to: 'vercel', label: 'deploy_preview()', at: 31000, frame: 'retry', detail: '{ "branch": "fix/empty-cart" }' },
  { id: 'm11', from: 'vercel', to: 'coder', label: 'Build failed', kind: 'reply', replyTo: 'm10', status: 'failed', at: 49000, frame: 'retry', detail: 'cart.test.ts:14 – expected 0, received undefined' },
  { id: 'm12', from: 'coder', to: 'vercel', label: 'deploy_preview()', at: 52000, frame: 'retry' },
  { id: 'm13', from: 'vercel', to: 'coder', label: 'Preview ready', kind: 'reply', replyTo: 'm12', at: 68000, frame: 'retry', detail: 'shop-web-git-fix-empty-cart.vercel.app' },
  { id: 'm14', from: 'coder', to: 'lead', label: 'PR #482 opened', kind: 'reply', replyTo: 'm9', at: 70000, detail: 'fix: guard empty carts in total() · +12 −2 · 1 test added' },
  { id: 'm15', from: 'lead', to: 'you', label: 'Fixed – PR #482 ready to merge', kind: 'reply', replyTo: 'm1', at: 72000 },
];

/* When each message arrives in the preview (ms after a loop starts), measured on the original. */
const ARRIVALS = [600, 1500, 2300, 2700, 3500, 4300, 5200, 6100, 7000, 7900, 8900, 9800, 10800, 11700, 12600];
const FADE_OUT_AT = 16700; // the finished run fades out…
const LOOP = 17200; // …and a fresh one fades in
const FADE_MS = 400;

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [count, setCount] = useState(0);
  const [loop, setLoop] = useState(0);
  const [hidden, setHidden] = useState(false);
  const auto = useRef(true); // the preview replays until someone opens a card

  useEffect(() => {
    const timers = ARRIVALS.map((ms, i) => window.setTimeout(() => setCount(i + 1), ms));
    timers.push(window.setTimeout(() => { if (auto.current) setHidden(true); }, FADE_OUT_AT));
    timers.push(window.setTimeout(() => {
      if (!auto.current) return;
      setCount(0);
      setHidden(false);
      setLoop((n) => n + 1);
    }, LOOP));
    return () => timers.forEach(clearTimeout);
  }, [loop]);

  return (
    <div
      className="-my-[11px] grid min-h-[700px] w-full content-start justify-items-center"
      style={{ opacity: hidden ? 0 : 1, transition: `opacity ${FADE_MS}ms ease` }}
    >
      <AgentSequence
        key={loop}
        title="Fix the checkout crash"
        participants={PARTICIPANTS}
        messages={RUN.slice(0, count)}
        running={count < RUN.length}
        onSelect={(m) => { if (m) auto.current = false; }}
      />
    </div>
  );
}
