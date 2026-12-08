import { useEffect, useMemo, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';

type Props = { ui: Record<string, any>; theme: 'light' | 'dark' };
const stack: CSSProperties = { display: 'grid', gap: 14, minWidth: 0 };
const row: CSSProperties = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 };
const spread: CSSProperties = { ...row, justifyContent: 'space-between' };
const muted: CSSProperties = { fontSize: 12, opacity: .72 };
const title: CSSProperties = { fontSize: 14, fontWeight: 600 };
const rule = '1px solid color-mix(in srgb, currentColor 15%, transparent)';
const plainButton: CSSProperties = { font: 'inherit', color: 'inherit', background: 'none', border: 0, padding: 0, cursor: 'pointer' };
const sectionLabel: CSSProperties = { ...muted, fontWeight: 650, letterSpacing: '.04em', textTransform: 'uppercase' };

function Demo({ children, width = 440 }: { children: ReactNode; width?: number }) {
  return <div style={{ ...stack, width: '100%', maxWidth: width }}>{children}</div>;
}

function Glyph({ path }: { path: string }) {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>;
}

const people = [
  { name: 'Mara Lindqvist', detail: 'Design lead', status: 'online' },
  { name: 'Jonas Weber', detail: 'Reviewing PR #482', status: 'away' },
  { name: 'Priya Raman', detail: 'In a call until 15:30', status: 'busy' },
  { name: 'Christopher Montgomery III', detail: 'Joined yesterday' },
];
function AvatarPreview({ ui }: Props) {
  const { Avatar, AvatarGroup } = ui;
  return <Demo width={330}>
    <div style={{ ...spread, paddingBottom: 12, borderBottom: rule }}>
      <strong style={title}>Release 4.2</strong>
      <AvatarGroup max={3} total={8}>{people.map(({ name }) => <Avatar key={name} name={name} />)}</AvatarGroup>
    </div>
    {people.map(({ name, detail, status }) => <div key={name} style={row}>
      <Avatar name={name} status={status} size={32} />
      <div><div style={title}>{name}</div><div style={muted}>{detail}</div></div>
    </div>)}
    <div style={row}><Avatar name="Triage agent" kind="agent" working size={32} /><div><div style={title}>Triage agent</div><div style={muted}>Writing a summary for 14 tickets</div></div></div>
    <div style={row}><Avatar name="Northwind" shape="square" size={32} /><div><div style={title}>Northwind</div><div style={muted}>Workspace · 24 members</div></div></div>
  </Demo>;
}

const runs = [
  ['Sync invoices to billing-api', 'Started 2 min ago', 'Running', 'info'],
  ['Draft replies for 14 tickets', 'Waiting since 10:42', 'Needs you', 'warning'],
  ['Weekly usage report', 'Finished in 3m 12s', 'Done', 'success'],
  ['Migrate webhooks to v2', 'Rate limited by GitHub', 'Failed', 'danger'],
  ['Re-index the help center', 'Tomorrow at 06:00', 'Scheduled', 'neutral'],
  ['Clean up stale branches', 'Paused by Mara', 'Paused', 'neutral'],
];
function BadgePreview({ ui }: Props) {
  const { Badge } = ui;
  return <Demo>
    <div style={spread}><div style={row}><span style={sectionLabel}>Runs</span><Badge count={runs.length} /></div><div style={row}><Badge tone="warning" dot>Needs you</Badge><Badge count={104} tone="warning" /></div></div>
    <div style={{ borderBlock: rule }}>{runs.map(([label, detail, status, tone], index) => <div key={label} style={{ ...spread, paddingBlock: 8, borderTop: index ? rule : undefined }}>
      <div><div style={title}>{label}</div><div style={muted}>{detail}</div></div><Badge tone={tone} dot live={status === 'Running'}>{status}</Badge>
    </div>)}</div>
    <div style={row}><span style={title}>Triage agent</span><Badge tone="purple">Beta</Badge></div>
  </Demo>;
}

