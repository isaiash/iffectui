import { AgentStepInspector } from './agent-step-inspector';

export default function StepInspectorDemo() {
  const params = new URLSearchParams(location.search);
  const mode = params.get('state');
  return <div data-theme={params.get('theme') === 'dark' ? 'dark' : undefined}><AgentStepInspector loading={mode === 'loading'} empty={mode === 'empty'} /></div>;
}
