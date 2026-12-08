import { useEffect, useMemo, useState } from 'react';
import type { Theme } from '../../types';
import { AgentStateMachine, type MachineState, type MachineTransition } from './agent-state-machine';

/* Brand marks: Claude, GitHub, Linear and Notion paths from Simple Icons (CC0); Slack is its official four-colour mark. */
const CLAUDE_D = 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z';
const Claude = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#D97757" d={CLAUDE_D} /></svg>;
const GitHub = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg>
);
const Linear = () => (
  <svg viewBox="0 0 24 24" fill="#5E6AD2" aria-hidden="true"><path d="M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z" /></svg>
);
const Notion = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" /></svg>
);
const Slack = () => (
  <svg viewBox="0 0 127 127" aria-hidden="true">
    <path fill="#E01E5A" d="M27.2 80c0 7.3-5.9 13.2-13.2 13.2C6.7 93.2.8 87.3.8 80c0-7.3 5.9-13.2 13.2-13.2h13.2V80zm6.6 0c0-7.3 5.9-13.2 13.2-13.2 7.3 0 13.2 5.9 13.2 13.2v33c0 7.3-5.9 13.2-13.2 13.2-7.3 0-13.2-5.9-13.2-13.2V80z" />
    <path fill="#36C5F0" d="M47 27c-7.3 0-13.2-5.9-13.2-13.2C33.8 6.5 39.7.6 47 .6c7.3 0 13.2 5.9 13.2 13.2V27H47zm0 6.7c7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2H13.9C6.6 60.1.7 54.2.7 46.9c0-7.3 5.9-13.2 13.2-13.2H47z" />
    <path fill="#2EB67D" d="M99.9 46.9c0-7.3 5.9-13.2 13.2-13.2 7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2H99.9V46.9zm-6.6 0c0 7.3-5.9 13.2-13.2 13.2-7.3 0-13.2-5.9-13.2-13.2V13.8C66.9 6.5 72.8.6 80.1.6c7.3 0 13.2 5.9 13.2 13.2v33.1z" />
    <path fill="#ECB22E" d="M80.1 99.8c7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2-7.3 0-13.2-5.9-13.2-13.2V99.8h13.2zm0-6.6c-7.3 0-13.2-5.9-13.2-13.2 0-7.3 5.9-13.2 13.2-13.2h33.1c7.3 0 13.2 5.9 13.2 13.2 0 7.3-5.9 13.2-13.2 13.2H80.1z" />
  </svg>
);

const STATES: MachineState[] = [
  { id: 'plan', label: 'Planning', color: '#8b5cf6', col: 0, row: 0, description: 'Works out the next step from the task and what it has found so far.', tools: [{ name: 'Linear', logo: <Linear />, note: 'the task' }, { name: 'Notion', logo: <Notion />, note: 'the runbook' }] },
  { id: 'memory', label: 'Recalling memory', color: '#6366f1', col: 0, row: 1, description: 'Looks up what it learned the last time it touched billing.', tools: [{ name: 'Notion', logo: <Notion />, note: 'notes from past runs' }] },
  { id: 'tool', label: 'Calling tool', color: '#0ea5e9', col: 1, row: 0, description: 'Runs search_code, read_file or the test suite – retries once on a timeout.', tools: [{ name: 'GitHub', logo: <GitHub />, note: 'search_code, read_file' }, { name: 'Linear', logo: <Linear />, note: 'related issues' }, { name: 'Slack', logo: <Slack />, note: '#billing' }] },
  { id: 'wait', label: 'Waiting for you', kind: 'waiting', color: '#e8a200', col: 1, row: 1, description: 'Needs your OK before it changes billing code.', tools: [{ name: 'Slack', logo: <Slack />, note: 'asks you in a DM' }] },
  { id: 'delegate', label: 'Delegating', color: '#f97316', col: 1, row: 2, description: 'Hands the search through old invoices to Scout and waits for its findings.', tools: [{ name: 'Scout', logo: <Claude />, note: 'a sub-agent on Claude Sonnet' }, { name: 'GitHub', logo: <GitHub />, note: 'the repo it may read' }] },
  { id: 'read', label: 'Reading results', color: '#14b8a6', col: 2, row: 0, description: 'Decides whether what came back is enough to go on.', tools: [{ name: 'GitHub', logo: <GitHub />, note: 'the matches' }, { name: 'Notion', logo: <Notion />, note: 'billing rules' }] },
  { id: 'test', label: 'Running tests', color: '#84cc16', col: 2, row: 1, description: 'Runs the billing tests against the change.', tools: [{ name: 'GitHub Actions', logo: <GitHub />, note: 'the test suite' }] },
  { id: 'fix', label: 'Fixing error', kind: 'error', color: '#e5484d', col: 2, row: 2, description: 'A test failed – reads the error and patches the change.', tools: [{ name: 'GitHub', logo: <GitHub />, note: 'the failing test' }, { name: 'Linear', logo: <Linear />, note: 'files a note' }] },
  { id: 'write', label: 'Writing answer', color: '#ec4899', col: 3, row: 0, description: 'Drafts the fix and the summary for the pull request.', tools: [{ name: 'GitHub', logo: <GitHub />, note: 'opens the pull request' }, { name: 'Slack', logo: <Slack />, note: 'posts the summary' }] },
  { id: 'done', label: 'Done', kind: 'final', color: '#1fa855', col: 3, row: 1 },
];

