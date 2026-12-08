import { useId, useState, type ComponentType, type CSSProperties } from 'react';

export type CorePreviewProps = { ui: Record<string, any>; theme: 'light' | 'dark' };

const panel: CSSProperties = {
  width: '100%', boxSizing: 'border-box', border: '1px solid var(--aui-border, #8885)',
  borderRadius: 12, background: 'var(--aui-surface, transparent)',
};
const stack: CSSProperties = { display: 'grid', gap: 12, minWidth: 0 };
const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 10 };
const caption: CSSProperties = { margin: 0, fontSize: 12, color: 'var(--aui-muted, inherit)' };
const buttonStyle: CSSProperties = {
  padding: '6px 10px', border: '1px solid var(--aui-border, #8885)', borderRadius: 7,
  background: 'var(--aui-surface, transparent)', color: 'inherit', font: 'inherit',
  fontSize: 13, cursor: 'pointer',
};

function PaginationPreview({ ui }: CorePreviewProps) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  return <div style={{ ...stack, width: '100%', maxWidth: 620 }}>
    <div style={{ ...row, justifyContent: 'space-between' }}><strong>Project files</strong><span style={caption}>1,284 files</span></div>
    <div style={panel}>
      {[0, 1, 2].map((i) => {
        const number = (page - 1) * size + i + 1;
        return number <= 1284 && <div key={number} style={{ padding: '9px 12px', fontSize: 13, borderTop: i ? '1px solid var(--aui-border, #8885)' : undefined }}>
          Project file {String(number).padStart(4, '0')}
        </div>;
      })}
    </div>
    <ui.Pagination page={page} pageSize={size} total={1284} pageSizes={[10, 20, 50]} onPageChange={setPage} onPageSizeChange={setSize} />
  </div>;
}

function PopoverPreview({ ui }: CorePreviewProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  return <div style={{ ...stack, justifyItems: 'center' }}>
    <div>
      <button type="button" style={buttonStyle} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>Display settings</button>
      <ui.Popover id={id} open={open} onClose={() => setOpen(false)} title="Display settings" description="Choose how much space each row uses." width={228} align="center">
        <label style={{ ...row, marginBlock: 4 }}><input type="checkbox" checked={compact} onChange={(e) => setCompact(e.target.checked)} /> Compact rows</label>
      </ui.Popover>
    </div>
    <p style={caption} aria-live="polite">Row spacing: {compact ? 'Compact' : 'Comfortable'}</p>
  </div>;
}

function ProfileMenuPreview({ ui }: CorePreviewProps) {
  const [action, setAction] = useState('');
  const [done, setDone] = useState(2);
  return <div style={{ ...stack, width: '100%', maxWidth: 300, justifyItems: 'center' }}>
    <ui.ProfileMenu name="Maya Chen" email="maya@example.com" items={[
      { id: 'settings', label: 'Settings', icon: <ui.SettingsIcon />, onSelect: () => setAction('Settings selected') },
      { id: 'language', label: 'Language', icon: <ui.LanguageIcon />, onSelect: () => setAction('Language selected') },
      { id: 'docs', label: 'Documentation', icon: <ui.DocsIcon />, onSelect: () => setAction('Documentation selected') },
    ]} setup={{ done, total: 3, next: done < 3 ? 'Add a profile photo' : undefined, onContinue: () => { setDone(3); setAction('Profile setup complete'); } }} />
    <p role="status" style={caption}>{action || 'Choose an account action.'}</p>
  </div>;
}

const steps = [
  { id: 'create', label: 'Create your workspace', done: true },
  { id: 'invite', label: 'Invite teammates' },
  { id: 'project', label: 'Publish your first project' },
];
function ProgressTrackerPreview({ ui }: CorePreviewProps) {
  return <ui.ProgressTracker title="Workspace setup" steps={steps} />;
}

function RatingPreview({ ui }: CorePreviewProps) {
  return <div style={{ ...stack, gap: 16 }}>
    <div style={row}><span style={caption}>Rate this template</span><ui.Rating aria-label="Rate this template" defaultValue={3} /></div>
    <div style={row}><span style={caption}>Was this helpful?</span><ui.Rating variant="thumbs" aria-label="Was this helpful?" /></div>
  </div>;
}

const reactions = { like: { count: 1284 }, comment: { count: 24 }, repost: { count: 9 }, share: { count: 3 } };
function ReactionBarPreview({ ui }: CorePreviewProps) {
  return <div style={{ ...stack, justifyItems: 'center' }}>
    <p style={caption}>React to the latest workspace update.</p>
    <ui.ReactionBar reactions={reactions} />
  </div>;
}

function ResizablePreview({ ui }: CorePreviewProps) {
  return <div style={{ ...stack, width: '100%', maxWidth: 480 }}>
    <ui.ResizablePanelGroup style={{ ...panel, height: 132 }}>
      <ui.ResizablePanel defaultSize={35} minSize={20} collapsible>
        <div style={{ padding: 12, fontSize: 13 }}><strong>Files</strong><p style={{ ...caption, marginTop: 8 }}>Notes.md</p><p style={caption}>Roadmap.md</p></div>
      </ui.ResizablePanel>
      <ui.ResizableHandle withHandle aria-label="Resize workspace panels" />
      <ui.ResizablePanel defaultSize={65} minSize={25}>
        <div style={{ padding: 12, fontSize: 13 }}><strong>Notes.md</strong><p style={{ ...caption, marginTop: 8 }}>Drafts for the next release.</p></div>
      </ui.ResizablePanel>
    </ui.ResizablePanelGroup>
    <p style={caption}>Drag the divider or use the arrow keys to resize.</p>
  </div>;
}

