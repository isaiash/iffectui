import { useEffect, useId, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Bot, ChevronDown, Copy, RefreshCw, ThumbsDown, ThumbsUp, Volume2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarGroup, type AvatarProps } from '@cuelark/ui/avatar';
import { Badge } from '@cuelark/ui/badge';
import * as BC from '@cuelark/ui/breadcrumb';
import { Button } from '@cuelark/ui/button';
import * as C from '@cuelark/ui/card';
import { Checkbox } from '@cuelark/ui/checkbox';
import { CodeBlock } from '@cuelark/ui/code-block';
import * as CM from '@cuelark/ui/context-menu';
import * as D from '@cuelark/ui/dialog';
import * as DM from '@cuelark/ui/dropdown-menu';
import * as E from '@cuelark/ui/empty';
import * as F from '@cuelark/ui/field';
import * as H from '@cuelark/ui/hover-card';
import * as O from '@cuelark/ui/input-otp';
import * as M from '@cuelark/ui/message';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@cuelark/ui/collapsible';
import { KbdGroup } from '@cuelark/ui/kbd';
import { Input } from '@cuelark/ui/input';
import { Textarea } from '@cuelark/ui/textarea';
import { NumberField } from '@cuelark/ui/number-field';
import { Popover, PopoverTrigger, PopoverContent } from '@cuelark/ui/popover';
import coreA from '../previews/core-a';
import coreB from '../previews/core-b';
import type { Theme } from '../catalog';
import './controls.css';

const row = 'flex flex-wrap items-center gap-2';
const spread = `${row} justify-between`;
const caption = 'text-xs text-muted-foreground';
const portal = 'cuelark-controls-portal';

function AvatarDemo({ name, status, shape, working }: { name: string; status?: AvatarProps['status']; shape?: AvatarProps['shape']; working?: boolean }) {
  return <Avatar size="sm" status={status} shape={shape} aria-label={name} role="img"><AvatarFallback name={name}>{working ? <Bot className="size-4 motion-safe:animate-pulse" /> : undefined}</AvatarFallback></Avatar>;
}

function Group({ children, max, total }: { children: ReactNode; max: number; total: number }) {
  const extra = Math.max(0, total - max);
  return <div className={row}><AvatarGroup max={max}>{(Array.isArray(children) ? children : [children]).slice(0, max)}</AvatarGroup>{extra > 0 && <Badge aria-label={`${extra} more`}>+{extra}</Badge>}</div>;
}

const tones = { info: 'primary', warning: 'warning', success: 'success', danger: 'destructive', purple: 'signal', neutral: 'neutral' } as const;
function StatusBadge({ tone = 'neutral', count, live, dot, children }: { tone?: keyof typeof tones; count?: number; live?: boolean; dot?: boolean; children?: ReactNode }) {
  return <Badge variant={tones[tone]} dot={live ? 'pulse' : dot}>{count === undefined ? children : count > 99 ? '99+' : count}</Badge>;
}

type Crumb = { label: string; onClick: () => void };
function Breadcrumb({ items, maxItems }: { items: Crumb[]; maxItems: number }) {
  const hidden = items.length > maxItems ? items.slice(1, items.length - maxItems + 2) : [];
  const shown = hidden.length ? [items[0], null, ...items.slice(hidden.length + 1)] : items;
  return <BC.Breadcrumb aria-label="Breadcrumb"><BC.BreadcrumbList>{shown.map((item, index) => <CrumbItem key={item?.label ?? 'more'} prefix={index > 0}>
    {!item ? <DM.DropdownMenu><DM.DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="More levels">…</Button></DM.DropdownMenuTrigger><DM.DropdownMenuContent className={portal}>{hidden.map(crumb => <DM.DropdownMenuItem key={crumb.label} onSelect={crumb.onClick}>{crumb.label}</DM.DropdownMenuItem>)}</DM.DropdownMenuContent></DM.DropdownMenu>
      : index === shown.length - 1 ? <BC.BreadcrumbPage className="break-words">{item.label}</BC.BreadcrumbPage> : <BC.BreadcrumbLink asChild><Button size="xs" variant="ghost" onClick={item.onClick}>{item.label}</Button></BC.BreadcrumbLink>}
  </CrumbItem>)}</BC.BreadcrumbList></BC.Breadcrumb>;
}
function CrumbItem({ prefix, children }: { prefix: boolean; children: ReactNode }) {
  return <>{prefix && <BC.BreadcrumbSeparator>/</BC.BreadcrumbSeparator>}<BC.BreadcrumbItem className="min-w-0">{children}</BC.BreadcrumbItem></>;
}