const trail = ['Acme', 'Operations', 'Support', 'Runs', 'Run #4821 · Summarise Q3 support tickets and draft a fix plan for the export timeout'];
function BreadcrumbPreview({ ui }: Props) {
  const [level, setLevel] = useState(trail.length - 1);
  return <Demo width={520}>
    <ui.Breadcrumb maxItems={4} separator="slash" items={trail.slice(0, level + 1).map((label, index) => ({ label, onClick: () => setLevel(index) }))} />
    <div style={{ ...stack, gap: 5 }}>
      <div style={{ fontSize: 20, fontWeight: 650 }}>{trail[level]}</div>
      <div style={muted}>{level === trail.length - 1 ? 'Finished 4 min ago · 23 tool calls' : 'You moved up to this level.'}</div>
    </div>
    {level < trail.length - 1 && <button type="button" style={{ ...plainButton, justifySelf: 'start', textDecoration: 'underline' }} onClick={() => setLevel(trail.length - 1)}>Return to run #4821</button>}
  </Demo>;
}

function ButtonPreview({ ui }: Props) {
  const { Button } = ui;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('Try a button to see its feedback.');
  const [items, setItems] = useState(0);
  useEffect(() => {
    if (!busy) return;
    const timer = window.setTimeout(() => { setBusy(false); setMessage('Demo upload complete.'); }, 950);
    return () => window.clearTimeout(timer);
  }, [busy]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage('Preview link copied.');
    } catch {
      setMessage('Clipboard unavailable.');
    }
  }
  return <Demo>
    <div style={sectionLabel}>Styles</div>
    <div style={row}>
      <Button onClick={() => setMessage('Changes saved in this demo.')}>Save changes</Button>
      <Button variant="secondary" onClick={() => setMessage('Secondary action selected.')}>Secondary</Button>
      <Button variant="ghost" onClick={() => setMessage('Ghost action selected.')}>Ghost</Button>
      <Button variant="destructive" onClick={() => { setItems(0); setMessage(items ? 'Demo items removed.' : 'No demo items to remove.'); }}>Delete</Button>
    </div>
    <div style={sectionLabel}>Icons and sizes</div>
    <div style={row}>
      <Button size="sm" variant="secondary" icon={<Glyph path="M12 5v14M5 12h14" />} onClick={() => { setItems(items + 1); setMessage(`Demo items: ${items + 1}`); }}>Add item</Button>
      <Button iconRight={<Glyph path="M4 12h15m-6-6 6 6-6 6" />} onClick={() => setMessage('Ready for the next step.')}>Continue</Button>
      <Button size="lg" variant="secondary" onClick={() => setMessage('Large button selected.')}>Large</Button>
    </div>
    <div style={sectionLabel}>Feedback and states</div>
    <div style={row}>
      <Button variant="secondary" onClick={copy}>Copy link</Button>
      <Button loading={busy} onClick={() => { setMessage('Uploading a demo file…'); setBusy(true); }}>Upload file</Button>
      <Button disabled>Disabled</Button>
    </div>
    <div role="status" style={muted}>{message}</div>
  </Demo>;
}

function CardPreview({ ui }: Props) {
  const { Card, CardHeader, CardContent, CardFooter } = ui;
  const [mode, setMode] = useState('Draft only');
  const [open, setOpen] = useState(false);
  return <Demo>
    <Card>
      <CardHeader title="Support triage" description="Sorts new tickets and drafts the first reply" />
      <CardContent><dl style={{ ...spread, margin: 0 }}>{[['Tickets', '142'], ['Resolved', '96%'], ['Spent today', '$4.20']].map(([name, value]) => <div key={name}><dt style={muted}>{name}</dt><dd style={{ ...title, margin: 0 }}>{value}</dd></div>)}</dl>
      {open && <p style={{ ...muted, marginBottom: 0 }}>Recent activity: classified 12 tickets and prepared 4 replies.</p>}</CardContent>
      <CardFooter><div style={{ ...spread, width: '100%' }}><span style={muted}>Running · started 2 min ago</span><button type="button" style={{ ...plainButton, textDecoration: 'underline' }} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Open'}</button></div></CardFooter>
    </Card>
    <div style={sectionLabel}>Replies</div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 8 }}>
      {([['Draft only', 'You send every reply'], ['Send for me', 'Asks before refunds']]).map(([label, description]) => <Card key={label} interactive selected={mode === label}>
        <CardHeader title={<button type="button" style={plainButton} aria-pressed={mode === label} onClick={() => setMode(label)}>{label}</button>} description={description} />
      </Card>)}
    </div>
  </Demo>;
}

const changes = [
  { label: 'Active users', change: 'Up 6.1% to 18.2K', tone: 'good' },
  { label: 'Activation', change: 'Climbed to 41%, up 3 pts', tone: 'good' },
  { label: 'Churn', change: 'Down to 2.1% from 2.6%', tone: 'good', direction: 'down' },
  { label: 'Support tickets', change: 'Up 14% to 312', tone: 'bad', direction: 'up' },
];
function ChangeSummaryPreview({ ui }: Props) {
  return <Demo><ui.ChangeSummary period="This week" changes={changes} /></Demo>;
}