const TRANSITIONS: MachineTransition[] = [
  { id: 'recall', from: 'plan', to: 'memory', label: 'recall' },
  { id: 'notes', from: 'memory', to: 'plan', label: 'found notes' },
  { id: 'data', from: 'plan', to: 'tool', label: 'needs data' },
  { id: 'retry', from: 'tool', to: 'tool', label: 'timeout, retry', detail: 'The test runner timed out after 30s – tried once more.' },
  { id: 'result', from: 'tool', to: 'read', label: 'tool result' },
  { id: 'more', from: 'read', to: 'plan', label: 'not enough', detail: 'The first search found the caller, not the rounding itself.' },
  { id: 'ask', from: 'plan', to: 'wait', label: 'needs approval' },
  { id: 'ok', from: 'wait', to: 'tool', label: 'approved' },
  { id: 'big', from: 'plan', to: 'delegate', label: 'too big alone' },
  { id: 'scout', from: 'delegate', to: 'read', label: 'Scout reported' },
  { id: 'changed', from: 'read', to: 'test', label: 'code changed' },
  { id: 'failing', from: 'test', to: 'fix', label: 'failing', detail: 'test_invoice_totals: expected 104.99, got 105.00' },
  { id: 'patched', from: 'fix', to: 'test', label: 'patched' },
  { id: 'green', from: 'test', to: 'write', label: 'all green' },
  { id: 'answer', from: 'read', to: 'write', label: 'has the answer' },
  { id: 'sent', from: 'write', to: 'done', label: 'sent' },
];

/** The run the preview replays: when (ms after the loop starts) the agent moves, along which transition, and what the state shows then. */
const STEPS: { at: number; via?: string; to: string; time: number; visits: number }[] = [
  { at: 0, to: 'plan', time: 2000, visits: 1 },
  { at: 2000, via: 'recall', to: 'memory', time: 3000, visits: 1 },
  { at: 3600, via: 'notes', to: 'plan', time: 3000, visits: 2 },
  { at: 5000, via: 'data', to: 'tool', time: 4000, visits: 1 },
  { at: 6700, via: 'result', to: 'read', time: 2000, visits: 1 },
  { at: 8300, via: 'more', to: 'plan', time: 5000, visits: 3 },
  { at: 9700, via: 'big', to: 'delegate', time: 38000, visits: 1 },
  { at: 11700, via: 'scout', to: 'read', time: 5000, visits: 2 },
  { at: 13300, via: 'more', to: 'plan', time: 6000, visits: 4 },
  { at: 14700, via: 'ask', to: 'wait', time: 41000, visits: 1 },
  { at: 18100, via: 'ok', to: 'tool', time: 8000, visits: 2 },
  { at: 19500, via: 'retry', to: 'tool', time: 12000, visits: 3 },
  { at: 21100, via: 'result', to: 'read', time: 7000, visits: 3 },
  { at: 22700, via: 'changed', to: 'test', time: 13000, visits: 1 },
  { at: 24500, via: 'failing', to: 'fix', time: 9000, visits: 1 },
  { at: 26300, via: 'patched', to: 'test', time: 26000, visits: 2 },
  { at: 27900, via: 'green', to: 'write', time: 12000, visits: 1 },
  { at: 30100, via: 'sent', to: 'done', time: 0, visits: 1 },
];
const APPROVED = STEPS.findIndex((s) => s.via === 'ok');
const FADE_OUT = 3800; // after Done the run fades out…
const RESTART = 4200; // …and starts over
const FADE_MS = 400;

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const timers: number[] = [];
    if (step < STEPS.length - 1) {
      timers.push(window.setTimeout(() => setStep(step + 1), STEPS[step + 1].at - STEPS[step].at));
    } else {
      timers.push(window.setTimeout(() => setHidden(true), FADE_OUT));
      timers.push(window.setTimeout(() => { setStep(0); setRun((n) => n + 1); setHidden(false); }, RESTART));
    }
    return () => timers.forEach(clearTimeout);
  }, [step, run]);

  const { states, transitions } = useMemo(() => {
    const seen = new Map<string, { time: number; visits: number }>();
    const counts = new Map<string, number>();
    STEPS.slice(0, step + 1).forEach((s) => {
      seen.set(s.to, { time: s.time, visits: s.visits });
      if (s.via) counts.set(s.via, (counts.get(s.via) ?? 0) + 1);
    });
    return {
      states: STATES.map((s) => ({ ...s, ...seen.get(s.id) })),
      transitions: TRANSITIONS.map((t) => ({ ...t, count: counts.get(t.id) ?? 0 })),
    };
  }, [step]);

  return (
    <div
      className="grid min-h-[588px] w-full animate-in content-center duration-300 fade-in-0"
      style={{ opacity: hidden ? 0 : 1, transition: `opacity ${FADE_MS}ms ease` }}
    >
      <AgentStateMachine
        agent={{ id: 'atlas', name: 'Atlas', model: 'Claude Opus 5.5', logo: <Claude /> }}
        states={states}
        transitions={transitions}
        current={STEPS[step].to}
        onApprove={() => setStep(APPROVED)}
        onReject={() => { setStep(0); setRun((n) => n + 1); }}
      />
    </div>
  );
}
