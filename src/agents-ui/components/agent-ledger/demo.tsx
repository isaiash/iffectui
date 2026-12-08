import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Theme } from '../../types';
import { AgentLedger, type LedgerEntry } from './agent-ledger';

/* Brand marks: HubSpot, Notion, Stripe, Vercel and GitHub paths from Simple Icons (CC0); Slack is the official four-colour mark. */
const strong = { color: 'var(--ldg-title)' };
const HubSpot = () => (
  <svg viewBox="0 0 24 24" fill="#FF7A59" aria-hidden="true"><path d="M18.164 7.93V5.084a2.198 2.198 0 001.267-1.978v-.067A2.2 2.2 0 0017.238.845h-.067a2.2 2.2 0 00-2.193 2.193v.067a2.196 2.196 0 001.252 1.973l.013.006v2.852a6.22 6.22 0 00-2.969 1.31l.012-.01-7.828-6.095A2.497 2.497 0 104.3 4.656l-.012.006 7.697 5.991a6.176 6.176 0 00-1.038 3.446c0 1.343.425 2.588 1.147 3.607l-.013-.02-2.342 2.343a1.968 1.968 0 00-.58-.095h-.002a2.033 2.033 0 102.033 2.033 1.978 1.978 0 00-.1-.595l.005.014 2.317-2.317a6.247 6.247 0 104.782-11.134l-.036-.005zm-.964 9.378a3.206 3.206 0 113.215-3.207v.002a3.206 3.206 0 01-3.207 3.207z" /></svg>
);
const Slack = () => (
  <svg viewBox="0 0 127 127" aria-hidden="true">
    <path fill="#E01E5A" d="M27.2 80c0 7.3-5.9 13.2-13.2 13.2C6.7 93.2.8 87.3.8 80c0-7.3 5.9-13.2 13.2-13.2h13.2V80zm6.6 0c0-7.3 5.9-13.2 13.2-13.2 7.3 0 13.2 5.9 13.2 13.2v33c0 7.3-5.9 13.2-13.2 13.2-7.3 0-13.2-5.9-13.2-13.2V80z" />
    <path fill="#36C5F0" d="M47 27c-7.3 0-13.2-5.9-13.2-13.2C33.8 6.5 39.7.6 47 .6c7.3 0 13.2 5.9 13.2 13.2V27H47zm0 6.7c7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2H13.9C6.6 60.1.7 54.2.7 46.9c0-7.3 5.9-13.2 13.2-13.2H47z" />
    <path fill="#2EB67D" d="M99.9 46.9c0-7.3 5.9-13.2 13.2-13.2 7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2H99.9V46.9zm-6.6 0c0 7.3-5.9 13.2-13.2 13.2-7.3 0-13.2-5.9-13.2-13.2V13.8C66.9 6.5 72.8.6 80.1.6c7.3 0 13.2 5.9 13.2 13.2v33.1z" />
    <path fill="#ECB22E" d="M80.1 99.8c7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2-7.3 0-13.2-5.9-13.2-13.2V99.8h13.2zm0-6.6c-7.3 0-13.2-5.9-13.2-13.2 0-7.3 5.9-13.2 13.2-13.2h33.1c7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2H80.1z" />
  </svg>
);
const Notion = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" style={strong} aria-hidden="true"><path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" /></svg>
);
const Stripe = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect width="24" height="24" rx="6" fill="#635BFF" />
    <path fill="#fff" transform="translate(5 5) scale(0.5833)" d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z" />
  </svg>
);
const Vercel = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" style={strong} aria-hidden="true"><path d="m12 1.608 12 20.784H0Z" /></svg>
);
const GitHub = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" style={strong} aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg>
);

type Step = Omit<LedgerEntry, 'at'> & { appearAt: number; icon: ReactNode };

