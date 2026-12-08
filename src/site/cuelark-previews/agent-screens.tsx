import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Activity, Bot, ChevronDown, CircleHelp, FileText, LayoutGrid, List, Plus, Workflow, X } from 'lucide-react';
import { Badge } from '@cuelark/ui/badge';
import { Button } from '@cuelark/ui/button';
import { Card } from '@cuelark/ui/card';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@cuelark/ui/collapsible';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger, DialogClose } from '@cuelark/ui/dialog';
import { Empty, EmptyTitle, EmptyDescription } from '@cuelark/ui/empty';
import { Input } from '@cuelark/ui/input';
import { RadioGroup, RadioGroupCard } from '@cuelark/ui/radio-group';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@cuelark/ui/sheet';
import { Skeleton } from '@cuelark/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@cuelark/ui/tabs';
import { Task } from '@cuelark/ui/task';
import { Textarea } from '@cuelark/ui/textarea';
import { Timeline, TimelineItem, TimelineTime } from '@cuelark/ui/timeline';
import type { Theme, Variant } from '../catalog';
import './agent-screens.css';

type AgentStatus = 'working' | 'idle' | 'paused';
type Agent = {
  id: string; name: string; role: string; color: string; model: string; status: AgentStatus;
  doing?: string; lastRun?: string; runs: number; cost: number; daily?: number[];
  owner?: string; instructions?: string; skills?: string[]; apps?: string[];
  recent?: { title: string; state: string; at: string }[];
};

const agentSample: Agent[] = [
  { id: 'builder', name: 'Builder', role: 'Writes and ships code', status: 'working', doing: 'Running the migration on staging', color: '#0099ff', model: 'Opus 5.5', runs: 38, cost: 46.20, daily: [2,5,3,4,2,2,5,9,3,8,8,3,4,3], apps: ['GitHub','Linear','Slack'], instructions: 'Work in the Fieldwork monorepo. Keep changes small and write tests before shipping. Ask for approval before deploying to production. Dry-run migrations against staging and share the results before touching user data.', skills: ['Code review','Release notes','Spreadsheet analysis'], recent: [{ title: 'Migrate users table', state: 'working', at: 'now' }, { title: 'Fix flaky checkout test', state: 'done', at: '3 hours ago' }, { title: 'Billing webhooks', state: 'done', at: 'yesterday' }] },
  { id: 'reviewer', name: 'Reviewer', role: 'Reviews pull requests', status: 'working', doing: 'Writing comments on PR #482', color: '#ad4bff', model: 'Sonnet 5.5', runs: 64, cost: 22, apps: ['GitHub','Slack'] },
  { id: 'writer', name: 'Writer', role: 'Drafts posts, emails and notes', status: 'working', doing: 'Drafting the release highlights', color: '#ef3899', model: 'Sonnet 5.5', runs: 27, cost: 12, apps: ['Drive','Slack','Gmail'] },
  { id: 'ops', name: 'Ops', role: 'Keeps data and tools tidy', status: 'idle', color: '#0aaf9f', model: 'GPT-6 mini', runs: 112, cost: 9, apps: ['HubSpot','Stripe','GitHub'], lastRun: 'Today' },
  { id: 'researcher', name: 'Researcher', role: 'Reads widely, writes cited briefs', status: 'idle', color: '#f98429', model: 'Gemini 3.8 Pro', runs: 9, cost: 32, apps: ['Notion','Drive'], lastRun: 'Yesterday' },
  { id: 'support', name: 'Support', role: 'Answers customer questions', status: 'paused', color: '#aaa', model: 'Grok 5', runs: 0, cost: 0, apps: ['Gmail','Slack'] },
].map(agent => ({ owner: 'Alex Morgan', ...agent })) as Agent[];

type TraceStep = {
  id: string; label: string; kind: 'llm' | 'tool' | 'agent'; start: number;
  duration?: number; depth?: number; app?: string; agent?: string; failed?: boolean;
  error?: string; tokens?: { in: number; out: number }; cost?: number; input?: string; output?: string;
};
type TraceRun = {
  id: string; title: string; agent: { id: string; name: string; color: string };
  model: string; startedAt: string; total?: number; steps: TraceStep[];
};

const runSample: TraceRun = {
  id: 'migration', title: 'Migrate users table', agent: { id: 'builder', name: 'Builder', color: '#2997ff' },
  model: 'Opus 5.5', startedAt: '12:49', total: 69.7, steps: [
    { id: 'plan', label: 'Plan the migration', kind: 'llm', start: 0, duration: 3.2, cost: .09, tokens: { in: 4200, out: 600 }, input: 'Plan a backward-compatible schema migration.', output: 'Split account data and preserve existing reads.' },
    { id: 'schema', label: 'Read the schema', kind: 'tool', app: 'GitHub', start: 3.2, duration: 1.4, input: 'db/schema.sql', output: 'Read the users table and its foreign keys.' },
    { id: 'history', label: 'Read 14 migrations', kind: 'tool', app: 'GitHub', start: 4.6, duration: 3.2 },
    { id: 'write', label: 'Write migration 0042', kind: 'llm', start: 7.8, duration: 6.3, cost: .41, tokens: { in: 18640, out: 2104 }, input: 'Write 0042_split_users with an up and a down step.\nCopy in batches of 5,000 and keep a view named users for old reads.', output: 'CREATE TABLE accounts (…);\n-- Copy existing rows in batches.\nCREATE VIEW users AS SELECT …;' },
    { id: 'pr', label: 'Open pull request #491', kind: 'tool', app: 'GitHub', start: 14.1, duration: .9 },
    { id: 'reviewer', label: 'Reviewer checks the diff', kind: 'agent', agent: 'Reviewer', start: 15.5, duration: 7.4 },
    { id: 'tests', label: 'Run the test suite', kind: 'tool', app: 'GitHub', start: 16, duration: 5.2, depth: 1 },
    { id: 'review', label: 'Write the review', kind: 'llm', start: 21.2, duration: 1.6, depth: 1 },
    { id: 'stage', label: 'Dry run on staging', kind: 'tool', app: 'Postgres', start: 24, duration: 5.1, failed: true, error: 'The staging migration timed out while waiting for a lock.', input: 'Dry-run migration 0042 against staging.', output: 'Lock timeout; transaction rolled back.' },
    { id: 'retry', label: 'Dry run on staging · retry', kind: 'tool', app: 'Postgres', start: 30.5, duration: 9.6 },
    { id: 'index', label: 'Add the missing index', kind: 'llm', start: 40.1, duration: 2.5 },
    { id: 'update', label: 'Update pull request #491', kind: 'tool', app: 'GitHub', start: 42.6, duration: .9 },
    { id: 'tests-again', label: 'Run the test suite again', kind: 'tool', app: 'GitHub', start: 44, duration: 5.4 },
    { id: 'guard', label: 'Guard checks the data rules', kind: 'agent', agent: 'Guard', start: 50, duration: 7.4 },
    { id: 'logs', label: 'Scan the logs for personal data', kind: 'tool', app: 'Postgres', start: 50.2, duration: 3.4, depth: 1 },
    { id: 'access', label: 'Check the access rules', kind: 'tool', app: 'GitHub', start: 53.6, duration: 3.2, depth: 1 },
    { id: 'final', label: 'Dry run on staging · final', kind: 'tool', app: 'Postgres', start: 62, duration: 7.7 },
  ] satisfies TraceStep[],
};

