import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Progress as ProgressPrimitive } from 'radix-ui';
import { cn } from '../../../lib/utils';
import { Avatar, AvatarFallback } from '../../../components/ui/avatar';
import { Button } from '../../../components/ui/button';
import { Toggle } from '../../../components/ui/toggle';
import './agent-findings.css';

export type FindingSeverity = 'critical' | 'warning' | 'note';
export type FindingAgentStatus = 'running' | 'done';

export type FindingAgent = {
  id: string;
  name: string;
  /** What it is checking right now. */
  step?: string;
  /** Checks finished so far. */
  done: number;
  /** Checks it will run in total. */
  total: number;
  /** Defaults to running until done reaches total. */
  status?: FindingAgentStatus;
  /** A model or brand mark for the 24px tile. */
  logo?: ReactNode;
};

export type Finding = {
  id: string;
  /** Id of the agent that found it. */
  agent: string;
  severity: FindingSeverity;
  title: string;
  /** Where it was found, e.g. "Vault.sol:142". */
  where?: string;
  /** When it was found, epoch ms. */
  at: number;
};

export type AgentFindingsProps = {
  agents: FindingAgent[];
  findings: Finding[];
  title?: string;
  /** How many findings the feed shows at most. */
  rows?: number;
  /** A clock you control for the relative times; without it they follow real time. */
  now?: number;
  onOpen?: (finding: Finding) => void;
  className?: string;
  style?: CSSProperties;
};

/* ------------------------------------------------------------------ helpers */

const SEV_LABEL: Record<FindingSeverity, string> = { critical: 'Critical', warning: 'Warning', note: 'Note' };
/** Opacity of the four squares of each severity mark – fuller means more severe. */
const SEV_PATTERN: Record<FindingSeverity, [number, number, number, number]> = {
  critical: [1, 1, 1, 0.6],
  warning: [1, 0.6, 0.6, 0.3],
  note: [0.6, 0.3, 0.3, 0.3],
};
const SLOT_H = 40;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const countsLabel = (c: number, w: number) => `${c} critical, ${plural(w, 'warning')}`;

function ago(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 5) return 'now';
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

/** Follows real time in half-second steps unless a clock is passed in. */
function useClock(now?: number) {
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (now !== undefined) return;
    const id = setInterval(() => setTick(Date.now()), 500);
    return () => clearInterval(id);
  }, [now]);
  return now ?? tick;
}

function SeverityMark({ severity, zero }: { severity: FindingSeverity; zero?: boolean }) {
  const p = SEV_PATTERN[severity];
  return (
    <svg data-sev={severity} data-zero={zero || undefined} width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="size-2.5 shrink-0 fill-[var(--afc-sev)]">
      <rect x="0" y="0" width="4.5" height="4.5" rx="1" opacity={p[0]} />
      <rect x="5.5" y="0" width="4.5" height="4.5" rx="1" opacity={p[1]} />
      <rect x="0" y="5.5" width="4.5" height="4.5" rx="1" opacity={p[2]} />
      <rect x="5.5" y="5.5" width="4.5" height="4.5" rx="1" opacity={p[3]} />
    </svg>
  );
}

/** A number that rolls in from above whenever it changes. */
const Roll = ({ value, className }: { value: number; className?: string }) => (
  <b key={value} className={cn('afc-roll inline-block font-medium tabular-nums', className)}>{value}</b>
);

function Spark() {
  return (
    <span className="grid w-4 shrink-0 place-items-center" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 14 14" className="size-3.5 fill-[var(--afc-spark)]">
        <path d="M7 1.2c.42 3.05 1.73 4.37 4.8 4.8-3.07.43-4.38 1.75-4.8 4.8-.42-3.05-1.73-4.37-4.8-4.8 3.07-.43 4.38-1.75 4.8-4.8Z" />
        <circle cx="11.6" cy="11.4" r="1.1" opacity="0.55" />
      </svg>
    </span>
  );
}

