import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import type { Theme } from '../../types';
import { AgentFindings, type Finding, type FindingAgent, type FindingSeverity } from './agent-findings';

/* Model marks from Simple Icons (CC0): Claude, OpenAI and Google Gemini. */
const CLAUDE = 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z';
const OPENAI = 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z';
const GEMINI = 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81';

const ClaudeLogo = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#D97757" d={CLAUDE} /></svg>;
const OpenAILogo = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={OPENAI} /></svg>;
function GeminiLogo() {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1C7DFF" /><stop offset="0.52" stopColor="#1C69FF" /><stop offset="1" stopColor="#B04DFF" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} d={GEMINI} />
    </svg>
  );
}

type Def = { id: string; name: string; total: number; logo: ReactNode; steps: [number, string][]; ticks: number[] };

/* One run of the story: every agent ticks at its own pace, the step line changes now and then and findings drop into the feed. */
const AGENTS: Def[] = [
  { id: 'auditor', name: 'Auditor', total: 24, logo: <ClaudeLogo />,
    steps: [[0, 'Tracing calls in Vault.withdraw'], [6100, 'Checking access control on mint'], [12400, 'Reading upgrade paths'], [18600, 'Comparing roles with the spec'], [25000, 'All checks done']],
    ticks: [1100, 2100, 3100, 4100, 5100, 6100, 7400, 8400, 9400, 10400, 11400, 12400, 13600, 14600, 15600, 16600, 17600, 18600, 19900, 20900, 21900, 22900, 23900, 25000] },
  { id: 'fuzzer', name: 'Fuzzer', total: 18, logo: <OpenAILogo />,
    steps: [[0, 'Fuzzing transfer with 10k inputs'], [5900, 'Replaying failed sequences'], [11900, 'Shrinking a failing case'], [17900, 'Fuzzing the oracle feed'], [23900, 'All checks done']],
    ticks: [1450, 2600, 3900, 5400, 6600, 7900, 9400, 10700, 11900, 13400, 14600, 15900, 17400, 18600, 19900, 21400, 22600, 23900] },
  { id: 'prover', name: 'Prover', total: 12, logo: <GeminiLogo />,
    steps: [[0, 'Proving totalSupply invariant'], [8600, 'Checking balance conservation'], [17400, 'Bounding loop iterations']],
    ticks: [2100, 4450, 6400, 8600, 10900, 12900, 15100, 17400, 19400, 21600, 23900] },
  { id: 'gas', name: 'Gas review', total: 10, logo: <ClaudeLogo />,
    steps: [[0, 'Profiling storage reads'], [5600, 'Packing struct slots'], [11400, 'Checking loop costs'], [16900, 'All checks done']],
    ticks: [1600, 3400, 5100, 6900, 8400, 10100, 11900, 13600, 15400, 16900] },
];

type Drop = { t: number; id: string; agent: string; severity: FindingSeverity; title: string; where: string };
const DROPS: Drop[] = [
  { t: 1900, id: 'reentrancy', agent: 'auditor', severity: 'critical', title: 'Reentrancy in withdraw()', where: 'Vault.sol:142' },
  { t: 4450, id: 'transfer', agent: 'fuzzer', severity: 'warning', title: 'Return value of transfer not checked', where: 'Token.sol:88' },
  { t: 6900, id: 'storage', agent: 'gas', severity: 'note', title: 'Loop reads storage on every pass', where: 'Pool.sol:61' },
  { t: 9400, id: 'mint', agent: 'auditor', severity: 'warning', title: 'Owner can mint without a cap', where: 'Token.sol:31' },
  { t: 11900, id: 'supply', agent: 'prover', severity: 'critical', title: 'totalSupply can differ from the sum of balances', where: 'Token.sol:204' },
  { t: 14900, id: 'oracle', agent: 'fuzzer', severity: 'warning', title: 'Price used without a staleness check', where: 'Oracle.sol:57' },
  { t: 18400, id: 'bound', agent: 'prover', severity: 'note', title: 'Loop bound depends on user input', where: 'Vault.sol:96' },
];
/* Already in the feed when the run starts. */
const EARLIER = { id: 'immutable', agent: 'gas', severity: 'note' as const, title: 'Constant could be immutable', where: 'Pool.sol:12', age: 40100 };
const LOOP = 25900;
/* Relative times refresh every half second, 0.4 s into each run. */
const CLOCK_STEP = 500;
const CLOCK_PHASE = 400;

export default function Demo({ theme }: { theme: Theme }) {
  const [run, setRun] = useState(() => ({ start: performance.now(), wall: Date.now(), n: 0 }));
  const [t, setT] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      const el = performance.now() - run.start;
      if (el >= LOOP) setRun((r) => ({ start: r.start + LOOP, wall: r.wall + LOOP, n: r.n + 1 }));
      else setT(el);
    }, 50);
    return () => clearInterval(id);
  }, [run]);
  const el = Math.min(t, LOOP);

  const agents: FindingAgent[] = useMemo(() => AGENTS.map((a) => ({
    id: a.id,
    name: a.name,
    total: a.total,
    logo: a.logo,
    done: a.ticks.filter((x) => x <= el).length,
    step: [...a.steps].reverse().find(([s]) => s <= el)?.[1],
  })), [el]);

  const findings: Finding[] = useMemo(() => [
    { id: `${EARLIER.id}`, agent: EARLIER.agent, severity: EARLIER.severity, title: EARLIER.title, where: EARLIER.where, at: run.wall - EARLIER.age },
    ...DROPS.filter((d) => d.t <= el).map((d) => ({ id: `${d.id}-${run.n}`, agent: d.agent, severity: d.severity, title: d.title, where: d.where, at: run.wall + d.t })),
  ], [el, run]);

  const now = run.wall + Math.max(0, Math.floor((el - CLOCK_PHASE) / CLOCK_STEP) * CLOCK_STEP + CLOCK_PHASE);

  return (
    <div data-theme={theme} className="grid h-[488px] w-full content-start justify-center pt-2">
      <div className="w-[640px] max-w-full">
        <AgentFindings agents={agents} findings={findings} now={now} rows={4} />
      </div>
    </div>
  );
}
