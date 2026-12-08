import { useRef, useState } from 'react';
import './agent-run-detail.css';

export type TraceStep = {
  id: string; label: string; kind: 'llm' | 'tool' | 'agent'; start: number;
  duration?: number; depth?: number; app?: string; agent?: string; failed?: boolean;
  error?: string; tokens?: { in: number; out: number }; cost?: number; input?: string; output?: string;
};
export type TraceRun = {
  id: string; title: string; agent: { id: string; name: string; color: string };
  model: string; startedAt: string; total?: number; steps: TraceStep[];
};
export type AgentRunDetailProps = {
  run: TraceRun; elapsed?: number; defaultOpen?: string | null; onStop?: () => void;
  onRerun?: () => void; loading?: boolean; empty?: boolean;
  onNavigate?: (label: string) => void; className?: string;
};
const kinds = { llm: 'Thinking', tool: 'Tool call', agent: 'Sub-agent' };
const menu = ['Thread', 'Inbox', 'Agents', 'Tasks', 'Memory', 'Skills', 'Schedules', 'Activity', 'Usage', 'Permissions', 'Settings'];
const seconds = (n: number) => `${n.toFixed(1)}s`;
const number = (n: number) => n.toLocaleString('en-US');
const money = (n: number) => `€${n.toFixed(2)}`;

function Payload({ label, value }: { label: string; value?: string }) {
  const [result, setResult] = useState('');
  return <section className="ard-payload">
    <header><h3>{label}</h3>{value && <button type="button" aria-label={`Copy ${label.toLowerCase()}`} onClick={async () => {
      try { await navigator.clipboard.writeText(value); setResult('Copied'); }
      catch { setResult('Copy unavailable'); }
    }}>{result || '⧉ Copy'}</button>}</header>
    <pre dir="auto">{value || 'Empty'}</pre><span className="ard-sr" role="status">{result}</span>
  </section>;
}

