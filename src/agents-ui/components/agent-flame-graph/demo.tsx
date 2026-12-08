import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Theme } from '../../types';
import { AgentFlameGraph, type FlameMetric, type FlameNode } from './agent-flame-graph';

/* Brand marks: Simple Icons (CC0). Gemini drawn with its gradient; the shell mark is a small terminal drawn for this demo. */
const SLACK: [string, string][] = [
  ['#E01E5A', 'M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z'],
  ['#36C5F0', 'M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z'],
  ['#2EB67D', 'M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z'],
  ['#ECB22E', 'M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z'],
];
const PATHS = {
  claude: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  openai: 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z',
  gemini: 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81',
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  notion: 'M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z',
  linear: 'M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z',
};

type Brand = 'claude' | 'openai' | 'gemini' | 'github' | 'notion' | 'linear' | 'slack' | 'shell';
function Gemini() {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs><linearGradient id={`${id}g`} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#1C7DFF" /><stop offset="0.52" stopColor="#1C69FF" /><stop offset="1" stopColor="#B04DFF" /></linearGradient></defs>
      <path d={PATHS.gemini} fill={`url(#${id}g)`} />
    </svg>
  );
}
const logo = (b: Brand): ReactNode => {
  switch (b) {
    case 'claude': return <svg viewBox="0 0 24 24" aria-hidden="true" fill="#D97757"><path d={PATHS.claude} /></svg>;
    case 'linear': return <svg viewBox="0 0 24 24" aria-hidden="true" fill="#5E6AD2"><path d={PATHS.linear} /></svg>;
    case 'gemini': return <Gemini />;
    case 'slack': return <svg viewBox="0 0 24 24" aria-hidden="true">{SLACK.map(([c, d]) => <path key={c} d={d} fill={c} />)}</svg>;
    case 'shell': return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1.5" y="2.5" width="21" height="19" rx="4.5" style={{ fill: 'var(--afg-ink)' }} /><path d="m7 9 3 3-3 3m5.5 0H17" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: 'var(--afg-card)' }} /></svg>;
    default: return <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={PATHS[b]} /></svg>;
  }
};

/* ------------------------------------------------------------------ the run (times in ms from its start) */

type Def = FlameNode & { children?: Def[] };
const modelBrand = (m: string): Brand => (m.startsWith('claude') ? 'claude' : m.startsWith('gpt') ? 'openai' : 'gemini');
const SERVICE: Record<string, [string, Brand]> = { github: ['GitHub', 'github'], linear: ['Linear', 'linear'], notion: ['Notion', 'notion'], slack: ['Slack', 'slack'], shell: ['Shell', 'shell'] };

let seq = 0;
const A = (name: string, start: number, end: number, model: string, mark: string, children: Def[]): Def =>
  ({ id: `a${seq++}`, name, kind: 'agent', start, end, model, mark, children });
const L = (model: string, start: number, end: number, tokens: number, cost: number, detail: string, children: Def[] = []): Def =>
  ({ id: `l${seq++}`, name: model, kind: 'llm', start, end, tokens, cost, detail, icon: logo(modelBrand(model)), children });
const T = (name: string, start: number, end: number, detail: string, extra: Partial<Def> = {}): Def => {
  const [tool, brand] = SERVICE[name.split('.')[0]];
  return { id: `t${seq++}`, name, kind: 'tool', start, end, tool, detail, icon: logo(brand), ...extra };
};