const postTabs = [
  { id: 'schedule', title: 'Every Monday', list: 'Scheduled runs', icon: '◷' },
  { id: 'read', title: 'Read ideas', list: 'Ideas read', icon: '▤' },
  { id: 'write', title: 'Write post', list: 'Posts written', icon: '⠿' },
  { id: 'check', title: 'Check post', list: 'Posts checked', icon: '◇' },
  { id: 'save', title: 'Save to sheet', list: 'Posts saved', icon: '▤' },
];
const postItems = [
  { id: '2', title: 'Brewing at home: 3 mistakes', brief: 'Share three common mistakes and how to avoid them.', post: 'Better coffee starts with fresh beans, a consistent grind, and a scale. Change one thing at a time to find what works for you.', chars: 168 },
  { id: '3', title: 'Meet the roaster', brief: 'Introduce the roaster and describe the current seasonal blend.', post: 'Meet the person behind our seasonal blend. From first crack to the final cup, every batch is tasted and adjusted in the roastery.', chars: 178 },
  { id: '4', title: 'Holiday gift guide', brief: 'Gift ideas for coffee lovers under $30 – list them all with prices', post: 'Still looking for a gift? Here are 14 ideas under $30 for the coffee lover in your life: 1. Hand grinder – $28. 2. Pour-over kit – $24. 3. Ethiopia Guji, 250 g – $16. 4. Travel mug – $22. 5. Cupping spoon – $12. 6. Milk frother – $19. 7. Coffee scale – $26. 8. …', chars: 2412 },
];
const shorterPost = 'Five gifts for the coffee lover: hand grinder ($28), pour-over kit ($24), Ethiopia Guji ($16), travel mug ($22), and cupping spoon ($12). More ideas at the link in bio.';
const previousPost = "Please provide the idea, platform and notes you'd like this post to cover, and I'll write it for you.";

type TaskRecord = { title: string; project: string; status: string; steps: string; time: string; artifacts: string[]; question?: string; done?: boolean; fresh?: boolean };
const projects = ['Northwind', 'Platform', 'Evalkit'];
const make = (project: number, title: string, status: string, steps: string, time: string, artifacts: string[], question?: string): TaskRecord => ({ project: projects[project], title, status, steps, time, artifacts, question, done: status.startsWith('Done') });
const tasks = [
  make(0, 'Ingest pipeline', 'Picking a queue', '2/4', '4m', ['ingest-design.md', 'load-test-results.csv', 'event-schema.json', 'staging'], 'Which queue should the ingest service use?'),
  make(0, 'Client dashboard', 'Choosing an empty state', '1/3', '18m', ['dashboard.md', 'empty-state.png', 'metrics.csv'], 'Which empty state should the dashboard use?'),
  make(0, 'Weekly update', 'Ready to send', '2/3', '42m', ['weekly-update.md'], 'Is the weekly update ready to send?'),
  make(0, 'Onboarding emails', 'Writing the draft', '1/3', '12m', ['onboarding.md']),
  make(1, 'Billing webhooks', 'Deploying to staging', '3/4', '6m', ['webhooks.md', 'staging']),
  make(1, 'API migration', 'Deciding the v1 end date', '2/4', '3h', ['migration.md', 'clients.csv'], 'When should v1 end?'),
  make(1, 'Support triage', 'Rolling out to all queues', '2/3', '25m', ['triage.md', 'queues.csv']),
  make(2, 'Launch post', 'Picking the tone', '1/4', '1h', ['launch.md', 'brief.md'], 'Which tone should the launch post use?'),
  make(2, 'Benchmark suite', 'Running the evals', '3/5', '2m', ['results.csv']),
  make(0, 'Usage page', 'Done · Sat', '3/3', '2d', ['usage.md']),
  make(1, 'Auth refactor', 'Done · Yesterday', '2/2', '1d', ['auth.md']),
  make(1, 'Rate limits', 'Done · Thu', '2/2', '4d', ['limits.md']),
  make(2, 'Docs site', 'Done · Fri', '3/3', '3d', ['docs.md']),
];
const designText = "# Ingest design\n\nKeep a day of Northwind order events so they can be replayed after a bad deploy.";

const apps = {
  Gmail: ['M', '#bd4337'], Stripe: ['S', '#6654ec'], Slack: ['#', '#78619c'], GitHub: ['◈', '#393b41'], Calendar: ['31', '#2167cb'], Drive: ['△', '#18764a'],
} as const;
type App = keyof typeof apps;
type Step = { id: string; day: 'Today' | 'Yesterday'; time: string; app: App; text: string; task: string; taskId: string; approval: 'auto' | 'approved'; how?: string; final?: string; undone?: boolean };
const activitySample: Step[] = [
  { id: 'weekly', day: 'Today', time: '12:38', app: 'Gmail', text: 'Sent the weekly update to Priya Shah', task: 'Weekly update', taskId: '2', approval: 'approved', how: 'Recalls the email – it’s still unread' },
  { id: 'refund', day: 'Today', time: '12:12', app: 'Stripe', text: 'Refunded 38 € to Hannah Kim', task: 'Billing webhooks', taskId: '4', approval: 'auto', final: 'A refund that has already been issued can’t be reversed.' },
  { id: 'staging', day: 'Today', time: '11:46', app: 'Slack', text: 'Posted the staging link in #platform', task: 'Billing webhooks', taskId: '4', approval: 'auto', how: 'Removes the message from #platform' },
  { id: 'pull', day: 'Today', time: '11:15', app: 'GitHub', text: 'Opened pull request #482 – Retry failed billing webhooks', task: 'Billing webhooks', taskId: '4', approval: 'auto', how: 'Closes pull request #482' },
  { id: 'booked', day: 'Today', time: '09:50', app: 'Calendar', text: 'Booked a review call with Tom Becker for Thursday 10:30', task: 'Onboarding emails', taskId: '3', approval: 'approved', how: 'Cancels the calendar event' },
  { id: 'document', day: 'Today', time: '08:50', app: 'Drive', text: 'Created “Northwind – ingest design” in Clients', task: 'Ingest pipeline', taskId: '0', approval: 'auto', how: 'Moves the document to the trash' },
  { id: 'merged', day: 'Yesterday', time: '10:50', app: 'GitHub', text: 'Merged #479 – Move our apps to API v2', task: 'API migration', taskId: '5', approval: 'approved', final: 'The change has already been merged.' },
  { id: 'reminder', day: 'Yesterday', time: '07:50', app: 'Gmail', text: 'Sent an invoice reminder to Lumen Studio', task: 'Billing webhooks', taskId: '4', approval: 'approved', undone: true },
  { id: 'keys', day: 'Yesterday', time: '05:50', app: 'Slack', text: 'Asked Tom Becker for the staging keys', task: 'Billing webhooks', taskId: '4', approval: 'approved', final: 'The message has already been read.' },
];