export function AgentRunDetail({ run, elapsed, defaultOpen = 'write', onStop, onRerun, loading, empty, onNavigate, className }: AgentRunDetailProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [folded, setFolded] = useState(false);
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  const live = elapsed !== undefined && !empty && !loading;
  const steps = empty || loading ? [] : run.steps.filter(step => !live || step.start <= elapsed);
  const selected = steps.find(step => step.id === open);
  const end = Math.max(0, run.total ?? 0, ...run.steps.map(step => step.start + (step.duration ?? 0)));
  const time = live ? elapsed : empty || loading ? 0 : end;
  const extent = Math.max(1, end, time);
  const magnitude = 10 ** Math.floor(Math.log10(extent / 7));
  const tick = ([1, 2, 5, 10].find(n => n * magnitude >= extent / 7) ?? 10) * magnitude;
  const scale = Math.ceil(extent / tick) * tick;
  const ticks = Array.from({ length: Math.round(scale / tick) + 1 }, (_, index) => index * tick);
  const percent = (n: number) => `${n / scale * 100}%`;
  const finished = steps.filter(step => step.duration != null && (!live || step.start + step.duration <= elapsed));
  const cost = finished.reduce((total, step) => total + (step.cost ?? 0), 0);
  const tokens = finished.reduce((total, step) => total + (step.tokens?.in ?? 0) + (step.tokens?.out ?? 0), 0);
  const close = () => { setOpen(null); rows.current[steps.findIndex(step => step.id === open)]?.focus(); };

  return <div className={`ard-shell${folded ? ' ard-folded' : ''}${className ? ` ${className}` : ''}`}>
    <aside className="ard-nav" aria-label="Workspace">
      <header><strong><span className="ard-icon">F</span><span className="ard-nav-label"> Fieldwork</span></strong><button type="button" aria-label={folded ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!folded} onClick={() => setFolded(!folded)}>◫</button></header>
      <nav>{menu.map((label, index) => <button type="button" key={label} aria-label={label} aria-current={label === 'Agents' ? 'page' : undefined} onClick={() => onNavigate?.(label)}><span aria-hidden="true">{['▤', '▣', '♧', '☷', '◈', '✦', '◷', '⌁', '◫', '◇', '⚙'][index]}</span><span className="ard-nav-label"> {label}</span></button>)}</nav>
      <footer><span className="ard-icon">AM</span><span className="ard-nav-label"> Alex Morgan</span></footer>
    </aside>
    <main className="ard-main" aria-busy={loading || undefined}>
      <header className="ard-heading"><span className={`ard-mark${live ? ' ard-live' : ''}`} style={{ color: run.agent.color }} aria-hidden="true">⠿</span><div><h1>{run.title}</h1><p>{run.agent.name} · {run.model} · started {run.startedAt}</p></div><div className="ard-controls">
        {!loading && !empty && <><span className="ard-badge" data-live={live}>{live ? 'Running' : 'Done'}</span><button type="button" onClick={live ? onStop : onRerun}>{live ? 'Stop' : 'Rerun'}</button></>}
      </div></header>
      <dl className="ard-metrics">{[['Time', `${Number(time.toFixed(1))}s`], ['Cost', money(cost)], ['Tokens', tokens >= 1000 ? `${(tokens / 1000).toFixed(1)}K` : number(tokens)], ['Steps', steps.length]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{loading ? '—' : value}</dd></div>)}</dl>
      <div className="ard-legend" aria-label="Trace legend">{Object.entries(kinds).concat([['failed', 'Failed']]).map(([kind, label]) => <span key={kind}><i className="ard-bar" data-kind={kind} /> {label}</span>)}</div>
      <section className="ard-trace" aria-label="Run trace">
        <div className="ard-axis" aria-hidden="true">{ticks.map((value, index) => <span key={value} style={{ left: percent(value), transform: index === ticks.length - 1 ? 'translateX(-100%)' : undefined }}>{Number(value.toFixed(2))}s</span>)}</div>
        {loading ? Array.from({ length: 7 }, (_, index) => <div className="ard-placeholder" key={index} aria-hidden="true" style={{ width: `${38 + index % 3 * 13}%` }} />) : steps.length === 0 ? <p className="ard-empty">{live ? 'Waiting for the first step…' : 'No steps yet'}</p> : steps.map((step, index) => {
          const running = live && !finished.includes(step);
          const duration = running ? Math.max(0, elapsed - step.start) : step.duration ?? 0;
          const failed = step.failed && !running;
          return <button type="button" className="ard-row" key={step.id} ref={node => { rows.current[index] = node; }} aria-pressed={step.id === selected?.id}
            aria-label={`${step.label} – ${kinds[step.kind]}${step.app ? `, ${step.app}` : ''}, ${failed ? 'failed' : running ? 'running' : step.duration == null ? 'no duration' : seconds(duration)}`}
            onClick={() => setOpen(step.id)} onKeyDown={event => {
              const key = event.key.toLowerCase();
              const next = key === 'j' || key === 'arrowdown' ? index + 1 : key === 'k' || key === 'arrowup' ? index - 1 : null;
              if (next !== null) { event.preventDefault(); rows.current[Math.max(0, Math.min(steps.length - 1, next))]?.focus(); }
            }}><span className="ard-row-label" style={{ paddingInlineStart: (step.depth ?? 0) * 12 }}><i data-kind={failed ? 'failed' : step.kind}>{step.kind === 'tool' ? '◌' : step.kind === 'agent' ? '⠿' : '◎'}</i> {step.label}</span>
            <span className="ard-lane" aria-hidden="true">
              {ticks.map(value => <i className="ard-gridline" key={value} style={{ left: percent(value) }} />)}
              <i className="ard-bar" data-kind={failed ? 'failed' : step.kind} data-running={running} style={{ left: percent(step.start), width: percent(duration) }} />
              <span className="ard-duration" style={(step.start + duration) / scale > .87 ? { right: `calc(${percent(scale - step.start)} + 6px)` } : { left: `calc(${percent(step.start + duration)} + 6px)` }}>{failed ? 'failed' : seconds(duration)}</span>
              {live && <i className="ard-now" style={{ left: percent(elapsed) }} />}
            </span></button>;
        })}
      </section>
      <p className="ard-sr" role="status">{loading ? 'Loading run' : `${live ? 'Running' : 'Done'} · ${steps.length} ${steps.length === 1 ? 'step' : 'steps'}`}</p>
    </main>
    {(selected || loading) && <aside className="ard-details" aria-label="Step details" aria-busy={loading || undefined}>
      {loading ? <div className="ard-placeholder" aria-hidden="true" /> : selected && <>
        <header className="ard-detail-tab"><span>▤ {selected.label}</span><button type="button" aria-label="Close step" onClick={close}>×</button></header>
        <div className="ard-detail-body" key={selected.id}><div className="ard-detail-title"><div><h2>{selected.label}</h2><p>{kinds[selected.kind]}{selected.app && ` · ${selected.app}`}</p></div><span className="ard-badge" data-live={live && !finished.includes(selected)} data-failed={selected.failed && finished.includes(selected)}>{live && !finished.includes(selected) ? 'Running' : selected.failed ? 'Failed' : 'Done'}</span></div>
        <dl className="ard-step-facts"><dt>Started</dt><dd>+{seconds(selected.start)}</dd><dt>Took</dt><dd>{finished.includes(selected) ? seconds(selected.duration!) : '—'}</dd>{selected.tokens && <><dt>Tokens</dt><dd>{number(selected.tokens.in)} in · {number(selected.tokens.out)} out</dd></>}{selected.cost != null && <><dt>Cost</dt><dd>{money(selected.cost)}</dd></>}</dl>
        {selected.error && (!live || finished.includes(selected)) && <p className="ard-error">{selected.error}</p>}
        <Payload label="Input" value={selected.input} /><Payload label="Output" value={(!live || finished.includes(selected)) ? selected.output : undefined} />
        </div>
      </>}
    </aside>}
  </div>;
}
