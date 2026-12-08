import React, { useId, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Globe, Heart, MessageCircle, Repeat2, Settings, Share2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Avatar, AvatarFallback } from '@cuelark/ui/avatar';
import { Badge } from '@cuelark/ui/badge';
import { Button } from '@cuelark/ui/button';
import { Card } from '@cuelark/ui/card';
import { Checkbox } from '@cuelark/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@cuelark/ui/dropdown-menu';
import { NativeSelect } from '@cuelark/ui/native-select';
import { NumberTicker } from '@cuelark/ui/number-ticker';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationEllipsis, pageRange } from '@cuelark/ui/pagination';
import { Popover, PopoverContent, PopoverTrigger } from '@cuelark/ui/popover';
import { Progress } from '@cuelark/ui/progress';
import { RadioGroup, RadioGroupCard } from '@cuelark/ui/radio-group';
import { Rating } from '@cuelark/ui/rating';
import { ScrollArea } from '@cuelark/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@cuelark/ui/select';
import { Separator } from '@cuelark/ui/separator';
import { Skeleton } from '@cuelark/ui/skeleton';
import { Slider } from '@cuelark/ui/slider';
import { Stepper } from '@cuelark/ui/stepper';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@cuelark/ui/tabs';
import { Toggle } from '@cuelark/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@cuelark/ui/toggle-group';
import { DotField } from '@cuelark/ui/dot-field';
import { FileTree, type TreeNode } from '@cuelark/ui/file-tree';
import { Input, InputAddon } from '@cuelark/ui/input';
import { Kbd } from '@cuelark/ui/kbd';
import { Reasoning } from '@cuelark/ui/reasoning';
import { Spinner } from '@cuelark/ui/spinner';
import { Switch } from '@cuelark/ui/switch';
import { TagInput } from '@cuelark/ui/tag-input';
import { Textarea } from '@cuelark/ui/textarea';
import { TextReveal } from '@cuelark/ui/text-reveal';
import { TextShimmer } from '@cuelark/ui/text-shimmer';
import { Tooltip, TooltipContent, TooltipTrigger } from '@cuelark/ui/tooltip';
import type { Theme } from '../catalog';
import coreC from '../previews/core-c';
import coreD from '../previews/core-d';

const quiet = 'text-xs text-muted-foreground';
const row = 'flex flex-wrap items-center gap-2';
const panel = 'rounded-xl border border-border bg-card text-card-foreground';

function Action({ className, ...props }: React.ComponentProps<typeof Button>) {
  return <Button type="button" variant="outline" size="sm" className={className} {...props} />;
}

// Keep the catalog fixtures where only the primitive's API needs translating.
function adapt(group: typeof coreC | typeof coreD, slug: string, ui: Record<string, unknown>) {
  const Fixture = group[slug];
  return ({ theme }: { theme: Theme }) => <Fixture ui={ui} theme={theme} />;
}

function FilePagination({ page, pageSize, total, pageSizes, onPageChange, onPageSizeChange }: {
  page: number; pageSize: number; total: number; pageSizes: number[];
  onPageChange: (page: number) => void; onPageSizeChange: (size: number) => void;
}) {
  const pages = Math.ceil(total / pageSize);
  return <div className="grid justify-items-center gap-2">
    <Pagination>
      <PaginationContent className="m-0 flex-wrap justify-center p-0 list-none">
        <PaginationItem><PaginationLink asChild><button type="button" aria-label="Go to previous page" disabled={page === 1} onClick={() => onPageChange(page - 1)}><ChevronLeft aria-hidden="true" /></button></PaginationLink></PaginationItem>
        {pageRange(page, pages, 0).map((item, index) => <PaginationItem key={item === '…' ? `gap-${index}` : item}>
          {item === '…' ? <PaginationEllipsis /> : <PaginationLink asChild isActive={item === page}><button type="button" aria-label={`Page ${item}`} onClick={() => onPageChange(item)}>{item}</button></PaginationLink>}
        </PaginationItem>)}
        <PaginationItem><PaginationLink asChild><button type="button" aria-label="Go to next page" disabled={page === pages} onClick={() => onPageChange(page + 1)}><ChevronRight aria-hidden="true" /></button></PaginationLink></PaginationItem>
      </PaginationContent>
    </Pagination>
    <div className={row}>
      <span className={quiet}>{(page - 1) * pageSize + 1}–{Math.min(total, page * pageSize)} of {total.toLocaleString('en-US')}</span>
      <NativeSelect size="sm" aria-label="Files per page" value={pageSize} onChange={(event) => {
        onPageSizeChange(Number(event.currentTarget.value));
        onPageChange(1);
      }}>
        {pageSizes.map((size) => <option key={size} value={size}>{size} per page</option>)}
      </NativeSelect>
    </div>
  </div>;
}

