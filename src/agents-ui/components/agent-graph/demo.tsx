import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Database, Search } from 'lucide-react';
import type { Theme } from '../../types';
import { AgentGraph, type GraphCall, type GraphNode } from './agent-graph';

/* Brand marks: Simple Icons (CC0) paths. */
const P = {
  claude: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  openai: 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z',
  gemini: 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81',
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  notion: 'M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z',
  hubspot: 'M18.164 7.93V5.084a2.198 2.198 0 001.267-1.978v-.067A2.2 2.2 0 0017.238.845h-.067a2.2 2.2 0 00-2.193 2.193v.067a2.196 2.196 0 001.252 1.973l.013.006v2.852a6.22 6.22 0 00-2.969 1.31l.012-.01-7.828-6.095A2.497 2.497 0 104.3 4.656l-.012.006 7.697 5.991a6.176 6.176 0 00-1.038 3.446c0 1.343.425 2.588 1.147 3.607l-.013-.02-2.342 2.343a1.968 1.968 0 00-.58-.095h-.002a2.033 2.033 0 102.033 2.033 1.978 1.978 0 00-.1-.595l.005.014 2.317-2.317a6.247 6.247 0 104.782-11.134l-.036-.005zm-.964 9.378a3.206 3.206 0 113.215-3.207v.002a3.206 3.206 0 01-3.207 3.207z',
  stripe: 'M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z',
};
const SLACK: [string, string][] = [
  ['#E01E5A', 'M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z'],
  ['#36C5F0', 'M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z'],
  ['#2EB67D', 'M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z'],
  ['#ECB22E', 'M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z'],
];

const svg = (children: ReactNode, fill?: string) => <svg viewBox="0 0 24 24" aria-hidden="true" fill={fill}>{children}</svg>;
let gid = 0;
const GeminiMark = () => {
  const id = `agent-graph-gemini-${gid++}`;
  return svg(
    <>
      <defs><linearGradient id={id} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#1C7DFF" /><stop offset="0.52" stopColor="#1C69FF" /><stop offset="1" stopColor="#B04DFF" /></linearGradient></defs>
      <path d={P.gemini} fill={`url(#${id})`} />
    </>,
  );
};
const ICON = {
  claude: () => svg(<path d={P.claude} fill="#D97757" />),
  openai: () => svg(<path d={P.openai} fill="currentColor" />),
  gemini: () => <GeminiMark />,
  github: () => svg(<path d={P.github} fill="currentColor" />),
  notion: () => svg(<path d={P.notion} fill="currentColor" />),
  hubspot: () => svg(<path d={P.hubspot} fill="#FF7A59" />),
  stripe: () => svg(<><rect width="24" height="24" rx="5" fill="#635BFF" /><path d={P.stripe} fill="#fff" transform="translate(5 5) scale(0.5833)" /></>),
  slack: () => svg(<>{SLACK.map(([c, d]) => <path key={c} d={d} fill={c} />)}</>),
  search: () => <Search className="text-[var(--agr-pulse)]" strokeWidth={2.2} aria-hidden="true" />,
  database: () => <Database className="text-[var(--agr-db)]" strokeWidth={2.2} aria-hidden="true" />,
  // the person at the keyboard: two overlapping tiles
  you: () => svg(<><rect x="9.5" y="3.5" width="11" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="3" /><rect x="3.5" y="9.5" width="11" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="3" /></>),
};

type Status = NonNullable<GraphNode['status']>;
type Base = Omit<GraphNode, 'icon'> & { mark: keyof typeof ICON };
const BASE: Base[] = [
  { id: 'orch', name: 'Orchestrator', kind: 'agent', detail: 'Opus 5.5', mark: 'claude', lead: true },
  { id: 'res', name: 'Researcher', kind: 'agent', detail: 'Sonnet 5.5', mark: 'claude' },
  { id: 'ana', name: 'Analyst', kind: 'agent', detail: 'Gemini 3.8 Pro', mark: 'gemini' },
  { id: 'cod', name: 'Coder', kind: 'agent', detail: 'GPT-6 Sol', mark: 'openai' },
  { id: 'wri', name: 'Writer', kind: 'agent', detail: 'Sonnet 5.5', mark: 'claude' },
  { id: 'web', name: 'Web search', short: 'Search', kind: 'tool', mark: 'search' },
  { id: 'notion', name: 'Notion', kind: 'tool', mark: 'notion' },
  { id: 'hub', name: 'HubSpot', kind: 'tool', mark: 'hubspot' },
  { id: 'db', name: 'Database', kind: 'tool', mark: 'database' },
  { id: 'gh', name: 'GitHub', kind: 'tool', mark: 'github' },
  { id: 'stripe', name: 'Stripe', kind: 'tool', mark: 'stripe' },
  { id: 'slack', name: 'Slack', kind: 'tool', mark: 'slack' },
  { id: 'you', name: 'You', kind: 'user', doing: 'Asked for the pricing launch', mark: 'you' },
];
const EDGES: [string, string][] = [
  ['orch', 'you'], ['orch', 'res'], ['orch', 'ana'], ['orch', 'cod'], ['orch', 'wri'], ['orch', 'slack'],
  ['res', 'web'], ['res', 'notion'], ['ana', 'db'], ['ana', 'hub'], ['cod', 'gh'], ['cod', 'stripe'],
  ['wri', 'notion'], ['wri', 'slack'], ['wri', 'you'],
];
const START: Record<string, { status: Status; doing: string }> = {
  orch: { status: 'working', doing: 'Splitting the launch into four jobs' },
  res: { status: 'idle', doing: 'Waiting for a job' },
  ana: { status: 'idle', doing: 'Waiting for a job' },
  cod: { status: 'idle', doing: 'Waiting for a job' },
  wri: { status: 'idle', doing: 'Waiting for a job' },
};

