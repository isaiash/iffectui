import { useCallback, useEffect, useRef, useState } from 'react';
import type { Theme } from '../../types';
import { AgentTrail, type TrailStep } from './agent-trail';

/* Brand marks: Simple Icons (CC0) paths – Claude, Linear, GitHub, Notion and the Vercel triangle. */
const PATHS = {
  claude: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  linear: 'M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z',
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  notion: 'M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z',
  vercel: 'm12 1.608 12 20.784H0Z',
};
const mark = (d: string, fill?: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" style={fill ? { fill } : undefined}><path d={d} /></svg>
);
const TOOLS = {
  linear: { name: 'Linear', logo: mark(PATHS.linear, '#5E6AD2') },
  vercel: { name: 'Vercel', logo: mark(PATHS.vercel) },
  github: { name: 'GitHub', logo: mark(PATHS.github) },
  notion: { name: 'Notion', logo: mark(PATHS.notion) },
};
const AGENT = { name: 'Claude Code', logo: mark(PATHS.claude, '#D97757') };
const ASK = 'Open PR #482 “Fix crash on empty cart” against main – 3 files, 214 tests passing';

/* When the story moves on (ms after a loop starts), measured on the original preview. */
const PHASES = [0, 5200, 12700, 15230, 20280, 25250];
const LOOP = 39250; // nobody answered – start over
const OPENED_FOR = 2600; // after Approve the PR step runs this long…
const RESTART_AFTER = 4300; // …and the next loop starts this long after the run ends (or after Decline)

type Answer = { kind: 'approved' | 'declined'; at: number } | null;

function stepsFor(phase: number, t0: number, t3: number, answer: Answer, now: number): TrailStep[] {
  const patchSubs: TrailStep['substeps'] = [
    { id: 'found', title: 'Found the empty-cart case', detail: 'cart.ts:142' },
    { id: 'guard', title: 'Added a guard and 2 tests', detail: '+18 −3', state: phase === 0 ? 'running' : 'done' },
  ];
  if (phase >= 1) patchSubs.push({ id: 'suite', title: 'Running the test suite', detail: '182/214', state: phase === 1 ? 'running' : 'done' });
  if (phase >= 2) patchSubs.push({ id: 'pass', title: 'All tests pass', detail: '214/214', state: phase === 2 ? 'running' : 'done' });

  const noteSubs: TrailStep['substeps'] = [
    { id: 'entry', title: 'Added a 2.4.1 entry', detail: 'CHANGELOG.md', state: phase === 3 ? 'running' : 'done' },
  ];
  if (phase >= 4) noteSubs.push({ id: 'issue', title: 'Linked issue #318', state: phase === 4 ? 'running' : 'done' });

  let pr: TrailStep = { id: 'pr', title: 'Open a pull request', state: 'pending', gate: true, tool: TOOLS.github, ask: ASK };
  if (phase >= 5) pr = { ...pr, state: 'waiting' };
  if (answer?.kind === 'declined') pr = { ...pr, state: 'declined' };
  if (answer?.kind === 'approved') {
    pr = now - answer.at < OPENED_FOR
      ? { ...pr, state: 'running', status: 'Opening', startedAt: answer.at }
      : { ...pr, state: 'done', duration: 6000 };
  }

  return [
    { id: 'read', title: 'Read the bug report', state: 'done', duration: 8000, tool: TOOLS.linear },
    { id: 'repro', title: 'Reproduce the crash', state: 'done', duration: 34000, tool: TOOLS.vercel },
    phase < 3
      ? { id: 'patch', title: 'Patch the checkout form', state: 'running', status: phase === 1 ? 'Testing' : 'Editing', startedAt: t0 - 21400, tool: TOOLS.github, substeps: patchSubs }
      : { id: 'patch', title: 'Patch the checkout form', state: 'done', duration: 52000, tool: TOOLS.github, substeps: patchSubs },
    phase < 3
      ? { id: 'note', title: 'Write the release note', state: 'pending', tool: TOOLS.notion }
      : phase < 5
        ? { id: 'note', title: 'Write the release note', state: 'running', status: 'Writing', startedAt: t3, tool: TOOLS.notion, substeps: noteSubs }
        : { id: 'note', title: 'Write the release note', state: 'done', duration: 11000, tool: TOOLS.notion, substeps: noteSubs },
    pr,
  ];
}

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [loop, setLoop] = useState(0);
  const [phase, setPhase] = useState(0);
  const [answer, setAnswer] = useState<Answer>(null);
  const [, setTick] = useState(0);
  const t0 = useRef(Date.now());
  const t3 = useRef(Date.now());
  const restart = useRef<number | undefined>(undefined);

  const startOver = useCallback(() => {
    t0.current = Date.now();
    setPhase(0);
    setAnswer(null);
    setLoop((n) => n + 1);
  }, []);

  useEffect(() => {
    t0.current = Date.now();
    const timers = PHASES.slice(1).map((ms, i) => window.setTimeout(() => {
      if (i + 1 === 3) t3.current = Date.now();
      setPhase(i + 1);
    }, ms));
    restart.current = window.setTimeout(startOver, LOOP);
    return () => { timers.forEach(clearTimeout); clearTimeout(restart.current); };
  }, [loop, startOver]);

  const answerWith = (kind: 'approved' | 'declined') => {
    const at = Date.now();
    setAnswer({ kind, at });
    clearTimeout(restart.current);
    if (kind === 'approved') {
      window.setTimeout(() => setTick((n) => n + 1), OPENED_FOR);
      restart.current = window.setTimeout(startOver, OPENED_FOR + RESTART_AFTER);
    } else {
      restart.current = window.setTimeout(startOver, RESTART_AFTER);
    }
  };

  return (
    <div className="grid h-[408px] w-full content-start justify-items-center px-6 pt-[69px]">
      <AgentTrail
        key={loop}
        className="w-[360px]"
        title="Fix the checkout crash"
        agent={AGENT}
        steps={stepsFor(phase, t0.current, t3.current, answer, Date.now())}
        onApprove={() => answerWith('approved')}
        onDecline={() => answerWith('declined')}
      />
    </div>
  );
}
