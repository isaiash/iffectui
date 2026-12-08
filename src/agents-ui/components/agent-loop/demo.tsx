import { useEffect, useId, useState, type ReactNode } from 'react';
import type { Theme } from '../../types';
import { AgentLoop, type LoopArtifact, type LoopBack, type LoopStep } from './agent-loop';

/* Brand marks: Claude, OpenAI, Google Gemini, GitHub, Notion, Linear, Sentry and Vercel from Simple Icons (CC0).
   Chrome is drawn from its geometry: three 120° sectors under a white ring and a blue centre. */
const P = {
  claude: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  openai: 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z',
  gemini: 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81',
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  notion: 'M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z',
  linear: 'M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z',
  sentry: 'M13.91 2.505c-.873-1.448-2.972-1.448-3.844 0L6.904 7.92a15.478 15.478 0 0 1 8.53 12.811h-2.221A13.301 13.301 0 0 0 5.784 9.814l-2.926 5.06a7.65 7.65 0 0 1 4.435 5.848H2.194a.365.365 0 0 1-.298-.534l1.413-2.402a5.16 5.16 0 0 0-1.614-.913L.296 19.275a2.182 2.182 0 0 0 .812 2.999 2.24 2.24 0 0 0 1.086.288h6.983a9.322 9.322 0 0 0-3.845-8.318l1.11-1.922a11.47 11.47 0 0 1 4.95 10.24h5.915a17.242 17.242 0 0 0-7.885-15.28l2.244-3.845a.37.37 0 0 1 .504-.13c.255.14 9.75 16.708 9.928 16.9a.365.365 0 0 1-.327.543h-2.287c.029.612.029 1.223 0 1.831h2.297a2.206 2.206 0 0 0 1.922-3.31z',
  vercel: 'm12 1.608 12 20.784H0Z',
};

const Mono = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={d} /></svg>;
const Claude = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#D97757" d={P.claude} /></svg>;
const Linear = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#5E6AD2" d={P.linear} /></svg>;
function Gemini() {
  const id = `agent_loop_gm${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#1C7DFF" /><stop offset="0.52" stopColor="#1C69FF" /><stop offset="1" stopColor="#B04DFF" /></linearGradient></defs>
      <path fill={`url(#${id})`} d={P.gemini} />
    </svg>
  );
}
const Chrome = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#EA4335" d="M12 12 21.56 6.48A11.04 11.04 0 0 0 2.44 6.48Z" />
    <path fill="#FBBC04" d="M12 12 12 23.04A11.04 11.04 0 0 0 21.56 6.48Z" />
    <path fill="#34A853" d="M12 12 2.44 6.48A11.04 11.04 0 0 0 12 23.04Z" />
    <circle cx="12" cy="12" r="5.28" fill="#fff" />
    <circle cx="12" cy="12" r="4.08" fill="#1A73E8" />
  </svg>
);
const GitHub = () => <Mono d={P.github} />;
const Notion = () => <Mono d={P.notion} />;
const Vercel = () => <Mono d={P.vercel} />;
const Sentry = () => <Mono d={P.sentry} />;
const OpenAI = () => <Mono d={P.openai} />;