const notifications = [
  ['Mentions', 'Someone mentions you in a chat or a file'],
  ['Approvals', 'An agent waits for your OK before it acts'],
  ['Weekly summary', undefined],
];
function CheckboxPreview({ ui }: Props) {
  const { Checkbox } = ui;
  const [selected, setSelected] = useState([true, false, true]);
  const [agreed, setAgreed] = useState(false);
  const all = selected.every(Boolean);
  return <Demo width={360}>
    <fieldset style={{ ...stack, border: 0, padding: 0, margin: 0, minWidth: 0 }}>
      <legend style={{ ...title, marginBottom: 10 }}>Email me about</legend>
      <Checkbox label="Everything" checked={all} indeterminate={!all && selected.some(Boolean)} onChange={() => setSelected(selected.map(() => !all))} />
      <div style={{ ...stack, gap: 10, paddingInlineStart: 20 }}>
        {notifications.map(([label, description], index) => <Checkbox key={label} label={label} description={description} checked={selected[index]} onChange={() => setSelected(selected.map((checked, i) => i === index ? !checked : checked))} />)}
      </div>
    </fieldset>
    <Checkbox variant="card" label="Keep a copy of every run" description="Inputs and outputs stay for 30 days, so you can replay a run." />
    <Checkbox label="I agree to the terms of service" checked={agreed} onChange={() => setAgreed(!agreed)} error={!agreed && 'Agree to the terms to continue.'} />
  </Demo>;
}

const reviewer = `import { defineAgent } from "@acme/agents";

export const reviewer = defineAgent({
  name: "Code reviewer",
  model: "reviewer-v2",
  tools: ["github", "linear"],
  // Ask before anything leaves the repo
  approval: { required: true, timeout: "2h" },
  maxSteps: 24,
});`;
function CodeBlockPreview({ ui }: Props) {
  const { CodeBlock } = ui;
  return <Demo width={540}>
    <CodeBlock language="ts" filename="agents/reviewer.ts" code={reviewer} showLineNumbers highlightLines={[7, 8]} />
    <CodeBlock language="bash" code={'npm install @acme/agents\nnpx acme run reviewer --watch'} />
  </Demo>;
}

const swatches = [{ value: '#a651f0', label: 'Purple' }, { value: '#0190fe', label: 'Blue' }, { value: '#26aa72', label: 'Green' }, { value: '#e56432', label: 'Orange' }];
function ColorPickerPreview({ ui }: Props) {
  const { ColorPicker, ColorPickerPanel } = ui;
  const [value, setValue] = useState('#a651f0');
  return <Demo width={330}>
    <div><div style={title}>Research agent</div><div style={muted}>Its color on runs, mentions and the board</div></div>
    <div style={spread}><span style={title}>Agent color:</span><ColorPicker label="Agent color" value={value} onValueChange={setValue} presets={swatches} /></div>
    <div style={{ maxWidth: '100%', width: 240 }}><ColorPickerPanel aria-label="Agent color controls" value={value} onValueChange={setValue} presets={swatches} /></div>
    <div style={{ ...row, borderTop: rule, paddingTop: 12 }}><span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: value }} /><span style={muted}>Research agent finished “Competitor pricing”</span></div>
  </Demo>;
}

const atlas = { name: 'Atlas', assistant: true };
const lena = { name: 'Lena Lindqvist' };
function CommentThreadPreview({ ui }: Props) {
  const [version, setVersion] = useState(0);
  const [closed, setClosed] = useState(false);
  const messages = useMemo(() => {
    const now = Date.now();
    return [
      { id: 'edit', author: lena, createdAt: now - 180000, text: '/edit Rename every “customers” to “members” on the pricing page.' },
      { id: 'result', author: atlas, createdAt: now - 60000, text: '', status: 'Edit completed', details: ['Renamed 12 mentions in 3 sections', 'Kept “customer support” as it is', 'Left the legal pages untouched'] },
    ];
  }, []);
  return <Demo>
    {!closed && <ui.CommentThread key={version} title="Comment" messages={messages} currentUser={lena} assistant={atlas} onClose={() => setClosed(true)} onReply={(text: string) => {
      if (!/@atlas\b/i.test(text)) return;
      return { id: `atlas-${Date.now()}`, author: atlas, createdAt: Date.now(), text: 'The pricing page is updated. The legal pages and “customer support” were left unchanged.' };
    }} />}
    <div style={spread}><span style={muted}>{closed ? 'Comment closed.' : 'Mention @Atlas to try a demo reply.'}</span><button type="button" style={{ ...plainButton, textDecoration: 'underline' }} onClick={() => { setClosed(false); setVersion(version + 1); }}>{closed ? 'Reopen comment' : 'Reset thread'}</button></div>
  </Demo>;
}