type ScreenProps = { theme: Theme; variant: Variant; miniature?: boolean };
const routes = [
  ['agents', 'Agents', Bot], ['agent-run-detail', 'Run Detail', Workflow],
  ['agent-step-inspector', 'Step Inspector', FileText], ['agent-tasks', 'Tasks', List],
  ['agent-activity', 'Activity', Activity],
] as const;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const modeFromURL = () => new URLSearchParams(window.location.search).get('state');
const euros = (value: number) => `€${value.toFixed(2)}`;
const isEditing = (target: EventTarget | null) => target instanceof Element && !!target.closest('input,textarea,select,[contenteditable=true]');

function Screen({ slug, theme, miniature, children }: ScreenProps & { slug: string; children: ReactNode }) {
  return <section className="cl-agent-screen" data-theme={theme} data-mini={miniature || undefined}>
    <nav className="cl-agent-nav" aria-label="Agent workspace">
      <div className="cl-agent-brand"><span aria-hidden="true">F</span><strong>Fieldwork</strong></div>
      <div className="cl-agent-links">{routes.map(([key, label, Icon]) => miniature
        ? <span key={key} aria-current={key === slug ? 'page' : undefined}><Icon />{label}</span>
        : <Button asChild key={key} variant="ghost" size="sm" ping={false}><a href={`/screens/${key}`} aria-current={key === slug ? 'page' : undefined}><Icon />{label}</a></Button>)}</div>
      <div className="cl-agent-user"><span aria-hidden="true">AM</span>Alex Morgan</div>
    </nav><div className="cl-agent-workspace">{children}</div>
  </section>;
}

function ScreenHeading({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <header className="cl-agent-heading"><div><p className="cue-label">Workspace</p><h2>{title}</h2><p>{description}</p></div>{children && <div className="cl-agent-actions">{children}</div>}</header>;
}

function useCompact() {
  const ref = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState<boolean>();
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setCompact(node.clientWidth < 570);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, compact };
}

function Detail({ label, compact, onClose, restoreFocus, children, theme }: { label: string; compact?: boolean; onClose: () => void; restoreFocus: () => void; children: ReactNode; theme: Theme }) {
  if (compact) return <Sheet open onOpenChange={open => { if (!open) onClose(); }}>
    <SheetContent side="bottom" data-theme={theme} className="cl-agent-sheet" aria-describedby={undefined} onCloseAutoFocus={e => { e.preventDefault(); restoreFocus(); }}>
      <SheetHeader><SheetTitle>{label}</SheetTitle></SheetHeader><SheetBody>{children}</SheetBody>
    </SheetContent>
  </Sheet>;
  return <aside className="cl-agent-detail" aria-label={label}>
    <header><span className="cue-label">{label}</span><Button size="icon-sm" variant="ghost" ping={false} aria-label={`Close ${label.split(' ')[0].toLowerCase()}`} onClick={() => { onClose(); restoreFocus(); }}><X /></Button></header>
    <div className="cl-agent-detail-body">{children}</div>
  </aside>;
}

function NoResults({ title, children }: { title: string; children?: ReactNode }) {
  return <Empty className="cl-agent-empty"><EmptyTitle>{title}</EmptyTitle>{children && <EmptyDescription>{children}</EmptyDescription>}</Empty>;
}

function Loading({ label }: { label: string }) {
  return <div aria-busy="true" role="status"><span className="sr-only">{label}</span>{[0, 1, 2].map(i => <Skeleton className="cl-agent-skeleton" key={i} />)}</div>;
}

function moveRow(event: KeyboardEvent, scope: HTMLElement | null, selector: string) {
  const rows = Array.from(scope?.querySelectorAll<HTMLElement>(selector) ?? []);
  const current = rows.indexOf(event.currentTarget as HTMLElement);
  const key = event.key.toLowerCase();
  let next = current;
  if (key === 'home') next = 0;
  else if (key === 'end') next = rows.length - 1;
  else if (['j', 'arrowdown', 'arrowright'].includes(key)) next = Math.min(rows.length - 1, current + 1);
  else if (['k', 'arrowup', 'arrowleft'].includes(key)) next = Math.max(0, current - 1);
  else return;
  event.preventDefault();
  rows[next]?.focus();
}

const agentFilters = [['all', 'All agents'], ['working', 'Working'], ['idle', 'Idle'], ['paused', 'Paused']] as const;
function AgentStatus({ status }: { status: Agent['status'] }) {
  return <Badge size="sm" dot variant={status === 'working' ? 'success' : status === 'paused' ? 'warning' : 'neutral'}>{agentFilters.find(([key]) => key === status)?.[1]}</Badge>;
}

function NewAgent({ theme, disabled, onCreate }: { theme: Theme; disabled: boolean; onCreate: (agent: Agent) => void }) {
  const uid = useId();
  const form = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [model, setModel] = useState('Sonnet 5.5');
  const [color, setColor] = useState('#0099ff');
  return <Dialog open={open} onOpenChange={next => {
    if (next) { setName(''); setRole(''); setModel('Sonnet 5.5'); setColor('#0099ff'); }
    setOpen(next);
  }}>
    <DialogTrigger asChild><Button size="sm" disabled={disabled}><Plus />New agent</Button></DialogTrigger>
    <DialogContent data-theme={theme} className="cl-agent-dialog" onKeyDown={event => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); form.current?.requestSubmit(); }
    }}>
      <DialogTitle>New agent</DialogTitle><DialogDescription>Give it a job, then choose a model and color.</DialogDescription>
      <form ref={form} className="cl-agent-form" onSubmit={event => {
        event.preventDefault();
        if (!name.trim()) return;
        onCreate({ id: crypto.randomUUID(), name: name.trim(), role: role.trim(), model, color, status: 'idle', runs: 0, cost: 0, apps: [] });
        setOpen(false);
      }}>
        <label htmlFor={`${uid}-name`}>Name</label><Input id={`${uid}-name`} required maxLength={80} placeholder="e.g. Scout" value={name} onChange={e => setName(e.target.value)} />
        <label htmlFor={`${uid}-role`}>What does it do?</label><Textarea id={`${uid}-role`} rows={2} maxLength={280} value={role} onChange={e => setRole(e.target.value)} />
        <label htmlFor={`${uid}-model`}>Model</label><select id={`${uid}-model`} value={model} onChange={e => setModel(e.target.value)}>{['Opus 5.5', 'Sonnet 5.5', 'Haiku 5.5', 'GPT-6', 'GPT-6 mini', 'Gemini 3.8 Pro', 'Gemini 3.8 Flash', 'Grok 5'].map(option => <option key={option}>{option}</option>)}</select>
        <label htmlFor={`${uid}-color`}>Color</label><select id={`${uid}-color`} value={color} onChange={e => setColor(e.target.value)}>{[['Blue','#0099ff'],['Purple','#a64bed'],['Teal','#0baf9f'],['Pink','#ef3899'],['Orange','#f98429'],['Yellow','#e9aa00']].map(([label, value]) => <option key={value} value={value}>{label}</option>)}</select>
        <DialogFooter><DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose><Button type="submit" disabled={!name.trim()}>Create agent</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

