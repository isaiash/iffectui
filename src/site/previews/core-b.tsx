import React, { useEffect, useRef, useState } from 'react';

type PreviewProps = { ui: Record<string, any>; theme: 'light' | 'dark' };

function Sample({ children, width = 420 }: { children: React.ReactNode; width?: number }) {
  return <div className="mit-sample-b" style={{ width: `min(100%, ${width}px)`, margin: 'auto' }}>
    <style href="mit-sample-b" precedence="default">{`
      .mit-sample-b { display: grid; gap: 12px; min-width: 0; }
      .mit-sample-b .sample-panel { display: grid; gap: 12px; padding: 14px; border: 1px solid color-mix(in srgb, currentColor 16%, transparent); border-radius: 12px; min-width: 0; }
      .mit-sample-b .sample-row { display: flex; gap: 8px; align-items: center; justify-content: space-between; }
      .mit-sample-b .sample-wrap { flex-wrap: wrap; }
      .mit-sample-b .sample-stack { display: grid; gap: 4px; min-width: 0; }
      .mit-sample-b .sample-caption { font-size: 0.82rem; opacity: .75; }
      .mit-sample-b .sample-button, .mit-sample-b .sample-input { font: inherit; color: inherit; padding: 6px 10px; border-radius: 6px; border: 1px solid color-mix(in srgb, currentColor 24%, transparent); background: transparent; }
      .mit-sample-b .sample-button { cursor: pointer; }
      .mit-sample-b .sample-button:hover, .mit-sample-b .sample-button[aria-pressed="true"] { background: color-mix(in srgb, currentColor 10%, transparent); }
      .mit-sample-b .sample-input { box-sizing: border-box; width: 100%; }
      .mit-sample-b textarea { resize: vertical; }
      .mit-sample-b [role="status"]:empty { display: none; }
    `}</style>
    {children}
  </div>;
}

function DialogPreview({ ui: { Dialog } }: PreviewProps) {
  const initial = { name: 'Release notes writer', instructions: 'Summarize merged pull requests for the weekly release notes.' };
  const [agent, setAgent] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const form = 'sample-edit-agent';
  return <Sample>
    <div className="sample-panel">
      <strong>Agents</strong>
      <div className="sample-row">
        <span className="sample-stack"><strong>{agent.name}</strong><span className="sample-caption">Every Monday · #eng-updates</span></span>
        <Dialog open={open} onOpenChange={(next: boolean) => { if (next) setDraft(agent); setOpen(next); }}
          title="Edit agent" description="Changes apply from its next run."
          trigger={<button type="button" className="sample-button">Edit agent</button>}
          footer={<><button type="button" className="sample-button" onClick={() => setOpen(false)}>Cancel</button><button type="submit" className="sample-button" form={form}>Save</button></>}>
          <form id={form} className="sample-stack" onSubmit={(event) => {
            event.preventDefault();
            if (!draft.name.trim()) return;
            setAgent({ ...draft, name: draft.name.trim() }); setSaved(true); setOpen(false);
          }}>
            <label>Name<input className="sample-input" required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
            <label>Instructions<textarea className="sample-input" rows={3} value={draft.instructions} onChange={(event) => setDraft({ ...draft, instructions: event.target.value })} /></label>
          </form>
        </Dialog>
      </div>
    </div>
    <div role="status">{saved && `Saved ${agent.name}.`}</div>
  </Sample>;
}