/* Small drawings of the checkout page, standing in for the QA browser screenshots. */
const bar = 'block h-1 rounded-[2px] bg-black/[0.06] dark:bg-white/[0.06]';
function Shot({ mobile, payFailed }: { mobile?: boolean; payFailed?: boolean }) {
  const pay = 'block h-[9px] rounded-[3px] bg-black/10 dark:bg-white/10';
  return (
    <span className="absolute inset-0 flex justify-center px-3 pt-3">
      <span className={mobile ? 'alp-win block w-[44.8px] overflow-hidden rounded-t-[8px]' : 'alp-win block w-full overflow-hidden rounded-t-[6px]'}>
        <span className="flex h-[11px] items-center gap-[3px] px-1.5 shadow-[inset_0_-0.5px_0_0_rgba(0,0,0,0.07)] dark:shadow-[inset_0_-0.5px_0_0_rgba(255,255,255,0.08)]">
          {[0, 1, 2].map((i) => <i key={i} className="block size-[3.5px] rounded-full bg-black/10 dark:bg-white/10" />)}
        </span>
        {mobile ? (
          <span className="flex flex-col gap-1 p-[7px]">
            <span className="flex flex-col gap-1">
              <i className={bar} style={{ width: '46%' }} />
              <i className="block h-[14px] rounded-[3px] bg-black/[0.06] dark:bg-white/[0.06]" />
              <i className={bar} style={{ width: '80%' }} />
              <i className={bar} style={{ width: '62%' }} />
            </span>
            <span className="flex flex-col gap-1">
              <i className={bar} style={{ width: '40%' }} />
              <i className="block h-2 rounded-[3px] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.1)] dark:shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.1)]" />
              <i className={payFailed ? `${pay} mt-[8px] shadow-[0_0_0_1px_rgba(215,36,0,0.6)]` : `${pay} mt-[8px]`} />
            </span>
          </span>
        ) : (
          <span className="flex gap-2 px-[9px] py-2">
            <span className="flex w-[58%] flex-col gap-1">
              <i className={bar} style={{ width: '46%' }} />
              <i className="block h-6 rounded-[3px] bg-black/[0.06] dark:bg-white/[0.06]" />
              <i className={bar} style={{ width: '80%' }} />
              <i className={bar} style={{ width: '62%' }} />
            </span>
            <span className="flex flex-1 flex-col gap-1">
              <i className={bar} style={{ width: '40%' }} />
              <i className="block h-2 rounded-[3px] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.1)] dark:shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.1)]" />
              <i className={payFailed ? `${pay} mt-1 h-[11px] shadow-[0_0_0_1px_rgba(215,36,0,0.6)]` : pay} />
            </span>
          </span>
        )}
      </span>
    </span>
  );
}

type StepId = 'plan' | 'build' | 'qa' | 'review' | 'security';
type Def = Omit<LoopStep, 'status' | 'summary' | 'time' | 'tokens' | 'runs' | 'progress'>;
const DEFS: Record<StepId, Def> = {
  plan: { id: 'plan', label: 'Plan', model: 'Opus 5.5', logo: <Claude />, agent: { name: 'Planner', color: 'rgb(166, 81, 240)', mark: '000111111' }, tools: [{ name: 'Linear – the issue', logo: <Linear /> }, { name: 'Notion – the spec', logo: <Notion /> }] },
  build: { id: 'build', label: 'Build', model: 'GPT-5.1 Codex', logo: <OpenAI />, agent: { name: 'Builder', color: 'rgb(63, 184, 115)', mark: '111010101' }, tools: [{ name: 'GitHub – the repo', logo: <GitHub /> }, { name: 'Vercel – preview deploys', logo: <Vercel /> }] },
  qa: { id: 'qa', label: 'QA', model: 'Gemini 3 Pro', logo: <Gemini />, agent: { color: 'rgb(242, 138, 46)', mark: '111111111' }, tools: [{ name: 'Chrome – browser checks', logo: <Chrome /> }, { name: 'Vercel – the preview', logo: <Vercel /> }] },
  review: { id: 'review', label: 'Review', model: 'Sonnet 5.5', logo: <Claude />, agent: { name: 'Reviewer', color: 'rgb(1, 144, 254)', mark: '101010101' }, tools: [{ name: 'GitHub – the pull request', logo: <GitHub /> }] },
  security: { id: 'security', label: 'Security', model: 'Haiku 5.5', logo: <Claude />, agent: { color: 'rgb(238, 62, 158)', mark: '111010101' }, tools: [{ name: 'Sentry – recent errors', logo: <Sentry /> }, { name: 'GitHub – Dependabot', logo: <GitHub /> }] },
};
const ORDER: StepId[] = ['plan', 'build', 'qa', 'review', 'security'];

