import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';

type PreviewProps = { ui: Record<string, any>; theme: 'light' | 'dark' };

const column = { display: 'grid', gap: 12, minWidth: 0 } satisfies CSSProperties;
const row = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 } satisfies CSSProperties;
const quiet = { margin: 0, fontSize: 12, lineHeight: 1.5 } satisfies CSSProperties;
const button = {
  font: 'inherit', color: 'inherit', background: 'transparent', border: '1px solid',
  borderColor: 'color-mix(in srgb, currentColor 24%, transparent)', borderRadius: 8,
  minHeight: 32, padding: '5px 10px', cursor: 'pointer',
} satisfies CSSProperties;

function Example({ children, width = 360 }: { children: ReactNode; width?: number }) {
  return <div style={{ ...column, width: '100%', maxWidth: width, marginInline: 'auto' }}>{children}</div>;
}

function Action({ children, onClick, pressed }: { children: ReactNode; onClick: () => void; pressed?: boolean }) {
  return <button type="button" style={button} onClick={onClick} aria-pressed={pressed}>{children}</button>;
}

function SpinnerPreview({ ui: { Spinner } }: PreviewProps) {
  const [loading, setLoading] = useState(true);
  return <Example>
    <div style={row} role="status">
      {loading && <Spinner size={18} />}
      <span>{loading ? 'Syncing draft…' : 'Draft synced'}</span>
    </div>
    <div><Action onClick={() => setLoading(!loading)}>{loading ? 'Finish sync' : 'Sync again'}</Action></div>
  </Example>;
}

function SwitchPreview({ ui: { Switch } }: PreviewProps) {
  const [enabled, setEnabled] = useState(true);
  return <Example>
    <Switch label="Weekly digest" description="One email with the week’s activity." placement="end" checked={enabled} onChange={(event) => setEnabled(event.currentTarget.checked)} />
    <Switch label="Product updates" size="sm" />
  </Example>;
}

function TagInputPreview({ ui: { TagInput } }: PreviewProps) {
  return <Example><TagInput
    label="Issue labels" defaultValue={['Design', 'Docs']} max={5} placeholder="Add a label"
    hint="Press Enter to add a label, or paste a comma-separated list."
  /></Example>;
}

function TextAreaPreview({ ui: { TextArea } }: PreviewProps) {
  const [saved, setSaved] = useState('');
  return <Example>
    <TextArea label="Release note" defaultValue="Updated the project settings." expandable minRows={2} expandedRows={6}
      maxLength={120} counter hint="Press Ctrl+Enter or ⌘+Enter to save a preview."
      onChange={() => setSaved('')} onSubmitShortcut={(value: string) => setSaved(value.trim())} />
    {saved && <p role="status" style={{ ...quiet, overflowWrap: 'anywhere' }}>Saved: {saved}</p>}
  </Example>;
}

function TextFieldPreview({ ui: { TextField } }: PreviewProps) {
  return <Example>
    <TextField label="Project slug" prefix="/projects/" defaultValue="field-notes" clearable maxLength={24} counter />
    <TextField label="Share URL" value="https://example.com/field-notes" readOnly copyable />
  </Example>;
}

const phases = ['Reading notes', 'Organizing highlights', 'Drafting summary'];

function ThinkingLoaderPreview({ ui: { ThinkingLoader } }: PreviewProps) {
  const [phase, setPhase] = useState(0);
  const done = phase >= phases.length;
  return <Example>
    <div><ThinkingLoader phases={phases} phase={Math.min(phase, phases.length - 1)} done={done} doneLabel="Summary ready" /></div>
    <div style={row}>
      <Action onClick={() => setPhase(done ? 0 : phase + 1)}>{done ? 'Restart' : phase === phases.length - 1 ? 'Finish' : 'Next phase'}</Action>
    </div>
  </Example>;
}