function DropdownPreview({ ui: { DropdownMenu } }: PreviewProps) {
  const [notify, setNotify] = useState(false);
  const [event, setEvent] = useState('');
  return <Sample>
    <div className="sample-panel">
      <strong>Runs</strong>
      <div className="sample-row">
        <span className="sample-stack"><strong>Nightly evals</strong><span className="sample-caption">Today 14:02 · 6m 32s · $1.84</span></span>
        <DropdownMenu title="Run actions" align="end" trigger={({ triggerProps }: any) => <button type="button" className="sample-button" aria-label="Run actions" {...triggerProps}>⋯</button>}
          items={[
            { label: 'Rerun', onSelect: () => setEvent('Nightly evals queued in this demo.') },
            { label: 'Duplicate', onSelect: () => setEvent('Nightly evals duplicated in this demo.') },
            { label: 'Move to', submenu: [
              { label: 'Daily runs', onSelect: () => setEvent('Moved to Daily runs.') },
              { label: 'Archive', onSelect: () => setEvent('Moved to Archive.') },
            ] },
            { label: 'Notify when done', checked: notify, type: 'checkbox', keepOpen: true, onSelect: () => setNotify((value) => !value) },
          ]} />
      </div>
      <span className="sample-caption">Docs sync · Today 13:50</span>
    </div>
    <div role="status">{event}</div>
  </Sample>;
}

const contacts = [{ name: 'Jonas Weber', email: 'jonas@example.test' }, { name: 'Lena Hart', email: 'lena@example.test' }];
function EmailPreview({ ui: { EmailDraft } }: PreviewProps) {
  const [sentTo, setSentTo] = useState('');
  return <Sample width={560}>
    <EmailDraft contacts={contacts} onSend={({ to }: { to: { name: string } }) => setSentTo(to.name)} />
    <div className="sample-caption" role="status">{sentTo ? `Demo send complete for ${sentTo}. No email was sent.` : 'Demo only. No email is sent.'}</div>
  </Sample>;
}

function EmptyPreview({ ui: { EmptyState } }: PreviewProps) {
  const [schedule, setSchedule] = useState(false);
  return <Sample>
    <div className="sample-panel">
      <strong>Schedules · {schedule ? 1 : 0}</strong>
      {schedule ? <div className="sample-row sample-wrap">
        <span className="sample-stack"><strong>Weekly release notes</strong><span className="sample-caption">Every Monday at 9:00 AM</span></span>
        <button type="button" className="sample-button" onClick={() => setSchedule(false)}>Remove schedule</button>
      </div> : <EmptyState title="No schedules yet" text="Recurring agent runs will show up here."
        action={<button type="button" className="sample-button" onClick={() => setSchedule(true)}>New schedule</button>} />}
    </div>
  </Sample>;
}

const filterGroups = [
  { id: 'stage', label: 'Stage', options: [{ id: 'new', label: 'New lead' }, { id: 'qualified', label: 'Qualified' }, { id: 'proposal', label: 'Proposal sent' }] },
  { id: 'deal', label: 'Deal size', chipPrefix: 'Deal: ', options: [{ id: 'small', label: 'Under $5k' }, { id: 'mid', label: '$5k–20k' }, { id: 'large', label: 'Over $20k' }] },
  { id: 'region', label: 'Region', options: [{ id: 'dach', label: 'DACH' }, { id: 'nordics', label: 'Nordics' }, { id: 'na', label: 'North America' }] },
];
function FilterPreview({ ui: { FilterMenu } }: PreviewProps) {
  return <Sample width={340}>
    <FilterMenu groups={filterGroups} defaultValue={{ stage: ['qualified'], deal: ['mid'] }} defaultOpen={['stage', 'deal']} hints />
  </Sample>;
}

function FormPreview({ ui: { FormField } }: PreviewProps) {
  const [name, setName] = useState('Release notes writer');
  const [touched, setTouched] = useState(false);
  const [brief, setBrief] = useState('Summarize changes for the weekly release notes.');
  return <Sample width={380}>
    <div className="sample-panel">
      <FormField label="Agent name" required hint="Use a name your team recognizes." error={touched && !name.trim() ? 'Enter an agent name.' : undefined} counter={`${name.length}/40`}>
        <input className="sample-input" maxLength={40} value={name} onChange={(event) => setName(event.target.value)} onBlur={() => setTouched(true)} />
      </FormField>
      <FormField label="Model" hint="Choose what the agent uses for its next run.">
        <select className="sample-input" defaultValue="sonnet"><option value="sonnet">Claude Sonnet</option><option value="opus">Claude Opus</option><option value="haiku">Claude Haiku</option></select>
      </FormField>
      <FormField label="Brief" optional counter={`${brief.length}/280`}>
        <textarea className="sample-input" rows={2} maxLength={280} value={brief} onChange={(event) => setBrief(event.target.value)} />
      </FormField>
    </div>
  </Sample>;
}