/** The launch run, in the order the agent made the changes, with when each one lands in the preview (ms). */
const STEPS: Step[] = [
  { appearAt: 0, id: 'merge', action: 'Merged PR #482', target: 'Pricing page v2', system: 'GitHub', icon: <GitHub />, change: ['pricing-v2', 'main'] },
  { appearAt: 1500, id: 'deploy', action: 'Deployed', target: 'affectui.com', system: 'Vercel', icon: <Vercel />, change: ['#481', '#483 in production'] },
  { appearAt: 2600, id: 'price', action: 'Changed price', target: 'Pro plan', system: 'Stripe', icon: <Stripe />, change: ['$29 / month', '$34 / month'] },
  { appearAt: 3700, id: 'coupon', action: 'Created coupon', target: 'LAUNCH20', system: 'Stripe', icon: <Stripe />, detail: '20% off the first year · ends in 7 days' },
  { appearAt: 4800, id: 'faq', action: 'Updated page', target: 'Pricing FAQ', system: 'Notion', icon: <Notion />, change: ['3 answers', '3 answers rewritten'] },
  { appearAt: 5900, id: 'deals', action: 'Updated 212 deals', target: 'Renewals in Q4', system: 'HubSpot', icon: <HubSpot />, change: ['$29 per seat', '$34 per seat'], dependsOn: ['price'] },
  { appearAt: 7000, id: 'post', action: 'Posted in #launch', target: 'New pricing is live', system: 'Slack', icon: <Slack />, detail: 'With a link to the pricing page', dependsOn: ['deploy'] },
  { appearAt: 8100, id: 'email', action: 'Sent email', target: '3,812 customers', system: 'HubSpot', icon: <HubSpot />, detail: 'New price and the code LAUNCH20', reversible: false, dependsOn: ['price', 'coupon'] },
];

/** The preview clock runs fast so "2m ago" moves while you watch. */
const SPEED = 22;
const POINT_AT = 10000;
const UNDO_AT = 12200;
const LOOP = 24000;
const TICK = 50;

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [loop, setLoop] = useState(0);
  const [t, setT] = useState(0); // story time, frozen while you point at or focus the ledger
  const tRef = useRef(0);
  const start = useRef(Date.now());
  const paused = useRef(false);
  /** Your own undo state – once you undo or redo, the scripted walkthrough steps aside until the loop restarts. */
  const [mine, setMine] = useState<string[] | null>(null);

  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      const n = performance.now();
      const dt = n - last;
      last = n;
      if (paused.current) return;
      tRef.current += dt;
      if (tRef.current >= LOOP) {
        tRef.current = 0;
        start.current = Date.now();
        setLoop((l) => l + 1);
        setMine(null);
      }
      setT(tRef.current);
    }, TICK);
    return () => clearInterval(id);
  }, []);

  const entries: LedgerEntry[] = STEPS.filter((s) => s.appearAt <= t).map(({ appearAt, ...e }) => ({ ...e, at: start.current + appearAt * SPEED }));
  const now = start.current + t * SPEED;
  const scripted = t >= UNDO_AT ? ['price', 'deals'] : [];
  const undone = mine ?? scripted;
  const pointAt = mine === null && t >= POINT_AT && t < UNDO_AT ? 'price' : null;

  const onUndo = useCallback((ids: string[]) => setMine((m) => [...new Set([...(m ?? undone), ...ids])]), [undone]);
  const onRedo = useCallback((ids: string[]) => setMine((m) => (m ?? undone).filter((x) => !ids.includes(x))), [undone]);

  return (
    <div
      className="w-[640px] max-w-full min-h-[548px] pt-[37px]"
      onPointerEnter={() => { paused.current = true; }}
      onPointerLeave={() => { paused.current = false; }}
      onFocus={() => { paused.current = true; }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) paused.current = false; }}
    >
      <AgentLedger
        key={loop}
        entries={entries}
        agent="Launch agent"
        now={now}
        undone={undone}
        onUndo={onUndo}
        onRedo={onRedo}
        pointAt={pointAt}
      />
    </div>
  );
}