/** One pass of the run, ms on the preview clock. Story time runs 30× faster: s0→s1 seconds, k0→k1 tokens. */
type Phase = { step: StepId; start: number; end: number; s0: number; s1: number; k0: number; k1: number; doing: string; did: string; back?: StepId };
const PHASES: Phase[] = [
  { step: 'plan', start: 0, end: 2200, s0: 0, s1: 66, k0: 0, k1: 15400, doing: 'Reading the issue and the checkout code', did: 'Split the coupon feature into 4 changes' },
  { step: 'build', start: 2200, end: 4800, s0: 0, s1: 78, k0: 0, k1: 42000, doing: 'Writing the coupon field and its API route', did: 'Changed 6 files, +214 −38' },
  { step: 'qa', start: 4800, end: 7000, s0: 0, s1: 66, k0: 0, k1: 19800, doing: 'Running 6 browser checks', did: '2 of 6 checks failed', back: 'build' },
  { step: 'build', start: 7000, end: 9000, s0: 78, s1: 138, k0: 42000, k1: 74000, doing: 'Moving Pay out of the sticky footer', did: 'Pay no longer overlaps on mobile' },
  { step: 'qa', start: 9000, end: 10900, s0: 66, s1: 123, k0: 19800, k1: 37000, doing: 'Running 6 browser checks', did: '1 of 6 checks failed', back: 'build' },
  { step: 'build', start: 10900, end: 12800, s0: 138, s1: 192, k0: 74000, k1: 102000, doing: 'Rounding the discount before tax', did: 'Totals match to the cent' },
  { step: 'qa', start: 12800, end: 14600, s0: 123, s1: 177, k0: 37000, k1: 53000, doing: 'Running 6 browser checks', did: '6 of 6 checks passed' },
  { step: 'review', start: 14600, end: 16800, s0: 0, s1: 66, k0: 0, k1: 13000, doing: 'Reading the diff', did: 'Asked for an error state', back: 'build' },
  { step: 'build', start: 16800, end: 18500, s0: 192, s1: 243, k0: 102000, k1: 129600, doing: 'Adding an error state for bad codes', did: 'Added the error state and a test' },
  { step: 'qa', start: 18500, end: 20100, s0: 177, s1: 225, k0: 53000, k1: 67500, doing: 'Running 6 browser checks', did: '6 of 6 checks passed' },
  { step: 'review', start: 20100, end: 21900, s0: 66, s1: 120, k0: 13000, k1: 24000, doing: 'Reading the diff', did: 'Approved – 2 small nits' },
  { step: 'security', start: 21900, end: 24100, s0: 0, s1: 66, k0: 0, k1: 11000, doing: 'Scanning the new route and the deps', did: 'No issues found – PR #482 is ready' },
];
/** After the last step the finished run stays up, then the loop starts over. */
const LOOP = 28700;
const TICK = 100;

const LOOP_DEFS: (Omit<LoopBack, 'count'> & { id: string })[] = [
  { id: 'checks', from: 'qa', to: 'build', label: 'checks failed', reasons: ['Pay button overlaps the sticky footer at 375px', 'Coupon total is off by one cent'] },
  { id: 'changes', from: 'review', to: 'build', label: 'changes requested', reasons: ['No error state when the coupon code is invalid'] },
  { id: 'vuln', from: 'security', to: 'build', label: 'vulnerability', reasons: [] },
];

const BUILD_LOG = ['$ npm run build', 'vite v7.2 building for production…', '✓ 412 modules transformed', 'dist/checkout.js  84.1 kB', '✓ built in 3.8s'];
const SCAN_LOG = ['$ npm audit --omit=dev', 'found 0 vulnerabilities', '$ semgrep --config auto src/api', '✓ 0 findings in 18 files'];

type Snapshot = { steps: LoopStep[]; loops: LoopBack[]; artifacts: LoopArtifact[] };