const RUN: Def = A('Orchestrator', 0, 134000, 'claude-opus-4.5', '000111101', [
  L('claude-opus-4.5', 300, 4200, 6200, 0.61, 'Split “Ship v2.4” into a plan for four agents', [
    T('linear.list_issues', 1400, 2600, 'milestone: v2.4 · 23 issues'),
  ]),
  A('Planner', 4500, 21000, 'claude-sonnet-4.5', '000111111', [
    L('claude-sonnet-4.5', 4800, 11200, 14800, 0.21, 'Read the v2.4 milestone and draft the release plan', [
      T('notion.fetch_page', 7000, 8600, 'Release checklist'),
      T('linear.list_issues', 8900, 10300, 'label: breaking'),
    ]),
    L('claude-sonnet-4.5', 11600, 20600, 11600, 0.17, 'Order the work and hand it out', [
      T('linear.update_issue', 17600, 19200, '23 issues → v2.4 board'),
    ]),
  ]),
  A('Researcher', 21500, 52000, 'gpt-5', '111111101', [
    T('github.search_code', 22000, 25500, 'useStream( · 41 results'),
    L('gpt-5', 25800, 33000, 18400, 0.292, 'Which call sites break with the new stream API?', [
      T('github.get_file', 29500, 30600, 'src/stream.ts'),
      T('github.get_file', 30900, 32200, 'src/client.ts'),
    ]),
    A('Docs Scout', 33300, 45000, 'gemini-2.5-pro', '010111111', [
      T('notion.search', 33600, 35400, '“streaming” in Engineering docs'),
      L('gemini-2.5-pro', 35700, 41800, 40100, 0.579, 'Summarise 14 docs pages for breaking changes', [
        T('notion.fetch_page', 37200, 38600, 'Streaming guide'),
        T('notion.fetch_page', 38900, 40300, 'Migrating to v2'),
      ]),
      A('Link Checker', 42000, 44800, 'gpt-5-mini', '101010111', [
        L('gpt-5-mini', 42200, 44600, 1800, 0.005, 'Check every link in the changed docs', [
          T('github.get_file', 43000, 44200, 'docs/links.json'),
        ]),
      ]),
    ]),
    T('github.get_file', 45300, 47200, 'packages/sdk/CHANGELOG.md'),
    L('gpt-5-mini', 47500, 51600, 6100, 0.02, 'Write the findings for the Coder'),
  ]),
  A('Coder', 52500, 123500, 'claude-sonnet-4.5', '101101010', [
    L('claude-sonnet-4.5', 53000, 64000, 30900, 0.584, 'Write the patch for 9 files', [
      T('github.get_file', 55000, 56400, 'src/stream.ts'),
      T('github.search_code', 57000, 59000, 'onChunk( · 12 results'),
      T('github.update_file', 61000, 63000, '9 files'),
    ]),
    T('github.create_branch', 64200, 65400, 'release/v2.4'),
    T('shell.run', 65600, 72000, 'pnpm install'),
    A('Test Runner', 72500, 112000, 'claude-haiku-4.5', '101111010', [
      T('shell.run', 73000, 80000, 'pnpm test', { status: 'failed', error: '3 tests failed in stream.test.ts – timeout after 5000ms' }),
      A('Fixer', 80300, 106000, 'claude-sonnet-4.5', '010101111', [
        A('Repro', 80500, 95000, 'claude-haiku-4.5', '000111111', [
          L('claude-haiku-4.5', 80700, 84500, 2600, 0.01, 'Make the timeout happen on purpose', [
            T('shell.run', 81400, 84200, 'pnpm test stream --repeat 20'),
          ]),
          A('Bisect', 84800, 94800, 'claude-haiku-4.5', '101101111', [
            L('claude-haiku-4.5', 85000, 88000, 2100, 0.01, 'Find the commit that broke it', [
              T('shell.run', 85900, 87700, 'git bisect start v2.3 HEAD'),
            ]),
            A('Shard 1', 88300, 91400, 'claude-haiku-4.5', '010111101', [
              L('claude-haiku-4.5', 88400, 91200, 1400, 0.005, 'Run the first half of the commits', [
                T('shell.run', 89000, 91000, 'git bisect run pnpm test'),
              ]),
            ]),
            A('Shard 2', 91600, 94600, 'claude-haiku-4.5', '000101111', [
              L('claude-haiku-4.5', 91700, 94400, 1400, 0.005, 'Run the second half of the commits', [
                T('shell.run', 92300, 94200, 'git bisect run pnpm test'),
              ]),
            ]),
          ]),
        ]),
        L('claude-sonnet-4.5', 95300, 102000, 8200, 0.11, 'Patch the stream timeout', [
          T('github.get_file', 96400, 97600, 'src/stream.ts'),
          T('github.update_file', 100000, 101600, 'src/stream.ts'),
        ]),
        T('shell.run', 102300, 105800, 'pnpm test stream'),
      ]),
      T('shell.run', 106300, 111800, 'pnpm test'),
    ]),
    A('Linter', 112200, 117600, 'claude-haiku-4.5', '111111111', [
      T('shell.run', 112400, 115000, 'pnpm lint --fix'),
      L('claude-haiku-4.5', 115200, 117400, 4100, 0.01, 'Explain the two rules it couldn’t fix'),
    ]),
    L('claude-sonnet-4.5', 117800, 121800, 19700, 0.474, 'Review the diff and write the PR body', [
      T('github.get_file', 118400, 119600, 'the full diff'),
    ]),
    T('github.create_pr', 122000, 123300, '#1482 Ship v2.4'),
  ]),
  A('Writer', 124000, 134000, 'gemini-2.5-flash', '111000111', [
    L('gemini-2.5-flash', 124300, 128000, 9800, 0.021, 'Write the changelog', [
      T('notion.fetch_page', 125200, 126400, 'Changelog template'),
    ]),
    A('Release Notes', 128200, 131400, 'gemini-2.5-flash', '010111111', [
      L('gemini-2.5-flash', 128400, 131200, 3200, 0.005, 'Turn the changelog into release notes', [
        T('notion.update_page', 129800, 131000, 'Release notes · v2.4'),
      ]),
    ]),
    T('slack.post_message', 131600, 133600, '#releases · “v2.4 is out”'),
  ]),
]);

