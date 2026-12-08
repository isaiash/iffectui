import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import './agent-workbench.css';

type Detail = { label: string; value: string };
export type WorkbenchTool = { id: string; name: string; logo?: ReactNode; scope?: string; last?: string; when?: string; details?: Detail[] };
export type WorkbenchFile = { id: string; name: string; logo?: ReactNode; meta?: string; details?: Detail[] };
export type WorkbenchStep = { id: string; text: string; at?: string; running?: boolean };
export type WorkbenchProps = {
  user: { name: string; message: string; photo?: string; avatar?: ReactNode };
  agent: { id: string; name: string; subtitle?: string; details?: Detail[] };
  tools?: WorkbenchTool[]; files?: WorkbenchFile[]; steps?: WorkbenchStep[];
  reading?: string; done?: boolean; title?: string; className?: string;
};
type Choice = { kind: 'agent' | 'file' | 'tool'; id: string };
const newest = <T,>(items: T[], count: number) => items.slice(-count).reverse();
const stepText = (step: WorkbenchStep, done: boolean) => step.text.trim() || (step.running && !done ? 'Working…' : 'Done');

function UserMark({ user }: Pick<WorkbenchProps, 'user'>) {
  const [failed, setFailed] = useState(false);
  return <span className="ifw-mark" aria-hidden="true">{user.avatar ?? (!failed && user.photo ? <img alt="" src={user.photo} onError={() => setFailed(true)} /> : (user.name.trim()[0] ?? '●'))}</span>;
}

