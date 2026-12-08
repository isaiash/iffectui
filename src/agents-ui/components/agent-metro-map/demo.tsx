import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Theme } from '../../types';
import { AgentMetroMap, type MetroLine, type MetroStation } from './agent-metro-map';

/* Brand marks: Simple Icons (CC0) paths; Slack is its official four-colour mark. */
const P = {
  claude: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  openai: 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z',
  gemini: 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81',
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  notion: 'M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z',
  linear: 'M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z',
  vercel: 'M12 3.5 22 20.5H2z',
};
const SLACK: [string, string][] = [
  ['#E01E5A', 'M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z'],
  ['#36C5F0', 'M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z'],
  ['#2EB67D', 'M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z'],
  ['#ECB22E', 'M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z'],
];

const svg = (children: ReactNode, fill?: string) => <svg viewBox="0 0 24 24" aria-hidden="true" fill={fill}>{children}</svg>;
let gid = 0;
function GeminiMark() {
  const id = useMemo(() => `agent-metro-map-gemini-${gid++}`, []);
  return svg(
    <>
      <defs><linearGradient id={id} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#1C7DFF" /><stop offset="0.52" stopColor="#1C69FF" /><stop offset="1" stopColor="#B04DFF" /></linearGradient></defs>
      <path d={P.gemini} fill={`url(#${id})`} />
    </>,
  );
}
const Claude = () => svg(<path d={P.claude} fill="#D97757" />);
const OpenAI = () => svg(<path d={P.openai} fill="currentColor" />);
const GitHub = () => svg(<path d={P.github} fill="currentColor" />);
const Notion = () => svg(<path d={P.notion} fill="currentColor" />);
const Linear = () => svg(<path d={P.linear} fill="#5E6AD2" />);
const Vercel = () => svg(<path d={P.vercel} fill="currentColor" />);
const Slack = () => svg(<>{SLACK.map(([c, d]) => <path key={c} d={d} fill={c} />)}</>);

const t = (label: string, icon: ReactNode) => ({ label, icon });

/** The release run "Ship v2.4" laid out on the grid: one column per step, lines meeting where work changes hands. */
const STATIONS: MetroStation[] = [
  { id: 'question', label: 'Question', col: 0, row: 0, labelSide: 'above', detail: 'Why do invoice totals sometimes differ by a cent?', tools: [t('Linear – BIL-482', <Linear />)], duration: '2s' },
  { id: 'search', label: 'Search', col: 1, row: 0, labelSide: 'above', tools: [t('GitHub – search_code', <GitHub />), t('Slack – #billing', <Slack />)], duration: '18s' },
  { id: 'read-docs', label: 'Read docs', col: 2, row: 0, labelSide: 'above', tools: [t('Notion – billing rules', <Notion />)], duration: '34s' },
  { id: 'brief', label: 'Brief', col: 0, row: 2, detail: 'Ship v2.4 – the invoice rounding fix and its changelog.', tools: [t('Linear – BIL-482', <Linear />)], duration: '4s' },
  { id: 'split', label: 'Split work', col: 1, row: 2, detail: 'Planner hands the fix to Coder and the notes to Writer.', tools: [t('Linear – two sub-issues', <Linear />)], duration: '12s' },
  { id: 'branch', label: 'Branch', col: 2, row: 1, tools: [t('GitHub – fix/invoice-rounding', <GitHub />)], duration: '2s' },
  { id: 'write-fix', label: 'Write fix', col: 3, row: 1, detail: "Researcher's findings come in here – rounds once per invoice instead of per line.", tools: [t('GitHub – 3 files', <GitHub />)], duration: '2m 40s' },
  { id: 'tests', label: 'Tests', col: 4, row: 1, tools: [t('GitHub Actions – 214 passed', <GitHub />)], duration: '1m 12s' },
  { id: 'track', label: 'Track', col: 3, row: 2, detail: 'Planner watches every line and keeps Linear up to date.', tools: [t('Linear', <Linear />), t('Slack – #release', <Slack />)], duration: '6m 10s' },
  { id: 'draft', label: 'Draft notes', col: 2, row: 3, tools: [t('Notion – changelog draft', <Notion />)], duration: '38s' },
  { id: 'screenshots', label: 'Screenshots', col: 3, row: 3, tools: [t('Notion – 2 images', <Notion />)], duration: '21s' },
  { id: 'proofread', label: 'Proofread', col: 4, row: 3, detail: 'Writer hands the help article over to Support here.', duration: '9s' },
  { id: 'help', label: 'Help article', col: 5, row: 4, tools: [t('Notion – help center', <Notion />)], duration: '1m 30s' },
  { id: 'translate', label: 'Translate', col: 6, row: 4, tools: [t('Notion – DE, FR, JA', <Notion />)], duration: '52s' },
  { id: 'publish', label: 'Publish docs', col: 7, row: 4, tools: [t('Notion – published', <Notion />)], duration: '6s' },
  { id: 'review', label: 'Review', col: 5, row: 2, detail: 'Code and notes come together – one pull request, one changelog entry.', tools: [t('GitHub – PR #482', <GitHub />), t('Notion', <Notion />)], duration: '1m 05s' },
  { id: 'e2e', label: 'E2E tests', col: 7, row: 3, tools: [t('GitHub Actions – checkout flow', <GitHub />)], duration: '2m 18s' },
  { id: 'load', label: 'Load test', col: 8, row: 3, tools: [t('Vercel – preview', <Vercel />)], duration: '1m 40s' },
  { id: 'staging', label: 'Staging', col: 6, row: 2, tools: [t('Vercel – preview', <Vercel />)], duration: '48s' },
  { id: 'signoff', label: 'Sign-off', col: 8, row: 2, detail: "QA's results and your OK before it goes to production.", tools: [t('Slack – asks you in a DM', <Slack />)], duration: '6s' },
  { id: 'production', label: 'Production', col: 9, row: 1, tools: [t('Vercel – production', <Vercel />)], duration: '1m 02s' },
];