function AgentsScreen(props: ScreenProps) {
  const { ref, compact } = useCompact();
  const [agents, setAgents] = useState(agentSample);
  const [selected, setSelected] = useState('builder');
  const [filter, setFilter] = useState('all');
  const [mode, setMode] = useState(modeFromURL() ?? 'data');
  const [view, setView] = useState('grid');
  const [showCompact, setShowCompact] = useState(false);
  const [notice, setNotice] = useState('');
  const lastRow = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const loading = mode === 'loading';
  const entries = mode === 'data' ? agents : mode === 'empty' ? agents.filter(agent => !agentSample.some(a => a.id === agent.id)) : [];
  const visible = entries.filter(agent => filter === 'all' || filter === agent.status);
  const active = entries.find(agent => agent.id === selected);
  return <Screen slug="agents" {...props}>
    <ScreenHeading title="Agents" description="Manage your team, models, and app access.">
      <NewAgent theme={props.theme} disabled={loading || !!props.miniature} onCreate={agent => { setAgents(old => [...old, agent]); setMode(mode === 'empty' ? 'empty' : 'data'); setFilter('all'); setSelected(agent.id); setShowCompact(false); }} />
    </ScreenHeading>
    <div ref={ref} className="cl-agent-split" data-detail={!!active && !compact}>
      <Tabs value={filter} onValueChange={setFilter} className="cl-agent-list">
        <div className="cl-agent-toolbar"><TabsList aria-label="Agent status">{agentFilters.map(([key, label]) => <TabsTrigger key={key} value={key}>{label} <span>{entries.filter(agent => key === 'all' || key === agent.status).length}</span></TabsTrigger>)}</TabsList>
          <RadioGroup value={view} onValueChange={setView} aria-label="View" orientation="horizontal" className="cl-agent-view">
            <RadioGroupCard value="grid" aria-label="Grid" title="Grid"><LayoutGrid size={15} /></RadioGroupCard><RadioGroupCard value="list" aria-label="List" title="List"><List size={15} /></RadioGroupCard>
          </RadioGroup>
        </div>
        <TabsContent value={filter}>{loading ? <Loading label="Loading agents" /> : visible.length ? <ul className="cl-agent-cards" data-view={view} ref={list}>
          {visible.map(agent => <li key={agent.id}><Button variant="outline" className="cl-agent-card" ping={false} aria-current={agent.id === active?.id || undefined} aria-label={`${agent.name}, ${agent.role || agent.model}`} data-agent-row onClick={e => { lastRow.current = e.currentTarget; setSelected(agent.id); setShowCompact(true); setNotice(''); }} onKeyDown={e => moveRow(e, list.current, '[data-agent-row]')}>
            <span className="cl-agent-identity"><span className="cl-agent-mark" style={{ color: agent.color }}><Bot size={18} /></span><span><strong>{agent.name}</strong><small>{agent.role}</small></span></span>
            <AgentStatus status={agent.status} /><span className="cl-agent-card-meta">{agent.model} · {agent.runs} runs · {euros(agent.cost)}</span>
          </Button></li>)}
        </ul> : <NoResults title={filter === 'all' ? 'No agents yet' : `No ${filter} agents`}>Agents work in the background and report back here.</NoResults>}</TabsContent>
      </Tabs>
      {active && (!compact || showCompact) && <Detail label="Agent details" compact={compact} theme={props.theme} onClose={() => { setSelected(''); setShowCompact(false); }} restoreFocus={() => lastRow.current?.focus()}>
        <h3>{active.name}</h3><p>{active.role}</p>
        <div className="cl-agent-actions"><Button size="sm" onClick={() => setNotice(`Message ${active.name} (demo only)`)}>Message</Button><Button size="sm" variant="outline" onClick={() => setAgents(old => old.map(a => a.id !== active.id ? a : { ...a, status: a.status === 'paused' ? 'idle' : 'paused' }))}>{active.status === 'paused' ? 'Resume' : 'Pause'}</Button></div>
        <dl className="cl-agent-facts"><dt>Status</dt><dd><AgentStatus status={active.status} />{active.status === 'working' && active.doing && <p>{active.doing}</p>}</dd><dt>Model</dt><dd>{active.model}</dd><dt>Runs</dt><dd>{active.runs} this week · {euros(active.cost)}</dd>{active.owner && <><dt>Reports to</dt><dd>{active.owner}</dd></>}</dl>
        {active.instructions && <Collapsible><CollapsibleTrigger asChild><Button size="sm" variant="outline">Instructions <ChevronDown /></Button></CollapsibleTrigger><CollapsibleContent><p>{active.instructions}</p></CollapsibleContent></Collapsible>}
        <h4>App access</h4><div className="cl-agent-actions">{active.apps?.length ? active.apps.map(app => <Badge key={app} variant="outline">{app}</Badge>) : <p>No apps yet</p>}</div>
        {!!active.skills?.length && <><h4>Skills</h4><div className="cl-agent-actions">{active.skills.map(skill => <Badge key={skill}>{skill}</Badge>)}</div></>}
        {!!active.recent?.length && <><h4>Recent tasks</h4><ul className="cl-agent-notes">{active.recent.map(task => <li key={task.title}>{task.title}<small>{task.at}</small></li>)}</ul></>}
        {notice && <p role="status">{notice}</p>}
      </Detail>}
    </div>
    {!props.miniature && <footer className="cl-agent-footer"><span>Demo state</span>{['data','loading','empty'].map(item => <Button key={item} variant="ghost" size="xs" aria-pressed={item === mode} onClick={() => setMode(item)}>{item[0].toUpperCase() + item.slice(1)}</Button>)}</footer>}
  </Screen>;
}

function Payload({ label, value }: { label: string; value?: string }) {
  const [status, setStatus] = useState('');
  return <Card className="cl-agent-payload"><header><h4>{label}</h4>{value && <Button size="xs" variant="outline" aria-label={`Copy ${label.toLowerCase()}`} onClick={async () => {
    try { await navigator.clipboard.writeText(value); setStatus('Copied'); }
    catch { setStatus('Copy unavailable'); }
  }}>{status || 'Copy'}</Button>}</header><pre dir="auto">{value || 'Empty'}</pre><span className="sr-only" role="status">{status}</span></Card>;
}