function DisplaySettings() {
  const title = useId();
  const description = useId();
  const checkbox = useId();
  const [compact, setCompact] = useState(false);
  return <div className="grid justify-items-center gap-3">
    <Popover>
      <PopoverTrigger asChild><Action>Display settings</Action></PopoverTrigger>
      <PopoverContent aria-labelledby={title} aria-describedby={description} className="grid w-57 gap-2 border-solid">
        <strong id={title}>Display settings</strong>
        <p id={description} className={`m-0 ${quiet}`}>Choose how much space each row uses.</p>
        <label htmlFor={checkbox} className={`${row} text-sm`}>
          <Checkbox id={checkbox} checked={compact} onCheckedChange={(value) => setCompact(value === true)} className="border-solid" /> Compact rows
        </label>
      </PopoverContent>
    </Popover>
    <p className={quiet} aria-live="polite">Row spacing: {compact ? 'Compact' : 'Comfortable'}</p>
  </div>;
}

function ProfileMenu({ name, email, items, setup }: {
  name: string; email: string; items: { id: string; label: string; icon: React.ReactNode; onSelect: () => void }[];
  setup: { done: number; total: number; next?: string; onContinue: () => void };
}) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Action className="h-auto py-1.5">
      <Avatar aria-hidden="true" className="size-6"><AvatarFallback>{name.split(' ').map((word) => word[0]).join('')}</AvatarFallback></Avatar>
      {name}
    </Action></DropdownMenuTrigger>
    <DropdownMenuContent className="w-56 border-solid">
      <DropdownMenuLabel className="normal-case">{name}<span className="block">{email}</span></DropdownMenuLabel>
      <DropdownMenuSeparator />
      {items.map((item) => <DropdownMenuItem key={item.id} onSelect={item.onSelect}>{item.icon}{item.label}</DropdownMenuItem>)}
      <DropdownMenuSeparator />
      <div className="grid gap-1 px-2 py-1.5 text-xs">
        <span>Profile setup · {setup.done}/{setup.total}</span>
        <Progress value={setup.done} max={setup.total} aria-label="Profile setup" />
      </div>
      {setup.next && <DropdownMenuItem onSelect={setup.onContinue}>{setup.next}</DropdownMenuItem>}
    </DropdownMenuContent>
  </DropdownMenu>;
}

function ProgressTracker({ title, steps }: { title: string; steps: { label: string; done?: boolean }[] }) {
  const current = steps.findIndex((step) => !step.done);
  return <div className={`${panel} w-full max-w-xs p-4`}>
    <div className="flex justify-between gap-2 text-sm"><strong>{title}</strong><span className={quiet}>{steps.filter(({ done }) => done).length}/{steps.length} done</span></div>
    <Stepper aria-label={title} className="m-0 mt-4 list-none p-0" orientation="vertical" current={current === -1 ? steps.length : current} steps={steps.map(({ label }) => ({ title: label }))} />
  </div>;
}