function Card({ selected, ...props }: ComponentProps<typeof C.Card> & { selected?: boolean }) {
  return <C.Card {...props} className={selected ? 'border-primary bg-primary/5' : undefined} />;
}
function Header({ title, description }: { title: ReactNode; description: ReactNode }) {
  return <C.CardHeader><C.CardTitle>{title}</C.CardTitle><C.CardDescription>{description}</C.CardDescription></C.CardHeader>;
}
function ChangeSummary({ period, changes }: { period: string; changes: { label: string; change: string; tone: string; direction?: string }[] }) {
  return <C.Card><C.CardHeader><C.CardTitle>What changed</C.CardTitle><C.CardDescription>{period}</C.CardDescription></C.CardHeader><C.CardContent><dl className="m-0 grid gap-2">{changes.map(({ label, change, tone, direction }) => {
    const Direction = direction === 'down' ? ArrowDown : ArrowUp;
    return <div key={label} className={spread}><dt>{label}</dt><dd className="m-0"><Badge variant={tone === 'good' ? 'success' : 'destructive'}><Direction aria-hidden="true" />{change}</Badge></dd></div>;
  })}</dl></C.CardContent></C.Card>;
}

function Check({ label, description, error, variant, checked, indeterminate, onChange }: { label: string; description?: string; error?: string | false; variant?: string; checked?: boolean; indeterminate?: boolean; onChange?: () => void }) {
  const id = useId();
  return <label className={`flex cursor-pointer items-start gap-2 ${variant === 'card' ? 'rounded-lg border border-border p-3' : ''}`}>
    <Checkbox className="mt-0.5" aria-labelledby={`${id}-label`} aria-describedby={description || error ? `${id}-description` : undefined} aria-invalid={error ? true : undefined} checked={indeterminate ? 'indeterminate' : checked} onCheckedChange={onChange} />
    <span className="grid gap-1"><span id={`${id}-label`}>{label}</span>{(description || error) && <span id={`${id}-description`} className={error ? 'text-xs text-destructive' : caption}>{error || description}</span>}</span>
  </label>;
}
function Code({ highlightLines, ...props }: ComponentProps<typeof CodeBlock> & { highlightLines?: number[] }) {
  return <CodeBlock {...props} highlight={highlightLines} />;
}

