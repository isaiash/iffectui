import { useMemo, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import './agent-time-split.css';

export type TimeSlice = {
  id: string;
  label: string;
  /** Time spent in this part, in ms. Broken or negative values count as nothing. */
  ms: number;
  /** Any CSS colour. Defaults to blue, purple, pink, amber, then gray, in order. */
  color?: string;
};

export type AgentTimeSplitProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  slices: TimeSlice[];
  /** The agent is at work right now – the last tick of the first part shimmers. */
  live?: boolean;
  /** Ticks in the strip (12–160). Every part with time gets at least one. */
  ticks?: number;
  title?: string;
  icon?: ReactNode;
  actionLabel?: string;
  /** The top-right button only shows when this is given. */
  onAction?: () => void;
  formatDuration?: (ms: number) => string;
};

const PALETTE = ['var(--ats-c0)', 'var(--ats-c1)', 'var(--ats-c2)', 'var(--ats-c3)', 'var(--ats-c4)'];
const MAX_PARTS = 4;
/** Above this many legend characters the legend steps aside and every part names itself. */
const LEGEND_CHARS = 64;

/** "45h 00m"; past 100 hours "4d 12h"; under an hour "42m". */
export const formatSplitDuration = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h >= 100) return `${Math.floor(h / 24)}d ${h % 24}h`;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

const clean = (ms: number) => (typeof ms === 'number' && Number.isFinite(ms) && ms > 0 ? ms : 0);

/** Largest-remainder split of `total` units over `weights`; `minOne` gives every non-zero weight at least one. */
function apportion(weights: number[], total: number, minOne: boolean) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum) return weights.map(() => 0);
  const exact = weights.map((w) => (w / sum) * total);
  const out = exact.map((e, i) => (minOne && weights[i] > 0 ? Math.max(1, Math.floor(e)) : Math.floor(e)));
  let left = total - out.reduce((a, b) => a + b, 0);
  const byRemainder = exact.map((e, i) => i).sort((a, b) => (exact[b] - Math.floor(exact[b])) - (exact[a] - Math.floor(exact[a])));
  for (let k = 0; left > 0 && byRemainder.length; k = (k + 1) % byRemainder.length) {
    const i = byRemainder[k];
    if (weights[i] > 0) { out[i] += 1; left -= 1; }
  }
  while (left < 0) { // minOne pushed us over: take from the largest
    const i = out.indexOf(Math.max(...out));
    out[i] -= 1; left += 1;
  }
  return out;
}

function StopwatchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="9" r="5.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 6.5V9l1.6 1.2M6.5 1.75h3M12.2 4.3l.9-.9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AgentTimeSplit({
  slices,
  live,
  ticks = 60,
  title = 'Agent Time Split',
  icon,
  actionLabel = 'Open',
  onAction,
  formatDuration = formatSplitDuration,
  className,
  ...rest
}: AgentTimeSplitProps) {
  const [focus, setFocus] = useState<number | null>(null);

  const parts = useMemo(() => {
    const all = slices.map((s, i) => ({ ...s, ms: clean(s.ms), color: s.color ?? PALETTE[Math.min(i, 3)] }));
    if (all.length <= MAX_PARTS) return all;
    const keep = new Set([...all].sort((a, b) => b.ms - a.ms).slice(0, MAX_PARTS - 1).map((s) => s.id));
    const rest = all.filter((s) => !keep.has(s.id));
    return [
      ...all.filter((s) => keep.has(s.id)),
      { id: '__other', label: `Other (${rest.length})`, ms: rest.reduce((a, s) => a + s.ms, 0), color: PALETTE[4] },
    ];
  }, [slices]);

  const n = Math.round(Math.min(160, Math.max(12, Number.isFinite(ticks) ? ticks : 60)));
  const total = parts.reduce((a, p) => a + p.ms, 0);
  const counts = apportion(parts.map((p) => p.ms), n, true);
  const pcts = apportion(parts.map((p) => p.ms), 100, false);
  const pctText = (i: number) => (parts[i].ms > 0 && pcts[i] === 0 ? '<1' : String(pcts[i]));

  const strip: { part: number; color: string }[] = [];
  counts.forEach((c, i) => { for (let k = 0; k < c; k++) strip.push({ part: i, color: parts[i].color }); });
  while (strip.length < n) strip.push({ part: -1, color: 'var(--ats-c4)' }); // nothing tracked yet
  const liveIndex = live && counts[0] > 0 ? counts[0] - 1 : -1;
  const named = parts.reduce((a, p) => a + p.label.length + 4, 0) > LEGEND_CHARS;
  const totalText = formatDuration(total);

  return (
    <div
      {...rest}
      className={cn('aui-agent-time-split relative grid w-full rounded-[12px] p-[2px] font-sans', className)}
      data-focus={focus !== null ? '' : undefined}
      data-named={named ? '' : undefined}
    >
      <header className="flex h-12 items-center gap-2.5 pl-3 pr-2.5">
        <span className="ats-surface grid size-7 shrink-0 place-items-center rounded-[8px] text-[color:var(--ats-c1)]">
          {icon ?? <StopwatchIcon />}
        </span>
        <span className="min-w-0 truncate text-[14px] leading-5 font-medium text-[color:var(--ats-title)]">{title}</span>
        {onAction && (
          <Button
            type="button"
            variant="ghost"
            onClick={onAction}
            className="ats-btn ats-surface ml-auto h-7 gap-1.5 rounded-[6px] py-0 pr-2 pl-2.5 text-[13px] leading-5 font-medium text-[color:var(--ats-title)] hover:text-[color:var(--ats-title)] focus-visible:ring-0 has-[>svg]:pr-2 has-[>svg]:pl-2.5 dark:hover:bg-[var(--ats-surface-hover)]"
          >
            {actionLabel}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="size-3.5 text-[color:var(--ats-mute)]">
              <path d="M20 12L4 12M20 12L15 17M20 12L15 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Button>
        )}
      </header>

      <div className="ats-surface grid h-[150px] content-center gap-3 rounded-[10px] px-[18px]">
        <div className="flex min-w-0 items-center gap-3">
          <span className="truncate text-[18px] leading-6 font-medium tracking-[-0.2px] tabular-nums text-[color:var(--ats-title)]">{totalText}</span>
          <span className="ats-legend ml-auto flex min-w-0 gap-3.5" aria-hidden="true">
            {parts.map((p, i) => (
              <span
                key={p.id}
                className="ats-legend-item flex items-center gap-1.5 text-[12px] leading-4 whitespace-nowrap text-[color:var(--ats-mute)]"
                data-on={focus === i ? '' : undefined}
              >
                <i className="size-2 shrink-0 rounded-[2px]" style={{ background: p.color }} />
                {p.label}
              </span>
            ))}
          </span>
        </div>

        <div className="grid h-5 gap-[2px]" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} aria-hidden="true">
          {strip.map((t, i) => (
            <span
              key={i}
              className="ats-tick"
              data-on={focus === t.part ? '' : undefined}
              data-live={i === liveIndex ? '' : undefined}
              style={{ '--c': t.color, '--d': `${i * 9}ms` } as CSSProperties}
            />
          ))}
        </div>

        <ul
          className="m-0 grid list-none gap-3 p-0"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, parts.length)}, minmax(0, 1fr))` }}
          aria-label={`${title}: ${totalText}`}
        >
          {parts.map((p, i) => {
            const time = formatDuration(p.ms);
            return (
              <li
                key={p.id}
                tabIndex={0}
                aria-label={`${p.label}: ${time}, ${pctText(i)}%`}
                className="ats-part relative grid min-w-0 rounded-[4px] pl-2.5 outline-none"
                data-on={focus === i ? '' : undefined}
                style={{ '--c': p.color } as CSSProperties}
                onPointerEnter={() => setFocus(i)}
                onPointerLeave={() => setFocus((f) => (f === i ? null : f))}
                onFocus={() => setFocus(i)}
                onBlur={() => setFocus((f) => (f === i ? null : f))}
              >
                <span className="ats-name truncate text-[11px] leading-[14px] text-[color:var(--ats-mute)]" aria-hidden="true">{p.label}</span>
                <span className="truncate text-[13px] leading-5 font-medium tabular-nums text-[color:var(--ats-strong)]" aria-hidden="true">{time}</span>
                <span className="truncate text-[11px] leading-[14px] tabular-nums text-[color:var(--ats-mute)]" aria-hidden="true">{pctText(i)}%</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