/** The run as it looks at `now`: calls that have not started are left out, running ones spend as they go and report
 *  how far they reach once per run-second (like a trace that streams spans), so the drawn edge trails the clock a little. */
function snapshot(d: Def, now: number, retried: Map<string, number>, drawn = Math.floor(now / 1000) * 1000): FlameNode {
  const retryAt = retried.get(d.id);
  if (retryAt !== undefined) {
    /* a retried call runs again from its own start and this time passes */
    const ran = Math.min(d.end! - d.start, (now - retryAt) * RETRY_PACE);
    const again = ran < d.end! - d.start;
    return { ...d, end: d.start + Math.max(0, ran), status: again ? 'running' : 'done', error: undefined, children: undefined };
  }
  const end = d.end ?? now;
  const running = end > now;
  const p = running ? Math.max(0, Math.min(1, (now - d.start) / Math.max(1, end - d.start))) : 1;
  const failed = d.status === 'failed' && !running;
  return {
    ...d,
    end: running ? Math.max(d.start, Math.min(drawn, now)) : end,
    status: running ? 'running' : failed ? 'failed' : 'done',
    error: failed ? d.error : undefined,
    tokens: d.tokens !== undefined ? d.tokens * p : undefined,
    cost: d.cost !== undefined ? d.cost * p : undefined,
    children: d.children?.filter((c) => c.start <= now).map((c) => snapshot(c, now, retried, drawn)),
  };
}

/* The preview replays the last 42 seconds of the run at ~1.27× speed, rests 6 s when it is done, then starts over. */
const FROM = 92300, RATE = 1.27, HOLD = 6100, STEP = 140, RETRY_PACE = 1.3;

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [now, setNow] = useState(FROM);
  const [loop, setLoop] = useState(0);
  const [metric, setMetric] = useState<FlameMetric>('time');
  const [zoom, setZoom] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [retried, setRetried] = useState<Map<string, number>>(() => new Map());
  const t0 = useRef(performance.now());

  useEffect(() => {
    const id = setInterval(() => {
      const t = performance.now() - t0.current;
      const sim = FROM + t * RATE;
      const doneAt = (RUN.end! - FROM) / RATE;
      if (t >= doneAt + HOLD) { t0.current = performance.now(); setNow(FROM); setLoop((n) => n + 1); setRetried(new Map()); return; }
      setNow(Math.min(RUN.end!, sim));
    }, STEP);
    return () => clearInterval(id);
  }, []);

  const root = useMemo(() => snapshot(RUN, now, retried), [now, retried]);

  return (
    <div className="grid min-h-[408px] w-full place-items-center px-6">
      <AgentFlameGraph
        key={loop}
        root={root}
        now={now}
        title="Ship v2.4"
        metric={metric}
        onMetricChange={setMetric}
        zoomId={zoom}
        onZoomChange={setZoom}
        query={query}
        onQueryChange={setQuery}
        onRetry={(b) => setRetried((m) => new Map(m).set(b.id, now))}
      />
    </div>
  );
}