const kind = { llm: 'Thinking', tool: 'Tool call', agent: 'Sub-agent' };
function RunScreen(props: ScreenProps) {
  const { ref, compact } = useCompact();
  const mode = modeFromURL();
  const total = runSample.total ?? 0;
  const [elapsed, setElapsed] = useState<number | null>(() => !mode && !props.miniature && !reducedMotion() ? 14.5 : null);
  const [selected, setSelected] = useState('write');
  const [showCompact, setShowCompact] = useState(false);
  const [replays, setReplays] = useState(0);
  const lastRow = useRef<HTMLButtonElement>(null);
  const trace = useRef<HTMLElement>(null);
  const live = elapsed !== null;
  const loading = mode === 'loading';
  const steps = loading || mode === 'empty' ? [] : runSample.steps.filter(step => elapsed === null || step.start <= elapsed);
  const finished = (step: TraceStep) => elapsed === null || step.start + (step.duration ?? 0) <= elapsed;
  const complete = steps.filter(finished);
  const active = steps.find(step => step.id === selected);
  useEffect(() => {
    if (!live) return;
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = (now - previous) / 1000;
      previous = now;
      setElapsed(time => time === null || time + delta >= total ? null : time + delta);
    }, 100);
    return () => clearInterval(timer);
  }, [live, total]);
  return <Screen slug="agent-run-detail" {...props}>
    <ScreenHeading title={runSample.title} description={`${runSample.agent.name} · ${runSample.model} · Started ${runSample.startedAt}`}>
      <Badge dot variant={live ? 'success' : 'neutral'}>{live ? 'Running' : 'Done'}</Badge>
      {!loading && mode !== 'empty' && <Button size="sm" variant="outline" onClick={() => { if (live) setElapsed(null); else if (reducedMotion()) setReplays(n => n + 1); else setElapsed(0); }}>{live ? 'Stop' : 'Rerun'}</Button>}
    </ScreenHeading>
    <div ref={ref} className="cl-agent-split" data-detail={!!active && !compact}>
      <div className="cl-agent-list">
        <dl className="cl-agent-metrics">{[['Time', `${(elapsed ?? (mode === 'empty' ? 0 : total)).toFixed(1)}s`], ['Cost', euros(complete.reduce((n, s) => n + (s.cost ?? 0), 0))], ['Tokens', complete.reduce((n, s) => n + (s.tokens?.in ?? 0) + (s.tokens?.out ?? 0), 0).toLocaleString()], ['Steps', steps.length]].map(([label, value]) => <Card key={label}><dt>{label}</dt><dd>{loading ? '—' : value}</dd></Card>)}</dl>
        <section ref={trace} aria-label="Run trace" className="cl-agent-trace">
          <div className="cl-agent-toolbar"><strong>Trace</strong><div className="cl-agent-actions"><Badge>Thinking</Badge><Badge>Tool call</Badge><Badge>Sub-agent</Badge><Badge variant="destructive">Failed</Badge></div></div>
          {loading ? <Loading label="Loading run" /> : !steps.length ? <NoResults title={live ? 'Waiting for the first step…' : 'No steps yet'} /> : steps.map(step => {
            const running = live && !finished(step);
            const duration = running ? Math.max(0, elapsed - step.start) : step.duration ?? 0;
            const state = running ? 'running' : step.failed ? 'failed' : `${duration.toFixed(1)}s`;
            return <Button key={step.id} variant="ghost" className="cl-agent-trace-row" ping={false} aria-pressed={active?.id === step.id} aria-label={`${step.label}, ${kind[step.kind]}${step.app ? `, ${step.app}` : ''}, ${state}`} data-trace-row onClick={e => { lastRow.current = e.currentTarget; setSelected(step.id); setShowCompact(true); }} onKeyDown={e => moveRow(e, trace.current, '[data-trace-row]')}>
              <span style={{ paddingInlineStart: 10 * (step.depth ?? 0) }}>{step.label}</span><span className="cl-agent-trace-lane" aria-hidden="true"><i data-kind={!running && step.failed ? 'failed' : step.kind} style={{ insetInlineStart: `${step.start / total * 100}%`, width: `${duration / total * 100}%` }} /></span><span>{state}</span>
            </Button>;
          })}
        </section>
        <span className="sr-only" role="status">{replays > 0 && `Run replayed (${replays}).`}</span>
      </div>
      {active && (!compact || showCompact) && <Detail label="Step details" compact={compact} theme={props.theme} onClose={() => { setSelected(''); setShowCompact(false); }} restoreFocus={() => (lastRow.current ?? Array.from(trace.current?.querySelectorAll<HTMLButtonElement>('[data-trace-row]') ?? [])[steps.indexOf(active)])?.focus()}>
        <div key={active.id} className="cl-agent-stack"><h3>{active.label}</h3><p>{kind[active.kind]}{active.app && ` · ${active.app}`}</p>
          <Badge variant={finished(active) && active.failed ? 'destructive' : 'neutral'}>{!finished(active) ? 'Running' : active.failed ? 'Failed' : 'Done'}</Badge>
          <dl className="cl-agent-facts"><dt>Started</dt><dd>+{active.start.toFixed(1)}s</dd><dt>Took</dt><dd>{finished(active) ? `${active.duration?.toFixed(1) ?? '—'}s` : '—'}</dd>{active.tokens && <><dt>Tokens</dt><dd>{active.tokens.in.toLocaleString()} in · {active.tokens.out.toLocaleString()} out</dd></>}</dl>
          {finished(active) && active.error && <p className="cl-agent-warning">{active.error}</p>}
          <Payload label="Input" value={active.input} /><Payload label="Output" value={finished(active) ? active.output : undefined} />
        </div>
      </Detail>}
    </div>
  </Screen>;
}