type Swatch = { label: string; value: string };
type ColorProps = { label?: string; value: string; onValueChange: (value: string) => void; presets: Swatch[]; 'aria-label'?: string };
function ColorPanel({ value, onValueChange, presets, 'aria-label': label }: ColorProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return <C.Card aria-label={label} className="gap-2 p-3"><div className={row}>
    <input aria-label="Choose custom color" type="color" value={value} onChange={event => onValueChange(event.target.value)} />
    <Input aria-label="Hex color" className="min-w-0 flex-1" value={draft ?? value.toUpperCase()} maxLength={7} onChange={event => {
      const next = event.target.value;
      setDraft(next);
      if (/^#?[0-9a-f]{6}$/i.test(next)) onValueChange(`#${next.replace(/^#/, '').toLowerCase()}`);
    }} onBlur={() => setDraft(null)} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
  </div><div className={row} aria-label="Presets" role="group">{presets.map(swatch => <Button key={swatch.value} size="icon-sm" variant="outline" aria-label={swatch.label} aria-pressed={value === swatch.value} onClick={() => { setDraft(null); onValueChange(swatch.value); }}><span className="size-3 rounded-full" style={{ background: swatch.value }} /></Button>)}</div></C.Card>;
}
function ColorPicker(props: ColorProps) {
  return <Popover><PopoverTrigger asChild><Button size="sm" variant="outline" aria-label={`${props.label}: ${props.value.toUpperCase()}`}><span className="size-3 rounded-full" style={{ background: props.value }} />{props.value.toUpperCase()}</Button></PopoverTrigger><PopoverContent aria-label={`${props.label} picker`} className={`${portal} w-60 p-2`}><ColorPanel {...props} /></PopoverContent></Popover>;
}

type Comment = { id: string; author: { name: string; assistant?: boolean }; text: string; status?: string; details?: string[] };
function Thread({ title, messages, currentUser, onClose, onReply }: { title: string; messages: Comment[]; currentUser: Comment['author']; onClose: () => void; onReply: (text: string) => Comment | undefined }) {
  const [draft, setDraft] = useState('');
  const [replies, setReplies] = useState<Comment[]>([]);
  return <section aria-label={title}><C.Card><C.CardHeader><C.CardTitle>{title}</C.CardTitle><C.CardAction><Button size="icon-sm" variant="ghost" aria-label="Close comment" onClick={onClose}>×</Button></C.CardAction></C.CardHeader><C.CardContent className="grid gap-3">
    <div className="grid gap-2" aria-live="polite">{[...messages, ...replies].map(message => <M.Message key={message.id} from={message.author.assistant ? 'assistant' : 'user'}><M.MessageContent className="min-w-0 break-words"><strong>{message.author.name}</strong>{message.text && <p>{message.text}</p>}{message.status && <Collapsible><CollapsibleTrigger asChild><Button size="sm" variant="ghost">{message.status}<ChevronDown /></Button></CollapsibleTrigger><CollapsibleContent><ul>{message.details?.map(detail => <li key={detail}>{detail}</li>)}</ul></CollapsibleContent></Collapsible>}</M.MessageContent></M.Message>)}</div>
    <form className={row} onSubmit={event => { event.preventDefault(); const text = draft.trim(); if (!text) return; const response = onReply(text); setReplies([...replies, { id: `reply-${replies.length}`, author: currentUser, text }, ...(response ? [{ ...response, id: `response-${replies.length}` }] : [])]); setDraft(''); }}>
      <Input className="min-w-30 flex-1" aria-label="Reply" placeholder="Reply, or ask @Atlas…" value={draft} onChange={event => setDraft(event.target.value)} /><Button size="sm" type="submit" disabled={!draft.trim()}>Send reply</Button>
    </form>
  </C.CardContent></C.Card></section>;
}

type MenuItem = { label: string; checked?: boolean; type?: string; divider?: boolean; keepOpen?: boolean; onSelect?: () => void; submenu?: MenuItem[] };
function ContextItems({ items }: { items: MenuItem[] }) {
  return items.map(item => item.submenu ? <CM.ContextMenuSub key={item.label}><CM.ContextMenuSubTrigger>{item.label}</CM.ContextMenuSubTrigger><CM.ContextMenuSubContent className={portal}><ContextItems items={item.submenu} /></CM.ContextMenuSubContent></CM.ContextMenuSub> : item.type === 'checkbox' ? <CM.ContextMenuCheckboxItem key={item.label} checked={item.checked} onCheckedChange={item.onSelect}>{item.label}</CM.ContextMenuCheckboxItem> : <CM.ContextMenuItem key={item.label} onSelect={item.onSelect}>{item.label}</CM.ContextMenuItem>);
}
function FileMenu({ children, items, 'aria-label': label }: { children: ReactNode; items: (target: HTMLElement) => MenuItem[]; 'aria-label': string }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const origin = useRef<HTMLElement | null>(null);
  return <CM.ContextMenu modal={false}><CM.ContextMenuTrigger asChild><div tabIndex={0} aria-label={label} onContextMenuCapture={event => {
    if (event.target instanceof HTMLElement) { setTarget(event.target); origin.current = event.target.closest<HTMLElement>('[data-demo-file]') ?? event.currentTarget; }
  }} onKeyDownCapture={event => {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      if (event.target instanceof HTMLElement) { setTarget(event.target); origin.current = event.target; }
    }
  }}>{children}</div></CM.ContextMenuTrigger><CM.ContextMenuContent className={portal} aria-label={label} onCloseAutoFocus={event => { event.preventDefault(); origin.current?.focus(); }}><ContextItems items={target ? items(target) : []} /></CM.ContextMenuContent></CM.ContextMenu>;
}

const dateLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
const dateName = new Intl.DateTimeFormat('en-US', { dateStyle: 'full' });
const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
function Calendar({ label, value, min, today, isDateDisabled, hint, optional, placeholder, onChange }: { label: string; value: Date | null; min: Date; today: Date; isDateDisabled: (date: Date) => boolean; hint?: string; optional?: boolean; placeholder?: string; onChange: (date: Date) => void }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value ?? min);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  const days = Array.from({ length: last.getDate() }, (_, index) => new Date(year, monthIndex, index + 1));
  return <div className="grid gap-1"><span className="font-medium">{label}{optional && <span className={caption}> · Optional</span>}</span><Popover open={open} onOpenChange={next => { if (next) setMonth(value ?? min); setOpen(next); }}><PopoverTrigger asChild><Button variant="outline" className="justify-between" aria-label={`${label}: ${value ? dateLabel.format(value) : placeholder}`}>
    {value ? dateLabel.format(value) : placeholder}<ChevronDown />
  </Button></PopoverTrigger><PopoverContent className={`${portal} w-fit max-w-[calc(100vw-2rem)] p-3`} aria-label={`${label} calendar`}><div className={spread}>
    <Button size="icon-sm" variant="ghost" aria-label="Previous month" disabled={first <= min} onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}>‹</Button><strong aria-live="polite">{monthLabel.format(month)}</strong><Button size="icon-sm" variant="ghost" aria-label="Next month" onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}>›</Button>
  </div><div className="mt-2 grid grid-cols-7 gap-0.5 text-center">{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => <span key={day} className={caption}>{day}</span>)}{days.map(date => <Button key={date.getDate()} size="icon-sm" variant={date.getTime() === value?.getTime() ? 'primary' : 'ghost'} aria-label={dateName.format(date)} aria-pressed={date.getTime() === value?.getTime()} aria-current={date.getTime() === today.getTime() ? 'date' : undefined} disabled={date < min || isDateDisabled(date)} style={date.getDate() === 1 ? { gridColumnStart: first.getDay() + 1 } : undefined} onClick={() => { onChange(date); setOpen(false); }}>{date.getDate()}</Button>)}</div></PopoverContent></Popover>{hint && <span className={caption}>{hint}</span>}</div>;
}

type Decision = { id: string; title: string; detail: string; primary: string; secondary: string };
function Decisions({ decisions, onDecide }: { decisions: Decision[]; onDecide: () => void }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  return <div className="grid gap-2"><strong>Decisions · {decisions.length - Object.keys(answers).length} waiting</strong>{decisions.map(decision => <C.Card key={decision.id} className="gap-2 p-3"><C.CardTitle>{decision.title}</C.CardTitle><C.CardDescription>{decision.detail}</C.CardDescription>{answers[decision.id] ? <div role="status"><Badge variant="success">{answers[decision.id]} selected</Badge></div> : <div className={row}>{[decision.primary, decision.secondary].map((action, index) => <Button key={action} size="sm" variant={index ? 'outline' : 'primary'} onClick={() => { setAnswers(previous => ({ ...previous, [decision.id]: action })); onDecide(); }}>{action}</Button>)}</div>}</C.Card>)}</div>;
}

function Dialog({ open, onOpenChange, title, description, trigger, footer, children }: { open: boolean; onOpenChange: (next: boolean) => void; title: string; description: string; trigger: ReactNode; footer: ReactNode; children: ReactNode }) {
  return <D.Dialog open={open} onOpenChange={onOpenChange}><D.DialogTrigger asChild>{trigger}</D.DialogTrigger><D.DialogContent className={`${portal} cuelark-controls-dialog overflow-y-auto`}><D.DialogHeader><D.DialogTitle>{title}</D.DialogTitle><D.DialogDescription>{description}</D.DialogDescription></D.DialogHeader>{children}<D.DialogFooter>{footer}</D.DialogFooter></D.DialogContent></D.Dialog>;
}
function DropdownItems({ items }: { items: MenuItem[] }) {
  return items.map(item => item.submenu ? <DM.DropdownMenuSub key={item.label}><DM.DropdownMenuSubTrigger>{item.label}</DM.DropdownMenuSubTrigger><DM.DropdownMenuSubContent className={portal}><DropdownItems items={item.submenu} /></DM.DropdownMenuSubContent></DM.DropdownMenuSub> : item.type === 'checkbox' ? <DM.DropdownMenuCheckboxItem key={item.label} checked={item.checked} onCheckedChange={item.onSelect} onSelect={event => { if (item.keepOpen) event.preventDefault(); }}>{item.label}</DM.DropdownMenuCheckboxItem> : <DM.DropdownMenuItem key={item.label} onSelect={item.onSelect}>{item.label}</DM.DropdownMenuItem>);
}
// The fixture's render prop expects button attributes; Radix injects those via asChild.
function Dropdown({ title, trigger, items }: { title: string; trigger: (args: { triggerProps: Record<string, never> }) => ReactNode; items: MenuItem[] }) {
  return <DM.DropdownMenu><DM.DropdownMenuTrigger asChild>{trigger({ triggerProps: {} })}</DM.DropdownMenuTrigger><DM.DropdownMenuContent align="end" className={portal} aria-label={title}><DropdownItems items={items} /></DM.DropdownMenuContent></DM.DropdownMenu>;
}