function HoverPreview({ ui: { HoverCard } }: PreviewProps) {
  return <Sample>
    <div className="sample-panel">
      <strong>Activity</strong>
      <div className="sample-row">
        <span><HoverCard align="start" width={252} content={<span className="sample-stack">
          <strong>Scout</strong><span className="sample-caption">Research agent</span><span>Finds the cause of new issues and drafts fixes for the billing team.</span><span className="sample-caption">Running · 2 of 3 tasks</span>
        </span>}><button type="button" className="sample-button">Scout</button></HoverCard> opened a fix for export.ts</span>
        <span className="sample-caption">2m</span>
      </div>
      <span className="sample-caption">Hover or focus Scout to see agent details.</span>
    </div>
  </Sample>;
}

const pinIcon = <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m15 4 5 5-3 1-2 5-2 2-6-6 2-2 5-2zM10 14l-6 6" /></svg>;
const refreshIcon = <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6" /></svg>;
function IconPreview({ ui: { IconButton } }: PreviewProps) {
  const [pinned, setPinned] = useState(false);
  const [refreshes, setRefreshes] = useState(0);
  return <Sample width={340}>
    <div className="sample-panel">
      <div className="sample-row">
        <strong>Runs</strong>
        <div className="sample-row">
          <IconButton label="Pin runs" icon={pinIcon} pressed={pinned} onClick={() => setPinned((value) => !value)} />
          <IconButton label="Refresh runs" icon={refreshIcon} variant="secondary" size="md" onClick={() => setRefreshes((count) => count + 1)} />
        </div>
      </div>
      <span role="status" className="sample-caption">{pinned ? 'Runs pinned' : 'Runs not pinned'} · {refreshes ? `Refreshes: ${refreshes}` : '24 runs'}</span>
    </div>
  </Sample>;
}

const shortcuts = [
  ['Search runs and files', ['mod', 'K']], ['New task', ['C']], ['Run the agent', ['mod', 'enter']],
  ['Approve and continue', ['mod', 'shift', 'A']], ['Close the panel', ['esc']],
] as const;
function KbdPreview({ ui: { Kbd } }: PreviewProps) {
  const [platform, setPlatform] = useState<'mac' | 'other'>('mac');
  return <Sample>
    <div className="sample-panel">
      <div className="sample-row sample-wrap">
        <strong>Keyboard shortcuts</strong>
        <div className="sample-row" role="group" aria-label="Platform">
          <button type="button" className="sample-button" aria-pressed={platform === 'mac'} onClick={() => setPlatform('mac')}>macOS</button>
          <button type="button" className="sample-button" aria-pressed={platform === 'other'} onClick={() => setPlatform('other')}>Windows</button>
        </div>
      </div>
      {shortcuts.map(([label, keys]) => <div key={label} className="sample-row"><span>{label}</span><Kbd keys={keys} platform={platform} size="md" /></div>)}
    </div>
  </Sample>;
}