const activity = [
  ['Maya published the release notes', '9:42 AM'], ['Inez updated the roadmap', '9:18 AM'],
  ['Omar reviewed the homepage', '8:55 AM'], ['Maya added a new template', '8:30 AM'],
  ['Eli uploaded the brand assets', 'Yesterday'], ['Inez archived the old drafts', 'Yesterday'],
  ['Omar created a project', 'Yesterday'], ['Eli joined the workspace', 'Monday'],
];
function ScrollAreaPreview({ ui }: CorePreviewProps) {
  return <div style={{ ...stack, width: '100%', maxWidth: 360 }}>
    <strong>Recent activity</strong>
    <ui.ScrollArea style={panel} aria-label="Recent activity" maxHeight={144} type="always" fade>
      <ul style={{ margin: 0, padding: '0 14px', listStyle: 'none' }}>
        {activity.map(([text, time], i) => <li key={text} style={{ ...row, justifyContent: 'space-between', padding: '10px 0', fontSize: 13, borderTop: i ? '1px solid var(--aui-border, #8885)' : undefined }}>
          <span>{text}</span><span style={{ ...caption, flexShrink: 0 }}>{time}</span>
        </li>)}
      </ul>
    </ui.ScrollArea>
  </div>;
}

const periods = [{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }];
const summaries = { day: '24 visits today', week: '168 visits this week', month: '742 visits this month' };
function SegmentedControlPreview({ ui }: CorePreviewProps) {
  const [period, setPeriod] = useState<keyof typeof summaries>('day');
  return <div style={{ ...stack, justifyItems: 'center', maxWidth: '100%' }}>
    <ui.SegmentedControl aria-label="Activity period" options={periods} value={period} onChange={setPeriod} />
    <p style={caption} aria-live="polite">{summaries[period]}</p>
  </div>;
}

const schedules = [
  { value: 'now', label: 'Immediately', description: 'Send each update as it happens.' },
  { value: 'daily', label: 'Daily digest', description: 'Bundle updates into one email a day.' },
  { value: 'weekly', label: 'Weekly digest', description: 'Send a summary every Monday.' },
];
function SelectPreview({ ui }: CorePreviewProps) {
  return <div style={{ width: '100%', maxWidth: 270 }}>
    <ui.Select label="Email frequency" options={schedules} defaultValue="daily" hint="Choose when to receive workspace updates." />
  </div>;
}

function SeparatorPreview({ ui }: CorePreviewProps) {
  return <div style={{ ...panel, ...stack, padding: 14, maxWidth: 320, fontSize: 13 }}>
    <div style={row}><span>All activity</span><ui.Separator orientation="vertical" decorative={false} /><span>Mentions</span></div>
    <ui.Separator />
    <div>Maya shared the project brief.</div>
    <ui.Separator label="Earlier" decorative={false} />
    <div>Inez joined the workspace.</div>
  </div>;
}

const members = [{ name: 'Maya Chen', role: 'Design lead', initials: 'MC' }, { name: 'Inez Santos', role: 'Product engineer', initials: 'IS' }];
const memberRow: CSSProperties = { ...row, minHeight: 56, padding: '8px 12px', boxSizing: 'border-box' };
const memberText: CSSProperties = { display: 'grid', gap: 3, flex: 1, minWidth: 0, lineHeight: '17px' };
function SkeletonPreview({ ui }: CorePreviewProps) {
  const [loading, setLoading] = useState(true);
  return <div style={{ ...stack, width: '100%', maxWidth: 300, justifyItems: 'start' }}>
    <div style={panel}>
      {loading ? <ui.Loading label="Loading team members">
        {members.map(({ name }) => <div key={name} style={memberRow}>
          <ui.Skeleton width={32} height={32} radius="50%" />
          <div style={memberText}><ui.Skeleton width="52%" line height={10} /><ui.Skeleton width="36%" line height={8} /></div>
        </div>)}
      </ui.Loading> : members.map(({ name, role, initials }) => <div key={name} style={memberRow}>
        <span aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: '50%', background: '#7788aa33', fontSize: 11 }}>{initials}</span>
        <div style={memberText}><strong style={{ fontSize: 13 }}>{name}</strong><span style={caption}>{role}</span></div>
      </div>)}
    </div>
    <button type="button" style={buttonStyle} onClick={() => setLoading(!loading)}>{loading ? 'Show content' : 'Show loading'}</button>
  </div>;
}

const recommendations = [
  { id: 'incremental', label: 'Incremental sync', reason: 'Only a few records changed since the last sync. Update those records to finish faster.', signal: 3 },
  { id: 'full', label: 'Full sync', reason: 'Refresh every record to rebuild the index from scratch.', signal: 2 },
  { id: 'manual', label: 'Manual review', reason: 'Review changed records before applying any updates.', signal: 1 },
];
function SmartRecommendationPreview({ ui }: CorePreviewProps) {
  return <ui.SmartRecommendation options={recommendations} />;
}

const previews: Record<string, ComponentType<CorePreviewProps>> = {
  pagination: PaginationPreview,
  popover: PopoverPreview,
  'profile-menu': ProfileMenuPreview,
  'progress-tracker': ProgressTrackerPreview,
  rating: RatingPreview,
  'reaction-bar': ReactionBarPreview,
  resizable: ResizablePreview,
  'scroll-area': ScrollAreaPreview,
  'segmented-control': SegmentedControlPreview,
  select: SelectPreview,
  separator: SeparatorPreview,
  skeleton: SkeletonPreview,
  'smart-recommendation': SmartRecommendationPreview,
};

export default previews;