const tonesEmail = ['Friendly', 'Short', 'Formal'] as const;
type Contact = { name: string; email: string };
function emailBody(firstName: string, tone: typeof tonesEmail[number]) {
  if (tone === 'Short') return `${firstName}, your Growth plan renews on October 9 for $8,900. See the renewal quote for details.`;
  if (tone === 'Formal') return `Dear ${firstName}, please note that your annual Growth subscription renews on October 9 at $8,900. Please review the attached quote at your convenience.`;
  return `Hi ${firstName}, a heads-up that your Growth plan renews on October 9 for $8,900 a year. Let us know if you would like to add seats or switch to monthly billing.`;
}
// Sending and discarding affect only this fixture. Undo restores the same local draft.
function Email({ contacts }: { contacts: Contact[] }) {
  const [recipient, setRecipient] = useState(contacts[0]);
  const [tone, setTone] = useState<typeof tonesEmail[number]>('Friendly');
  const [draft, setDraft] = useState<string | null>(null);
  const [attachment, setAttachment] = useState(true);
  const [receipt, setReceipt] = useState<'sent' | 'discarded' | null>(null);
  const body = draft ?? emailBody(recipient.name.split(' ')[0], tone);
  return <C.Card>{receipt ? <C.CardContent className={spread}><span role="status">{receipt === 'sent' ? `Demo send complete for ${recipient.name}. No email was sent.` : 'Draft discarded.'}</span><Button size="sm" variant="outline" onClick={() => setReceipt(null)}>Undo</Button></C.CardContent> : <>
    <C.CardHeader><C.CardTitle>Northwind Logistics</C.CardTitle><C.CardDescription>SUB-1182 · Renews in 5 days · $8,900</C.CardDescription></C.CardHeader>
    <C.CardContent className="grid gap-3"><div className={row}><span>To</span><DM.DropdownMenu><DM.DropdownMenuTrigger asChild><Button size="sm" variant="outline" aria-label={`Recipient: ${recipient.name}`}>{recipient.name}<ChevronDown /></Button></DM.DropdownMenuTrigger><DM.DropdownMenuContent className={portal}>{contacts.map(contact => <DM.DropdownMenuItem key={contact.email} onSelect={() => setRecipient(contact)}>{contact.name}</DM.DropdownMenuItem>)}</DM.DropdownMenuContent></DM.DropdownMenu><span className={caption}>{recipient.email}</span></div>
      {attachment && <div className={row}><Badge>Renewal-quote.pdf</Badge><Button size="icon-sm" variant="ghost" aria-label="Remove Renewal-quote.pdf" onClick={() => setAttachment(false)}>×</Button></div>}
      <Textarea aria-label="Email text" value={body} rows={4} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && body.trim()) { event.preventDefault(); setReceipt('sent'); } }} />
      <div className={row} role="group" aria-label="Tone">{tonesEmail.map(option => <Button size="xs" variant={tone === option ? 'secondary' : 'ghost'} key={option} aria-pressed={tone === option} onClick={() => { setTone(option); setDraft(null); }}>{option}</Button>)}</div>
    </C.CardContent><C.CardFooter divided className={spread}><span className={caption}>Demo only. No email is sent.</span><div className={row}><Button size="sm" variant="ghost" onClick={() => setReceipt('discarded')}>Discard</Button><Button size="sm" disabled={!body.trim()} onClick={() => setReceipt('sent')}>Send email</Button></div></C.CardFooter>
  </>}</C.Card>;
}
function EmptyState({ title, text, action }: { title: string; text: string; action: ReactNode }) {
  return <E.Empty><E.EmptyTitle>{title}</E.EmptyTitle><E.EmptyDescription>{text}</E.EmptyDescription><E.EmptyActions>{action}</E.EmptyActions></E.Empty>;
}

