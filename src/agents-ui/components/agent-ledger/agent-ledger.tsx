import {
  useCallback, useEffect, useId, useMemo, useRef, useState,
  type HTMLAttributes, type ReactNode,
} from 'react';
import { Lock } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import './agent-ledger.css';

export type LedgerEntry = {
  id: string;
  /** What was done, e.g. "Changed price". */
  action: string;
  /** What it was done to, e.g. "Pro plan". */
  target?: string;
  /** The system it happened in, e.g. "Stripe" – shown after the time. */
  system: string;
  /** Logo or icon shown in the tile. */
  icon?: ReactNode;
  /** Epoch ms of the change. */
  at: number;
  /** [before, after] – before is struck through. */
  change?: [string, string];
  /** A single line instead of before → after. */
  detail?: string;
  /** false for things that can't be taken back (a sent email, a payout). */
  reversible?: boolean;
  /** Ids of the changes this one builds on. */
  dependsOn?: string[];
};

export type AgentLedgerProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  entries: LedgerEntry[];
  /** Who made the changes – shown next to the title. */
  agent?: string;
  /** Clock for "2m ago" (epoch ms). Without it the ledger keeps its own fresh. */
  now?: number;
  undone?: string[];
  defaultUndone?: string[];
  onUndo?: (ids: string[]) => void;
  onRedo?: (ids: string[]) => void;
  /** Lights up a change and what builds on it, as if its Undo were pointed at. */
  pointAt?: string | null;
  title?: string;
};

function ago(now: number, at: number) {
  const s = Math.max(0, Math.floor((now - at) / 1000));
  if (s < 10) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
}