function DemoRating({ variant, 'aria-label': label, defaultValue }: { variant?: string; 'aria-label': string; defaultValue?: number }) {
  const group = React.useRef<HTMLDivElement>(null);
  return variant === 'thumbs' ? <ToggleGroup type="single" aria-label={label} variant="outline">
    <ToggleGroupItem value="yes" aria-label="Helpful"><ThumbsUp aria-hidden="true" /></ToggleGroupItem>
    <ToggleGroupItem value="no" aria-label="Not helpful"><ThumbsDown aria-hidden="true" /></ToggleGroupItem>
  </ToggleGroup> : <div ref={group}><Rating label={label} defaultValue={defaultValue}
    onValueChange={(value) => {
      // Upstream only moves the roving focus when its animation is enabled.
      group.current?.querySelector<HTMLElement>(`[data-value="${value}"]`)?.focus();
    }} /></div>;
}

const reactionIcons = { like: Heart, comment: MessageCircle, repost: Repeat2, share: Share2 };
const compactCount = { notation: 'compact', maximumFractionDigits: 1 } satisfies Intl.NumberFormatOptions;
function Reaction({ action, count }: { action: keyof typeof reactionIcons; count: number }) {
  const [pressed, setPressed] = useState(false);
  const Icon = reactionIcons[action];
  return <Toggle size="sm" aria-label={`${action}, ${count + Number(pressed)}`} pressed={pressed} onPressedChange={setPressed}>
    <Icon aria-hidden="true" /><span aria-hidden="true"><NumberTicker trigger="mount" duration={0.25} locale="en-US" format={compactCount} value={count + Number(pressed)} /></span>
  </Toggle>;
}
function ReactionBar({ reactions }: { reactions: Record<keyof typeof reactionIcons, { count: number }> }) {
  return <div role="group" aria-label="Reactions" className={`${panel} ${row} gap-1 p-1`}>
    {(Object.keys(reactionIcons) as Array<keyof typeof reactionIcons>).map((action) => <Reaction key={action} action={action} count={reactions[action].count} />)}
  </div>;
}

function Resizable() {
  const [size, setSize] = useState([35]);
  return <div className="relative grid w-full max-w-lg gap-2">
    <div className="relative">
      <div className="grid min-h-33" style={{ gridTemplateColumns: `minmax(0, ${size[0]}fr) minmax(0, ${100 - size[0]}fr)` }}>
        <Card aria-label="Files panel" className="min-w-0 overflow-hidden rounded-e-none p-3 text-sm">
          <strong>Files</strong><p className={quiet}>Notes.md</p><p className={quiet}>Roadmap.md</p>
        </Card>
        <Card className="min-w-0 overflow-hidden rounded-s-none p-3 text-sm"><strong>Notes.md</strong><p className={quiet}>Drafts for the next release.</p></Card>
      </div>
      <Slider aria-label="Resize workspace panels" value={size} min={20} max={75} step={5} onValueChange={setSize} showValue format={(value) => `${value}%`}
        className="absolute top-1/2 left-[20%] w-[55%] -translate-y-1/2 [&_[data-slot=slider-track]]:invisible" />
    </div>
    <p className={quiet}>Drag the divider or use the arrow keys to resize.</p>
  </div>;
}

function ActivityScrollArea({ children, 'aria-label': label, maxHeight, ...props }: React.ComponentProps<typeof ScrollArea> & { maxHeight?: number }) {
  return <ScrollArea {...props} aria-label={label} className="group" style={{ ...props.style, height: maxHeight }}>
    <div role="group" aria-label={`${label} entries`} tabIndex={0} className="focus-visible:outline focus-visible:outline-ring" onKeyDown={(event) => {
      const viewport = event.currentTarget.closest('[data-slot="scroll-area-viewport"]');
      const amount = { ArrowDown: 40, ArrowUp: -40, PageDown: maxHeight ?? 144, PageUp: -(maxHeight ?? 144) }[event.key];
      if (!viewport || amount === undefined) return;
      event.preventDefault();
      viewport.scrollBy({ top: amount });
    }}>{children}</div>
  </ScrollArea>;
}