const replies = [
  'Version 2.4 adds shared workspaces, cuts sync time in half and fixes exports on Windows.',
  'The 2.4 release makes teams easier to share, speeds up sync and restores reliable Windows exports.',
  'Shared workspaces, twice-as-fast sync and a Windows export fix headline version 2.4.',
];
function MessagePreview({ ui: { MessageActions, MessageText } }: PreviewProps) {
  const [versions, setVersions] = useState(replies.slice(0, 1));
  const [version, setVersion] = useState(0);
  const [event, setEvent] = useState('');
  return <Sample width={520}>
    <div className="sample-panel" data-ui-message>
      <strong>Summarize the 2.4 release notes in one sentence.</strong>
      <MessageText version={version}>{versions[version]}</MessageText>
      <MessageActions quiet={false} text={versions[version]} versions={versions.length} version={version} onVersionChange={setVersion}
        onRegenerate={() => { setVersions([...versions, replies[versions.length % replies.length]]); setVersion(versions.length); }}
        onCopy={() => setEvent('Response copied.')}
        onFeedback={(kind: string | null, reason?: string) => setEvent(reason ? `Demo feedback: ${reason}` : kind ? 'Demo feedback recorded.' : 'Feedback cleared.')}
        onSpeak={(playing: boolean) => setEvent(playing ? 'Playback indicator demo; no audio is played.' : '')} />
      <span className="sample-caption" role="status">{event}</span>
    </div>
  </Sample>;
}

const notices = [
  { id: 'demo-run-finished', badge: 'Run complete', title: 'Weekly report is ready', text: 'Ledger finished collecting costs for this week.', pattern: 'orbit' },
  { id: 'demo-run-review', badge: 'Needs review', title: 'Three drafts to review', text: 'Scout prepared replies for the billing team.', pattern: 'grid' },
  { id: 'demo-run-sync', badge: 'Update', title: 'Workspace synced', text: 'Your saved views are up to date.', pattern: 'rays' },
];
function NoticesPreview({ ui: { NotificationStack } }: PreviewProps) {
  const [remaining, setRemaining] = useState(notices.length);
  const [reset, setReset] = useState(0);
  return <Sample width={360}>
    <NotificationStack key={reset} notices={notices} onDismiss={() => setRemaining((count) => count - 1)} />
    <div className="sample-row sample-wrap">
      <span role="status" className="sample-caption">{remaining === 0 ? 'All caught up.' : `${remaining} ${remaining === 1 ? 'notification' : 'notifications'} left.`}</span>
      <button type="button" className="sample-button" onClick={() => { setReset((count) => count + 1); setRemaining(notices.length); }}>Restore notices</button>
    </div>
  </Sample>;
}

function NumberPreview({ ui: { NumberInput } }: PreviewProps) {
  const [budget, setBudget] = useState<number | null>(4096);
  return <Sample width={320}>
    <div className="sample-panel">
      <NumberInput label="Token budget" unit="tokens" value={budget} onValueChange={setBudget} min={512} max={8192} step={512} locale="en-US" hint="Between 512 and 8,192 tokens per run." />
      <span className="sample-caption" role="status">{budget === null ? 'No budget set.' : `${budget.toLocaleString('en-US')} tokens per run.`}</span>
    </div>
  </Sample>;
}

function OtpPreview({ ui: { OtpInput } }: PreviewProps) {
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'idle' | 'verifying' | 'error' | 'success'>('idle');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return <Sample width={360}>
    <div className="sample-panel">
      <strong>Verify your sign-in</strong>
      <span className="sample-caption">Try the demo code <strong>482913</strong>. No message is sent.</span>
      <OtpInput separator value={code} status={status} onChange={setCode} onComplete={(entered: string) => {
        setStatus('verifying');
        timer.current = window.setTimeout(() => setStatus(entered === '482913' ? 'success' : 'error'), 300);
      }} />
      {status === 'success' && <button type="button" className="sample-button" onClick={() => { setCode(''); setStatus('idle'); }}>Try again</button>}
    </div>
  </Sample>;
}

const previews: Record<string, React.ComponentType<PreviewProps>> = {
  dialog: DialogPreview,
  'dropdown-menu': DropdownPreview,
  'email-draft': EmailPreview,
  'empty-state': EmptyPreview,
  'filter-menu': FilterPreview,
  'form-field': FormPreview,
  'hover-card': HoverPreview,
  'icon-button': IconPreview,
  kbd: KbdPreview,
  'message-actions': MessagePreview,
  'notification-stack': NoticesPreview,
  'number-input': NumberPreview,
  'otp-input': OtpPreview,
};

export default previews;