function snapshot(t: number): Snapshot {
  const st = Object.fromEntries(ORDER.map((id) => [id, { status: 'queued' as LoopStep['status'], runs: 0 } as Partial<LoopStep>])) as Record<StepId, Partial<LoopStep>>;
  const counts: Record<string, number> = { checks: 0, changes: 0, vuln: 0 };
  for (const p of PHASES) {
    if (t < p.start) break;
    const s = st[p.step];
    s.runs = (s.runs ?? 0) + 1;
    if (t < p.end) {
      const f = (t - p.start) / (p.end - p.start);
      const sec = p.s0 + (p.s1 - p.s0) * f;
      Object.assign(s, { status: 'running', summary: p.doing, time: Math.floor(sec) * 1000, tokens: Math.round(p.k0 + (p.k1 - p.k0) * f), progress: f });
      break;
    }
    Object.assign(s, { status: p.back ? 'queued' : 'done', summary: p.did, time: p.s1 * 1000, tokens: p.k1, progress: undefined });
    if (p.back) {
      const from = ORDER.indexOf(p.step); const to = ORDER.indexOf(p.back);
      for (let i = to + 1; i < from; i++) st[ORDER[i]].status = 'queued';
      counts[p.step === 'qa' ? 'checks' : p.step === 'review' ? 'changes' : 'vuln'] += 1;
    }
  }
  const steps: LoopStep[] = ORDER.map((id) => ({ ...DEFS[id], ...st[id] }) as LoopStep);
  const loops: LoopBack[] = LOOP_DEFS.map((l) => ({ ...l, count: counts[l.id] }));
  const at = (ms: number) => t >= ms;
  const shot375: LoopArtifact['status'] = at(10900) ? 'passed' : at(7000) ? 'failed' : 'pending';
  const coupon: LoopArtifact['status'] = at(14600) ? 'passed' : at(7000) ? 'failed' : 'pending';
  const artifacts: LoopArtifact[] = [
    { id: 'm375', title: 'Checkout · 375px', kind: 'screenshot', step: 'qa', status: shot375, logo: <Chrome />, meta: 'QA · iPhone 15 viewport · Chrome', preview: <Shot mobile payFailed={shot375 === 'failed'} /> },
    { id: 'd1440', title: 'Checkout · 1440px', kind: 'screenshot', step: 'qa', status: at(7000) ? 'passed' : 'pending', logo: <Chrome />, meta: 'QA · Desktop · Chrome', preview: <Shot /> },
    { id: 'coupon', title: 'Coupon applied', kind: 'screenshot', step: 'qa', status: coupon, logo: <Chrome />, meta: 'QA · Desktop · Chrome', preview: <Shot payFailed={coupon === 'failed'} /> },
    { id: 'buildlog', title: 'Build log', kind: 'log', step: 'build', status: at(4800) ? 'passed' : 'pending', logo: <Vercel />, meta: 'Build · Vercel · npm run build', lines: BUILD_LOG },
    { id: 'scan', title: 'Security scan', kind: 'log', step: 'security', status: at(24100) ? 'passed' : 'pending', logo: <GitHub />, meta: 'Security · GitHub · npm audit, semgrep', lines: SCAN_LOG },
  ];
  return { steps, loops, artifacts };
}

export default function Demo({ theme: _theme }: { theme: Theme }): ReactNode {
  const [t, setT] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    const id = window.setInterval(() => setT((performance.now() - t0) % LOOP), TICK);
    return () => clearInterval(id);
  }, []);
  const snap = snapshot(t);
  return (
    <div className="-mx-[17px] -my-[5.1px] w-[838px] max-w-[calc(100%+34px)]">
      <AgentLoop title="Dev loop" subtitle="shop · feat/coupons" logo={<GitHub />} steps={snap.steps} loops={snap.loops} artifacts={snap.artifacts} />
    </div>
  );
}