/* ------------------------------------------------------------------ agent row */

function AgentRow({ agent, critical, warnings, pressed, dimmed, onToggle }: {
  agent: FindingAgent; critical: number; warnings: number; pressed: boolean; dimmed: boolean; onToggle: () => void;
}) {
  const total = Math.max(agent.total, 0);
  const done = Math.min(Math.max(agent.done, 0), total);
  const status: FindingAgentStatus = agent.status ?? (total > 0 && done >= total ? 'done' : 'running');
  const pct = total ? (done / total) * 100 : 0;
  return (
    <li>
      <Toggle
        pressed={pressed}
        onPressedChange={onToggle}
        className={cn(
          'afc-row afc-agent grid h-12 w-full grid-cols-[24px_minmax(0,1fr)_128px_40px_60px] items-center justify-normal gap-3 rounded-[8px] px-[10px] text-left text-[13px] font-normal whitespace-normal',
          'cursor-pointer bg-transparent transition-[background-color,opacity] duration-[160ms,220ms] ease-[ease]',
          'hover:bg-[var(--afc-hover)] hover:text-inherit focus-visible:ring-0 data-[state=on]:bg-[var(--afc-pressed)] data-[state=on]:text-inherit',
          dimmed && 'opacity-50',
        )}
      >
        <Avatar className="size-6 rounded-[6px] bg-[var(--afc-card)] shadow-[var(--afc-shadow)]">
          <AvatarFallback className="afc-logo rounded-[6px] bg-transparent text-[var(--afc-ink)]">
            {agent.logo ?? <span className="text-[11px] font-medium">{agent.name.slice(0, 1)}</span>}
          </AvatarFallback>
        </Avatar>
        <span className="grid min-w-0">
          <span className="truncate text-[13px] leading-[18px] font-medium text-[var(--afc-ink-2)]">{agent.name}</span>
          {agent.step ? <span key={agent.step} className="afc-swap truncate text-[12px] leading-4 text-[var(--afc-mute)]">{agent.step}</span> : null}
        </span>
        <ProgressPrimitive.Root
          value={done}
          max={total || 1}
          aria-label={`${agent.name}: ${done} of ${total} checks`}
          className="relative h-1.5 overflow-hidden rounded-[3px] bg-[var(--afc-track)]"
        >
          <ProgressPrimitive.Indicator
            data-running={status === 'running' ? '' : undefined}
            className={cn(
              'afc-fill absolute inset-y-0 left-0 overflow-hidden rounded-[3px]',
              status === 'running'
                ? 'bg-[var(--afc-fill)] shadow-[inset_0_0_0_0.5px_var(--afc-fill-edge)]'
                : 'bg-[var(--afc-done)] shadow-[inset_0_0_0_0.5px_var(--afc-done-edge)]',
            )}
            style={{ width: `${pct}%` }}
          />
        </ProgressPrimitive.Root>
        <span className="afc-count text-right text-[12px] leading-4 text-[var(--afc-mute)] tabular-nums">{done}/{total}</span>
        <span className="flex justify-end gap-[10px]" aria-label={countsLabel(critical, warnings)} role="img">
          <Found severity="critical" n={critical} />
          <Found severity="warning" n={warnings} />
        </span>
      </Toggle>
    </li>
  );
}

const Found = ({ severity, n }: { severity: FindingSeverity; n: number }) => (
  <span data-sev={severity} data-zero={n === 0 || undefined} className={cn('flex items-center gap-1 text-[12px] leading-4', n === 0 && 'opacity-[0.28]')} aria-hidden="true">
    <SeverityMark severity={severity} zero={n === 0} />
    <Roll value={n} className={n === 0 ? 'text-[var(--afc-mute)]' : 'text-[var(--afc-sev)]'} />
  </span>
);

/* ------------------------------------------------------------------ feed */

type Slot = { f: Finding; leaving: boolean };