/* One loop of the story, in ms after the loop starts (the first loop starts 1.5s after mount, then every 14s). */
type Act =
  | { t: 'status'; id: string; status: Status; doing: string }
  | { t: 'call'; k: string; from: string; to: string; label: string; cost?: number }
  | { t: 'done'; k: string; error?: boolean }
  | { t: 'stripe'; on: boolean };
const S: [number, Act][] = [];
const st = (at: number, id: string, status: Status, doing: string) => S.push([at, { t: 'status', id, status, doing }]);
const call = (at: number, k: string, from: string, to: string, label: string, cost: number, ms?: number, error?: boolean) => {
  S.push([at, { t: 'call', k, from, to, label, cost }]);
  if (ms !== undefined) S.push([at + ms, { t: 'done', k, error }]);
};
const ok = (at: number, k: string) => S.push([at, { t: 'done', k }]);

call(500, 'o-res', 'orch', 'res', 'Compare competitor pricing', 0.02);
call(800, 'o-cod', 'orch', 'cod', 'Build the page and checkout', 0.02);
st(900, 'res', 'working', 'Reading the pricing pages of five competitors');
call(1100, 'o-ana', 'orch', 'ana', 'Pull plan usage numbers', 0.02);
call(1100, 'r1', 'res', 'web', 'pricing linear.app', 0.008, 900);
st(1300, 'cod', 'working', 'Building the pricing page on a new branch');
call(1400, 'o-wri', 'orch', 'wri', 'Write and announce the copy', 0.02);
st(1450, 'ana', 'working', 'Counting seats and upgrades per plan');
call(1500, 'c1', 'cod', 'gh', 'Create branch pricing-v2', 0.008, 800);
call(1650, 'a1', 'ana', 'db', 'Seats per plan', 0.008, 900);
call(1800, 'r2', 'res', 'web', 'pricing notion.so', 0.008, 800);
st(1850, 'wri', 'working', 'Drafting the copy for the three plans');
st(1950, 'orch', 'working', 'Waiting on four agents');
call(2050, 'a2', 'ana', 'hub', 'Deals lost on price', 0.008, 900);
call(2350, 'w1', 'wri', 'notion', 'Read the brief', 0.004, 700);
call(2500, 'r3', 'res', 'web', 'pricing vercel.com', 0.006, 900);
call(2550, 'a3', 'ana', 'db', 'Revenue per seat', 0.006, 800);
call(2750, 'c2', 'cod', 'gh', 'Read PricingTable.tsx', 0.008, 1000);
call(3200, 'r4', 'res', 'web', 'G2 reviews about price', 0.006, 700);
call(3350, 'a4', 'ana', 'db', 'Churn by plan', 0.006, 1000);
call(3600, 'w2', 'wri', 'notion', 'Draft the plan copy', 0.006, 800);
call(3920, 'r5', 'res', 'web', 'pricing figma.com', 0.005, 800);
call(3950, 'c3', 'cod', 'gh', 'Commit the new layout', 0.006, 900);
st(3980, 'ana', 'working', 'Reading lost deals in HubSpot');
call(4080, 'a5', 'ana', 'hub', 'Top objections', 0.005, 800);
st(4630, 'res', 'working', 'Saving the comparison to Notion');
S.push([4660, { t: 'stripe', on: true }]);
call(4700, 'r6', 'res', 'notion', 'Save the comparison', 0.01, 700);
call(4700, 'a6', 'ana', 'db', 'Upgrades in 90 days', 0.01, 800);
st(5000, 'cod', 'working', 'Setting up prices and a coupon in Stripe');
call(5020, 'w3', 'wri', 'notion', 'Draft the announcement', 0.008, 800);
call(5300, 'c4', 'cod', 'stripe', 'Create three prices', 0.006, 800);
call(5400, 'r7', 'res', 'notion', 'Add the sources', 0.009, 600);
ok(6100, 'o-res');
st(6150, 'res', 'done', 'The comparison is in Notion');
call(6120, 'c5', 'cod', 'stripe', 'Create coupon LAUNCH20', 0.005, 700);
call(6130, 'w4', 'wri', 'notion', "Add the Analyst's numbers", 0.008, 700);
call(6220, 'a7', 'ana', 'hub', 'Tag the lost deals', 0.009, 700);
st(7030, 'ana', 'done', 'Sent the usage summary to the Orchestrator');
call(7030, 'c6', 'cod', 'stripe', 'Test a checkout session', 0.01, 800);
call(7050, 'w5', 'wri', 'you', 'Post the announcement to #launch?', 0.002, 2150);
st(7050, 'wri', 'waiting', 'Asks you: post the announcement to #launch?');
ok(7130, 'o-ana');
st(7950, 'cod', 'working', 'Running the checkout tests');
call(7950, 'c7', 'cod', 'gh', 'Run the checkout tests', 0.009, 1030, true);
st(8980, 'cod', 'error', '2 of 14 checkout tests fail – the coupon isn\'t applied');
st(9200, 'wri', 'working', 'Posting the announcement');
call(9600, 'w6', 'wri', 'slack', 'Post to #launch', 0.008, 710);
call(10410, 'w7', 'wri', 'slack', 'Ping @design for the hero', 0.01, 610);
st(10600, 'cod', 'working', 'Fixing the coupon and running the tests again');
call(10600, 'c8', 'cod', 'gh', 'Fix the coupon, run again', 0.008, 810);
ok(10890, 'o-wri');
st(11020, 'wri', 'done', 'The announcement is live in #launch');
ok(11200, 'o-cod');
call(11520, 'c9', 'cod', 'gh', 'Open PR #482', 0.01, 710);
st(12230, 'cod', 'done', 'Opened PR #482');
call(12320, 'o-sl', 'orch', 'slack', 'Summary to #team', 0.03, 610);
st(12420, 'orch', 'done', 'Sent you the summary');
ok(12420, 'you-o');
call(12820, 'a8', 'ana', 'db', 'Refresh the dashboard', 0.008, 850);
call(13070, 'r8', 'res', 'web', 'Check annual discounts', 0.008, 800);
S.push([13440, { t: 'stripe', on: false }]);
S.sort((a, b) => a[0] - b[0]);
const FIRST = 1500, LOOP = 14000, KEEP = 70_000;