type FilterGroup = { id: string; label: string; chipPrefix?: string; options: { id: string; label: string }[] };
function Filter({ groups, defaultValue, defaultOpen }: { groups: FilterGroup[]; defaultValue: Record<string, string[]>; defaultOpen: string[] }) {
  const [value, setValue] = useState(defaultValue);
  const chips = groups.flatMap(group => group.options.filter(option => value[group.id]?.includes(option.id)).map(option => ({ group, option })));
  function toggle(group: string, option: string) {
    setValue(previous => { const current = previous[group] ?? []; return { ...previous, [group]: current.includes(option) ? current.filter(id => id !== option) : [...current, option] }; });
  }
  return <C.Card className="gap-3 p-3"><div className={spread}><strong>Filters</strong><Button size="xs" variant="ghost" disabled={!chips.length} onClick={() => setValue({})}>Clear all</Button></div>
    {chips.length > 0 && <div className={row} aria-label="Active filters" role="group">{chips.map(({ group, option }) => <Badge key={`${group.id}-${option.id}`}>{group.chipPrefix}{option.label}<Button variant="ghost" size="icon-sm" aria-label={`Remove ${group.chipPrefix ?? ''}${option.label}`} onClick={() => toggle(group.id, option.id)}>×</Button></Badge>)}</div>}
    {groups.map(group => <Collapsible key={group.id} defaultOpen={defaultOpen.includes(group.id)}><CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="w-full justify-between">{group.label}<ChevronDown /></Button></CollapsibleTrigger><CollapsibleContent><div className="grid gap-2 px-2 py-1" role="group" aria-label={group.label}>{group.options.map(option => <Check label={option.label} key={option.id} checked={value[group.id]?.includes(option.id) ?? false} onChange={() => toggle(group.id, option.id)} />)}</div></CollapsibleContent></Collapsible>)}
  </C.Card>;
}
function FormField({ label, hint, error, counter, children, required, optional }: { label: string; hint?: string; error?: string | false; counter?: string; children: ReactElement<Record<string, unknown>>; required?: boolean; optional?: boolean }) {
  return <F.Field invalid={!!error}><F.FieldLabel>{label}{required && <span aria-hidden="true"> *</span>}{optional && <span className={caption}> · Optional</span>}</F.FieldLabel><F.FieldControl>{children}</F.FieldControl><F.FieldDescription className={spread}><span>{hint}</span>{counter && <span>{counter}</span>}</F.FieldDescription><F.FieldError>{error}</F.FieldError></F.Field>;
}
function Hover({ children, content }: { children: ReactNode; content: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <H.HoverCard open={open} onOpenChange={setOpen}><span onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}><H.HoverCardTrigger asChild>{children}</H.HoverCardTrigger></span><H.HoverCardContent className={`${portal} max-w-[calc(100vw-2rem)]`} align="start">{content}</H.HoverCardContent></H.HoverCard>;
}
function IconButton({ label, icon, pressed, variant, onClick }: { label: string; icon: ReactNode; pressed?: boolean; variant?: 'secondary'; onClick: () => void }) {
  return <Button size="icon-sm" variant={pressed ? 'secondary' : variant ?? 'ghost'} aria-label={label} aria-pressed={pressed} onClick={onClick}>{icon}</Button>;
}
function Keys({ keys, platform }: { keys: readonly string[]; platform: 'mac' | 'other' }) {
  const mapping: Record<string, string> = { mod: platform === 'mac' ? '⌘' : 'Ctrl', enter: 'Enter', shift: 'Shift', esc: 'Esc' };
  return <KbdGroup keys={keys.map(key => mapping[key] ?? key)} />;
}