function TimePickerPreview({ ui: { TimePicker } }: PreviewProps) {
  const [time, setTime] = useState<string | null>('09:30');
  return <Example>
    <TimePicker label="Office hours start" value={time} onChange={setTime} min="09:00" max="17:00" step={30} hourCycle={24}
      hint="Choose a slot or type a time between 09:00 and 17:00." />
    <p style={quiet} role="status">{time ? `Scheduled for ${time}` : 'No start time selected'}</p>
  </Example>;
}

function TipsPanelPreview({ ui: { TipsPanel, Kbd } }: PreviewProps) {
  const [open, setOpen] = useState(true);
  return <Example width={460}>
    {open ? <TipsPanel title="Workspace tips" onClose={() => setOpen(false)} tips={[
      { id: 'shortcuts', title: 'Learn the shortcuts', description: <>Use <Kbd>?</Kbd> to see available shortcuts.</>, action: 'Mark as read', doneLabel: 'Read', primary: true },
      { id: 'digest', title: 'Keep up with changes', description: 'Bundle project activity into one weekly digest.', action: 'Enable digest', doneLabel: 'Enabled' },
    ]} /> : <div><Action onClick={() => setOpen(true)}>Show tips</Action></div>}
  </Example>;
}

const styles = ['Bold', 'Italic', 'Underline'].map((label) => ({ label, value: label.toLowerCase() }));

function ToggleGroupPreview({ ui: { ToggleGroup } }: PreviewProps) {
  const [active, setActive] = useState(['bold']);
  return <Example>
    <ToggleGroup aria-label="Text formatting" items={styles} value={active} onChange={setActive} />
    <p style={{ margin: 0, fontWeight: active.includes('bold') ? 700 : 400, fontStyle: active.includes('italic') ? 'italic' : 'normal', textDecoration: active.includes('underline') ? 'underline' : 'none' }}>
      The morning light spilled across the studio.
    </p>
  </Example>;
}

function ToolCallPreview({ ui: { ToolCallCard, ToolCallGroup } }: PreviewProps) {
  const [status, setStatus] = useState<'error' | 'running' | 'success'>('error');
  const startedAt = useRef(0);
  useEffect(() => {
    if (status !== 'running') return;
    const timer = window.setTimeout(() => setStatus('success'), 700);
    return () => window.clearTimeout(timer);
  }, [status]);
  return <Example width={530}>
    <ToolCallGroup label="Draft workflow" defaultOpen>
      <ToolCallCard name="read_notes" summary="Read the latest release notes" status="success" args={{ project: 'Studio' }} result={{ notes: 3 }} duration={240} />
      <ToolCallCard name="save_draft" summary="Save the release draft" status={status} defaultOpen args={{ title: 'Studio release' }}
        error={status === 'error' ? 'The draft store timed out. Retry to save locally.' : undefined}
        startedAt={status === 'running' ? startedAt.current : undefined} duration={status === 'success' ? 700 : undefined}
        result={status === 'success' ? { saved: true, id: 'draft-24' } : undefined}
        onRetry={() => { startedAt.current = Date.now(); setStatus('running'); }} />
    </ToolCallGroup>
    <div><Action onClick={() => setStatus('error')}>Reset example</Action></div>
  </Example>;
}

function TooltipPreview({ ui: { Tooltip } }: PreviewProps) {
  const [pinned, setPinned] = useState(false);
  return <Example>
    <p style={quiet}>Hover or focus the button. Press Esc to dismiss the tooltip.</p>
    <div style={{ ...row, paddingBlock: 20 }}>
      <Tooltip content={pinned ? 'Remove from the pinned list' : 'Keep this project at the top'}>
        <button type="button" style={button} aria-pressed={pinned} onClick={() => setPinned(!pinned)}>{pinned ? 'Unpin project' : 'Pin project'}</button>
      </Tooltip>
    </div>
  </Example>;
}

const files = [
  { id: 'src', label: 'src', children: [{ id: 'index', label: 'index.tsx' }, { id: 'styles', label: 'styles.css' }] },
  { id: 'docs', label: 'docs', children: [{ id: 'start', label: 'getting-started.md' }] },
  { id: 'readme', label: 'README.md' },
];