function StepScreen(props: ScreenProps) {
  const { ref, compact } = useCompact();
  const [tab, setTab] = useState('write');
  const [index, setIndex] = useState(2);
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);
  const [compare, setCompare] = useState(false);
  const [fixed, setFixed] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [pending, setPending] = useState(false);
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');
  const [status, setStatus] = useState('');
  const timer = useRef<number>(0);
  const lastRow = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const item = postItems[index];
  const step = postTabs.find(entry => entry.id === tab)!;
  const gift = item.id === '4';
  const writing = tab === 'write';
  const problem = gift && !fixed && (writing || tab === 'check');
  const empty = modeFromURL() === 'empty' && !hasRun;
  const loading = modeFromURL() === 'loading';
  const post = fixed && gift ? shorterPost : item.post;
  const chars = (fixed && gift ? shorterPost.length : item.chars).toLocaleString();
  const reset = () => { setCompare(false); setReply(''); setQuestion(''); };
  function replay(all = false) {
    if (pending) return;
    const finish = () => { setPending(false); setHasRun(true); if ((gift || all) && (writing || tab === 'check')) setFixed(true); setStatus(`${step.title} ran again`); };
    if (reducedMotion()) finish();
    else { setPending(true); setStatus(`Running ${step.title} again`); timer.current = window.setTimeout(finish, 4500); }
  }
  const ask = (text: string) => { if (text.trim()) { setReply(text.trim()); setQuestion(''); } };
  const input = { schedule: 'Every Monday at 09:00', read: 'Content calendar', write: item.brief, check: post, save: post }[tab];
  const output = { schedule: '#1284', read: item.brief, write: post, check: problem ? 'Too long' : 'Ready', save: gift && !fixed ? 'Not saved' : 'Saved' }[tab];
  return <Screen slug="agent-step-inspector" {...props}>
    <ScreenHeading title="Weekly content posts" description="Run #1284 · Mon, Dec 7, 09:00"><Button size="sm" variant="outline" disabled={pending || loading} onClick={() => replay(true)}>{empty ? 'Run step' : 'Re-run step'}</Button></ScreenHeading>
    <Tabs value={tab} onValueChange={next => { setTab(next); setOpen(false); setClosed(false); reset(); }} className="cl-agent-step-tabs">
      <TabsList variant="underline" aria-label="Run steps">{postTabs.map((entry, i) => <TabsTrigger key={entry.id} value={entry.id}>{i + 1}. {entry.title}{!fixed && !empty && (i === 2 || i === 3) && <span className="cl-agent-dot" aria-label="Needs a fix" />}</TabsTrigger>)}</TabsList>
      <TabsContent value={tab}>
        <div className="cl-agent-split" ref={ref} data-detail={!compact && !loading && !empty && !closed}>
          <div className="cl-agent-list"><div className="cl-agent-toolbar"><strong>{step.list}</strong><Badge>{empty ? 0 : loading ? '—' : postItems.length}</Badge></div>
            {loading ? <Loading label="Loading step" /> : empty ? <NoResults title="No items yet" /> : <div ref={list} className="cl-agent-stack">{postItems.map((entry, i) => <Button key={entry.id} variant="outline" ping={false} className="cl-agent-post-row" aria-current={i === index || undefined} data-post-row onClick={e => { lastRow.current = e.currentTarget; if (index !== i) reset(); setIndex(i); setOpen(true); setClosed(false); }} onKeyDown={e => moveRow(e, list.current, '[data-post-row]')}>
              <Badge mono>{entry.id}</Badge><span><strong>{entry.title}</strong><small>{writing ? `${(fixed && entry.id === '4' ? shorterPost.length : entry.chars).toLocaleString()} characters` : entry.id === '4' && !fixed && tab === 'check' ? 'Too long' : 'Recorded'}</small></span>
            </Button>)}</div>}
          </div>
          {!loading && !empty && (!compact || open) && !closed && <Detail label="Item details" compact={compact} theme={props.theme} onClose={() => { setOpen(false); setClosed(true); }} restoreFocus={() => (lastRow.current?.isConnected ? lastRow.current : list.current?.querySelector<HTMLElement>('[aria-current="true"]'))?.focus()}>
            <h3>{item.title}</h3><Payload label="Input" value={input} />
            <Collapsible defaultOpen key={tab}><CollapsibleTrigger asChild><Button size="sm" variant="outline" className="cl-agent-disclosure">{writing ? 'What the agent did' : 'What it did'} <ChevronDown /></Button></CollapsibleTrigger><CollapsibleContent>
              <Timeline className="cl-agent-timeline">{(writing ? [['820ms', 'Looked at 6 past posts'], ['310ms', 'Read Brand voice'], ['286ms', gift ? 'Read 14 gift ideas' : 'Read the idea'], ['1.6s', 'Planned the post'], ['3.9s', 'Wrote the post']] : [['', step.title]]).map(([time, title]) => <TimelineItem key={title}>{time && <TimelineTime>{time}</TimelineTime>}<strong>{title}</strong></TimelineItem>)}</Timeline>
            </CollapsibleContent></Collapsible>
            <Card className="cl-agent-payload"><header><h4>Output</h4>{writing && gift && <Button size="xs" variant="outline" aria-pressed={compare} onClick={() => setCompare(!compare)}>{compare ? 'Comparing with #1283' : 'Compare with #1283'}</Button>}</header>
              {pending ? <Loading label="Running step" /> : <>{compare && <p><strong>Before:</strong> {previousPost}</p>}<p>{compare && <strong>Now: </strong>}{output}</p>{writing && <small>{chars} characters</small>}</>}
            </Card>
            {problem && !pending && <p className="cl-agent-warning">{writing ? 'Too long – Instagram cuts captions at 2,200 characters' : 'Stopped – over the caption limit'}</p>}
            <div className="cl-agent-actions">{writing && <Button size="sm" variant="outline" onClick={() => ask(problem ? 'Why is it so long?' : 'Why did you write it this way?')}><CircleHelp />Ask why</Button>}<Button size="sm" variant="outline" disabled={pending} onClick={() => replay()}>Re-run</Button></div>
            {writing && reply && <Card className="cl-agent-payload" aria-live="polite"><strong>{reply}</strong><p>{problem ? 'The brief asked for all 14 ideas with prices. That exceeded the 2,200-character limit.' : 'The draft follows the brief and the style of recent posts.'}</p>{problem && <Button size="sm" disabled={pending} onClick={() => replay()}>Re-run with the 5 best and a link in bio</Button>}</Card>}
            {writing && <form className="cl-agent-actions" onSubmit={e => { e.preventDefault(); ask(question); }}><Input size="sm" aria-label={`Ask the agent about row ${item.id}`} placeholder={`Ask about row ${item.id}…`} value={question} onChange={e => setQuestion(e.target.value)} /><Button size="sm" type="submit" disabled={!question.trim()}>Send</Button></form>}
          </Detail>}
        </div>
        <span role="status" className="sr-only">{status}</span>
      </TabsContent>
    </Tabs>
  </Screen>;
}

const taskSteps = [
  { label: 'Draft the event schema', status: 'done' }, { label: 'Load test at 20k a minute', status: 'done' },
  { label: 'Pick a queue', status: 'active' }, { label: 'Deploy to staging', status: 'todo' },
] as const;