const periods = { day: '24 visits today', week: '168 visits this week', month: '742 visits this month' };
function SegmentedControl() {
  return <Tabs defaultValue="day" className="justify-items-center">
    <TabsList aria-label="Activity period">
      {Object.keys(periods).map((period) => <TabsTrigger key={period} value={period} className="capitalize">{period}</TabsTrigger>)}
    </TabsList>
    {Object.entries(periods).map(([period, summary]) => <TabsContent key={period} value={period} className={quiet}>{summary}</TabsContent>)}
  </Tabs>;
}

type SelectOption = { value: string; label: string; description?: string };
function DemoSelect({ label, hint, options, ...props }: Pick<React.ComponentProps<typeof Select>, 'value' | 'defaultValue' | 'onValueChange'> & {
  label: string; hint?: string; options: SelectOption[];
}) {
  const id = useId();
  return <div className="grid gap-2">
    <label htmlFor={id} className="text-sm font-medium">{label}</label>
    <Select {...props}>
      <SelectTrigger id={id} aria-describedby={hint ? `${id}-hint` : undefined} className="w-full"><SelectValue /></SelectTrigger>
      <SelectContent className="border-solid">
        {options.map(({ value, label: name, description }) => <SelectItem key={value} value={value} textValue={name} aria-label={name} title={description}>{name}</SelectItem>)}
      </SelectContent>
    </Select>
    {hint && <p className={quiet} id={`${id}-hint`}>{hint}</p>}
  </div>;
}

function Loading({ children, label }: { children: React.ReactNode; label: string }) {
  return <div role="status" aria-label={label}>{children}</div>;
}
function Placeholder({ width, height, radius, circle }: { width: number | string; height?: number; radius?: string; circle?: boolean }) {
  return <Skeleton style={{ width, height: height ?? (circle ? width : 12), borderRadius: circle ? '50%' : radius }} />;
}

function SmartRecommendation({ options }: { options: { id: string; label: string; reason: string; signal: number }[] }) {
  const [value, setValue] = useState(options[0].id);
  const [accepted, setAccepted] = useState('');
  const [show, setShow] = useState(true);
  return <Card className="grid w-full max-w-lg gap-3 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><strong>Smart recommendation</strong>
      <Action aria-expanded={show} onClick={() => setShow(!show)}>{show ? 'Hide options' : 'Show options'}</Action>
    </div>
    {show && <>
      <RadioGroup aria-label="Sync options" value={value} onValueChange={(next) => { setValue(next); setAccepted(''); }}>
        {options.map(({ id, label, reason, signal }) => <RadioGroupCard key={id} value={id} aria-label={label}>
          <span className="block">{label} {signal === 3 && <Badge>Recommended</Badge>}</span>
          <span className={`block ${quiet}`}>{reason}</span>
        </RadioGroupCard>)}
      </RadioGroup>
      <Button size="sm" className="justify-self-start" onClick={() => setAccepted(options.find((option) => option.id === value)?.label ?? '')}>Use this option</Button>
    </>}
    {accepted && <p role="status" className={quiet}>Selected: {accepted}</p>}
  </Card>;
}

function DemoSwitch({ label, description, checked, onChange, size }: {
  label: string; description?: string; checked?: boolean; onChange?: (event: { currentTarget: { checked: boolean } }) => void; size?: 'sm';
}) {
  const id = useId();
  return <div className={`${panel} flex items-center justify-between gap-3 p-3`}>
    <div><label htmlFor={id} className="text-sm font-medium">{label}</label>
      {description && <p id={`${id}-description`} className={quiet}>{description}</p>}
    </div>
    <Switch id={id} checked={checked} onCheckedChange={onChange && ((next) => onChange({ currentTarget: { checked: next } }))} size={size} aria-describedby={description ? `${id}-description` : undefined} />
  </div>;
}

function DemoTagInput({ label, hint, ...props }: React.ComponentProps<typeof TagInput> & { label: string; hint: string }) {
  const id = useId();
  return <div className="grid gap-2">
    <label htmlFor={id} className="text-sm font-medium">{label}</label>
    <TagInput {...props} id={id} aria-describedby={`${id}-hint`} />
    <p className={quiet} id={`${id}-hint`}>{hint}</p>
  </div>;
}

