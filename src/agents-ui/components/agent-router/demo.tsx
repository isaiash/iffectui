import { useCallback, useEffect, useRef, useState } from 'react';
import type { Theme } from '../../types';
import { AgentRouter, type RouterAgent, type RouterRequest } from './agent-router';

/* Brand marks: Simple Icons (CC0) paths. */
const P = {
  claude: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  openai: 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z',
  gemini: 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81',
};
let gid = 0;
const Claude = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={P.claude} fill="#D97757" /></svg>;
const OpenAI = () => <svg viewBox="0 0 24 24" aria-hidden="true" style={{ color: 'var(--art-ink)' }}><path d={P.openai} fill="currentColor" /></svg>;
function Gemini() {
  const [id] = useState(() => `agent-router-gemini-${gid++}`);
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#1C7DFF" /><stop offset="0.52" stopColor="#1C69FF" /><stop offset="1" stopColor="#B04DFF" /></linearGradient></defs>
      <path d={P.gemini} fill={`url(#${id})`} />
    </svg>
  );
}

/* ------------------------------------------------------------------ the scene */

const RED = 'var(--art-red)';
const PURPLE = 'var(--art-purple)';
/** The meter under each agent follows its queue. */
const load = (queue: number) => Math.min(1, 0.1 + queue * 0.12);

const ROUTER: RouterAgent = { id: 'router', name: 'Router', model: 'Claude Haiku', modelLogo: <Claude />, mark: '111000111', activity: 'Waiting for requests' };

const AGENTS: RouterAgent[] = [
  { id: 'billing', name: 'Billing', model: 'Claude Sonnet', modelLogo: <Claude />, mark: '111010111', color: 'rgba(166, 81, 240, 0.85)', activity: 'Waiting for work', queue: 1, load: load(1) },
  { id: 'tech', name: 'Tech support', model: 'GPT-5', modelLogo: <OpenAI />, mark: '010101101', color: 'rgba(20, 179, 240, 0.85)', activity: 'Waiting for work', queue: 2, load: load(2) },
  { id: 'sales', name: 'Sales', model: 'Gemini 2.5 Flash', modelLogo: <Gemini />, mark: '010111101', color: 'rgba(95, 200, 138, 0.9)', activity: 'Waiting for work', queue: 0, load: load(0) },
  { id: 'lead', name: 'Support lead', human: true },
];

/** Every request of the story with where it ends up; status is set by the timeline. */
const R: Record<string, RouterRequest & { work?: string }> = {
  refund: {
    id: 'refund', title: 'Refund for order #4821', from: 'maria@northwind.io', channel: 'email', status: 'new',
    preview: 'I was charged twice for the same order – can you refund one?', tags: ['Refund'],
    to: 'billing', confidence: 0.94, scores: { billing: 0.94, tech: 0.12, sales: 0.08, lead: 0.05 },
    reason: 'Mentions a double charge and an order number – a billing case.', work: 'Refunding order #4821',
  },
  invoice: {
    id: 'invoice', title: 'Invoice address change', from: 'Kai', channel: 'chat', status: 'routed',
    preview: 'Please put our new office on future invoices.', tags: ['Invoice'],
    to: 'billing', confidence: 0.96, scores: { billing: 0.96, sales: 0.1 }, reason: 'Invoices – billing.',
  },
  api: {
    id: 'api', title: 'API returns 502', from: 'Bolt', channel: 'ticket', status: 'routed',
    preview: 'Our webhook calls fail with 502 since this morning.', tags: [{ label: 'Outage', color: RED }, 'API'],
    to: 'tech', confidence: 0.88, scores: { tech: 0.88, billing: 0.04 }, reason: 'An API error – tech support.',
  },
  login: {
    id: 'login', title: "Can't log in after reset", from: 'Jonas', channel: 'chat', status: 'new',
    preview: 'The reset link opens, but the new password never works.', tags: ['Auth', { label: 'Urgent', color: RED }],
    to: 'tech', confidence: 0.9, scores: { tech: 0.9, lead: 0.08, billing: 0.06, sales: 0.03 },
    reason: 'Login and password reset – the tech agent has the auth tools.', work: 'Checking the reset token',
  },
  pricing: {
    id: 'pricing', title: 'Pricing for 300 seats', from: 'Acme', channel: 'ticket', status: 'new',
    preview: "We'd like an offer for 300 seats with SSO and yearly billing.", tags: [{ label: 'Enterprise', color: PURPLE }, 'SSO'],
    to: 'sales', confidence: 0.92, scores: { sales: 0.92, billing: 0.31, lead: 0.1, tech: 0.07 },
    reason: 'A large seat count and a request for an offer – sales.', work: 'Drafting an offer for Acme',
  },
  erase: {
    id: 'erase', title: 'Delete all my data', from: 'lena@fastmail.com', channel: 'email', status: 'new',
    preview: 'Under GDPR, please delete my account and every record you hold.',
    to: 'lead', confidence: 0.48, scores: { lead: 0.48, billing: 0.22, tech: 0.18, sales: 0.04 },
    reason: 'A legal request to erase an account – no agent is sure enough, so a person decides.',
  },
};