function TasksScreen(props: ScreenProps) {
  const { ref, compact } = useCompact();
  const [entries, setEntries] = useState(() => tasks.map((item, i) => ({ ...item, id: String(i) })));
  const [view, setView] = useState('active');
  const [selected, setSelected] = useState(new URLSearchParams(location.search).get('task') ?? '0');
  const [showCompact, setShowCompact] = useState(!props.miniature && new URLSearchParams(location.search).has('task'));
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState('');
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState('');
  const [project, setProject] = useState(projects[0]);
  const [artifact, setArtifact] = useState('task');
  const [openArtifacts, setOpenArtifacts] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [handoff, setHandoff] = useState('');
  const tree = useRef<HTMLDivElement>(null);
  const lastRow = useRef<HTMLButtonElement>(null);
  const newButton = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const artifactTab = useRef<HTMLButtonElement>(null);
  const active = entries.find(item => item.id === selected);
  const groups = projects.map(name => ({ name, rows: entries.filter(item => item.project === name && !!item.done === (view === 'done')) })).filter(group => group.rows.length);
  const keys = groups.flatMap(({name, rows}) => [name, ...(folded.has(name) ? [] : rows.map(row => row.id))]);
  const tabStop = keys.includes(focus) ? focus : keys[0];
  const showDetail = !!active && (!compact || showCompact);
  function changeGroup(group: string, open: boolean) {
    setFolded(old => { const next = new Set(old); if (open) next.delete(group); else next.add(group); return next; });
  }
  function focusTask(key?: string) { if (key) tree.current?.querySelector<HTMLElement>(`[data-task-key="${key}"]`)?.focus(); }
  function treeKeys(e: KeyboardEvent<HTMLButtonElement>, group: string, id?: string) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      if (e.key === 'ArrowLeft') { if (id) focusTask(group); else changeGroup(group, false); }
      else if (!id) { if (folded.has(group)) changeGroup(group, true); else focusTask(keys[keys.indexOf(group) + 1]); }
      return;
    }
    moveRow(e, tree.current, '[data-task-key]');
  }
  function startTask() { setView('active'); setCreating(true); requestAnimationFrame(() => input.current?.focus()); }
  function create() {
    if (!draft.trim()) return;
    setEntries(old => [{ title: draft.trim(), project, status: 'Planning', steps: '', time: 'Now', artifacts: [], id: `new-${old.length}` }, ...old]);
    changeGroup(project, true); setDraft(''); setNotice(`Task created in ${project}`); input.current?.focus();
  }
  function showArtifact(name: string) { setOpenArtifacts(old => old.includes(name) ? old : [...old, name]); setArtifact(name); }
  function closeArtifact(name: string) {
    setOpenArtifacts(old => old.filter(key => key !== name));
    setArtifact('task'); requestAnimationFrame(() => artifactTab.current?.focus());
  }
  return <Screen slug="agent-tasks" {...props}>
    <div onKeyDown={e => { if (!e.defaultPrevented && !isEditing(e.target) && !e.metaKey && !e.ctrlKey && !e.altKey && /^[cn]$/i.test(e.key)) { e.preventDefault(); startTask(); } }}>
      <ScreenHeading title="Tasks" description="Track agent work by project and review its artifacts."><Button ref={newButton} size="sm" aria-keyshortcuts="C N" onClick={startTask}><Plus />New task</Button></ScreenHeading>
      <div ref={ref} className="cl-agent-split" data-detail={showDetail && !compact}>
        <Tabs value={view} onValueChange={next => { setView(next); setCreating(false); }} className="cl-agent-list">
          <div className="cl-agent-toolbar"><TabsList aria-label="Task status"><TabsTrigger value="active">Active</TabsTrigger><TabsTrigger value="done">Done</TabsTrigger></TabsList><Badge>{groups.reduce((sum, g) => sum + g.rows.length, 0)} tasks</Badge></div>
          <TabsContent value={view}>
            {creating && <form className="cl-agent-inline-form" onSubmit={e => { e.preventDefault(); create(); }} onKeyDown={e => { if (e.key === 'Escape') { setCreating(false); setDraft(''); newButton.current?.focus(); } }}>
              <Input ref={input} size="sm" aria-label="New task title" placeholder="Describe what you want done…" value={draft} onChange={e => setDraft(e.target.value)} /><select aria-label="Project for new task" value={project} onChange={e => setProject(e.target.value)}>{projects.map(name => <option key={name}>{name}</option>)}</select><Button size="sm" type="submit" disabled={!draft.trim()}>Create</Button>
            </form>}
            <div ref={tree} role="tree" aria-label="Tasks by project" className="cl-agent-tree">{groups.map(({ name, rows }) => <Collapsible key={name} role="none" open={!folded.has(name)} onOpenChange={open => changeGroup(name, open)}>
              <CollapsibleTrigger asChild><Button variant="ghost" size="sm" ping={false} role="treeitem" aria-level={1} data-task-key={name} tabIndex={tabStop === name ? 0 : -1} onFocus={() => setFocus(name)} onKeyDown={e => treeKeys(e, name)}><ChevronDown />{name}<Badge>{rows.length}</Badge></Button></CollapsibleTrigger>
              <CollapsibleContent role="group">{rows.map(item => <Button key={item.id} variant="ghost" ping={false} role="treeitem" aria-level={2} aria-selected={selected === item.id} data-task-key={item.id} tabIndex={tabStop === item.id ? 0 : -1} onFocus={() => setFocus(item.id)} onClick={e => {
                lastRow.current = e.currentTarget; setSelected(item.id); setShowCompact(true);
                if (selected !== item.id) { setArtifact('task'); setOpenArtifacts([]); setHandoff(''); }
              }} onKeyDown={e => treeKeys(e, name, item.id)}><span>{item.title} <small>· {item.status}</small></span>{item.question && <Badge size="sm" variant="warning">Needs you</Badge>}</Button>)}</CollapsibleContent>
            </Collapsible>)}</div>
            <span className="sr-only" role="status">{notice}</span>
          </TabsContent>
        </Tabs>
        {active && showDetail && <Detail label="Task details" compact={compact} theme={props.theme} onClose={() => { setSelected(''); setShowCompact(false); setArtifact('task'); setOpenArtifacts([]); setHandoff(''); }} restoreFocus={() => { if (lastRow.current?.isConnected) lastRow.current.focus(); else focusTask(tabStop); }}>
          <Tabs value={artifact} onValueChange={setArtifact}>
            <TabsList aria-label="Task panel tabs" variant="underline"><TabsTrigger ref={artifactTab} value="task">{active.title}</TabsTrigger>{openArtifacts.map(name => <TabsTrigger key={name} value={name} onKeyDown={e => { if (e.key === 'Delete') closeArtifact(name); }}>{name}</TabsTrigger>)}</TabsList>
            <TabsContent value="task" className="cl-agent-stack"><h3>{active.title}</h3>
              {active.id === '0' && <p>Take in Northwind’s order events and keep a day of them to replay after a bad deploy.</p>}
              {active.question && <Card className="cl-agent-payload"><Badge variant="warning">Needs you</Badge><p>{active.question}</p><Button size="sm" onClick={() => setHandoff('Inbox is outside this local demo.')}>Decide</Button></Card>}
              <dl className="cl-agent-facts"><dt>Status</dt><dd>{active.status}{active.steps && ` · ${active.steps} steps`}</dd><dt>Project</dt><dd>{active.project}</dd><dt>Updated</dt><dd>{active.time}</dd></dl>
              {active.id === '0' && <Task title="Steps" items={[...taskSteps]} />}
              {active.artifacts.length > 0 && <><h4>Artifacts</h4><div className="cl-agent-artifacts">{active.artifacts.map(name => <Button key={name} size="xs" variant="outline" onClick={() => showArtifact(name)}>{name}</Button>)}</div></>}
              <Button variant="outline" size="sm" onClick={() => setHandoff('Agent Orchestration is outside this local demo.')}>Show agents</Button>{handoff && <p role="note">{handoff}</p>}
            </TabsContent>
            {openArtifacts.map(name => <TabsContent key={name} value={name} className="cl-agent-stack"><header className="cl-agent-toolbar"><h3>{name}</h3><Button aria-label={`Close ${name}`} size="icon-sm" variant="ghost" onClick={() => closeArtifact(name)}><X /></Button></header><Textarea rows={7} aria-label={`Edit ${name}`} placeholder="Local artifact preview" value={edits[`${active.id}/${name}`] ?? (name === 'ingest-design.md' ? designText : '')} onChange={e => setEdits(old => ({ ...old, [`${active.id}/${name}`]: e.target.value }))} /></TabsContent>)}
          </Tabs>
        </Detail>}
      </div>
    </div>
  </Screen>;
}