/** Undo arrow (drawn in the style of Hugeicons Free, MIT). */
function UndoIcon({ redo }: { redo?: boolean }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={redo ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M4 7h11a6 6 0 0 1 0 12H8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 3 4 7l4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LedgerMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="2" y="1.8" width="12" height="12.4" rx="2.6" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5 5.4h6M5 8h6M5 10.6h3.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function AgentLedger({
  entries, agent, now: nowProp, undone: undoneProp, defaultUndone, onUndo, onRedo, pointAt = null,
  title = 'Ledger', className, ...rest
}: AgentLedgerProps) {
  const titleId = useId();

  // clock – kept fresh when not driven from outside
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined) return;
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [nowProp]);
  const now = nowProp ?? tick;

  // undone ids, controlled or not
  const [innerUndone, setInnerUndone] = useState<string[]>(defaultUndone ?? []);
  const undoneList = undoneProp ?? innerUndone;
  const undone = useMemo(() => new Set(undoneList), [undoneList]);

  // newest first
  const rows = useMemo(() => [...entries].sort((a, b) => b.at - a.at), [entries]);
  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  /** Every change that builds on id, directly or further down, in chain order. */
  const dependents = useCallback((id: string) => {
    const out: { id: string; depth: number }[] = [];
    const seen = new Set([id]);
    let level = [id];
    let depth = 1;
    while (level.length) {
      const next: string[] = [];
      for (const e of entries) {
        if (seen.has(e.id) || !e.dependsOn?.some((d) => level.includes(d))) continue;
        seen.add(e.id); next.push(e.id); out.push({ id: e.id, depth });
      }
      level = next; depth += 1;
    }
    return out;
  }, [entries]);

  // rows that arrive after the first render open at the top
  const known = useRef<Set<string> | null>(null);
  if (known.current === null) known.current = new Set(entries.map((e) => e.id));
  const fresh = useRef(new Set<string>());
  const present = new Set(entries.map((e) => e.id));
  for (const id of [...known.current]) if (!present.has(id)) { known.current.delete(id); fresh.current.delete(id); }
  for (const id of present) if (!known.current.has(id)) { known.current.add(id); fresh.current.add(id); }

  // what is being pointed at: a hovered / focused Undo wins over pointAt
  const [aimed, setAimed] = useState<string | null>(null);
  const target = aimed ?? pointAt;
  const chain = useMemo(() => {
    const m = new Map<string, 'also' | 'kept'>();
    if (!target || undone.has(target) || !byId.has(target) || byId.get(target)!.reversible === false) return m;
    for (const d of dependents(target)) {
      if (undone.has(d.id)) continue;
      m.set(d.id, byId.get(d.id)?.reversible === false ? 'kept' : 'also');
    }
    return m;
  }, [target, undone, byId, dependents]);

  const undo = (id: string) => {
    const chainIds = dependents(id).filter((d) => byId.get(d.id)?.reversible !== false && !undone.has(d.id));
    const ids = [id, ...chainIds.map((d) => d.id)];
    if (undoneProp === undefined) setInnerUndone((u) => [...new Set([...u, ...ids])]);
    onUndo?.(ids);
  };
  const redo = (id: string) => {
    const ids = [id, ...dependents(id).filter((d) => undone.has(d.id) && byId.get(d.id)?.reversible !== false).map((d) => d.id)];
    if (undoneProp === undefined) setInnerUndone((u) => u.filter((x) => !ids.includes(x)));
    onRedo?.(ids);
  };

  const count = entries.length;
  const undoneCount = entries.filter((e) => undone.has(e.id)).length;

  return (
    <div className={cn('aui-agent-ledger relative w-full min-w-0 text-[13px] leading-5 text-[color:var(--ldg-sub)]', className)} {...rest}>
      <header className="aui-ldg__bar mb-4 flex h-5 items-center gap-x-2 gap-y-1">
        <span className="grid size-4 shrink-0 place-items-center text-[color:var(--ldg-mark)]"><LedgerMark /></span>
        <span id={titleId} className="truncate font-medium text-[color:var(--ldg-title)]">{title}</span>
        {agent && <span className="truncate text-[color:var(--ldg-mute)]">{agent}</span>}
        <span className="aui-ldg__sum ml-auto flex items-center gap-3.5 whitespace-nowrap text-xs leading-4 tabular-nums text-[color:var(--ldg-mute)]">
          <span><b className="font-medium text-[color:var(--ldg-strong)]">{count}</b> {count === 1 ? 'change' : 'changes'}</span>
          {undoneCount > 0 && (
            <span className="aui-ldg__sum-undone"><b className="font-medium text-[color:var(--ldg-strong)]">{undoneCount}</b> undone</span>
          )}
        </span>
      </header>

      <ol aria-labelledby={titleId} className="aui-ldg__panel m-0 grid list-none overflow-hidden rounded-[10px] p-1">
        {rows.map((e) => {
          const isUndone = undone.has(e.id);
          const reversible = e.reversible !== false;
          const flag = chain.get(e.id);
          const deps = dependents(e.id).filter((d) => !undone.has(d.id)).length;
          const what = [e.action, e.target].filter(Boolean).join(' ');
          const preview = target === e.id && reversible && !isUndone;
          return (
            <li
              key={e.id}
              className="aui-ldg__row relative grid h-14 grid-cols-[28px_minmax(0,1fr)_108px] items-center gap-x-3 rounded-[7px] py-[9px] pr-3 pl-2.5"
              data-new={fresh.current.has(e.id) ? '' : undefined}
              data-undone={isUndone ? '' : undefined}
              data-preview={preview ? '' : undefined}
              data-chain={flag}
              data-lit={preview || flag ? '' : undefined}
            >
              <span className="aui-ldg__tile grid size-7 place-items-center rounded-[7px] [&_svg]:size-3.5">{e.icon}</span>
              <div className="relative grid min-w-0">
                <span className="relative flex min-w-0 items-baseline gap-1.5 justify-self-start whitespace-nowrap">
                  <span className="aui-ldg__action truncate font-medium">{e.action}</span>
                  {e.target && <span className="aui-ldg__target min-w-0 shrink-[100] truncate">{e.target}</span>}
                  <span className="aui-ldg__strike" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 items-baseline gap-1.5 overflow-hidden whitespace-nowrap text-xs leading-[17px] text-[color:var(--ldg-mute)]">
                  {e.change ? (
                    <>
                      <span className="aui-ldg__before min-w-0 shrink-[100] truncate">{e.change[0]}</span>
                      <span className="shrink-0 text-[color:var(--ldg-faint)]" role="img" aria-label="to">→</span>
                      <span className="aui-ldg__after min-w-0 truncate">{e.change[1]}</span>
                    </>
                  ) : e.detail ? <span className="truncate">{e.detail}</span> : null}
                </span>
              </div>
              <div className="aui-ldg__end relative grid min-w-[108px] items-center justify-items-end [grid-template-areas:'slot'] [&>*]:[grid-area:slot]">
                <span className="aui-ldg__time whitespace-nowrap text-xs leading-4 tabular-nums text-[color:var(--ldg-mute)]">
                  {isUndone ? 'Undone' : <>{ago(now, e.at)}<span className="aui-ldg__sys"> · {e.system}</span></>}
                </span>
                {(reversible || isUndone) && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="aui-ldg__act relative -mr-1.5 h-6 gap-[5px] rounded-md px-[7px] has-[>svg]:px-[7px] text-xs leading-5 font-medium"
                    aria-label={isUndone ? `Redo: ${what}` : `Undo: ${what}${deps ? ` – and ${deps} that build on it` : ''}`}
                    onPointerEnter={() => !isUndone && setAimed(e.id)}
                    onPointerLeave={() => setAimed((a) => (a === e.id ? null : a))}
                    onFocus={() => !isUndone && setAimed(e.id)}
                    onBlur={() => setAimed((a) => (a === e.id ? null : a))}
                    onClick={() => { setAimed(null); (isUndone ? redo : undo)(e.id); }}
                  >
                    <UndoIcon redo={isUndone} />
                    <span className="aui-ldg__act-label">{isUndone ? 'Redo' : 'Undo'}</span>
                  </Button>
                )}
                {flag && (
                  <span className="aui-ldg__flag flex h-5 items-center gap-1 whitespace-nowrap rounded-[5px] px-[7px] text-[11.5px] leading-5 font-medium" data-kind={flag}>
                    {flag === 'kept' && <Lock className="size-3" strokeWidth={2} aria-hidden="true" />}
                    {flag === 'kept' ? "Can't undo" : 'Also undone'}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