function FeedRow({ finding, agentName, now, index, leaving, fresh, onOpen }: {
  finding: Finding; agentName: string; now: number; index: number; leaving: boolean; fresh: boolean; onOpen?: (f: Finding) => void;
}) {
  return (
    <li
      className="afc-slot absolute inset-x-0 top-0 h-10"
      style={{ transform: `translateY(${index * SLOT_H}px)` }}
      data-leaving={leaving || undefined}
      aria-hidden={leaving || undefined}
    >
      <Button
        variant="ghost"
        tabIndex={leaving ? -1 : undefined}
        onClick={() => onOpen?.(finding)}
        className="afc-row block h-10 w-full rounded-[8px] p-0 text-left font-normal transition-[background-color] duration-[160ms] ease-[ease] hover:bg-[var(--afc-hover)] focus-visible:ring-0 dark:hover:bg-[var(--afc-hover)]"
      >
        <span className={cn('flex h-10 items-center gap-[10px] px-[10px]', fresh && 'afc-in')}>
          <SeverityMark severity={finding.severity} />
          <span className="absolute size-px overflow-hidden text-[13px] leading-5 whitespace-nowrap text-[var(--afc-sub)] [clip:rect(0,0,0,0)]">{SEV_LABEL[finding.severity]}:</span>
          <span className="min-w-0 shrink truncate text-[13px] leading-5 text-[var(--afc-ink-2)]">{finding.title}</span>
          <span className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-[12px] leading-4">
            <span className="truncate text-[var(--afc-mute)]">{agentName}</span>
            {finding.where ? (
              <>
                <span className="afc-where-dot text-[var(--afc-faint)]" aria-hidden="true">·</span>
                <code className="afc-where truncate font-mono text-[11.5px] text-[var(--afc-mute)]">{finding.where}</code>
              </>
            ) : null}
          </span>
          <time className="w-7 shrink-0 text-right text-[12px] leading-4 text-[var(--afc-faint)] tabular-nums" dateTime={new Date(finding.at).toISOString()}>{ago(now - finding.at)}</time>
        </span>
      </Button>
    </li>
  );
}

/* ------------------------------------------------------------------ component */