function TreeViewPreview({ ui: { TreeView } }: PreviewProps) {
  const [selected, setSelected] = useState('index.tsx');
  return <Example>
    <TreeView items={files} aria-label="Project files" defaultExpanded={['src']} defaultSelected="index"
      onSelect={(_: string, node: { label: string }) => setSelected(node.label)} />
    <p style={quiet} role="status">Selected: {selected}</p>
  </Example>;
}

function GridBackgroundPreview({ ui: { GridBackground } }: PreviewProps) {
  const [paused, setPaused] = useState(false);
  return <Example width={620}>
    <GridBackground size={28} speed={paused ? 0 : 3} direction="diagonal" reveal>
      <div style={{ display: 'grid', placeItems: 'center', minHeight: 160, padding: 16, textAlign: 'center' }}>
        <strong style={{ fontSize: 23, letterSpacing: '-0.035em' }}>A quiet canvas</strong>
      </div>
    </GridBackground>
    <div><Action onClick={() => setPaused(!paused)}>{paused ? 'Resume grid' : 'Pause grid'}</Action></div>
  </Example>;
}

const currency = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } satisfies Intl.NumberFormatOptions;

function NumberTickerPreview({ ui: { NumberTicker } }: PreviewProps) {
  const [high, setHigh] = useState(false);
  return <Example>
    <p style={quiet}>Available budget</p>
    <div style={{ fontSize: '2rem', fontWeight: 650, lineHeight: 1.1 }}>
      <NumberTicker value={high ? 10450 : 8920} locale="en-US" format={currency} />
    </div>
    <div><Action onClick={() => setHigh(!high)}>{high ? 'Restore budget' : 'Apply credit'}</Action></div>
  </Example>;
}

function ShimmerLoaderPreview({ ui: { Skeleton, ShimmerText } }: PreviewProps) {
  const [loaded, setLoaded] = useState(false);
  return <Example>
    <div style={{ minHeight: 87, ...column }}>
      <div role="status">{loaded ? 'Profile loaded' : <ShimmerText>Fetching profile…</ShimmerText>}</div>
      {loaded ? <div><strong>Robin Vale</strong><p style={quiet}>Workspace editor</p></div> : <div style={{ ...row, flexWrap: 'nowrap' }} aria-hidden="true">
        <Skeleton circle width={40} />
        <div style={{ ...column, gap: 7, flex: 1 }}><Skeleton width="68%" /><Skeleton width="43%" height={9} /></div>
      </div>}
    </div>
    <div><Action onClick={() => setLoaded(!loaded)}>{loaded ? 'Load again' : 'Finish loading'}</Action></div>
  </Example>;
}

function TextRevealPreview({ ui: { TextReveal } }: PreviewProps) {
  const [replay, setReplay] = useState(0);
  const [by, setBy] = useState<'word' | 'char'>('word');
  return <Example width={460}>
    <div style={{ fontSize: 25, fontWeight: 650, lineHeight: 1.2, letterSpacing: '-0.035em' }}>
      <TextReveal key={`${by}:${replay}`} as="span" by={by} stagger={by === 'word' ? 95 : 26} text="Good ideas deserve room to grow." />
    </div>
    <div style={row}>
      <Action onClick={() => setReplay(replay + 1)}>Replay reveal</Action>
      <Action pressed={by === 'char'} onClick={() => setBy(by === 'word' ? 'char' : 'word')}>Reveal by letter</Action>
    </div>
  </Example>;
}