function MessageText({ children }: { children: ReactNode }) { return <M.Message><M.MessageContent>{children}</M.MessageContent></M.Message>; }
function Actions({ text, versions, version, onVersionChange, onRegenerate, onCopy, onFeedback, onSpeak }: { text: string; versions: number; version: number; onVersionChange: (index: number) => void; onRegenerate: () => void; onCopy: () => void; onFeedback: (kind: string | null, reason?: string) => void; onSpeak: (speaking: boolean) => void }) {
  const [feedback, setFeedback] = useState<'good' | 'bad' | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [clipboardError, setClipboardError] = useState(false);
  const [reason, setReason] = useState('');
  const [asking, setAsking] = useState(false);
  return <><M.MessageActions className="flex-wrap opacity-100">
    <M.MessageAction label="Copy" onClick={async () => { try { await navigator.clipboard.writeText(text); setClipboardError(false); onCopy(); } catch { setClipboardError(true); } }}><Copy /></M.MessageAction>
    <M.MessageAction label="Regenerate" onClick={() => { setFeedback(null); setSpeaking(false); onSpeak(false); onRegenerate(); }}><RefreshCw /></M.MessageAction>
    {versions > 1 && <><M.MessageAction label="Previous version" disabled={version === 0} onClick={() => { setFeedback(null); onVersionChange(version - 1); }}>‹</M.MessageAction><span aria-live="polite">{version + 1} / {versions}</span><M.MessageAction label="Next version" disabled={version === versions - 1} onClick={() => { setFeedback(null); onVersionChange(version + 1); }}>›</M.MessageAction></>}
    <M.MessageAction label="Good response" aria-pressed={feedback === 'good'} onClick={() => { const next = feedback === 'good' ? null : 'good'; setFeedback(next); onFeedback(next); }}><ThumbsUp /></M.MessageAction>
    <Popover open={asking} onOpenChange={next => { if (next) setReason(''); setAsking(next); }}><PopoverTrigger asChild><M.MessageAction label="Bad response" aria-pressed={feedback === 'bad'}><ThumbsDown /></M.MessageAction></PopoverTrigger><PopoverContent className={`${portal} max-w-[calc(100vw-2rem)]`} aria-label="What went wrong?">
      <label className="grid gap-2">What went wrong?<select value={reason} onChange={event => setReason(event.target.value)} className="rounded border border-input bg-background p-1"><option value="">Select a reason</option>{['Not accurate', 'Too long', "Didn't follow instructions", 'Other'].map(option => <option key={option}>{option}</option>)}</select></label>
      <Button size="sm" disabled={!reason} className="mt-2" onClick={() => { setFeedback('bad'); setAsking(false); onFeedback('bad', reason); }}>Send feedback</Button>
    </PopoverContent></Popover>
    <M.MessageAction label={speaking ? 'Stop reading' : 'Read aloud'} aria-pressed={speaking} onClick={() => { setSpeaking(!speaking); onSpeak(!speaking); }}><Volume2 /></M.MessageAction>
  </M.MessageActions>{clipboardError && <span role="status">Clipboard unavailable.</span>}</>;
}