const files = [
  ['Support tickets – weekly summary.pdf', 'Agents · 412 KB · 1h ago'],
  ['export.ts', 'Agents · 3 KB · 2m ago'],
  ['cost-report-w45.csv', 'Evals · 48 KB · 14m ago'],
  ['latency-by-model.png', 'Experiments · 96 KB · Yesterday'],
];
function ContextMenuPreview({ ui }: Props) {
  const [pinned, setPinned] = useState<string[]>([]);
  const [message, setMessage] = useState('Right-click a file or its background, or focus a file and press Shift+F10.');
  return <Demo>
    <div style={sectionLabel}>Files · {files.length}</div>
    <ui.ContextMenu aria-label="File actions" items={(target: HTMLElement) => {
      const file = target.closest<HTMLElement>('[data-demo-file]')?.dataset.demoFile;
      if (!file) return [{ label: 'Sort by', submenu: ['Name', 'Recent'].map(label => ({ label, onSelect: () => setMessage(`Sort preference: ${label}`) })) }];
      return [
        { label: 'Open', onSelect: () => setMessage(`Opened ${file} in this demo.`) },
        { label: 'Pin file', type: 'checkbox', checked: pinned.includes(file), onSelect: () => {
          const isPinned = pinned.includes(file);
          setPinned(isPinned ? pinned.filter(name => name !== file) : [...pinned, file]);
          setMessage(`${isPinned ? 'Unpinned' : 'Pinned'} ${file}.`);
        } },
        { label: 'Move to', divider: true, submenu: ['Agents', 'Experiments'].map(label => ({ label, onSelect: () => setMessage(`Move to ${label} selected for ${file}.`) })) },
      ];
    }}>
      <div style={{ border: rule, borderRadius: 9, paddingBottom: 20 }}>
        {files.map(([name, detail]) => <div key={name} data-demo-file={name} tabIndex={0} style={{ ...row, flexWrap: 'nowrap', padding: '9px 12px', borderBottom: rule }}>
          <Glyph path="M6 3h8l4 4v14H6zM14 3v5h4" />
          <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}><div style={title}>{name}</div><div style={muted}>{detail}</div></div>
          {pinned.includes(name) && <span style={{ ...muted, marginInlineStart: 'auto' }}>Pinned</span>}
        </div>)}
      </div>
    </ui.ContextMenu>
    <div role="status" style={muted}>{message}</div>
  </Demo>;
}

const firstRun = new Date(2026, 11, 8);
const demoToday = new Date(2026, 11, 7);
function weekdayOnly(date: Date) { return date.getDay() === 0 || date.getDay() === 6; }
function DatePickerPreview({ ui }: Props) {
  const { DatePicker } = ui;
  const [start, setStart] = useState(firstRun);
  const [stop, setStop] = useState<Date | null>(null);
  return <Demo width={290}>
    <DatePicker label="First run" value={start} today={demoToday} min={demoToday} isDateDisabled={weekdayOnly} locale="en-US" hint="Research Agent only runs on weekdays." onChange={(date: Date) => { setStart(date); if (stop && stop < date) setStop(null); }} />
    <DatePicker label="Stop after" optional value={stop} today={demoToday} min={start} isDateDisabled={weekdayOnly} locale="en-US" placeholder="Keeps running" onChange={setStop} />
    {stop && <button type="button" style={{ ...plainButton, justifySelf: 'start', textDecoration: 'underline' }} onClick={() => setStop(null)}>Clear stop date</button>}
  </Demo>;
}

const decisions = [
  { id: 'onboarding', title: 'Roll out the new onboarding to everyone?', detail: 'Test won with +8% activation · 2 weeks of data', primary: 'Roll out', secondary: 'Keep testing' },
  { id: 'renewal', title: 'Renew Figma for the design team?', detail: '12 seats · $1,800 per year · renews in 5 days', primary: 'Renew', secondary: 'Change seats' },
];
function DecisionInboxPreview({ ui }: Props) {
  const [version, setVersion] = useState(0);
  const [answered, setAnswered] = useState(0);
  return <Demo>
    <ui.DecisionInbox key={version} decisions={decisions} onDecide={() => setAnswered(n => n + 1)} />
    {answered > 0 && <button type="button" style={{ ...plainButton, justifySelf: 'end', textDecoration: 'underline' }} onClick={() => { setAnswered(0); setVersion(version + 1); }}>Reset decisions</button>}
  </Demo>;
}

const previews: Record<string, ComponentType<Props>> = {
  avatar: AvatarPreview,
  badge: BadgePreview,
  breadcrumb: BreadcrumbPreview,
  button: ButtonPreview,
  card: CardPreview,
  'change-summary': ChangeSummaryPreview,
  checkbox: CheckboxPreview,
  'code-block': CodeBlockPreview,
  'color-picker': ColorPickerPreview,
  'comment-thread': CommentThreadPreview,
  'context-menu': ContextMenuPreview,
  'date-picker': DatePickerPreview,
  'decision-inbox': DecisionInboxPreview,
};
export default previews;
