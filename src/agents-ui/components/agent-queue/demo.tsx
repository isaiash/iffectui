import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Bot, Database, Globe, Search } from 'lucide-react';
import type { Theme } from '../../types';
import { AgentQueue, type QueueJob, type QueueJobKind, type QueueRateLimit, type QueueWorker } from './agent-queue';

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

const svg = (children: ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg>;
function GeminiMark() {
  const id = `agent-queue-gemini-${useId().replace(/:/g, '')}`;
  return svg(
    <>
      <defs><linearGradient id={id} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#1C7DFF" /><stop offset="0.52" stopColor="#1C69FF" /><stop offset="1" stopColor="#B04DFF" /></linearGradient></defs>
      <path d={P.gemini} fill={`url(#${id})`} />
    </>,
  );
}
const Claude = () => svg(<path d={P.claude} fill="#D97757" />);
const OpenAI = () => svg(<path d={P.openai} fill="currentColor" />);
const ICON: Record<string, () => ReactNode> = {
  github: () => svg(<path d={P.github} fill="currentColor" />),
  notion: () => svg(<path d={P.notion} fill="currentColor" />),
  slack: () => svg(<>{SLACK.map(([c, d]) => <path key={c} d={d} fill={c} />)}</>),
  stripe: () => svg(<><rect width="24" height="24" rx="5" fill="#635BFF" /><path d={P.stripe} fill="#fff" transform="translate(5 5) scale(0.5833)" /></>),
  db: () => <Database strokeWidth={2} style={{ color: 'rgb(0, 112, 214)' }} aria-hidden="true" />,
  search: () => <Search strokeWidth={2.2} style={{ color: 'rgb(19, 179, 160)' }} aria-hidden="true" />,
  web: () => <Globe strokeWidth={2} style={{ color: 'rgb(79, 176, 254)' }} aria-hidden="true" />,
  eval: () => <Bot strokeWidth={2} aria-hidden="true" />,
};

/* ------------------------------------------------------------------ the scene */

const POOL: QueueWorker[] = [
  { id: 'sonnet', name: 'Sonnet 5.5', icon: <Claude /> },
  { id: 'gpt', name: 'GPT-6 Sol', icon: <OpenAI /> },
  { id: 'gemini', name: 'Gemini 3.8 Flash', icon: <GeminiMark /> },
  { id: 'haiku', name: 'Haiku 5', icon: <Claude /> },
  { id: 'gpt-mini', name: 'GPT-6 mini', icon: <OpenAI /> },
  { id: 'gemini-pro', name: 'Gemini 3.8 Pro', icon: <GeminiMark /> },
  { id: 'opus', name: 'Opus 5', icon: <Claude /> },
  { id: 'gpt-nano', name: 'GPT-6 nano', icon: <OpenAI /> },
];

type Tpl = { name: string | string[]; kind: QueueJobKind; detail: string; icon?: string; dur: number; high?: boolean; fail?: 'retry' | 'final'; retryDur?: number; error?: string };
const T = {
  digest: { name: 'Post digest to #support', kind: 'tool', detail: 'Slack', icon: 'slack', dur: 1000 },
  classify: { name: 'Classify 12 support emails', kind: 'llm', detail: 'Gmail', dur: 2000 },
  ticket: { name: ['Summarize ticket #4964', 'Summarize ticket #5033', 'Summarize ticket #5071'], kind: 'llm', detail: 'Zendesk', dur: 2100 },
  hooli: { name: ['Draft reply – Hooli', 'Draft reply – Acme', 'Draft reply – Initech'], kind: 'llm', detail: 'Support inbox', dur: 2200 },
  invoice: { name: ['Extract invoice fields #2215', 'Extract invoice fields #2218', 'Extract invoice fields #2221'], kind: 'llm', detail: 'PDF', dur: 1600 },
  search: { name: 'Search docs: refunds', kind: 'tool', detail: 'Help center', icon: 'search', dur: 900 },
  embed: { name: 'Embed 240 docs', kind: 'tool', detail: 'pgvector', icon: 'db', dur: 1300 },
  triage: { name: 'Triage new GitHub issues', kind: 'agent', detail: 'GitHub', icon: 'github', dur: 3800 },
  evals: { name: 'Run eval suite', kind: 'agent', detail: '214 cases', dur: 3500 },
  translate: { name: 'Translate release notes', kind: 'llm', detail: 'DE, FR, JA', dur: 2200 },
  ticket2: { name: ['Summarize ticket #4980', 'Summarize ticket #5040', 'Summarize ticket #5086'], kind: 'llm', detail: 'Zendesk', dur: 1600 },
  scrape: { name: 'Scrape pricing page', kind: 'tool', detail: 'Web', icon: 'web', dur: 1200 },
  refund: { name: 'Refund order #1193', kind: 'tool', detail: 'Stripe', icon: 'stripe', dur: 1100, fail: 'final', error: 'The card issuer declined the refund – payments are never retried' },
  pr: { name: ['Open PR #490', 'Open PR #495', 'Open PR #503'], kind: 'tool', detail: 'GitHub', icon: 'github', dur: 1300 },
  prdesc: { name: ['Write PR description #489', 'Write PR description #494', 'Write PR description #502'], kind: 'llm', detail: 'GitHub', dur: 2100 },
  roadmap: { name: 'Update roadmap page', kind: 'tool', detail: 'Notion', icon: 'notion', dur: 1100 },
  vip: { name: 'Draft reply – Acme VIP', kind: 'llm', detail: 'Support inbox', dur: 2000, high: true },
  pr500: { name: ['Open PR #500', 'Open PR #506', 'Open PR #511'], kind: 'tool', detail: 'GitHub', icon: 'github', dur: 1100 },
  lead: { name: ['Score lead – Tailspin', 'Score lead – Northwind', 'Score lead – Contoso'], kind: 'llm', detail: 'HubSpot', dur: 1700 },
  sync: { name: 'Sync HubSpot deals', kind: 'tool', detail: 'HubSpot', icon: 'db', dur: 1400 },
} satisfies Record<string, Tpl>;
const part = (t: Tpl, name: string, dur: number): Tpl => ({ ...t, name, dur });

/** One 34s loop of arrivals (s from the loop start, template, run time ms), measured on the original preview. */
const CYCLE: [number, Tpl, number?][] = [
  [0.1, T.digest], [0.7, T.classify, 2300], [1.7, T.ticket], [2.9, T.hooli],
  [4.0, T.invoice], [5.3, T.search], [6.0, T.embed],
  ...[2400, 2200, 2300, 2000, 2200, 1900].map((d, i) => [6.5, part(T.classify, `Classify support emails · ${i + 1}/6`, d)] as [number, Tpl]),
  [7.0, T.classify, 1900], [8.1, T.classify, 1700], [8.7, T.triage, 3900], [9.7, T.evals], [10.2, T.translate], [10.9, T.ticket2],
  [11.9, T.classify, 1700], [12.6, T.search], [14.7, T.triage, 3600],
  [15.0, { ...T.scrape, fail: 'retry', dur: 1500, retryDur: 1400 }], [17.2, T.search, 1000], [19.3, T.classify, 2400], [20.5, T.scrape],
  [21.0, T.refund], [22.3, T.pr], [23.5, T.prdesc], [24.0, T.classify, 1800], [26.1, T.roadmap], [28.3, T.search, 1100],
  [30.0, T.triage, 3600],
  ...[1, 2, 3, 4, 5].map((n) => [30.6, part(T.embed, `Embed 240 docs · ${n}/5`, 1500)] as [number, Tpl]),
  [31.6, T.roadmap, 1200], [32.0, T.vip], [32.4, T.pr500], [32.9, T.lead],
];
/** The history before the preview starts ran a little hotter (the chart shows taller peaks). */
const HOT: [number, Tpl, number?][] = [
  [3.5, T.sync], [4.5, T.classify, 1900],
];
const LOOP = 34000;
/** Run times stretch in the history loops (the workers were slower before the preview opened). */
const HOT_SLOW = 1.05;
const LIMIT_FROM = 3000;
const LIMIT_TO = 12000;
const HISTORY_LOOPS = 3;
const WINDOW = 96000;
const START_DONE = 131;
const START_FAILED = 3;
/** The original's clock is already this far along when its first frame paints. */
const START_AT = 0;

type SimJob = QueueJob & { dur: number; worked: number; tpl: Tpl };
type Sim = {
  t: number; seq: number; jobs: SimJob[]; arrivals: { at: number; tpl: Tpl; dur: number; loop: number }[]; nextLoop: number;
  workers: QueueWorker[]; freeAt: Map<string, [number, number]>; paused: boolean; done: number; failed: number;
};

const limitedAt = (t: number) => { const k = Math.floor(t / LOOP); const o = t - k * LOOP; return o >= LIMIT_FROM && o < LIMIT_TO; };
const rateLimitsAround = (t: number): QueueRateLimit[] => {
  const out: QueueRateLimit[] = [];
  for (let k = Math.floor((t - WINDOW) / LOOP) - 1; k <= Math.floor(t / LOOP) + 1; k++) out.push({ from: k * LOOP + LIMIT_FROM, until: k * LOOP + LIMIT_TO, label: 'Provider rate limit' });
  return out;
};
const nameOf = (tpl: Tpl, loop: number) => (Array.isArray(tpl.name) ? tpl.name[((loop % tpl.name.length) + tpl.name.length) % tpl.name.length] : tpl.name);

function makeJob(sim: Sim, tpl: Tpl, loop: number, at: number, dur: number): SimJob {
  return {
    id: `q${sim.seq++}`, name: nameOf(tpl, loop), kind: tpl.kind, detail: tpl.detail, icon: tpl.icon ? ICON[tpl.icon]() : undefined,
    status: 'queued', enqueuedAt: at, priority: tpl.high ? 'high' : undefined, attempt: 1, maxAttempts: tpl.fail === 'final' ? 1 : 3,
    dur, worked: 0, tpl,
  };
}

function scheduleLoop(sim: Sim, hot: boolean) {
  const k = sim.nextLoop++;
  const list = hot ? [...CYCLE, ...HOT].sort((a, b) => a[0] - b[0]) : CYCLE;
  for (const [s, tpl, dur] of list) sim.arrivals.push({ at: k * LOOP + Math.round(s * 1000), tpl, dur: Math.round((dur ?? tpl.dur) * (hot ? HOT_SLOW : 1)), loop: k });
}

/** Advances the simulation to time `to` in 100ms steps. */
function advance(sim: Sim, to: number) {
  while (sim.t < to) {
    const t = Math.min(to, sim.t + 100);
    const dt = t - sim.t;
    sim.t = t;
    while (sim.arrivals.length < 60) scheduleLoop(sim, sim.nextLoop < 0);
    while (sim.arrivals.length && sim.arrivals[0].at <= t) {
      const a = sim.arrivals.shift()!;
      sim.jobs.push(makeJob(sim, a.tpl, a.loop, a.at, a.dur));
    }
    const limited = limitedAt(t);
    for (const j of sim.jobs) {
      if (j.status !== 'running') continue;
      if (!limited) j.worked += dt;
      j.progress = Math.min(1, j.worked / j.dur);
      if (j.worked < j.dur) continue;
      const end = t - (j.worked - j.dur);
      const w = j.worker!;
      if (j.tpl.fail === 'retry' && (j.attempt ?? 1) === 1) {
        sim.freeAt.set(w, [end + 700, j.startedAt ?? end]);
        Object.assign(j, { status: 'queued', attempt: 2, enqueuedAt: end, startedAt: undefined, worker: undefined, worked: 0, progress: undefined, dur: j.tpl.retryDur ?? j.dur });
        sim.jobs.splice(sim.jobs.indexOf(j), 1);
        sim.jobs.push(j);
        continue;
      }
      if (j.tpl.fail === 'final') { Object.assign(j, { status: 'failed', endedAt: end, error: j.tpl.error }); sim.failed++; sim.freeAt.set(w, [end + 700, j.startedAt ?? end]); }
      else { Object.assign(j, { status: 'done', endedAt: end, progress: 1 }); sim.done++; sim.freeAt.set(w, [end + 300, j.startedAt ?? end]); }
    }
    if (!limited && !sim.paused) {
      const busy = new Set(sim.jobs.filter((j) => j.status === 'running').map((j) => j.worker));
      const free = sim.workers.filter((w) => !busy.has(w.id) && (sim.freeAt.get(w.id)?.[0] ?? -Infinity) <= t)
        .sort((a, b) => { const fa = sim.freeAt.get(a.id) ?? [-Infinity, 0]; const fb = sim.freeAt.get(b.id) ?? [-Infinity, 0]; return fa[0] - fb[0] || fa[1] - fb[1]; });
      if (free.length) {
        const q = sim.jobs.filter((j) => j.status === 'queued' && j.enqueuedAt <= t);
        q.sort((a, b) => (a.priority === 'high' ? 0 : 1) - (b.priority === 'high' ? 0 : 1));
        for (const w of free) {
          const j = q.shift();
          if (!j) break;
          Object.assign(j, { status: 'running', startedAt: t, worker: w.id, progress: 0 });
        }
      }
    }
    // keep what the chart and the rates need
    const keepFrom = t - WINDOW - 4000;
    if (sim.jobs.length > 40 && (sim.jobs[0].status === 'done' || sim.jobs[0].status === 'failed') && (sim.jobs[0].endedAt ?? t) < keepFrom) {
      sim.jobs = sim.jobs.filter((j) => !((j.status === 'done' || j.status === 'failed') && (j.endedAt ?? t) < keepFrom));
    }
  }
}

/** History before the preview opens, then the exact state the original shows at its start. */
function createSim(): Sim {
  const sim: Sim = {
    t: -HISTORY_LOOPS * LOOP, seq: 0, jobs: [], arrivals: [], nextLoop: -HISTORY_LOOPS,
    workers: POOL.slice(0, 4), freeAt: new Map(), paused: false, done: 0, failed: 0,
  };
  advance(sim, 0);
  sim.jobs = sim.jobs.filter((j) => j.status === 'done' || j.status === 'failed');
  sim.arrivals = sim.arrivals.filter((a) => a.at > 0);
  sim.freeAt = new Map();
  const add = (tpl: Tpl, name: string, dur: number, enq: number, run?: { worker: string; worked: number }) => {
    const j = makeJob(sim, tpl, 0, enq, dur);
    j.name = name;
    if (run) Object.assign(j, { status: 'running', worker: run.worker, startedAt: -run.worked, worked: run.worked, progress: run.worked / dur });
    sim.jobs.push(j);
  };
  add(T.embed, 'Embed 240 docs · 4/5', 1500, -4100, { worker: 'gemini', worked: 1300 });
  add(T.embed, 'Embed 240 docs · 5/5', 1500, -3000, { worker: 'gpt', worked: 400 });
  add(T.roadmap, 'Update roadmap page', 1150, -1000, { worker: 'sonnet', worked: 100 });
  add(T.pr500, 'Open PR #500', 1100, -1600);
  add(T.lead, 'Score lead – Tailspin', 1700, -1100);
  add(T.vip, 'Draft reply – Acme VIP', 2000, -600, { worker: 'haiku', worked: 500 });
  sim.done = START_DONE;
  sim.failed = START_FAILED;
  advance(sim, START_AT);
  return sim;
}

const snapshot = (sim: Sim): QueueJob[] => sim.jobs.map(({ dur: _d, worked: _w, tpl: _t, ...j }) => j);

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const simRef = useRef<Sim | null>(null);
  if (!simRef.current) simRef.current = createSim();
  const [view, setView] = useState(() => ({ jobs: snapshot(simRef.current!), now: 0, workers: simRef.current!.workers }));
  const [paused, setPaused] = useState(false);

  const publish = useCallback(() => {
    const sim = simRef.current!;
    setView({ jobs: snapshot(sim), now: sim.t, workers: sim.workers });
  }, []);

  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      const t = performance.now();
      const dt = Math.min(250, t - last);
      last = t;
      const sim = simRef.current!;
      advance(sim, sim.t + dt);
      publish();
    }, 100);
    return () => clearInterval(id);
  }, [publish]);

  const onPausedChange = (p: boolean) => { simRef.current!.paused = p; setPaused(p); publish(); };

  const onConcurrencyChange = (n: number) => {
    const sim = simRef.current!;
    const cur = sim.workers.length;
    if (n > cur) {
      sim.workers = POOL.slice(0, Math.min(POOL.length, n));
      for (const w of sim.workers.slice(cur)) sim.freeAt.set(w.id, [sim.t, 0]);
    } else if (n < cur) {
      const gone = sim.workers.slice(n).map((w) => w.id);
      sim.workers = sim.workers.slice(0, n);
      // a job on a removed worker goes back to the front of the line
      const back = sim.jobs.filter((j) => j.status === 'running' && gone.includes(j.worker!));
      for (const j of back) {
        Object.assign(j, { status: 'queued', worker: undefined, startedAt: undefined, worked: 0, progress: undefined });
        sim.jobs.splice(sim.jobs.indexOf(j), 1);
      }
      const firstQueued = sim.jobs.findIndex((j) => j.status === 'queued');
      sim.jobs.splice(firstQueued < 0 ? sim.jobs.length : firstQueued, 0, ...back);
    }
    publish();
  };

  const onPromote = (job: QueueJob) => {
    const sim = simRef.current!;
    const j = sim.jobs.find((x) => x.id === job.id);
    if (!j || j.status !== 'queued') return;
    sim.jobs.splice(sim.jobs.indexOf(j), 1);
    const firstQueued = sim.jobs.findIndex((x) => x.status === 'queued');
    sim.jobs.splice(firstQueued < 0 ? sim.jobs.length : firstQueued, 0, j);
    publish();
  };

  const onCancel = (job: QueueJob) => {
    const sim = simRef.current!;
    const j = sim.jobs.find((x) => x.id === job.id);
    if (!j) return;
    if (j.status === 'running' && j.worker) sim.freeAt.set(j.worker, [sim.t + 300, j.startedAt ?? sim.t]);
    sim.jobs = sim.jobs.filter((x) => x.id !== job.id);
    publish();
  };

  const sim = simRef.current!;
  return (
    <div className="w-full px-6 pt-[29px] pb-[19px]">
      <AgentQueue
        name="agent-jobs"
        jobs={view.jobs}
        workers={view.workers}
        now={view.now}
        rateLimits={rateLimitsAround(view.now)}
        paused={paused}
        onPausedChange={onPausedChange}
        onConcurrencyChange={onConcurrencyChange}
        backpressure={12}
        window={WINDOW}
        totals={{ done: sim.done, failed: sim.failed }}
        onPromote={onPromote}
        onCancel={onCancel}
      />
    </div>
  );
}