type Scene = { status: Record<string, { status: Status; doing: string }>; cost: Record<string, number>; calls: GraphCall[]; stripe: boolean };

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const icons = useMemo(() => Object.fromEntries(BASE.map((b) => [b.id, ICON[b.mark]()])), []);
  const [scene, setScene] = useState<Scene>(() => ({
    status: { ...START },
    cost: {},
    calls: [{ id: '0-you-o', from: 'you', to: 'orch', at: Date.now(), status: 'pending', label: 'Ship the new pricing page' }],
    stripe: false,
  }));

  useEffect(() => {
    const t0 = Date.now();
    let timer = 0;
    let loop = 0, i = 0;
    const apply = (a: Act | 'restart', at: number) => {
      const L = loop;
      setScene((s) => step(s, a, at, L));
    };
    const step = (s: Scene, a: Act | 'restart', at: number, L: number): Scene => {
      const id = (k: string) => `${L}-${k}`;
      if (a === 'restart') {
        const fresh = { id: id('you-o'), from: 'you', to: 'orch', at, status: 'pending' as const, label: 'Ship the new pricing page' };
        return { ...s, status: { ...START }, calls: [...s.calls.filter((c) => c.at > at - KEEP), fresh] };
      }
      switch (a.t) {
        case 'status': return { ...s, status: { ...s.status, [a.id]: { status: a.status, doing: a.doing } } };
        case 'stripe': return { ...s, stripe: a.on };
        case 'call': return {
          ...s,
          cost: { ...s.cost, [a.from]: (s.cost[a.from] ?? 0) + (a.cost ?? 0) },
          calls: [...s.calls.filter((c) => c.at > at - KEEP), { id: id(a.k), from: a.from, to: a.to, at, status: 'pending', label: a.label }],
        };
        case 'done': return { ...s, calls: s.calls.map((c) => (c.id === id(a.k) ? { ...c, status: a.error ? 'error' : 'ok', ms: at - c.at } : c)) };
      }
    };
    const next = () => {
      if (i >= S.length) { loop += 1; i = -1; }
      const startOf = t0 + FIRST + loop * LOOP;
      const due = i < 0 ? startOf : startOf + S[i][0];
      timer = window.setTimeout(() => {
        const at = Date.now();
        if (i < 0) { apply('restart', at); i = 0; }
        else { apply(S[i][1], at); i += 1; }
        next();
      }, Math.max(0, due - Date.now()));
    };
    next();
    return () => window.clearTimeout(timer);
  }, []);

  const nodes = useMemo<GraphNode[]>(() => BASE.filter((b) => b.id !== 'stripe' || scene.stripe).map(({ mark: _m, ...b }) => ({
    ...b,
    icon: icons[b.id],
    ...(b.kind === 'agent' ? { status: scene.status[b.id].status, doing: scene.status[b.id].doing, cost: scene.cost[b.id] ?? 0 } : {}),
  })), [scene, icons]);
  const edges = useMemo(() => EDGES.filter(([a, b]) => scene.stripe || (a !== 'stripe' && b !== 'stripe')), [scene.stripe]);

  return (
    <div className="h-[568px] w-full px-6 pt-[37px]">
      <AgentGraph nodes={nodes} calls={scene.calls} edges={edges} />
    </div>
  );
}
