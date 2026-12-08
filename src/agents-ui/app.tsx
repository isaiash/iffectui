import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import '@fontsource-variable/inter';
import './styles.css';
import { CheckIcon, ChevronRightIcon, CodeIcon, CopyIcon, EyeIcon, MoonIcon, PanelLeftIcon, RotateCcwIcon, SearchIcon, SunIcon } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../components/ui/tooltip';
import { ToggleGroup, ToggleGroupItem } from '../components/ui/toggle-group';
import { cn } from '../lib/utils';
import { demoFor, entries, findEntry, sourceFor, type AgentEntry } from './registry';
import { Harness } from './harness';
import { Stage } from './stage';
import type { Theme } from './types';

const BASE = '/agents-ui';
/** Standalone (static) build uses hash routes: #/agent-board */
const HASH = Boolean((window as any).__AUI_HASH__);
const link = (slug?: string) => (HASH ? `#${slug ?? ''}` : slug ? `${BASE}/${slug}` : BASE);

function readTheme(): Theme {
  const q = new URLSearchParams(location.search).get('theme');
  const saved = q ?? localStorage.getItem('iffectui.agents.theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

class Boundary extends Component<{ children: ReactNode }, { error?: string }> {
  state: { error?: string } = {};
  static getDerivedStateFromError(e: Error) { return { error: e.message }; }
  render() { return this.state.error ? <p role="alert" className="text-sm text-destructive">Preview failed: {this.state.error}</p> : this.props.children; }
}

function StatusDot({ entry }: { entry: AgentEntry }) {
  const v = entry.evaluation?.verdict;
  const color = !entry.built ? 'bg-muted-foreground/30' : v === 'match' ? 'bg-success' : v === 'close' ? 'bg-warning' : 'bg-info';
  const label = !entry.built ? 'Pending' : v === 'match' ? '1:1' : v === 'close' ? `Close (${entry.evaluation!.score})` : v ? `In progress (${entry.evaluation!.score})` : 'Built, not evaluated';
  return <span title={label} aria-label={label} className={cn('size-1.5 shrink-0 rounded-full', color)} />;
}

function Sidebar({ current, open, onClose }: { current?: string; open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const list = entries.filter((e) => `${e.title} ${e.description}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className={cn('fixed inset-0 z-30 bg-black/40 lg:hidden', open ? 'block' : 'hidden')} onClick={onClose} />
      <aside className={cn('fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col bg-background transition-transform lg:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex h-12 items-center gap-2 px-4">
          <a href={link()} className="flex items-center gap-2 text-[14px] font-semibold tracking-tight">
            <span className="grid size-5 place-items-center rounded-[6px] bg-foreground text-[11px] text-background">✳</span> iffectUI
            <Badge variant="secondary" className="h-[18px] px-1.5 text-[10px] font-medium">agents</Badge>
          </a>
        </div>
        <div className="px-3 pb-2">
          <label className="relative block">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" aria-label="Search components" className="h-8 rounded-lg bg-card pl-8 text-[13px] shadow-aui-card border-0" />
          </label>
        </div>
        <nav aria-label="Agent components" className="min-h-0 flex-1 overflow-y-auto px-2 pb-6">
          <p className="px-2 pb-1 pt-3 text-[12px] font-medium text-muted-foreground">Components <span className="tabular-nums">{entries.length}</span></p>
          {list.map((e) => (
            <a key={e.slug} href={link(e.slug)} aria-current={current === e.slug ? 'page' : undefined}
              className={cn('flex h-7 items-center justify-between gap-2 rounded-md px-2 text-[13px] text-subtle-foreground hover:bg-accent hover:text-foreground', current === e.slug && 'bg-accent font-medium text-foreground')}>
              <span className="truncate">{e.title}</span>
              <StatusDot entry={e} />
            </a>
          ))}
        </nav>
      </aside>
    </>
  );
}

function ThemeToggle({ theme, setTheme, size = 'sm' }: { theme: Theme; setTheme: (t: Theme) => void; size?: 'sm' | 'xs' }) {
  return (
    <ToggleGroup type="single" value={theme} onValueChange={(v) => v && setTheme(v as Theme)} aria-label="Theme" className="gap-0.5">
      <ToggleGroupItem value="light" aria-label="Light theme" className={cn('rounded-md', size === 'xs' ? 'size-7' : 'size-8')}><SunIcon className="size-3.5" /></ToggleGroupItem>
      <ToggleGroupItem value="dark" aria-label="Dark theme" className={cn('rounded-md', size === 'xs' ? 'size-7' : 'size-8')}><MoonIcon className="size-3.5" /></ToggleGroupItem>
    </ToggleGroup>
  );
}

function MiniPreview({ entry, theme }: { entry: AgentEntry; theme: Theme }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([r]) => setVisible(r.isIntersecting), { rootMargin: '200px' });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const Demo = demoFor(entry.slug);
  return (
    <div ref={ref} className="relative h-[230px] overflow-hidden rounded-t-[14px] bg-stage" inert aria-hidden>
      {visible && Demo ? (
        <div className="absolute left-1/2 top-1/2 w-[894px] origin-center -translate-x-1/2 -translate-y-1/2 scale-[0.42]">
          <Boundary><Suspense fallback={null}><Stage theme={theme}><Demo theme={theme} /></Stage></Suspense></Boundary>
        </div>
      ) : !Demo ? <div className="grid h-full place-items-center text-[12px] text-muted-foreground">In progress</div> : null}
    </div>
  );
}

function Library({ theme }: { theme: Theme }) {
  const built = entries.filter((e) => e.built).length;
  const matched = entries.filter((e) => e.evaluation?.verdict === 'match').length;
  return (
    <div className="mx-auto max-w-[1180px] px-6 pb-16 pt-14 lg:px-10">
      <h1 className="max-w-[640px] text-[30px] font-semibold leading-[1.15] tracking-[-0.02em]">Agent-ready UI built on shadcn/ui – for your agents dashboard.</h1>
      <p className="mt-3 max-w-[620px] text-[15px] text-subtle-foreground">Every Agent component, rebuilt from the public affectUI demos with shadcn/ui primitives, Tailwind and our own motion. {built} of {entries.length} built · {matched} at 1:1.</p>
      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {entries.map((e) => (
          <div key={e.slug} className="group relative rounded-[16px] bg-card shadow-aui-card transition-shadow hover:shadow-aui-pop">
            <MiniPreview entry={e} theme={theme} />
            <div className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-[13px] font-medium"><a href={link(e.slug)} className="after:absolute after:inset-0 after:rounded-[16px]">{e.title}</a></h3>
                <p className="line-clamp-2 text-[12px] text-muted-foreground">{e.description || 'Being rebuilt.'}</p>
              </div>
              <StatusDot entry={e} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <Button variant="secondary" size="sm" className="h-7 gap-1.5 rounded-md text-[12px]" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1400); }}>{done ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}{done ? 'Copied' : 'Copy'}</Button>;
}

function DocList({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null;
  return <section className="mt-10"><h2 className="text-[17px] font-semibold tracking-tight">{title}</h2><ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14px] text-subtle-foreground marker:text-muted-foreground">{items.map((x) => <li key={x}>{x}</li>)}</ul></section>;
}

function Detail({ entry, theme }: { entry: AgentEntry; theme: Theme }) {
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  const [stageTheme, setStageTheme] = useState<Theme>(theme);
  const [run, setRun] = useState(0);
  const [code, setCode] = useState('');
  useEffect(() => setStageTheme(theme), [theme]);
  useEffect(() => { if (tab === 'code') sourceFor(entry.slug).then(setCode); }, [tab, entry.slug]);
  const Demo = demoFor(entry.slug);
  const index = entries.findIndex((e) => e.slug === entry.slug);
  const related = useMemo(() => [entries[index - 1], entries[index + 1]].filter(Boolean) as AgentEntry[], [index]);
  return (
    <article className="mx-auto max-w-[894px] px-5 pb-20 pt-12">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <a href={link()} className="hover:text-foreground">Components</a><ChevronRightIcon className="size-3" /><span>Agents</span><ChevronRightIcon className="size-3" /><span className="text-foreground">{entry.title}</span>
      </nav>
      <h1 className="mt-4 text-[30px] font-semibold tracking-[-0.02em]">{entry.title}</h1>
      {entry.description && <p className="mt-2 text-[15px] leading-relaxed text-subtle-foreground">{entry.description}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {entry.evaluation ? <Badge variant="secondary" className="gap-1.5"><StatusDot entry={entry} />{entry.evaluation.verdict === 'match' ? 'Evaluated 1:1' : `Evaluator score ${entry.evaluation.score}`}</Badge> : <Badge variant="outline">Not evaluated</Badge>}
        {entry.primitives?.map((p) => <Badge key={p} variant="outline" className="font-normal">{p}</Badge>)}
      </div>

      <section aria-label="Component playground" className="mt-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <ToggleGroup type="single" value={tab} onValueChange={(v) => v && setTab(v as 'preview' | 'code')} className="rounded-lg bg-muted p-0.5">
            <ToggleGroupItem value="preview" className="h-7 gap-1.5 rounded-md px-2.5 text-[12px] data-[state=on]:bg-card data-[state=on]:shadow-aui-card"><EyeIcon className="size-3.5" />Preview</ToggleGroupItem>
            <ToggleGroupItem value="code" className="h-7 gap-1.5 rounded-md px-2.5 text-[12px] data-[state=on]:bg-card data-[state=on]:shadow-aui-card"><CodeIcon className="size-3.5" />Code</ToggleGroupItem>
          </ToggleGroup>
          <div className="flex items-center gap-1">
            <ThemeToggle theme={stageTheme} setTheme={setStageTheme} size="xs" />
            <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className="size-7" aria-label="Reset preview" onClick={() => setRun((n) => n + 1)}><RotateCcwIcon className="size-3.5" /></Button></TooltipTrigger><TooltipContent>Replay</TooltipContent></Tooltip>
          </div>
        </div>
        {tab === 'preview' ? (
          <Stage theme={stageTheme} className="min-h-[320px]">
            {Demo ? <Boundary><Suspense fallback={<span className="text-muted-foreground">Loading…</span>}><Demo key={`${run}-${stageTheme}`} theme={stageTheme} /></Suspense></Boundary> : <p className="text-muted-foreground">This component is still being rebuilt.</p>}
          </Stage>
        ) : (
          <div className="relative overflow-hidden rounded-[18px] bg-card shadow-aui-card">
            <div className="absolute right-3 top-3 z-10"><CopyButton text={code} /></div>
            <pre className="max-h-[560px] overflow-auto p-5 font-mono text-[12px] leading-relaxed"><code>{code || '// source not available yet'}</code></pre>
          </div>
        )}
      </section>

      <DocList title="When to use" items={entry.whenToUse} />
      <DocList title="When not to use" items={entry.whenNotToUse} />
      {entry.api?.map((api) => (
        <section key={api.name} className="mt-10">
          <h2 className="text-[17px] font-semibold tracking-tight">API reference</h2>
          <h3 className="mt-3 font-mono text-[13px]">{api.name}</h3>
          <div className="mt-2 overflow-x-auto rounded-xl bg-card shadow-aui-card">
            <table className="w-full text-left text-[13px]">
              <thead className="text-muted-foreground"><tr>{['Prop', 'Type', 'Default', 'Description'].map((h) => <th key={h} className="border-b px-3 py-2 font-medium">{h}</th>)}</tr></thead>
              <tbody>{api.props.map((p) => <tr key={p.prop} className="align-top"><td className="border-b px-3 py-2 font-mono text-[12px]">{p.prop}</td><td className="border-b px-3 py-2 font-mono text-[12px] text-subtle-foreground">{p.type}</td><td className="border-b px-3 py-2 text-muted-foreground">{p.default ?? '–'}</td><td className="border-b px-3 py-2 text-subtle-foreground">{p.description}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      ))}
      <DocList title="Accessibility" items={entry.accessibility} />
      <DocList title="Motion" items={entry.motion} />
      <DocList title="Responsive behavior" items={entry.responsive} />
      {entry.evaluation?.notes?.length ? <DocList title={`Evaluator report (round ${entry.evaluation.round}, ${entry.evaluation.date})`} items={entry.evaluation.notes} /> : null}
      <section className="mt-12 flex justify-between gap-3 border-t pt-6 text-[13px]">
        {related.map((r) => <a key={r.slug} href={link(r.slug)} className="text-subtle-foreground hover:text-foreground">{r.slug === entries[index - 1]?.slug ? '← ' : ''}{r.title}{r.slug === entries[index + 1]?.slug ? ' →' : ''}</a>)}
      </section>
    </article>
  );
}

export function AgentsApp() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => { const on = () => { setHash(location.hash); window.scrollTo(0, 0); }; addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  const parts = HASH ? ['agents-ui', ...hash.replace(/^#\/?/, '').split('/').filter(Boolean)] : location.pathname.replace(/\/+$/, '').split('/').filter(Boolean); // ['agents-ui', ...]
  if (parts[1] === 'stage' && parts[2]) return <Harness slug={parts[2]} />;
  return <Showcase slug={parts[1]} />;
}

function Showcase({ slug }: { slug?: string }) {
  const entry = slug ? findEntry(slug) : undefined;
  const [theme, setThemeState] = useState<Theme>(readTheme);
  const [open, setOpen] = useState(false);
  const setTheme = (t: Theme) => { setThemeState(t); localStorage.setItem('iffectui.agents.theme', t); };
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
    document.title = entry ? `${entry.title} · iffectUI agents` : 'iffectUI agents';
  }, [theme, entry]);
  return (
    <TooltipProvider delayDuration={300}>
      <div className={cn('aui min-h-screen bg-[#f5f5f5] dark:bg-[#0c0c0d]', theme === 'dark' && 'dark')} data-theme={theme}>
        <Sidebar current={entry?.slug} open={open} onClose={() => setOpen(false)} />
        <div className="lg:pl-[248px]">
          <div className="min-h-screen p-0 lg:py-2 lg:pr-2">
            <main id="content" className="min-h-[calc(100vh-16px)] bg-[#fcfcfc] dark:bg-[#121213] lg:rounded-[14px] lg:shadow-aui-card">
              <header className="sticky top-0 z-20 flex h-12 items-center justify-between gap-2 px-3 backdrop-blur lg:rounded-t-[14px]">
                <Button variant="ghost" size="icon" className="size-8 lg:invisible" aria-label="Open navigation" onClick={() => setOpen(true)}><PanelLeftIcon className="size-4" /></Button>
                <ThemeToggle theme={theme} setTheme={setTheme} />
              </header>
              {entry ? <Detail key={entry.slug} entry={entry} theme={theme} /> : <Library theme={theme} />}
            </main>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
