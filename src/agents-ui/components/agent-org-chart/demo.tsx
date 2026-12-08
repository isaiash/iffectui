import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Theme } from '../../types';
import { AgentOrgChart, type OrgEscalation, type OrgNode, type OrgStatus, type OrgTool } from './agent-org-chart';

/* Brand marks: Simple Icons (CC0) paths; the Figma mark is drawn from its five shapes, Vercel as its triangle. */
const P = {
  claude: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  openai: 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z',
  gemini: 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81',
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  notion: 'M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z',
  stripe: 'M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z',
  linear: 'M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z',
};
const SLACK: [string, string][] = [
  ['#E01E5A', 'M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z'],
  ['#36C5F0', 'M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z'],
  ['#2EB67D', 'M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z'],
  ['#ECB22E', 'M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z'],
];

const svg = (children: ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg>;
let gid = 0;
const Mark = {
  claude: () => svg(<path d={P.claude} fill="#D97757" />),
  openai: () => svg(<path d={P.openai} fill="currentColor" />),
  gemini: () => {
    const id = `agent-org-chart-gemini-${gid++}`;
    return svg(
      <>
        <defs><linearGradient id={id} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#1C7DFF" /><stop offset="0.52" stopColor="#1C69FF" /><stop offset="1" stopColor="#B04DFF" /></linearGradient></defs>
        <path d={P.gemini} fill={`url(#${id})`} />
      </>,
    );
  },
  github: () => svg(<path d={P.github} fill="#000" />),
  notion: () => svg(<path d={P.notion} fill="#000" />),
  linear: () => svg(<path d={P.linear} fill="#5E6AD2" />),
  vercel: () => svg(<path d="m12 1.608 12 20.784H0Z" fill="#000" />),
  stripe: () => svg(<><rect width="24" height="24" rx="5" fill="#635BFF" /><path d={P.stripe} fill="#fff" transform="translate(5 5) scale(0.5833)" /></>),
  slack: () => svg(<>{SLACK.map(([c, d]) => <path key={c} d={d} fill={c} />)}</>),
  figma: () => svg(
    <>
      <path d="M12 1.5H8.5a3.5 3.5 0 0 0 0 7H12Z" fill="#F24E1E" />
      <path d="M12 1.5h3.5a3.5 3.5 0 0 1 0 7H12Z" fill="#FF7262" />
      <path d="M12 8.5H8.5a3.5 3.5 0 0 0 0 7H12Z" fill="#A259FF" />
      <circle cx="15.5" cy="12" r="3.5" fill="#1ABCFE" />
      <path d="M8.5 15.5H12V19a3.5 3.5 0 1 1-3.5-3.5Z" fill="#0ACF83" />
    </>,
  ),
};
const tool = (name: string, logo: ReactNode): OrgTool => ({ name, logo });

/** Simple drawn portraits, so the people read as people without shipping photos. */
function Portrait({ bg, skin, hair, shirt, long }: { bg: string; skin: string; hair: string; shirt: string; long?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" fill={bg} />
      {long && <path d="M9 22c0-10 4-15 11-15s11 5 11 15v12H9Z" fill={hair} />}
      <path d="M6 40c1-7 7-10 14-10s13 3 14 10Z" fill={shirt} />
      <rect x="16.5" y="23" width="7" height="8" rx="3" fill={skin} />
      <ellipse cx="20" cy="18.5" rx="7" ry="8.2" fill={skin} />
      <path d={long ? 'M12.6 18c0-6 3-9.6 7.6-9.6 4.8 0 7.4 3.4 7.4 8.4-3.4-.4-7-2.4-8.6-5-1.4 2.8-3.6 4.8-6.4 6.2Z' : 'M12.8 17.4c-.4-5.4 2.6-8.8 7.4-8.8 4.6 0 7.6 3 7 8.6-.8-2.6-2.6-4.2-4.6-4.6-2.6.8-6.4.6-8.2-.2-1 1.2-1.4 3-1.6 5Z'} fill={hair} />
    </svg>
  );
}

const AVATAR = {
  lena: <Portrait bg="#b9c7d3" skin="#e9c2a6" hair="#b08a5c" shirt="#ece8e1" long />,
  noah: <Portrait bg="#c9c3b8" skin="#8a5a3c" hair="#1f1712" shirt="#2c3e50" />,
  mara: <Portrait bg="#c8b5a6" skin="#f0cdb4" hair="#8c3b22" shirt="#4a4a52" long />,
};

const base = (): OrgNode[] => [
  { id: 'lena', kind: 'person', name: 'Lena Hoffmann', role: 'Operations lead', avatar: AVATAR.lena },
  { id: 'noah', kind: 'person', name: 'Noah Bennett', role: 'Support lead', parent: 'lena', avatar: AVATAR.noah },
  { id: 'triage', kind: 'agent', name: 'Triage', parent: 'noah', model: 'Haiku 4.5', logo: Mark.claude(), mark: [0, 0, 0, 1, 0, 1, 1, 1, 1],
    tools: [tool('Linear', Mark.linear()), tool('Slack', Mark.slack()), tool('Notion', Mark.notion())], task: 'Sorting 38 new tickets by urgency' },
  { id: 'refunds', kind: 'agent', name: 'Refunds', parent: 'noah', model: 'Sonnet 4.5', logo: Mark.claude(), mark: [1, 1, 1, 0, 1, 0, 1, 1, 1],
    tools: [tool('Stripe', Mark.stripe()), tool('Slack', Mark.slack())], task: 'Order #48213 – charged twice' },
  { id: 'mara', kind: 'person', name: 'Mara Lindqvist', role: 'Engineering lead', parent: 'lena', avatar: AVATAR.mara },
  { id: 'review', kind: 'agent', name: 'Code review', parent: 'mara', model: 'GPT-5', logo: Mark.openai(), mark: [0, 1, 0, 1, 1, 1, 1, 0, 1],
    tools: [tool('GitHub', Mark.github()), tool('Linear', Mark.linear()), tool('Vercel', Mark.vercel()), tool('Slack', Mark.slack())], task: 'Reviewing PR #482 – checkout rounding' },
  { id: 'tests', kind: 'agent', name: 'Test runner', parent: 'review', model: 'Gemini 2.5', logo: Mark.gemini(), mark: [1, 0, 1, 1, 1, 1, 0, 1, 0],
    tools: [tool('GitHub Actions', Mark.github()), tool('Vercel preview', Mark.vercel())], task: 'Running 214 tests on PR #482' },
  { id: 'docs', kind: 'agent', name: 'Docs writer', parent: 'review', model: 'Sonnet 4.5', logo: Mark.claude(), mark: [1, 1, 1, 0, 1, 0, 1, 1, 1],
    tools: [tool('Notion', Mark.notion()), tool('Figma', Mark.figma()), tool('GitHub', Mark.github())], task: 'Changelog for v2.4' },
];

/* The preview's story, measured from the live demo (ms into an 18.67s loop). */
const LOOP = 18670;
const REFUND_ASKS = 1650;
const DOCS_STARTS = 5030;
const TESTS_ASK = 7900;
const REFUND_DONE = 12090;
const TESTS_DONE = 15280;

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [nodes] = useState(base);
  const [t, setT] = useState(0);
  const [loop, setLoop] = useState(0);
  const [approved, setApproved] = useState<string[]>([]);
  const start = useRef(performance.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      const el = performance.now() - start.current;
      if (el >= LOOP) {
        start.current += LOOP * Math.floor(el / LOOP);
        setLoop((l) => l + 1);
        setApproved([]);
      }
      setT(performance.now() - start.current);
    }, 50);
    return () => clearInterval(id);
  }, []);

  const status = (id: string): OrgStatus | undefined => {
    if (id === 'docs') return t >= DOCS_STARTS && t < TESTS_DONE ? 'working' : 'idle';
    if (id === 'triage') return t >= TESTS_DONE ? 'idle' : 'working';
    return undefined;
  };
  const shown = nodes.map((n) => (status(n.id) ? { ...n, status: status(n.id) } : n));

  const escalations: OrgEscalation[] = [];
  if (t >= REFUND_ASKS && t < REFUND_DONE) escalations.push({ id: `refund-${loop}`, from: 'refunds', label: 'Refund €640 for order #48213?' });
  if (t >= TESTS_ASK && t < TESTS_DONE) escalations.push({ id: `flaky-${loop}`, from: 'tests', label: 'One flaky test – rerun or skip?' });
  const open = escalations.filter((e) => !approved.includes(e.id));

  const onApprove = useCallback((e: OrgEscalation) => setApproved((a) => [...a, e.id]), []);
  const onReply = useCallback((_e: OrgEscalation) => {}, []);

  return (
    <div className="flex min-h-[688px] w-[804px] max-w-full items-center">
      <AgentOrgChart title="Operations" nodes={shown} escalations={open} onApprove={onApprove} onReply={onReply} />
    </div>
  );
}