function DemoTextarea({ label, hint, defaultValue, minRows, expandedRows, maxLength, onChange, onSubmitShortcut }: {
  label: string; hint: string; defaultValue: string; minRows: number; expandedRows: number; maxLength: number;
  onChange: () => void; onSubmitShortcut: (value: string) => void;
}) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  return <div className="grid gap-2">
    <div className="flex items-center justify-between gap-2"><label className="text-sm font-medium" htmlFor={id}>{label}</label>
      <Action aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>{expanded ? 'Collapse' : 'Expand'}</Action>
    </div>
    <Textarea id={id} defaultValue={defaultValue} rows={expanded ? expandedRows : minRows} showCount maxLength={maxLength} aria-describedby={`${id}-hint`}
      onChange={onChange} onKeyDown={(event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          onSubmitShortcut(event.currentTarget.value);
        }
      }} />
    <p id={`${id}-hint`} className={quiet}>{hint}</p>
  </div>;
}

function DemoInput({ label, prefix, defaultValue, value, readOnly, clearable, copyable, maxLength, counter }: {
  label: string; prefix?: string; defaultValue?: string; value?: string; readOnly?: boolean;
  clearable?: boolean; copyable?: boolean; maxLength?: number; counter?: boolean;
}) {
  const id = useId();
  const input = React.useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(defaultValue ?? value ?? '');
  const [feedback, setFeedback] = useState('');
  return <div className="grid gap-2">
    <label htmlFor={id} className="text-sm font-medium">{label}</label>
    <Input id={id} ref={input} value={draft} readOnly={readOnly} maxLength={maxLength} onChange={(event) => setDraft(event.currentTarget.value)}
      leading={prefix && <InputAddon>{prefix}</InputAddon>}
      trailing={clearable && draft ? <Action size="xs" aria-label={`Clear ${label}`} onClick={() => { setDraft(''); input.current?.focus(); }}>Clear</Action>
        : copyable ? <Action size="xs" aria-label={`Copy ${label}`} onClick={async () => {
          try { await navigator.clipboard.writeText(draft); setFeedback('Copied'); }
          catch { input.current?.select(); setFeedback('Selected for copying'); }
        }}>Copy</Action> : undefined} />
    {counter && <span className={`${quiet} justify-self-end`}>{draft.length}/{maxLength}</span>}
    {copyable && feedback && <p role="status" className={quiet}>{feedback}</p>}
  </div>;
}

function Thinking({ phases, phase, done, doneLabel }: { phases: string[]; phase: number; done: boolean; doneLabel: string }) {
  return <div className="grid gap-2">
    {done && <p role="status" className={quiet}>{doneLabel}</p>}
    <Reasoning streaming={!done} duration={3} label={phases[phase]}>
      {phases.slice(0, phase + 1).map((text) => <p key={text}>{text}</p>)}
    </Reasoning>
  </div>;
}

const timeSlots = Array.from({ length: 17 }, (_, index) => {
  return `${String(9 + Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`;
});
function TimePicker({ label, value, onChange, min, max, hint }: {
  label: string; value: string | null; onChange: (value: string | null) => void;
  min: string; max: string; hint: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState(value ?? '');
  const [invalid, setInvalid] = useState(false);
  const commit = (time: string) => {
    const outOfBounds = !!time && (time < min || time > max);
    setInvalid(outOfBounds);
    if (!outOfBounds) onChange(time || null);
  };
  const isPreset = value != null && timeSlots.includes(value);
  return <div className="grid gap-2">
    <label htmlFor={id} className="text-sm font-medium">{label}</label>
    <Input id={id} type="time" min={min} max={max} value={draft} aria-invalid={invalid || undefined}
      aria-describedby={`${id}-hint${invalid ? ` ${id}-error` : ''}`}
      onChange={(event) => { setDraft(event.currentTarget.value); setInvalid(false); }}
      onBlur={(event) => commit(event.currentTarget.value)}
      onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); commit(event.currentTarget.value); } }} />
    <p className={quiet} id={`${id}-hint`}>{hint}</p>
    {invalid && <p role="alert" id={`${id}-error`} className="text-xs text-destructive">Enter a time from {min} to {max}.</p>}
    <Select value={isPreset ? value : ''} onValueChange={(next) => {
      const time = next === 'none' ? '' : next;
      setDraft(time);
      commit(time);
    }}>
      <SelectTrigger aria-label="Choose a time slot" className="w-full"><SelectValue placeholder="Choose a time slot" /></SelectTrigger>
      <SelectContent className="border-solid">
        {timeSlots.map((time) => <SelectItem key={time} value={time}>{time}</SelectItem>)}
        <SelectItem value="none">No start time</SelectItem>
      </SelectContent>
    </Select>
  </div>;
}