const brands = [
  { name: 'Alder Signal', color: '#4e8c6b', mark: 'M12 2 3 20h18L12 2Zm0 7 4 8H8l4-8Z' },
  { name: 'Copper Kite', color: '#bb663e', mark: 'm12 2 9 9-9 11L3 11l9-9Zm0 4-5 5 5 6 5-6-5-5Z' },
  { name: 'Harbor Fold', color: '#45859d', mark: 'M3 5h18v14h-5l-4-4-4 4H3V5Zm4 4v5l5-4 5 4V9H7Z' },
  { name: 'Fern Circuit', color: '#627b43', mark: 'M12 2a10 10 0 1 0 10 10H12V2Zm2 0v8h8a10 10 0 0 0-8-8Z' },
  { name: 'Loam Atlas', color: '#9c7545', mark: 'M3 8 12 3l9 5-9 5-9-5Zm0 5 9 5 9-5v3l-9 5-9-5v-3Z' },
  { name: 'Morrow Loom', color: '#8e6592', mark: 'M3 4h4l5 9 5-9h4v16h-4V11l-5 9-5-9v9H3V4Z' },
].map(({ name, color, mark }) => ({ name, color, svg: <svg viewBox="0 0 24 24" fill="currentColor"><path d={mark} fillRule="evenodd" /></svg> }));

function LogoMarqueePreview({ ui: { LogoMarquee } }: PreviewProps) {
  const [paused, setPaused] = useState(false);
  return <Example width={800}>
    <p style={quiet}>Fictional brands. Hover, focus, or drag the strip.</p>
    <LogoMarquee logos={brands} speed={paused ? 0 : 36} rows={2} gap={40} labels="beside" label="Fictional brand logos" />
    <div><Action onClick={() => setPaused(!paused)}>{paused ? 'Resume marquee' : 'Pause marquee'}</Action></div>
  </Example>;
}

const testimonials = [
  { quote: 'The release checklist used to live in three places. Now the team knows exactly where to look.', name: 'Robin Vale', role: 'Design Lead', company: 'Alder Signal', rating: 5 },
  { quote: 'We can hand off work without writing a second brief.', name: 'Jo Park', role: 'Producer', company: 'Copper Kite' },
  { quote: 'The small details matter. I can find the source of a decision without leaving the project.', name: 'Mika Chen', role: 'Engineer', company: 'Harbor Fold' },
  { quote: 'New collaborators can find their first task without waiting for a kickoff call.', name: 'Sam Ortiz', role: 'Studio Lead', company: 'Fern Circuit', rating: 5 },
  { quote: 'A quieter place to plan a busy week.', name: 'Ari Mercer', role: 'Editor', company: 'Loam Atlas' },
  { quote: 'The notes and the work stay together, so reviewing a change takes one conversation instead of four.', name: 'Kit Rao', role: 'Researcher', company: 'Morrow Loom', rating: 4 },
];

function TestimonialWallPreview({ ui: { TestimonialWall } }: PreviewProps) {
  const [paused, setPaused] = useState(false);
  return <Example width={880}>
    <p style={quiet}>Fictional testimonials for this demo. Hover or focus a column to read.</p>
    <div style={{ '--ui-tw-height': '370px' } as CSSProperties}>
      <TestimonialWall items={testimonials} speed={paused ? 0 : 25} label="Sample testimonials" />
    </div>
    <div><Action onClick={() => setPaused(!paused)}>{paused ? 'Resume wall' : 'Pause wall'}</Action></div>
  </Example>;
}

const previews: Record<string, ComponentType<PreviewProps>> = {
  spinner: SpinnerPreview,
  switch: SwitchPreview,
  'tag-input': TagInputPreview,
  'text-area': TextAreaPreview,
  'text-field': TextFieldPreview,
  'thinking-loader': ThinkingLoaderPreview,
  'time-picker': TimePickerPreview,
  'tips-panel': TipsPanelPreview,
  'toggle-group': ToggleGroupPreview,
  'tool-call-card': ToolCallPreview,
  tooltip: TooltipPreview,
  'tree-view': TreeViewPreview,
  'grid-background': GridBackgroundPreview,
  'number-ticker': NumberTickerPreview,
  'shimmer-loader': ShimmerLoaderPreview,
  'text-reveal': TextRevealPreview,
  'logo-marquee': LogoMarqueePreview,
  'testimonial-wall': TestimonialWallPreview,
};

export default previews;