export function AgentWorkbench({ user, agent, tools = [], files = [], steps = [], reading, done = false, title = 'Agent Workbench', className = '' }: WorkbenchProps) {
  const panelId = useId();
  const root = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [choice, setChoice] = useState<Choice>();
  const active = done ? undefined : steps.findLast(step => step.running);
  const visibleTools = tools.slice(0, tools.length > 4 ? 3 : 4);
  const visibleFiles = files.slice(0, 4);
  const selectedTool = choice?.kind === 'tool' ? visibleTools.find(tool => tool.id === choice.id) : undefined;
  const selectedFile = choice?.kind === 'file' ? visibleFiles.find(file => file.id === choice.id) : undefined;
  const selectedAgent = choice?.kind === 'agent' && choice.id === agent.id;
  const agentSeed = Array.from(agent.id).reduce((value, char) => (value * 31 + char.charCodeAt(0)) | 0, 17);
  const grid = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const toolHistory = (id: string) => steps.filter(step => step.at === id);
  const toolStatus = (id: string) => active?.at === id ? 'Calling' : toolHistory(id).length ? 'Used' : 'Ready';
  useEffect(() => {
    if (!choice) return;
    const outside = (event: PointerEvent) => {
      const node = event.target;
      if (!(node instanceof Element) || !root.current?.contains(node) || !node.closest('[data-ifw-trigger], .ifw-details')) setChoice(undefined);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setChoice(undefined);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [choice]);
  const expanded = (kind: Choice['kind'], id: string) => choice?.kind === kind && choice.id === id;
  function card(kind: Choice['kind'], id: string, label: string) {
    const open = expanded(kind, id);
    return { type: 'button' as const, 'data-ifw-trigger': true, 'aria-label': `${label} – details`, 'aria-expanded': open, 'aria-controls': open ? panelId : undefined, onClick(event: MouseEvent<HTMLButtonElement>) { trigger.current = event.currentTarget; setChoice(open ? undefined : { kind, id }); } };
  }
  function inspector(name: string, rows?: Detail[], extra?: ReactNode) {
    return <div id={panelId} role="group" aria-label="Workbench details" className="ifw-details">
      <strong>{name}</strong>{!!rows?.length && <dl>{rows.map(({ label, value }, i) => <div key={i}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}{extra}
    </div>;
  }
  const history = (items: WorkbenchStep[]) => <ul className="ifw-info-list">{newest(items, items.length).map(step => <li key={step.id}>{stepText(step, done)}</li>)}</ul>;
  return <section ref={root} aria-label={title} className={`ifw-workbench ${className}`}>
    <div className="ifw-top">
      <div className="ifw-user ifw-surface"><div className="ifw-titleline"><UserMark key={user.photo ?? ''} user={user} /><strong className="ifw-clip" title={user.name}>{user.name}</strong></div><p title={user.message}>{user.message}</p></div>
      <span className="ifw-horizontal" data-live={active?.at === 'user'} data-reverse="true" aria-hidden="true" />
      <div className="ifw-agent ifw-surface">
        <div className="ifw-agent-head"><button {...card('agent', agent.id, agent.name)} className="ifw-titleline ifw-agent-btn"><span className="ifw-mark ifw-pixels" data-working={!done} aria-hidden="true">{grid.map(i => <i key={i} data-lit={(agentSeed >>> i & 1) === 1} />)}</span><span className="ifw-text"><strong className="ifw-clip" title={agent.name}>{agent.name}</strong>{agent.subtitle && <small className="ifw-clip" title={agent.subtitle}>{agent.subtitle}</small>}</span></button><span className="ifw-badge" role="status" data-state={done ? 'done' : 'live'}>{done ? 'Done' : 'Working'}</span></div>
        <ul aria-label="Recent steps" aria-live="polite" className="ifw-steps">{newest(steps, 3).map(step => <li key={step.id} data-live={active === step}><span aria-hidden="true">{active === step ? '◌' : '✓'}</span><span className="ifw-clip" title={stepText(step, done)}>{stepText(step, done)}</span></li>)}</ul>
        {selectedAgent && inspector(agent.name, agent.details, <>{active && <p>Now: {stepText(active, done)}</p>}<small>Steps</small>{history(steps)}<small>Tools used</small><p>{tools.filter(tool => toolHistory(tool.id).length).map(tool => tool.name).join(', ') || 'None yet'}</p></>)}
      </div>
      {files.length > 0 && <><span className="ifw-horizontal" data-live={active?.at === 'files'} aria-hidden="true" /><div className="ifw-files ifw-surface"><div className="ifw-titleline"><span className="ifw-mark" aria-hidden="true">📁</span><div><strong>Uploaded files</strong><small>{files.length} {files.length === 1 ? 'file' : 'files'}</small></div></div><ul>{visibleFiles.map(file => <li key={file.id}><button {...card('file', file.id, file.name)} data-reading={!done && file.id === reading} className="ifw-file-btn"><span aria-hidden="true">{file.logo ?? '▤'}</span><span className="ifw-clip" title={file.name}>{file.name}</span><small>{file.meta}</small></button>{selectedFile === file && inspector(file.name, file.details, file.meta && <p>{file.meta}</p>)}</li>)}</ul>{files.length > 4 && <small>+{files.length - 4} more</small>}</div></>}
    </div>
    {visibleTools.length > 0 && <div className="ifw-tools" style={{ gridTemplateColumns: `repeat(${visibleTools.length + Number(tools.length > 4)}, minmax(0,1fr))` }}>
      {visibleTools.map((tool, i) => {
        const columns = visibleTools.length + Number(tools.length > 4);
        const x = 200 * (i + .5) / columns;
        const status = toolStatus(tool.id);
        const connector = `M100,0 V22 Q100,32 ${100 + Math.sign(x - 100) * 10},32 H${x - Math.sign(x - 100) * 10} Q${x},32 ${x},42 V64`;
        return <div key={tool.id} className="ifw-tool"><svg className="ifw-branch" viewBox="0 0 200 64" preserveAspectRatio="none" aria-hidden="true"><path d={connector} /><circle cx={x} cy="62" r="2" />{status === 'Calling' && <path className="ifw-light" pathLength="100" d={connector} />}</svg><button {...card('tool', tool.id, tool.name)} className="ifw-tool-btn ifw-surface"><span className="ifw-titleline"><span className="ifw-mark" aria-hidden="true">{tool.logo ?? tool.name[0]}</span><span className="ifw-text"><strong className="ifw-clip" title={tool.name}>{tool.name}</strong>{tool.scope && <small className="ifw-clip" title={tool.scope}>{tool.scope}</small>}</span><span className="ifw-badge" data-state={status === 'Calling' ? 'live' : status === 'Used' ? 'done' : undefined}>{status}</span></span>{(active?.at === tool.id || tool.last || tool.when) && <span className="ifw-last"><span className="ifw-clip" title={active?.at === tool.id ? stepText(active, done) : tool.last}>{active?.at === tool.id ? stepText(active, done) : tool.last}</span>{active?.at !== tool.id && <small>{tool.when}</small>}</span>}</button>
          {selectedTool === tool && inspector(tool.name, tool.details, <><small>This request</small>{toolHistory(tool.id).length ? history(toolHistory(tool.id)) : <p>Not called yet</p>}</>)}
        </div>;
      })}
      {tools.length > 4 && <div className="ifw-more ifw-surface">+{tools.length - 3} more tools</div>}
    </div>}
  </section>;
}