type Notice = { id: string; badge: string; title: string; text: string };
function Notices({ notices, onDismiss }: { notices: Notice[]; onDismiss: () => void }) {
  const [index, setIndex] = useState(0);
  const dismiss = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => { if (restoreFocus.current) { (dismiss.current ?? heading.current)?.focus(); restoreFocus.current = false; } }, [index]);
  const notice = notices[index];
  return <div aria-label="Notifications" role="region">{notice ? <C.Card className="gap-2 p-4" key={notice.id}><div className={spread}><Badge variant="primary">{notice.badge}</Badge><Button ref={dismiss} size="icon-sm" variant="ghost" aria-label={`Dismiss ${notice.title}`} onClick={() => { restoreFocus.current = true; setIndex(index + 1); onDismiss(); }}>×</Button></div><C.CardTitle>{notice.title}</C.CardTitle><C.CardDescription>{notice.text}</C.CardDescription></C.Card> : <div ref={heading} tabIndex={-1}>No new notices</div>}</div>;
}
function NumberInput({ label, hint, unit, locale: _locale, value, ...props }: ComponentProps<typeof NumberField> & { label: string; hint: string; unit: string; locale?: string }) {
  return <F.Field><F.FieldLabel>{label}</F.FieldLabel><F.FieldControl><NumberField {...props} value={value} /></F.FieldControl><F.FieldDescription>{hint} <span className="sr-only">Unit: {unit}.</span></F.FieldDescription></F.Field>;
}
type OtpStatus = 'idle' | 'verifying' | 'error' | 'success';
function OTP({ value, status, onChange, onComplete }: { value: string; status: OtpStatus; onChange: (value: string) => void; onComplete: (value: string) => void }) {
  const statusId = useId();
  return <div className="grid gap-2"><O.InputOTP maxLength={6} pattern="[0-9]*" aria-label="Verification code, 6 digits" aria-invalid={status === 'error' || undefined} aria-describedby={statusId} value={value} onChange={onChange} onComplete={onComplete} disabled={status === 'verifying' || status === 'success'} autoComplete="off">
    <O.InputOTPGroup>{[0, 1, 2].map(i => <O.InputOTPSlot index={i} key={i} />)}</O.InputOTPGroup><O.InputOTPSeparator /><O.InputOTPGroup>{[3, 4, 5].map(i => <O.InputOTPSlot index={i} key={i} />)}</O.InputOTPGroup>
  </O.InputOTP><span id={statusId} role="status" className={caption}>{status === 'error' ? 'Incorrect code. Try again.' : status === 'success' ? 'Code verified.' : status === 'verifying' ? 'Verifying…' : ''}</span></div>;
}

function fixture(group: typeof coreA, slug: string, ui: Record<string, unknown>) {
  const Fixture = group[slug];
  return ({ theme }: { theme: Theme }) => <Fixture ui={ui} theme={theme} />;
}

export default {
  avatar: fixture(coreA, 'avatar', { Avatar: AvatarDemo, AvatarGroup: Group }),
  badge: fixture(coreA, 'badge', { Badge: StatusBadge }),
  breadcrumb: fixture(coreA, 'breadcrumb', { Breadcrumb }),
  card: fixture(coreA, 'card', { Card, CardHeader: Header, CardContent: C.CardContent, CardFooter: C.CardFooter }),
  'change-summary': fixture(coreA, 'change-summary', { ChangeSummary }),
  checkbox: fixture(coreA, 'checkbox', { Checkbox: Check }),
  'code-block': fixture(coreA, 'code-block', { CodeBlock: Code }),
  'color-picker': fixture(coreA, 'color-picker', { ColorPicker, ColorPickerPanel: ColorPanel }),
  'comment-thread': fixture(coreA, 'comment-thread', { CommentThread: Thread }),
  'context-menu': fixture(coreA, 'context-menu', { ContextMenu: FileMenu }),
  'date-picker': fixture(coreA, 'date-picker', { DatePicker: Calendar }),
  'decision-inbox': fixture(coreA, 'decision-inbox', { DecisionInbox: Decisions }),
  dialog: fixture(coreB, 'dialog', { Dialog }),
  'dropdown-menu': fixture(coreB, 'dropdown-menu', { DropdownMenu: Dropdown }),
  'email-draft': function EmailDemo() { return <div className="mx-auto w-full max-w-[560px]"><Email contacts={[{ name: 'Jonas Weber', email: 'jonas@example.test' }, { name: 'Lena Hart', email: 'lena@example.test' }]} /></div>; },
  'empty-state': fixture(coreB, 'empty-state', { EmptyState }),
  'filter-menu': fixture(coreB, 'filter-menu', { FilterMenu: Filter }),
  'form-field': fixture(coreB, 'form-field', { FormField }),
  'hover-card': fixture(coreB, 'hover-card', { HoverCard: Hover }),
  'icon-button': fixture(coreB, 'icon-button', { IconButton }),
  kbd: fixture(coreB, 'kbd', { Kbd: Keys }),
  'message-actions': fixture(coreB, 'message-actions', { MessageActions: Actions, MessageText }),
  'notification-stack': fixture(coreB, 'notification-stack', { NotificationStack: Notices }),
  'number-input': fixture(coreB, 'number-input', { NumberInput }),
  'otp-input': fixture(coreB, 'otp-input', { OtpInput: OTP }),
};