function TipsPanel({ title, tips, onClose }: {
  title: string; onClose: () => void;
  tips: { id: string; title: string; description: React.ReactNode; action: string; doneLabel: string; primary?: boolean }[];
}) {
  const [done, setDone] = useState<string[]>([]);
  return <Card className="grid gap-3 p-4">
    <header className="flex flex-wrap items-center justify-between gap-2"><strong>{title}</strong>
      <span className={quiet} aria-live="polite">{done.length}/{tips.length} done</span><Action onClick={onClose}>Close</Action>
    </header>
    <ul className="m-0 grid list-none gap-3 p-0">
      {tips.map((tip) => <li key={tip.id} className="grid gap-2 border-t border-border pt-3">
        <strong className="text-sm">{tip.title}</strong><p className={quiet}>{tip.description}</p>
        {done.includes(tip.id) ? <Badge className="justify-self-start" variant="success">{tip.doneLabel}</Badge> :
          <Action className="justify-self-start" variant={tip.primary ? 'primary' : 'outline'} onClick={() => setDone([...done, tip.id])}>{tip.action}</Action>}
      </li>)}
    </ul>
  </Card>;
}

function Formatting({ items, value, onChange, 'aria-label': label }: {
  items: { value: string; label: string }[]; value: string[]; onChange: (value: string[]) => void; 'aria-label': string;
}) {
  return <ToggleGroup type="multiple" value={value} onValueChange={onChange} aria-label={label} variant="outline">
    {items.map((item) => <ToggleGroupItem key={item.value} value={item.value}>{item.label}</ToggleGroupItem>)}
  </ToggleGroup>;
}

function PinTooltip({ children, content }: { children: React.ReactElement; content: string }) {
  return <Tooltip><TooltipTrigger asChild>{children}</TooltipTrigger><TooltipContent>{content}</TooltipContent></Tooltip>;
}

type FixtureNode = { id: string; label: string; children?: FixtureNode[] };
function toTree(nodes: FixtureNode[]): TreeNode[] {
  return nodes.map(({ label, children }) => children ? { name: label, children: toTree(children) } : { name: label });
}
function ProjectTree({ items, onSelect }: { items: FixtureNode[]; onSelect: (id: string, node: { label: string }) => void }) {
  const [selected, setSelected] = useState('src/index.tsx');
  return <FileTree tree={toTree(items)} defaultExpanded={['src']} selected={selected}
    onSelect={(path) => {
      setSelected(path);
      onSelect(path, { label: path.split('/').at(-1) ?? path });
    }}
    onKeyDown={(event) => {
      // FileTree exposes native buttons; supplement them with directional tree navigation.
      if (!(event.target instanceof HTMLButtonElement)) return;
      const button = event.target;
      const item = button.closest('[role="treeitem"]');
      if (!item) return;
      const expanded = item.getAttribute('aria-expanded');
      if (event.key === 'ArrowRight') {
        if (expanded === 'false') button.click();
        else item.querySelector<HTMLElement>(':scope > [role="group"] > [role="treeitem"] > button')?.focus();
      } else if (event.key === 'ArrowLeft') {
        if (expanded === 'true') button.click();
        else item.parentElement?.closest('[role="treeitem"]')?.querySelector<HTMLElement>(':scope > button')?.focus();
      } else if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
        const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="treeitem"] > button'));
        const index = buttons.indexOf(button);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : index + (event.key === 'ArrowDown' ? 1 : -1);
        buttons[next]?.focus();
      } else return;
      event.preventDefault();
    }} className="[&_ul]:m-0 [&_ul]:list-none [&_ul]:p-0" />;
}