/** A request as it waits in the queue: nothing decided yet. */
const pending = (id: string): RouterRequest => {
  const { to: _to, confidence: _c, scores: _s, reason: _r, work: _w, ...rest } = R[id];
  return { ...rest, status: 'new' };
};
const decided = (id: string): RouterRequest => {
  const { work: _w, ...rest } = R[id];
  return { ...rest, status: R[id].to === 'lead' ? 'escalated' : 'routed' };
};

/* Timeline (ms from the start of a loop), measured on the original preview. */
const STORY: { id: string; read: number; send: number; queues: Record<string, number> }[] = [
  { id: 'refund', read: 2100, send: 3900, queues: { billing: 3 } },
  { id: 'login', read: 7400, send: 9100, queues: { billing: 2, tech: 4 } },
  { id: 'pricing', read: 12600, send: 14300, queues: { tech: 3, sales: 1 } },
  { id: 'erase', read: 17800, send: 19500, queues: { sales: 1 } },
];
const LOOP = 23700;

const freshRequests = (): RouterRequest[] => [pending('refund'), decided('invoice'), decided('api')];
const freshAgents = (): RouterAgent[] => AGENTS.map((a) => ({ ...a }));
const freshRouter = (): RouterAgent => ({ ...ROUTER });

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [requests, setRequests] = useState<RouterRequest[]>(freshRequests);
  const [agents, setAgents] = useState<RouterAgent[]>(freshAgents);
  const [router, setRouter] = useState<RouterAgent>(freshRouter);
  const timers = useRef<number[]>([]);

  const patchAgents = (fn: (a: RouterAgent) => RouterAgent) => setAgents((list) => list.map(fn));

  const play = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const at = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };
    setRequests(freshRequests());
    setAgents(freshAgents());
    setRouter(freshRouter());
    STORY.forEach((s, i) => {
      at(s.read, () => {
        setRequests((list) => list.map((r) => (r.id === s.id ? { ...r, status: 'routing', confidence: R[s.id].confidence } : r)));
        setRouter((r) => ({ ...r, status: 'routing', activity: `Reading “${R[s.id].title}”` }));
      });
      at(s.send, () => {
        const next = STORY[i + 1];
        setRequests((list) => [
          ...(next ? [pending(next.id)] : []),
          ...list.map((r) => (r.id === s.id ? decided(s.id) : r)),
        ]);
        setRouter((r) => ({ ...r, status: 'idle', activity: 'Waiting for requests' }));
        const to = R[s.id].to;
        patchAgents((a) => {
          if (a.human) return a;
          const queue = s.queues[a.id] ?? a.queue ?? 0;
          if (a.id === to) return { ...a, status: 'working', activity: R[s.id].work ?? a.activity, queue, load: load(queue) };
          return { ...a, status: 'idle', activity: 'Waiting for work', queue, load: load(queue) };
        });
      });
    });
    at(LOOP, play);
  }, []);

  useEffect(() => {
    play();
    return () => timers.current.forEach(clearTimeout);
  }, [play]);

  /** Sending a request somewhere else by hand: no confidence, a reason saying so, and the queues follow. */
  const reroute = (req: RouterRequest, agentId: string) => {
    const from = req.to;
    const target = AGENTS.find((a) => a.id === agentId);
    setRequests((list) => list.map((r) => (r.id === req.id
      ? { ...r, to: agentId, confidence: undefined, reason: 'Moved here by hand.', status: target?.human ? 'escalated' : 'routed' }
      : r)));
    patchAgents((a) => {
      if (a.human) return a;
      if (a.id === agentId) {
        const queue = (a.queue ?? 0) + 1;
        return { ...a, status: 'working', activity: R[req.id]?.work ?? a.activity, queue, load: load(queue) };
      }
      if (a.id === from) {
        const queue = Math.max(0, (a.queue ?? 0) - 2);
        return { ...a, status: 'idle', activity: 'Waiting for work', queue, load: load(queue) };
      }
      return a;
    });
  };

  return (
    <div className="flex w-full justify-center">
      <AgentRouter title="Support inbox" router={router} agents={agents} requests={requests} onReroute={reroute} />
    </div>
  );
}