const activityFilters = ['All', 'On its own', 'You approved', 'Undone'] as const;
const approvalRule = (item: Step) => item.approval === 'auto' ? 'On its own' : 'You approved';
const activityMatch = (item: Step, filter: string) => filter === 'All' || (filter === 'Undone' ? !!item.undone : approvalRule(item) === filter);

function ActivityScreen(props: ScreenProps) {
  const { ref, compact } = useCompact();
  const [items, setItems] = useState(activitySample);
  const [filter, setFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(activitySample[0].id);
  const [showCompact, setShowCompact] = useState(false);
  const [permissions, setPermissions] = useState(false);
  const [notice, setNotice] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const active = items.find(item => item.id === selected);
  const visible = items.filter(item => activityMatch(item, filter) && `${item.text} ${item.app} ${item.task} ${approvalRule(item)}`.toLowerCase().includes(query.trim().toLowerCase()));
  function focusRow(id: string) { feed.current?.querySelector<HTMLElement>(`[data-event-row="${id}"]`)?.focus(); }
  function undo(item: Step) {
    if (!item.how || item.final || item.undone) return;
    setItems(old => old.map(entry => entry.id !== item.id ? entry : { ...entry, undone: true }));
    setNotice(`Undone: ${item.text}`);
  }
  const renderUndo = (item: Step, fromFeed = false) => <Button size="xs" variant="outline" aria-label={`Undo: ${item.text}`} aria-keyshortcuts="U" onClick={() => { if (fromFeed) focusRow(item.id); undo(item); }}>↶ Undo</Button>;
  return <Screen slug="agent-activity" {...props}>
    <div onKeyDown={e => {
      if (e.defaultPrevented || isEditing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '/') { e.preventDefault(); search.current?.focus(); }
      if (/^u$/i.test(e.key) && e.target instanceof Element) { const id = e.target.closest<HTMLElement>('[data-event-row]')?.dataset.eventRow; const item = items.find(entry => entry.id === id) ?? active; if (item) undo(item); }
    }}>
      <ScreenHeading title="Activity" description="Review what agents did and which actions can be undone." />
      <div ref={ref} className="cl-agent-split" data-detail={!!active && !compact}><section className="cl-agent-list" aria-label="Activity feed">
        <Tabs value={filter} onValueChange={setFilter}>
          <div className="cl-agent-toolbar"><TabsList aria-label="Activity filters">{activityFilters.map(label => <TabsTrigger key={label} value={label}>{label} <span>{items.filter(item => activityMatch(item, label)).length}</span></TabsTrigger>)}</TabsList></div>
          <Input ref={search} type="search" size="sm" aria-label="Search activity" aria-keyshortcuts="/" placeholder="Search activity" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => {
            if (e.key === 'Escape') { if (query) e.preventDefault(); setQuery(''); } else if (e.key === 'ArrowDown' && visible[0]) { e.preventDefault(); focusRow(visible[0].id); }
          }} />
          <TabsContent value={filter}><div ref={feed}>{(['Today', 'Yesterday'] as const).map(day => {
            const group = visible.filter(item => item.day === day);
            return group.length ? <section className="cl-agent-day" key={day}><h3>{day} <Badge size="sm">{group.length}</Badge></h3><Timeline className="cl-agent-timeline">{group.map(item => <TimelineItem key={item.id}>
              <TimelineTime>{item.time}</TimelineTime><div className="cl-agent-event"><Button variant="ghost" ping={false} data-event-row={item.id} data-undone={!!item.undone} aria-current={selected === item.id || undefined} aria-label={`${item.text}, ${item.app}, ${item.task}, ${approvalRule(item)}${item.undone ? ', Undone' : item.final ? ', Final' : ''}`} onKeyDown={e => moveRow(e, feed.current, '[data-event-row]')} onClick={() => { setSelected(item.id); setShowCompact(true); setPermissions(false); }}><span><strong>{item.text}</strong><small>{item.app} · {item.task} · {approvalRule(item)}</small></span></Button>
                {item.undone ? <Badge size="sm">Undone</Badge> : item.final ? <Badge size="sm">Final</Badge> : renderUndo(item, true)}</div>
            </TimelineItem>)}</Timeline></section> : null;
          })}{!visible.length && <NoResults title="No matching activity" />}</div></TabsContent>
          <span className="sr-only" role="status">{notice}</span>
        </Tabs>
      </section>
      {active && (!compact || showCompact) && <Detail label="Step details" compact={compact} theme={props.theme} onClose={() => { setSelected(''); setShowCompact(false); }} restoreFocus={() => visible.some(item => item.id === active.id) ? focusRow(active.id) : search.current?.focus()}>
        <h3>{active.text}</h3><p>{active.app}</p>
        <dl className="cl-agent-facts"><dt>When</dt><dd>{active.day} {active.time}</dd><dt>Task</dt><dd>{props.miniature ? active.task : <Button asChild variant="link" size="xs"><a href={`/screens/agent-tasks?task=${active.taskId}`} aria-label={`Open task: ${active.task}`}>{active.task} ›</a></Button>}</dd></dl>
        <Card className="cl-agent-payload"><h4>What happened</h4><p>{active.id === 'weekly' ? 'Hi Priya – three things shipped this week, and one needs your answer: the v1 end date. Details below.' : active.text}</p></Card>
        <Card className="cl-agent-payload"><h4>Why it could</h4><Badge dot variant={active.approval === 'approved' ? 'success' : 'neutral'}>{approvalRule(active)}</Badge><Button size="xs" variant="outline" aria-expanded={permissions} onClick={() => setPermissions(!permissions)}>Permissions</Button>{permissions && <p role="note">Permissions is outside this local demo.</p>}</Card>
        <Card className="cl-agent-payload"><h4>Taking it back</h4>{active.undone ? <Badge>Undone</Badge> : active.final ? <><Badge>Final</Badge><p>{active.final}</p></> : <><p>{active.how}</p>{renderUndo(active)}</>}</Card>
      </Detail>}</div>
    </div>
  </Screen>;
}

export default {
  agents: AgentsScreen,
  'agent-run-detail': RunScreen,
  'agent-step-inspector': StepScreen,
  'agent-tasks': TasksScreen,
  'agent-activity': ActivityScreen,
};