function DotGrid({ children, size, speed, theme }: { children: React.ReactNode; size: number; speed: number; theme: Theme }) {
  return <div className={panel} style={speed === 0 ? { '--cl-motion': 0 } as React.CSSProperties : undefined}>
    <DotField key={`${theme}:${speed}`} gap={size} ripple={speed !== 0} className="rounded-xl">{children}</DotField>
  </div>;
}
function Reveal({ as, by, text, stagger }: { as: 'span'; by: 'word' | 'char'; text: string; stagger: number }) {
  return <TextReveal as={as} trigger="mount" split={by === 'word' ? 'words' : 'chars'} stagger={stagger / 1000}>{text}</TextReveal>;
}

export default {
  pagination: adapt(coreC, 'pagination', { Pagination: FilePagination }),
  popover: DisplaySettings,
  'profile-menu': adapt(coreC, 'profile-menu', { ProfileMenu, SettingsIcon: Settings, LanguageIcon: Globe, DocsIcon: BookOpen }),
  'progress-tracker': adapt(coreC, 'progress-tracker', { ProgressTracker }),
  rating: adapt(coreC, 'rating', { Rating: DemoRating }),
  'reaction-bar': adapt(coreC, 'reaction-bar', { ReactionBar }),
  resizable: Resizable,
  'scroll-area': adapt(coreC, 'scroll-area', { ScrollArea: ActivityScrollArea }),
  'segmented-control': SegmentedControl,
  select: adapt(coreC, 'select', { Select: DemoSelect }),
  separator: adapt(coreC, 'separator', { Separator }),
  skeleton: adapt(coreC, 'skeleton', { Skeleton: Placeholder, Loading }),
  'smart-recommendation': adapt(coreC, 'smart-recommendation', { SmartRecommendation }),
  spinner: adapt(coreD, 'spinner', { Spinner: () => <Spinner size="sm" aria-hidden="true" /> }),
  switch: adapt(coreD, 'switch', { Switch: DemoSwitch }),
  'tag-input': adapt(coreD, 'tag-input', { TagInput: DemoTagInput }),
  'text-area': adapt(coreD, 'text-area', { TextArea: DemoTextarea }),
  'text-field': adapt(coreD, 'text-field', { TextField: DemoInput }),
  'thinking-loader': adapt(coreD, 'thinking-loader', { ThinkingLoader: Thinking }),
  'time-picker': adapt(coreD, 'time-picker', { TimePicker }),
  'tips-panel': adapt(coreD, 'tips-panel', { TipsPanel, Kbd }),
  'toggle-group': adapt(coreD, 'toggle-group', { ToggleGroup: Formatting }),
  tooltip: adapt(coreD, 'tooltip', { Tooltip: PinTooltip }),
  'tree-view': adapt(coreD, 'tree-view', { TreeView: ProjectTree }),
  'grid-background': ({ theme }: { theme: Theme }) => {
    const Fixture = coreD['grid-background'];
    return <Fixture theme={theme} ui={{ GridBackground: (props: React.ComponentProps<typeof DotGrid>) => <DotGrid {...props} theme={theme} /> }} />;
  },
  'number-ticker': adapt(coreD, 'number-ticker', { NumberTicker }),
  'shimmer-loader': adapt(coreD, 'shimmer-loader', { Skeleton: Placeholder, ShimmerText: TextShimmer }),
  'text-reveal': adapt(coreD, 'text-reveal', { TextReveal: Reveal }),
};