export function AgentFindings({ agents, findings, title = 'Verification', rows = 4, now, onOpen, className, style }: AgentFindingsProps) {
  const clock = useClock(now);
  const [filter, setFilter] = useState<string | null>(null);
  const active = filter && agents.some((a) => a.id === filter) ? filter : null;

  const names = useMemo(() => new Map(agents.map((a) => [a.id, a.name])), [agents]);
  const per = useMemo(() => {
    const m = new Map<string, { c: number; w: number }>();
    for (const f of findings) {
      const e = m.get(f.agent) ?? { c: 0, w: 0 };
      if (f.severity === 'critical') e.c++;
      else if (f.severity === 'warning') e.w++;
      m.set(f.agent, e);
    }
    return m;
  }, [findings]);
  const totals = useMemo(() => [...per.values()].reduce((s, e) => ({ c: s.c + e.c, w: s.w + e.w }), { c: 0, w: 0 }), [per]);
  const done = agents.reduce((s, a) => s + Math.min(Math.max(a.done, 0), a.total), 0);
  const total = agents.reduce((s, a) => s + a.total, 0);

  /* The newest first; one extra slot holds the finding that was just pushed out while it fades. */
  const slots: Slot[] = useMemo(() => {
    const list = findings.filter((f) => !active || f.agent === active).sort((a, b) => b.at - a.at);
    return list.slice(0, rows + 1).map((f, i) => ({ f, leaving: i >= rows }));
  }, [findings, active, rows]);
  const shown = slots.filter((s) => !s.leaving).length;

  /* Findings already there on the first paint sit still; everything that arrives later slides in once when it mounts. */
  const initial = useRef<Set<string> | null>(null);
  if (initial.current === null) initial.current = new Set(findings.map((f) => f.id));
  const fresh = (id: string) => !initial.current!.has(id);

  const activeName = active ? names.get(active) : undefined;

  return (
    <div className={cn('aui-agent-findings relative w-full text-[13px] text-[var(--afc-ink)]', className)} style={style}>
      <div className="overflow-hidden rounded-[10px] bg-[var(--afc-card)] shadow-[var(--afc-shadow)]">
        <header className="flex items-center gap-[10px] border-b-[0.5px] border-[color:var(--afc-line)] px-4 py-[14px]">
          <Spark />
          <span className="truncate text-[13px] leading-5 font-medium text-[var(--afc-ink)]">{title}</span>
          <span className="min-w-0 flex-1 truncate text-[12px] leading-4 text-[var(--afc-mute)] tabular-nums">{done} of {total} checks</span>
          <span className="flex shrink-0 gap-3" role="img" aria-label={countsLabel(totals.c, totals.w)}>
            <span aria-hidden="true" className={cn('afc-total flex items-center gap-1.5 text-[12px] leading-4 transition-colors duration-300', totals.c ? 'text-[var(--afc-critical)]' : 'text-[var(--afc-faint)]')}>
              <Roll value={totals.c} /> critical
            </span>
            <span aria-hidden="true" className={cn('afc-total flex items-center gap-1.5 text-[12px] leading-4 transition-colors duration-300', totals.w ? 'text-[var(--afc-warning)]' : 'text-[var(--afc-faint)]')}>
              <Roll value={totals.w} /> {totals.w === 1 ? 'warning' : 'warnings'}
            </span>
          </span>
        </header>

        <ul aria-label="Agents" className="mb-1">
          {agents.map((a) => (
            <AgentRow
              key={a.id}
              agent={a}
              critical={per.get(a.id)?.c ?? 0}
              warnings={per.get(a.id)?.w ?? 0}
              pressed={active === a.id}
              dimmed={!!active && active !== a.id}
              onToggle={() => setFilter((f) => (f === a.id ? null : a.id))}
            />
          ))}
        </ul>

        <div className="flex h-10 items-center gap-2 border-t-[0.5px] border-[color:var(--afc-line)] px-4">
          <span className="text-[10px] leading-4 font-medium tracking-[0.5px] text-[var(--afc-mute)] uppercase">Latest findings</span>
          {activeName ? (
            <Button
              variant="ghost"
              onClick={() => setFilter(null)}
              aria-label={`Show all agents (now only ${activeName})`}
              className="afc-row h-5 gap-1 rounded-[6px] bg-[var(--afc-chip)] py-0 pr-1.5 pl-2 text-[12px] leading-4 font-medium text-[var(--afc-ink-2)] hover:bg-[var(--afc-chip)] hover:text-[var(--afc-ink-2)] focus-visible:ring-0 has-[>svg]:pr-1.5 dark:hover:bg-[var(--afc-chip)]"
            >
              <span>{activeName}</span>
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="size-2.5 text-[var(--afc-mute)]">
                <path d="M2.5 2.5l5 5m0-5-5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </Button>
          ) : null}
        </div>

        <ol
          aria-live="polite"
          aria-label="Latest findings"
          className="afc-feed relative overflow-hidden transition-[height] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ height: Math.max(shown, 1) * SLOT_H + 8 }}
        >
          {shown === 0 ? (
            <li className="grid h-10 place-items-center text-[12px] leading-5 text-[var(--afc-mute)]">Nothing found yet</li>
          ) : null}
          {slots.map((s, i) => (
            <FeedRow
              key={s.f.id}
              finding={s.f}
              agentName={names.get(s.f.agent) ?? s.f.agent}
              now={clock}
              index={i}
              leaving={s.leaving}
              fresh={fresh(s.f.id)}
              onOpen={onOpen}
            />
          ))}
        </ol>
      </div>
    </div>
  );
}