type Agent = Omit<MetroLine, 'at' | 'status'> & { path: (number | null)[] };
/** Where each train is at every step of the story (null = not started yet); the last entry is the step after Sign-off. */
const AGENTS: Agent[] = [
  { id: 'planner', name: 'Planner', model: 'Claude Opus 5.5', logo: <Claude />, stations: ['brief', 'split', 'track', 'review', 'staging', 'signoff', 'production'], path: [0, 1, 2, 2, 2, 2, 2, 3, 4, 5, 6] },
  { id: 'coder', name: 'Coder', model: 'GPT-5.5 Codex', logo: <OpenAI />, stations: ['split', 'branch', 'write-fix', 'tests', 'review'], path: [null, null, 1, 2, 3, 4, 4, 4, 4, 4, 4] },
  { id: 'writer', name: 'Writer', model: 'Gemini 3 Pro', logo: <GeminiMark />, stations: ['split', 'draft', 'screenshots', 'proofread', 'review'], path: [null, null, 1, 2, 3, 3, 4, 4, 4, 4, 4] },
  { id: 'researcher', name: 'Researcher', model: 'Claude Sonnet 5.5', logo: <Claude />, stations: ['question', 'search', 'read-docs', 'write-fix'], path: [0, 1, 2, 3, 3, 3, 3, 3, 3, 3, 3] },
  { id: 'qa', name: 'QA', model: 'GPT-5.5', logo: <OpenAI />, stations: ['review', 'e2e', 'load', 'signoff'], path: [null, null, null, null, null, null, null, 1, 2, 3, 3] },
  { id: 'support', name: 'Support', model: 'Gemini 3 Flash', logo: <GeminiMark />, stations: ['proofread', 'help', 'translate', 'publish'], path: [null, null, null, null, null, 1, 2, 3, 3, 3, 3] },
];

/** When each step lands (ms after the start, as measured on the reference); step 9 waits at Sign-off. */
const STEP_AT = [0, 1800, 3500, 5500, 7300, 9100, 10900, 12700, 14600, 16500];
const WAIT_STEP = 9;
const AUTO_APPROVE = 20700;
const RESTART_AFTER = 4600;
const TICK = 50;

function linesAt(step: number): MetroLine[] {
  return AGENTS.map(({ path, ...a }) => {
    const i = path[step];
    if (i === null) return { ...a, at: a.stations[0], status: 'idle' as const };
    const done = i === a.stations.length - 1;
    return { ...a, at: a.stations[i], status: done ? 'done' as const : 'running' as const };
  });
}

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [step, setStep] = useState(0);
  const start = useRef(performance.now());
  const finalAt = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = performance.now();
      let el = now - start.current;
      if (finalAt.current === null && el >= AUTO_APPROVE) finalAt.current = start.current + AUTO_APPROVE;
      if (finalAt.current !== null && now - finalAt.current >= RESTART_AFTER) {
        start.current = now;
        finalAt.current = null;
        el = 0;
      }
      let s = 0;
      for (let k = 0; k < STEP_AT.length; k++) if (el >= STEP_AT[k]) s = k;
      if (finalAt.current !== null) s = WAIT_STEP + 1;
      setStep(s);
    }, TICK);
    return () => clearInterval(id);
  }, []);

  const stations = useMemo(() => STATIONS.map((s) => (s.id === 'signoff' && step === WAIT_STEP ? { ...s, status: 'waiting' as const } : s)), [step]);
  const lines = useMemo(() => linesAt(step), [step]);

  const onApprove = useCallback(() => {
    if (finalAt.current === null) finalAt.current = performance.now();
    setStep(WAIT_STEP + 1);
  }, []);
  const onReject = useCallback(() => {
    start.current = performance.now();
    finalAt.current = null;
    setStep(0);
  }, []);

  return (
    <div className="w-full py-[21px]">
      <AgentMetroMap title="Ship v2.4" stations={stations} lines={lines} onApprove={onApprove} onReject={onReject} />
    </div>
  );
}
