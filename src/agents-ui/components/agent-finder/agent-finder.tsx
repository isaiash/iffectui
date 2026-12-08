import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { ChevronLeft, ChevronRight, Copy, Eye, FolderOpen, Info, LayoutGrid, Link, List, Pause, Play, RotateCcw, RotateCw, Search, Trash2, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Progress } from '../../../components/ui/progress';
import { ToggleGroup, ToggleGroupItem } from '../../../components/ui/toggle-group';
import { Dialog, DialogOverlay, DialogPortal, DialogTitle } from '../../../components/ui/dialog';
import { Sheet, SheetContent, SheetTitle } from '../../../components/ui/sheet';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from '../../../components/ui/dropdown-menu';
import './agent-finder.css';

/* ------------------------------------------------------------------ types */

export type FinderStatus = 'running' | 'waiting' | 'failed' | 'done' | 'idle';
/** Built-in marks for models and tools; any ReactNode works too. */
export type FinderBrand = 'claude' | 'openai' | 'gemini' | 'github' | 'slack' | 'notion' | 'linear' | 'shell' | 'browser';
export type FinderLogo = FinderBrand | ReactNode;

export type FinderFile = {
  id: string;
  name: string;
  /** Defaults to the name's extension (pdf, json, md, diff, log…). */
  type?: string;
  logo?: FinderLogo;
  /** The tool that was called, e.g. "notion.create_page". */
  tool?: string;
  /** One line about what came back. */
  detail?: string;
  size?: string;
  duration?: string;
  updated?: string;
  failed?: boolean;
  request?: string;
  response?: string;
};

export type FinderAgent = {
  id: string;
  name: string;
  status?: FinderStatus;
  model?: string;
  logo?: FinderLogo;
  task?: string;
  tokens?: number;
  cost?: number;
  updated?: string;
  /** 0–1; without it a running agent's bar shimmers. */
  progress?: number;
  children?: FinderAgent[];
  files?: FinderFile[];
  /** Optional 9-character 0/1 pixel pattern for the folder stamp; otherwise derived from the id. */
  mark?: string;
};

export type FinderAction =
  | 'open' | 'info' | 'quick-look' | 'pause' | 'start' | 'restart' | 'duplicate' | 'copy-id'
  | 'retry' | 'copy-request' | 'copy-response' | 'remove';

export type FinderPositions = Record<string, { x: number; y: number }>;

export type AgentFinderProps = {
  agents: FinderAgent[];
  title?: string;
  subtitle?: string;
  defaultView?: 'icons' | 'list';
  onOpen?: (agent: FinderAgent) => void;
  onOpenFile?: (file: FinderFile, agent: FinderAgent | null) => void;
  onSelect?: (agent: FinderAgent | null, file?: FinderFile) => void;
  onAction?: (action: FinderAction, agent: FinderAgent | null, file?: FinderFile) => void;
  onArrange?: (positions: FinderPositions, folder: FinderAgent | null) => void;
  className?: string;
  style?: CSSProperties;
};

/* ---------------------------------------------------------------- helpers */

const STATUS: Record<FinderStatus, { label: string; tag?: string }> = {
  running: { label: 'Running', tag: 'var(--afd-blue)' },
  waiting: { label: 'Waiting', tag: 'var(--afd-orange)' },
  failed: { label: 'Failed', tag: 'var(--afd-red)' },
  done: { label: 'Done', tag: 'var(--afd-green)' },
  idle: { label: 'Idle' },
};

const TYPE_LABEL: Record<string, string> = {
  pdf: 'PDF document', json: 'JSON file', md: 'Markdown document', diff: 'Diff', log: 'Log file',
  txt: 'Plain text', csv: 'CSV document', png: 'PNG image', jpg: 'JPEG image', html: 'HTML document', yaml: 'YAML file', ts: 'TypeScript file',
};

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const fileType = (f: FinderFile) => (f.type ?? (f.name.includes('.') ? f.name.split('.').pop()! : 'file')).toLowerCase();
const typeLabel = (f: FinderFile) => { const t = fileType(f); return TYPE_LABEL[t] ?? `${t.toUpperCase()} file`; };
const fmtTokens = (n = 0) => n.toLocaleString('en-US');
const fmtTokensShort = (n = 0) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e7 ? `${(n / 1e6).toFixed(1)}M` : fmtTokens(n));
const fmtCost = (c = 0) => (c === 0 ? '$0.00' : c < 1 ? `$${c.toFixed(3)}` : `$${c.toFixed(2)}`);
const statusOf = (a: FinderAgent): FinderStatus => a.status ?? 'idle';

/** "2 subagents, 2 documents" – subagents first, documents only when there are some. */
function summary(a: FinderAgent) {
  const c = a.children?.length ?? 0, f = a.files?.length ?? 0;
  const parts: string[] = [];
  if (c || !f) parts.push(plural(c, 'subagent'));
  if (f) parts.push(plural(f, 'document'));
  return parts.join(', ');
}

type Stats = { agents: number; calls: number; failed: number; tokens: number; cost: number };
function stats(list: FinderAgent[], self?: FinderAgent): Stats {
  const s: Stats = { agents: 0, calls: 0, failed: 0, tokens: 0, cost: 0 };
  const walk = (a: FinderAgent) => {
    s.agents++; s.tokens += a.tokens ?? 0; s.cost += a.cost ?? 0;
    for (const f of a.files ?? []) { s.calls++; if (f.failed) s.failed++; }
    a.children?.forEach(walk);
  };
  if (self) walk(self); else list.forEach(walk);
  return s;
}
const failedIn = (a: FinderAgent) => stats([], a).failed;

function agentLabel(a: FinderAgent) {
  const f = failedIn(a);
  return `${a.name}, ${STATUS[statusOf(a)].label}, ${summary(a)}${f ? `, ${plural(f, 'failed tool call')}` : ''}`;
}
const fileLabel = (f: FinderFile) => `${f.name}, ${typeLabel(f)}${f.failed ? ', failed' : ''}`;

/** Deterministic 3×3 stamp from an id, at least four pixels lit. */
function markFromId(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let bits = '';
  for (let i = 0; i < 9; i++) bits += (h >>> (i * 3 + 1)) & 1 ? '1' : '0';
  if (bits.split('1').length - 1 < 4) bits = '101010101';
  return bits;
}

type Item =
  | { kind: 'agent'; id: string; agent: FinderAgent; owner: FinderAgent | null; path: string[] }
  | { kind: 'file'; id: string; file: FinderFile; owner: FinderAgent | null; path: string[] };

function buildIndex(agents: FinderAgent[]) {
  const map = new Map<string, Item>();
  const walk = (list: FinderAgent[], owner: FinderAgent | null, path: string[]) => {
    for (const a of list) {
      map.set(a.id, { kind: 'agent', id: a.id, agent: a, owner, path });
      const inner = [...path, a.id];
      for (const f of a.files ?? []) map.set(f.id, { kind: 'file', id: f.id, file: f, owner: a, path: inner });
      walk(a.children ?? [], a, inner);
    }
  };
  walk(agents, null, []);
  return map;
}

function itemsOf(folder: FinderAgent | null, agents: FinderAgent[], index: Map<string, Item>): Item[] {
  const kids = folder ? folder.children ?? [] : agents;
  const files = folder ? folder.files ?? [] : [];
  return [...kids.map((a) => index.get(a.id)!), ...files.map((f) => index.get(f.id)!)].filter(Boolean);
}

/* ------------------------------------------------------------------ art */

const SLACK = [
  ['#E01E5A', 'M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z'],
  ['#36C5F0', 'M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z'],
  ['#2EB67D', 'M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z'],
  ['#ECB22E', 'M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z'],
];
/* Brand paths: Simple Icons (CC0). */
const PATHS: Partial<Record<FinderBrand, string>> = {
  claude: 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  openai: 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z',
  gemini: 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81',
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  notion: 'M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z',
  linear: 'M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z',
};
const BRANDS = new Set<string>(['claude', 'openai', 'gemini', 'github', 'slack', 'notion', 'linear', 'shell', 'browser']);
const isBrand = (l: unknown): l is FinderBrand => typeof l === 'string' && BRANDS.has(l);

/** A model or tool mark. On paper (inside a document icon) the monochrome marks are drawn in near-black. */
function Logo({ logo, paper }: { logo?: FinderLogo; paper?: boolean }) {
  const gid = useId();
  if (!logo) return null;
  if (!isBrand(logo)) return <>{logo}</>;
  const mono = paper ? 'rgb(29, 29, 31)' : 'currentColor';
  const svg = (children: ReactNode, fill?: string) => (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" fill={fill}>{children}</svg>
  );
  switch (logo) {
    case 'claude': return svg(<path d={PATHS.claude} />, '#D97757');
    case 'linear': return svg(<path d={PATHS.linear} />, '#5E6AD2');
    case 'gemini': return svg(
      <>
        <defs><linearGradient id={`${gid}g`} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#1C7DFF" /><stop offset="0.52" stopColor="#1C69FF" /><stop offset="1" stopColor="#B04DFF" /></linearGradient></defs>
        <path d={PATHS.gemini} fill={`url(#${gid}g)`} />
      </>,
    );
    case 'slack': return svg(<>{SLACK.map(([c, d]) => <path key={c} d={d} fill={c} />)}</>);
    case 'shell': return svg(<><rect x="1.5" y="3" width="21" height="18" rx="4.5" fill="#1d1d1f" /><path d="m7 9 3 3-3 3m5.5 0H17" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>);
    case 'browser': return svg(<><circle cx="12" cy="12" r="9" fill="none" stroke="rgb(10, 132, 255)" strokeWidth="1.9" /><path d="M3 12h18M12 3c2.6 2.7 3.8 5.7 3.8 9s-1.2 6.3-3.8 9c-2.6-2.7-3.8-5.7-3.8-9S9.4 5.7 12 3Z" fill="none" stroke="rgb(10, 132, 255)" strokeWidth="1.9" strokeLinejoin="round" /></>);
    default: return svg(<path d={PATHS[logo]} />, mono);
  }
}

function LogoBox({ logo, className }: { logo?: FinderLogo; className?: string }) {
  if (!logo) return null;
  return <span className={cn('grid size-3.5 shrink-0 place-items-center [&>svg]:size-3', className)}><Logo logo={logo} /></span>;
}

const FOLDER_BACK = 'M10 10h12.4a3 3 0 0 1 2.1.9l2.6 2.7a3 3 0 0 0 2.1.9H54a4 4 0 0 1 4 4v31.5a3.5 3.5 0 0 1-3.5 3.5h-45A3.5 3.5 0 0 1 6 50V14a4 4 0 0 1 4-4Z';
const FOLDER_FRONT = 'M8.4 18.3h47.2a3.4 3.4 0 0 1 3.4 3.6l-1.6 28.6a3.7 3.7 0 0 1-3.7 3.5H10.3a3.7 3.7 0 0 1-3.7-3.5L5 21.9a3.4 3.4 0 0 1 3.4-3.6Z';

/** A Finder folder with the agent's pixel stamp pressed into its front. */
function FolderArt({ size, mark, running }: { size: number; mark?: string; running?: boolean }) {
  const gid = useId();
  const big = size >= 40;
  return (
    <span className="afd-folder relative grid shrink-0" style={{ width: size, height: size, filter: big ? 'drop-shadow(0 1px 1px rgba(0,0,0,0.12))' : undefined }} aria-hidden="true">
      <svg viewBox="0 0 64 64" width={size} height={size}>
        <defs>
          <linearGradient id={`${gid}f`} x1="0" y1="18" x2="0" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0" style={{ stopColor: 'var(--afd-folder-top)' }} />
            <stop offset="1" style={{ stopColor: 'var(--afd-folder-bottom)' }} />
          </linearGradient>
        </defs>
        <path d={FOLDER_BACK} style={{ fill: 'var(--afd-folder-back)' }} />
        <path d={FOLDER_FRONT} fill={`url(#${gid}f)`} />
        <path d="M8.5 18.8h47" style={{ stroke: 'var(--afd-folder-line)' }} strokeOpacity={0.7} strokeLinecap="round" />
        {big && mark && (
          <g className="afd-stamp" data-running={running || undefined}>
            {mark.split('').map((b, i) => {
              if (b !== '1') return null;
              const r = Math.floor(i / 3), c = i % 3, x = 24.5 + c * 5.5, y = 27.5 + r * 5.5;
              return (
                <g key={i} style={{ animationDelay: `${(r + c) * 120}ms` }}>
                  <rect x={x} y={y + 0.6} width="4" height="4" rx="0.6" style={{ fill: 'var(--afd-stamp-hi)' }} />
                  <rect x={x} y={y} width="4" height="4" rx="0.6" style={{ fill: 'var(--afd-stamp)' }} />
                </g>
              );
            })}
          </g>
        )}
      </svg>
    </span>
  );
}

/** A paper document with a folded corner, the tool's mark and the file type. */
function DocArt({ size, file }: { size: number; file: FinderFile }) {
  const gid = useId();
  const big = size >= 40;
  const t = fileType(file).toUpperCase();
  return (
    <span className="afd-doc relative grid shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 64 64" width={size} height={size} overflow="visible">
        <defs>
          <linearGradient id={`${gid}p`} x1="0" y1="4.6" x2="0" y2="59.4" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ececec" /><stop offset="0.35" stopColor="#f5f5f5" />
          </linearGradient>
          <linearGradient id={`${gid}c`} x1="40" y1="9" x2="47" y2="17" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffffff" /><stop offset="0.6" stopColor="#f6f6f6" /><stop offset="1" stopColor="#e4e4e4" />
          </linearGradient>
          <filter id={`${gid}s`} x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="0.5" stdDeviation="0.55" floodColor="#000" floodOpacity="0.28" /></filter>
          <filter id={`${gid}k`} x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="-0.5" dy="0.7" stdDeviation="0.9" floodColor="#000" floodOpacity="0.2" /></filter>
        </defs>
        <path d="M14.6 4.6h23.6l14.3 14.3v37.4a3.1 3.1 0 0 1-3.1 3.1H14.6a3.1 3.1 0 0 1-3.1-3.1V7.7a3.1 3.1 0 0 1 3.1-3.1Z" fill={`url(#${gid}p)`} filter={`url(#${gid}s)`} />
        <path d="M37.9 4.9v11.2a3.1 3.1 0 0 0 3.1 3.1h11.2Z" fill={`url(#${gid}c)`} filter={`url(#${gid}k)`} />
      </svg>
      {big && file.logo && (
        <span className="absolute grid place-items-center" style={{ left: size / 2, top: size * 0.49, width: size * 0.28, height: size * 0.28, transform: 'translate(-50%, -50%)' }}>
          <Logo logo={file.logo} paper />
        </span>
      )}
      {big && (
        <b className="absolute font-normal tracking-[0.02em] whitespace-nowrap text-[rgb(182,182,182)]" style={{ left: size / 2, top: size * 0.784, fontSize: size * 0.112, lineHeight: `${size * 0.084}px`, transform: 'translateX(-50%)' }}>{t}</b>
      )}
    </span>
  );
}

function ItemArt({ item, size }: { item: Item; size: number }) {
  if (item.kind === 'file') return <DocArt size={size} file={item.file} />;
  const a = item.agent;
  return <FolderArt size={size} mark={a.mark ?? markFromId(a.id)} running={statusOf(a) === 'running'} />;
}

function Tag({ color, ring }: { color?: string; ring?: boolean }) {
  if (!color) return null;
  return <i className={cn('inline-block size-1.5 shrink-0 rounded-full', ring && 'shadow-[0_0_0_1px_#fff]')} style={{ background: color }} aria-hidden="true" />;
}

function Bar({ value, className }: { value?: number; className?: string }) {
  return (
    <Progress
      aria-label="Progress"
      value={value === undefined ? null : Math.round(Math.max(0, Math.min(1, value)) * 1000) / 10}
      data-shimmer={value === undefined || undefined}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value === undefined ? undefined : Math.round(Math.max(0, Math.min(1, value)) * 100)}
      className={cn('afd-progress h-1 rounded-[2px] bg-[var(--afd-track)]', className)}
    />
  );
}

/* --------------------------------------------------------------- layout */

const ICON_W = 104;
const ICON_H = 107;
const ROW_STEP = 124;
const EDGE_X = 19;
const EDGE_Y = 18;

function slotPositions(n: number, width: number) {
  const usable = Math.max(ICON_W, width - EDGE_X * 2);
  const cols = Math.max(1, Math.floor((usable + 6) / (ICON_W + 6)));
  const step = cols > 1 ? (usable - ICON_W) / (cols - 1) : 0;
  return { cols, step, at: (i: number) => ({ x: Math.round(EDGE_X + (i % cols) * step), y: EDGE_Y + Math.floor(i / cols) * ROW_STEP }) };
}

/* ------------------------------------------------------------ component */

type MenuState = { id: string; x: number; y: number } | null;

export function AgentFinder({
  agents, title = 'Agents', subtitle, defaultView = 'icons', onOpen, onOpenFile, onSelect, onAction, onArrange, className, style,
}: AgentFinderProps) {
  const index = useMemo(() => buildIndex(agents), [agents]);
  const [view, setView] = useState<'icons' | 'list'>(defaultView);
  const [hist, setHist] = useState<{ stack: string[][]; i: number }>({ stack: [[]], i: 0 });
  const rawPath = hist.stack[hist.i];
  // A folder that disappeared (removed) falls back to its nearest existing parent.
  const path = useMemo(() => { const p: string[] = []; for (const id of rawPath) { if (index.get(id)?.kind !== 'agent') break; p.push(id); } return p; }, [rawPath, index]);
  const folderItem = path.length ? (index.get(path[path.length - 1]) as Extract<Item, { kind: 'agent' }>) : null;
  const folder = folderItem?.agent ?? null;
  const folderKey = path.join('/') || '~';
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [positions, setPositions] = useState<Record<string, FinderPositions>>({});
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const [menu, setMenu] = useState<MenuState>(null);
  const [look, setLook] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [dark, setDark] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLElement>(null);
  const pendingFocus = useRef(false);
  const [rootW, setRootW] = useState(804);
  const [contentW, setContentW] = useState(584);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    setDark(!!root.closest('.dark, [data-theme=dark]'));
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      setRootW(root.clientWidth);
      if (contentRef.current) setContentW(contentRef.current.clientWidth);
    });
    ro.observe(root);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => { if (contentRef.current) setContentW(contentRef.current.clientWidth); }, [view, folderKey]);

  const wide = rootW >= 800;
  const all = useMemo(() => itemsOf(folder, agents, index), [folder, agents, index]);
  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((it) => {
      const hay = it.kind === 'agent' ? `${it.agent.name} ${it.agent.task ?? ''}` : `${it.file.name} ${it.file.detail ?? ''} ${it.file.tool ?? ''}`;
      return hay.toLowerCase().includes(q);
    });
  }, [all, query]);
  const sel = selected ? index.get(selected) ?? null : null;
  const lookItem = look ? index.get(look) ?? null : null;
  const menuItem = menu ? index.get(menu.id) ?? null : null;

  const select = useCallback((id: string | null) => {
    setSelected(id);
    const it = id ? index.get(id) : undefined;
    if (!it) onSelect?.(null);
    else if (it.kind === 'agent') onSelect?.(it.agent);
    else onSelect?.(it.owner, it.file);
  }, [index, onSelect]);

  // Rings only for the keyboard: focus moved by code after a pointer action stays ring-less.
  const keyboardInput = useRef(false);
  const focusItem = (id: string | null) => {
    if (!id) return;
    const el = rootRef.current?.querySelector<HTMLElement>(`[data-afd-id="${CSS.escape(id)}"]`);
    el?.focus({ preventScroll: false, focusVisible: keyboardInput.current } as FocusOptions);
  };
  useEffect(() => {
    if (!pendingFocus.current) return;
    pendingFocus.current = false;
    focusItem(selected);
  });

  const go = useCallback((next: string[], selectId?: string | null, focus = false) => {
    setHist((h) => ({ stack: [...h.stack.slice(0, h.i + 1), next], i: h.i + 1 }));
    setQuery('');
    setMenu(null);
    const target = next.length ? index.get(next[next.length - 1]) : null;
    const list = itemsOf(target && target.kind === 'agent' ? target.agent : null, agents, index);
    const pick = selectId !== undefined ? selectId : list[0]?.id ?? null;
    select(pick);
    pendingFocus.current = focus || pick !== null;
  }, [agents, index, select]);

  const back = () => {
    if (hist.i === 0) return;
    const from = path[path.length - 1] ?? null;
    setHist((h) => ({ ...h, i: h.i - 1 }));
    setQuery('');
    const prevPath = hist.stack[hist.i - 1];
    select(prevPath.length < path.length ? from : null);
    pendingFocus.current = true;
  };
  const forward = () => {
    if (hist.i >= hist.stack.length - 1) return;
    setHist((h) => ({ ...h, i: h.i + 1 }));
    setQuery('');
    const nextPath = hist.stack[hist.i + 1];
    const t = index.get(nextPath[nextPath.length - 1]);
    const list = itemsOf(t && t.kind === 'agent' ? t.agent : null, agents, index);
    select(list[0]?.id ?? null);
    pendingFocus.current = true;
  };
  const up = () => { if (path.length) go(path.slice(0, -1), path[path.length - 1], true); };

  const open = (it: Item) => {
    if (it.kind === 'agent') { onOpen?.(it.agent); go([...it.path, it.id], undefined, true); }
    else { onOpenFile?.(it.file, it.owner); select(it.id); setLook(it.id); }
  };

  const showInfo = (it: Item) => {
    select(it.id);
    if (!wide) setSheet(true);
  };

  const copy = (text?: string) => { try { void navigator.clipboard?.writeText(text ?? '').catch(() => {}); } catch { /* clipboard unavailable */ } };

  const act = (action: FinderAction, it: Item) => {
    const agent = it.kind === 'agent' ? it.agent : it.owner;
    const file = it.kind === 'file' ? it.file : undefined;
    if (action === 'open') open(it);
    else if (action === 'info') showInfo(it);
    else if (action === 'quick-look' && it.kind === 'file') { select(it.id); setLook(it.id); }
    else if (action === 'copy-id' && it.kind === 'agent') copy(it.agent.id);
    else if (action === 'copy-request' && file) copy(file.request);
    else if (action === 'copy-response' && file) copy(file.response);
    if (action === 'remove' && selected === it.id) setSelected(null);
    onAction?.(action, agent, file);
  };

  /* ---------- positions (icon view) */
  const slots = slotPositions(items.length, contentW);
  const placed = positions[folderKey] ?? {};
  const posOf = (id: string, i: number) => {
    if (drag?.id === id) return { x: drag.x, y: drag.y };
    const p = placed[id];
    if (!p) return slots.at(i);
    return { x: Math.max(0, Math.min(p.x, contentW - ICON_W)), y: Math.max(0, p.y) };
  };
  const layout = items.map((it, i) => ({ it, ...posOf(it.id, i) }));
  const sizerH = layout.reduce((m, l) => Math.max(m, l.y + ICON_H + 30), 0);

  const commit = (id: string, x: number, y: number) => {
    const next: FinderPositions = {};
    items.forEach((it, i) => { next[it.id] = it.id === id ? { x: Math.round(Math.max(0, Math.min(x, contentW - ICON_W))), y: Math.round(Math.max(0, y)) } : posOf(it.id, i); });
    setPositions((p) => ({ ...p, [folderKey]: next }));
    onArrange?.(next, folder);
  };

  const dragRef = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean; timer?: number } | null>(null);
  const suppressClick = useRef(false);
  const onIconPointerDown = (e: React.PointerEvent, id: string, x: number, y: number) => {
    if (e.button !== 0) return;
    const d = { id, sx: e.clientX, sy: e.clientY, ox: x, oy: y, moved: false, timer: undefined as number | undefined };
    dragRef.current = d;
    if (e.pointerType === 'touch') {
      d.timer = window.setTimeout(() => { if (!d.moved) openMenuAt(id, e.clientX, e.clientY); }, 500);
    }
    const move = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dx = ev.clientX - cur.sx, dy = ev.clientY - cur.sy;
      if (!cur.moved && Math.hypot(dx, dy) < 4) return;
      cur.moved = true;
      if (cur.timer) clearTimeout(cur.timer);
      setDrag({ id: cur.id, x: cur.ox + dx, y: cur.oy + dy });
    };
    const upH = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', upH);
      window.removeEventListener('pointercancel', upH);
      const cur = dragRef.current;
      dragRef.current = null;
      if (!cur) return;
      if (cur.timer) clearTimeout(cur.timer);
      if (cur.moved) {
        suppressClick.current = true;
        commit(cur.id, cur.ox + ev.clientX - cur.sx, cur.oy + ev.clientY - cur.sy);
        setDrag(null);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', upH);
    window.addEventListener('pointercancel', upH);
  };

  /* ---------- menu */
  const openMenuAt = (id: string, clientX: number, clientY: number) => {
    const r = rootRef.current?.getBoundingClientRect();
    if (!r) return;
    select(id);
    setMenu({ id, x: clientX - r.left, y: clientY - r.top });
  };
  const openMenuFor = (id: string) => {
    const el = rootRef.current?.querySelector<HTMLElement>(`[data-afd-id="${CSS.escape(id)}"]`);
    const art = el?.querySelector<HTMLElement>('.afd-icon-art, .afd-row-name') ?? el;
    if (!art) return;
    const b = art.getBoundingClientRect();
    openMenuAt(id, b.left + b.width / 2, b.top + b.height / 2);
  };

  /* ---------- keyboard */
  const listRows = useMemo(() => {
    const rows: { it: Item; level: number; parent: string | null }[] = [];
    const add = (list: Item[], level: number, parent: string | null) => {
      for (const it of list) {
        rows.push({ it, level, parent });
        if (it.kind === 'agent' && expanded.has(it.id)) add(itemsOf(it.agent, agents, index), level + 1, it.id);
      }
    };
    add(items, 1, null);
    return rows;
  }, [items, expanded, agents, index]);

  const moveTo = (id: string | null | undefined) => { if (!id) return; select(id); pendingFocus.current = true; };

  const onItemsKey = (e: ReactKeyboardEvent) => {
    if (menu || look) return;
    const k = e.key;
    const cur = selected ? index.get(selected) : undefined;
    if ((k === 'F10' && e.shiftKey) || k === 'ContextMenu') { e.preventDefault(); if (cur) openMenuFor(cur.id); return; }
    if (k === 'Enter') { e.preventDefault(); if (cur) open(cur); return; }
    if (k === ' ') { e.preventDefault(); if (cur?.kind === 'file') setLook(cur.id); else if (cur) showInfo(cur); return; }
    if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'o') { e.preventDefault(); if (cur) open(cur); return; }
    if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'i') { e.preventDefault(); if (cur) act('info', cur); return; }
    if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'd') { e.preventDefault(); if (cur?.kind === 'agent') act('duplicate', cur); return; }
    if (view === 'icons') {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(k)) return;
      e.preventDefault();
      const order = [...layout].sort((a, b) => a.y - b.y || a.x - b.x);
      if (k === 'Home') return moveTo(order[0]?.it.id);
      if (k === 'End') return moveTo(order[order.length - 1]?.it.id);
      const me = layout.find((l) => l.it.id === selected);
      if (!me) return moveTo(order[0]?.it.id);
      if (e.altKey) {
        const dx = k === 'ArrowLeft' ? -slots.step || -110 : k === 'ArrowRight' ? slots.step || 110 : 0;
        const dy = k === 'ArrowUp' ? -ROW_STEP : k === 'ArrowDown' ? ROW_STEP : 0;
        commit(me.it.id, me.x + dx, me.y + dy);
        return;
      }
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k as 'ArrowLeft']!;
      let best: { id: string; score: number } | null = null;
      for (const l of layout) {
        if (l.it.id === me.it.id) continue;
        const dx = l.x - me.x, dy = l.y - me.y;
        const along = dx * dir[0] + dy * dir[1];
        if (along <= 4) continue;
        const across = Math.abs(dir[0] ? dy : dx);
        const score = along + across * 2;
        if (!best || score < best.score) best = { id: l.it.id, score };
      }
      if (best) moveTo(best.id);
      return;
    }
    // list view
    const i = listRows.findIndex((r) => r.it.id === selected);
    if (k === 'ArrowDown') { e.preventDefault(); moveTo(listRows[Math.min(listRows.length - 1, i + 1)]?.it.id); }
    else if (k === 'ArrowUp') { e.preventDefault(); moveTo(listRows[Math.max(0, i - 1)]?.it.id); }
    else if (k === 'Home') { e.preventDefault(); moveTo(listRows[0]?.it.id); }
    else if (k === 'End') { e.preventDefault(); moveTo(listRows[listRows.length - 1]?.it.id); }
    else if (k === 'ArrowRight' && cur?.kind === 'agent') {
      e.preventDefault();
      if (!expanded.has(cur.id)) setExpanded((s) => new Set(s).add(cur.id));
      else moveTo(listRows[i + 1]?.parent === cur.id ? listRows[i + 1].it.id : undefined);
    } else if (k === 'ArrowLeft' && cur) {
      e.preventDefault();
      if (cur.kind === 'agent' && expanded.has(cur.id)) setExpanded((s) => { const n = new Set(s); n.delete(cur.id); return n; });
      else moveTo(listRows[i]?.parent);
    }
  };

  const onRootKey = (e: ReactKeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT' || menu || look) return;
    if (e.key === 'Backspace' || ((e.metaKey || e.ctrlKey) && e.key === 'ArrowUp')) { e.preventDefault(); up(); }
    else if ((e.metaKey || e.ctrlKey) && e.key === '[') { e.preventDefault(); back(); }
    else if ((e.metaKey || e.ctrlKey) && e.key === ']') { e.preventDefault(); forward(); }
  };

  /* ---------- derived text */
  const running = items.filter((it) => it.kind === 'agent' && statusOf(it.agent) === 'running').length;
  const countText = <>{plural(items.length, 'item')}{running ? `, ${running} running` : null}</>;
  const folderName = folder?.name ?? title;
  const focusId = selected && items.some((it) => it.id === selected) ? selected : items[0]?.id;
  const listFocusId = selected && listRows.some((r) => r.it.id === selected) ? selected : listRows[0]?.it.id;
  const showModel = contentW >= 470;
  const showTokens = contentW >= 360;
  const cols = ['3fr', '1.125fr', showModel ? '1.75fr' : null, showTokens ? '1fr' : null].filter(Boolean).join(' ');

  /* ---------- preview */
  const preview = (it: Item | null) => {
    if (it?.kind === 'agent') {
      const a = it.agent, st = STATUS[statusOf(a)], f = failedIn(a), s = summary(a);
      return (
        <>
          <span key={`art-${a.id}`} className="afd-preview-art grid h-[108px] w-[88px] content-center justify-items-center gap-1.5">
            <ItemArt item={it} size={88} />
            {statusOf(a) === 'running' && <Bar value={a.progress} className="w-[72px]" />}
          </span>
          <p className="mt-1.5 max-w-full truncate text-center text-[15px] leading-5 font-semibold text-[var(--afd-ink)]">{a.name}</p>
          <p className="text-center text-[12px] leading-4 text-[var(--afd-mute)]">{s === '0 subagents' ? 'Agent' : `Agent · ${s}`}</p>
          {a.task && <p className="afd-clamp-3 mt-2 w-full text-center text-[12px] leading-4 text-[var(--afd-sub)]">{a.task}</p>}
          <InfoHead>Information</InfoHead>
          <dl className="grid w-full">
            <InfoRow k="Status"><Tag color={st.tag} />{st.label}</InfoRow>
            {a.model && <InfoRow k="Model"><LogoBox logo={a.logo} /><span className="truncate">{a.model}</span></InfoRow>}
            {f > 0 && <InfoRow k="Failed calls" fail><Tag color="var(--afd-red)" />{f}</InfoRow>}
            <InfoRow k="Tokens">{fmtTokens(a.tokens)}</InfoRow>
            <InfoRow k="Cost">{fmtCost(a.cost)}</InfoRow>
            {a.updated && <InfoRow k="Last active">{a.updated}</InfoRow>}
          </dl>
        </>
      );
    }
    if (it?.kind === 'file') {
      const file = it.file;
      return (
        <>
          <span key={`art-${file.id}`} className="afd-preview-art grid h-[108px] w-[88px] content-center justify-items-center"><ItemArt item={it} size={88} /></span>
          <p className="mt-1.5 max-w-full truncate text-center text-[15px] leading-5 font-semibold text-[var(--afd-ink)]">{file.name}</p>
          <p className="text-center text-[12px] leading-4 text-[var(--afd-mute)]">{typeLabel(file)}{file.size ? ` · ${file.size}` : ''}</p>
          {file.detail && <p className="afd-clamp-3 mt-2 w-full text-center text-[12px] leading-4 text-[var(--afd-sub)]">{file.detail}</p>}
          <InfoHead>Tool call</InfoHead>
          <dl className="grid w-full">
            {file.tool && <InfoRow k="Tool"><LogoBox logo={file.logo} /><span className="truncate">{file.tool}</span></InfoRow>}
            <InfoRow k="Result"><Tag color={file.failed ? 'var(--afd-red)' : 'var(--afd-green)'} />{file.failed ? 'Failed' : 'Succeeded'}</InfoRow>
            {file.duration && <InfoRow k="Duration">{file.duration}</InfoRow>}
            {it.owner && <InfoRow k="Called by"><FolderArt size={14} /><span className="truncate">{it.owner.name}</span></InfoRow>}
            {file.updated && <InfoRow k="Called">{file.updated}</InfoRow>}
          </dl>
        </>
      );
    }
    // Nothing selected: the folder itself.
    const s = stats(folder ? [] : agents, folder ?? undefined);
    const shownAgents = items.filter((x) => x.kind === 'agent').length;
    const kind = folder && !query ? summary(folder) : <>{plural(shownAgents, 'agent')}{running ? `, ${running} running` : null}</>;
    return (
      <>
        <span key={`art-${folderKey}`} className="afd-preview-art grid h-[108px] w-[88px] content-center justify-items-center">
          <FolderArt size={88} mark={folder ? folder.mark ?? markFromId(folder.id) : '111111010'} running={folder ? statusOf(folder) === 'running' : false} />
        </span>
        <p className="mt-1.5 max-w-full truncate text-center text-[15px] leading-5 font-semibold text-[var(--afd-ink)]">{folderName}</p>
        <p className="text-center text-[12px] leading-4 text-[var(--afd-mute)]">{kind}</p>
        {!folder && subtitle && <p className="afd-clamp-3 mt-2 w-full text-center text-[12px] leading-4 text-[var(--afd-sub)]">{subtitle}</p>}
        <InfoHead>{folder ? 'This folder' : 'This run'}</InfoHead>
        <dl className="grid w-full">
          <InfoRow k="Agents">{s.agents}</InfoRow>
          <InfoRow k="Tool calls">{s.calls}</InfoRow>
          {s.failed > 0 && <InfoRow k="Failed calls" fail><Tag color="var(--afd-red)" />{s.failed}</InfoRow>}
          <InfoRow k="Tokens">{fmtTokens(s.tokens)}</InfoRow>
          <InfoRow k="Cost">{fmtCost(s.cost)}</InfoRow>
        </dl>
      </>
    );
  };

  /* ---------- menu entries */
  type Entry = { action: FinderAction; label: string; icon: ReactNode; kbd?: string; danger?: boolean } | 'sep';
  const entries = (it: Item): Entry[] => {
    if (it.kind === 'file') {
      return [
        { action: 'quick-look', label: 'Quick Look', icon: <Eye />, kbd: 'Space' },
        { action: 'info', label: 'Get Info', icon: <Info />, kbd: '⌘I' },
        'sep',
        ...(it.file.failed ? [{ action: 'retry', label: 'Retry call', icon: <RotateCcw /> } as Entry] : []),
        { action: 'copy-request', label: 'Copy request', icon: <Copy /> },
        { action: 'copy-response', label: it.file.failed ? 'Copy error' : 'Copy response', icon: <Copy /> },
        'sep',
        { action: 'remove', label: 'Delete', icon: <Trash2 />, danger: true },
      ];
    }
    const st = statusOf(it.agent);
    const run: Entry[] = st === 'running'
      ? [{ action: 'pause', label: 'Pause agent', icon: <Pause /> }, { action: 'restart', label: 'Restart', icon: <RotateCw /> }]
      : st === 'done' ? [{ action: 'restart', label: 'Run again', icon: <RotateCw /> }]
        : st === 'failed' ? [{ action: 'retry', label: 'Retry', icon: <RotateCcw /> }]
          : [{ action: 'start', label: 'Start agent', icon: <Play /> }];
    return [
      { action: 'open', label: 'Open', icon: <FolderOpen />, kbd: '⌘O' },
      { action: 'info', label: 'Get Info', icon: <Info />, kbd: '⌘I' },
      'sep',
      ...run,
      { action: 'duplicate', label: 'Duplicate', icon: <Copy />, kbd: '⌘D' },
      { action: 'copy-id', label: 'Copy agent ID', icon: <Link /> },
      'sep',
      { action: 'remove', label: 'Stop and remove', icon: <Trash2 />, danger: true },
    ];
  };

  const layerClass = cn('aui aui-agent-finder', dark && 'dark');
  const navBtn = 'size-7 rounded-[6px] p-0 text-[var(--afd-sub)] hover:bg-[var(--afd-fill)] hover:text-[var(--afd-ink)] disabled:opacity-100 disabled:text-[var(--afd-faint)] [&_svg]:size-4';

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label={`${title} – Finder`}
      className={cn('aui-agent-finder relative w-full text-[13px]', className)}
      style={style}
      onKeyDown={onRootKey}
      onKeyDownCapture={() => { keyboardInput.current = true; }}
      onPointerDownCapture={() => { keyboardInput.current = false; }}
    >
      <div ref={windowRef} className="relative flex h-[440px] overflow-hidden rounded-[14px] bg-[var(--afd-card)] shadow-[var(--afd-window-shadow)]">
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Toolbar */}
          <div className="flex h-[52px] shrink-0 items-center gap-2.5 bg-[var(--afd-card)] pr-3 pl-2.5 shadow-[inset_0_-0.5px_0_0_var(--afd-line)]">
            <span className="flex gap-0.5">
              <Button variant="ghost" aria-label="Back" className={navBtn} disabled={hist.i === 0} onClick={back}><ChevronLeft strokeWidth={2} /></Button>
              <Button variant="ghost" aria-label="Forward" className={navBtn} disabled={hist.i >= hist.stack.length - 1} onClick={forward}><ChevronRight strokeWidth={2} /></Button>
            </span>
            <span className="grid min-w-0 flex-1">
              <b className="truncate text-[15px] leading-[19px] font-semibold text-[var(--afd-ink)]">{folderName}</b>
              <span className="truncate text-[11px] leading-[14px] text-[var(--afd-mute)]">{folder ? summary(folder) : subtitle}</span>
            </span>
            <ToggleGroup
              type="single"
              role="radiogroup"
              aria-label="View"
              value={view}
              onValueChange={(v) => { if (v) setView(v as 'icons' | 'list'); }}
              className="gap-0.5 rounded-[7px] bg-[var(--afd-fill)] p-0.5"
            >
              {(['icons', 'list'] as const).map((v) => (
                <ToggleGroupItem
                  key={v}
                  value={v}
                  role="radio"
                  aria-checked={view === v}
                  aria-label={v === 'icons' ? 'Icons' : 'List'}
                  className="h-6 w-[30px] min-w-0 rounded-[5px]! px-0 text-[var(--afd-sub)] hover:bg-transparent hover:text-[var(--afd-ink)] data-[state=on]:bg-[var(--afd-card)] data-[state=on]:text-[var(--afd-ink)] data-[state=on]:shadow-[var(--afd-view-shadow)]! [&_svg]:size-4"
                >
                  {v === 'icons' ? <LayoutGrid strokeWidth={1.8} /> : <List strokeWidth={1.8} />}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <label className="afd-search flex h-7 w-[170px] shrink-0 items-center gap-1.5 rounded-[7px] bg-[var(--afd-fill)] px-[9px] text-[var(--afd-mute)] shadow-[inset_0_0_0_0.5px_transparent] transition-[box-shadow,background-color] duration-[160ms] focus-within:bg-[var(--afd-card)] focus-within:shadow-[inset_0_0_0_1px_var(--afd-search-ring)]">
              <Search className="size-[13px] shrink-0" strokeWidth={2} aria-hidden="true" />
              <Input
                value={query}
                onChange={(e) => { setQuery(e.target.value); if (selected) select(null); }}
                onKeyDown={(e) => { if (e.key === 'Escape' && query) { e.stopPropagation(); setQuery(''); } }}
                placeholder="Search"
                aria-label={`Search in ${folderName}`}
                className="h-7 min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 text-[13px] text-[var(--afd-ink)] shadow-none placeholder:text-[var(--afd-mute)] focus-visible:ring-0 md:text-[13px] dark:bg-transparent"
              />
            </label>
          </div>

          {/* Body */}
          <div className="flex min-h-0 flex-1">
            {view === 'icons' ? (
              <div
                key={`icons-${folderKey}`}
                ref={contentRef}
                role="listbox"
                aria-label={folderName}
                className="afd-content relative min-w-0 flex-1 overflow-x-hidden overflow-y-auto outline-none"
                onKeyDown={onItemsKey}
                onPointerDown={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.afdSizer !== undefined) select(null); }}
              >
                <div data-afd-sizer="" className="w-px" style={{ height: sizerH }} />
                {items.length === 0 && (
                  <p className="absolute inset-x-0 top-[40%] text-center text-[13px] text-[var(--afd-mute)]">{query ? `Nothing matching “${query.trim()}”` : 'This folder is empty'}</p>
                )}
                {layout.map(({ it, x, y }, i) => {
                  const isSel = it.id === selected;
                  const a = it.kind === 'agent' ? it.agent : null;
                  const st = a ? STATUS[statusOf(a)] : null;
                  return (
                    <div
                      key={it.id}
                      data-afd-id={it.id}
                      role="option"
                      aria-selected={isSel}
                      aria-label={a ? agentLabel(a) : fileLabel((it as Extract<Item, { kind: 'file' }>).file)}
                      tabIndex={it.id === focusId ? 0 : -1}
                      data-dragging={drag?.id === it.id || undefined}
                      className="afd-icon absolute top-0 left-0 grid w-[104px] cursor-default touch-none justify-items-center gap-1 rounded-[8px] px-0.5 pt-1 pb-1.5 outline-none select-none"
                      style={{ transform: `translate(${x}px, ${y}px)`, animationDelay: `${i * 24}ms` }}
                      onPointerDown={(e) => onIconPointerDown(e, it.id, x, y)}
                      onFocus={() => { if (selected !== it.id) select(it.id); }}
                      onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } select(it.id); }}
                      onDoubleClick={() => open(it)}
                      onContextMenu={(e) => { e.preventDefault(); openMenuAt(it.id, e.clientX, e.clientY); }}
                    >
                      <span className={cn('afd-icon-art relative grid size-[76px] place-items-center rounded-[8px]', isSel && 'bg-[var(--afd-sel-art)]')}>
                        <ItemArt item={it} size={64} />
                        {a && statusOf(a) === 'running' && <Bar value={a.progress} className="absolute top-[69px] left-1/2 w-[52px] -translate-x-1/2" />}
                      </span>
                      <span className={cn('max-w-[100px] rounded-[4px] px-[5px] py-px text-center', isSel && 'bg-[var(--afd-sel)]')}>
                        <span className={cn('afd-name-text px-[1.5px] text-[12px] leading-[15px]', isSel ? 'text-white' : 'text-[var(--afd-ink)]')}>
                          {st?.tag && <i className={cn('mr-1 mb-px inline-block size-1.5 rounded-full align-middle', isSel && 'shadow-[0_0_0_1px_#fff]')} style={{ background: st.tag }} aria-hidden="true" />}
                          {it.kind === 'agent' ? it.agent.name : it.file.name}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                key={`list-${folderKey}`}
                ref={contentRef}
                role="treegrid"
                aria-label={folderName}
                className="afd-content relative min-w-0 flex-1 overflow-auto pb-2 outline-none"
                onKeyDown={onItemsKey}
              >
                <div role="row" className="sticky top-0 z-[1] grid h-[26px] items-center bg-[var(--afd-card)] px-2.5 shadow-[inset_0_-0.5px_0_0_var(--afd-line)]" style={{ gridTemplateColumns: cols }}>
                  {['Name', 'Status', showModel ? 'Model' : null, showTokens ? 'Tokens' : null].filter(Boolean).map((h, i) => (
                    <span key={h} role="columnheader" className={cn('truncate text-[11px] leading-4 font-medium text-[var(--afd-sub)]', i === 0 ? 'pr-3.5 pl-7' : 'border-l-[0.5px] border-[var(--afd-line-2)] px-3.5', h === 'Tokens' && 'text-right')}>{h}</span>
                  ))}
                </div>
                {listRows.length === 0 && <p className="py-10 text-center text-[13px] text-[var(--afd-mute)]">{query ? `Nothing matching “${query.trim()}”` : 'This folder is empty'}</p>}
                {listRows.map(({ it, level }, i) => {
                  const isSel = it.id === selected;
                  const a = it.kind === 'agent' ? it.agent : null;
                  const file = it.kind === 'file' ? it.file : null;
                  const st = a ? STATUS[statusOf(a)] : null;
                  const hasKids = !!a && ((a.children?.length ?? 0) + (a.files?.length ?? 0) > 0);
                  const cell = cn('flex min-w-0 items-center gap-1.5 overflow-hidden px-3.5 text-[13px] leading-4', isSel ? 'text-white' : 'text-[var(--afd-sub)]');
                  return (
                    <div
                      key={it.id}
                      role="row"
                      data-afd-id={it.id}
                      aria-level={level}
                      aria-selected={isSel}
                      aria-expanded={hasKids ? expanded.has(it.id) : undefined}
                      aria-label={a ? `${a.name}, ${st!.label}${a.model ? `, ${a.model}` : ''}, ${summary(a)}` : `${file!.name}, ${typeLabel(file!)}${file!.tool ? `, ${file!.tool}` : ''}`}
                      tabIndex={it.id === listFocusId ? 0 : -1}
                      className={cn('afd-row mx-2.5 grid h-6 cursor-default items-center rounded-[5px] outline-none select-none', isSel ? 'bg-[var(--afd-sel)]' : i % 2 === 1 && 'bg-[var(--afd-odd)]')}
                      style={{ gridTemplateColumns: cols }}
                      onFocus={() => { if (selected !== it.id) select(it.id); }}
                      onClick={() => select(it.id)}
                      onDoubleClick={() => open(it)}
                      onContextMenu={(e) => { e.preventDefault(); openMenuAt(it.id, e.clientX, e.clientY); }}
                    >
                      <span role="gridcell" className="afd-cell-name flex min-w-0 items-center gap-1.5 overflow-hidden pr-3.5" style={{ paddingLeft: 6 + (level - 1) * 16 }}>
                        <span
                          className={cn('grid size-3.5 shrink-0 place-items-center', isSel ? 'text-white' : 'text-[var(--afd-mute)]')}
                          onClick={(e) => { if (!hasKids) return; e.stopPropagation(); setExpanded((s) => { const n = new Set(s); if (n.has(it.id)) n.delete(it.id); else n.add(it.id); return n; }); }}
                          onDoubleClick={(e) => e.stopPropagation()}
                        >
                          {hasKids && (
                            <svg className="afd-tri" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M3.5 2l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          )}
                        </span>
                        {a ? <FolderArt size={16} /> : <DocArt size={16} file={file!} />}
                        <span className={cn('afd-row-name truncate text-[13px] leading-4', isSel ? 'text-white' : 'text-[var(--afd-ink)]')}>{a ? a.name : file!.name}</span>
                        {st?.tag && <Tag color={st.tag} ring={isSel} />}
                      </span>
                      <span role="gridcell" className={cell}>
                        {a ? (statusOf(a) === 'running' ? <Bar value={a.progress} className="w-16" /> : st!.label) : <span className="truncate">{typeLabel(file!)}</span>}
                      </span>
                      {showModel && (
                        <span role="gridcell" className={cell}>
                          <LogoBox logo={a ? a.logo : file!.logo} className={isSel ? 'text-white' : 'text-[var(--afd-ink)]'} />
                          <span className="truncate">{a ? a.model : file!.tool}</span>
                        </span>
                      )}
                      {showTokens && (
                        <span role="gridcell" className={cn(cell, 'justify-end')}>
                          <span className="truncate tabular-nums">{a ? fmtTokensShort(a.tokens) : file!.size}</span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {wide && (
              <aside
                ref={previewRef}
                aria-label="Preview"
                tabIndex={0}
                className="flex w-[220px] shrink-0 flex-col items-center gap-0.5 [&>*]:shrink-0 overflow-x-hidden overflow-y-auto px-4 pt-[22px] pb-3.5 shadow-[inset_0.5px_0_0_0_var(--afd-line)] outline-none"
              >
                {preview(sel)}
              </aside>
            )}
          </div>

          {/* Path bar */}
          <div className="flex h-[26px] shrink-0 items-center gap-2.5 px-3 shadow-[inset_0_0.5px_0_0_var(--afd-line)]">
            <span className="flex min-w-0 flex-1 items-center overflow-hidden">
              {[null, ...path].map((id, i) => {
                const name = id ? (index.get(id) as Extract<Item, { kind: 'agent' }>).agent.name : title;
                return (
                  <Fragment key={id ?? '~'}>
                    {i > 0 && <ChevronRight className="mx-0.5 size-3 shrink-0 text-[var(--afd-mute)]" strokeWidth={2} aria-hidden="true" />}
                    <button
                      type="button"
                      className="flex h-5 min-w-0 shrink items-center gap-1 rounded-[4px] px-1 text-[11px] leading-4 text-[var(--afd-ink)] hover:bg-[var(--afd-fill)]"
                      onClick={() => { if (i < path.length) go(path.slice(0, i), path[i] ?? null, true); }}
                    >
                      <FolderArt size={14} />
                      <span className="truncate">{name}</span>
                    </button>
                  </Fragment>
                );
              })}
            </span>
            <span className="shrink-0 text-[11px] leading-4 text-[var(--afd-mute)]">{countText}</span>
          </div>
        </div>

        {/* Quick Look */}
        <Dialog open={!!lookItem && lookItem.kind === 'file'} onOpenChange={(o) => { if (!o) setLook(null); }}>
          <DialogPortal container={windowRef.current}>
            <DialogOverlay className="afd-look-wrap absolute inset-0 z-10 bg-[var(--afd-scrim)] data-[state=open]:animate-none data-[state=closed]:animate-none" />
            {lookItem?.kind === 'file' && (
              <DialogPrimitive.Content
                aria-label={`Quick Look: ${lookItem.file.name}`}
                aria-describedby={undefined}
                className="afd-look absolute top-1/2 left-1/2 z-10 flex max-h-[calc(100%-40px)] w-[480px] max-w-[calc(100%-40px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[12px] bg-[var(--afd-card)] text-[var(--afd-ink)] shadow-[var(--afd-pop-shadow)] outline-none"
                onOpenAutoFocus={(e) => { e.preventDefault(); windowRef.current?.querySelector<HTMLElement>('[data-afd-close]')?.focus(); }}
                onCloseAutoFocus={(e) => { e.preventDefault(); focusItem(lookItem.id); }}
              >
                <div className="flex h-[46px] shrink-0 items-center gap-2 pr-2 pl-3.5 shadow-[inset_0_-0.5px_0_0_var(--afd-line)]">
                  <DocArt size={18} file={lookItem.file} />
                  <span className="grid min-w-0 flex-1">
                    <DialogTitle asChild><b className="truncate text-[13px] leading-4 font-semibold text-[var(--afd-ink)]">{lookItem.file.name}</b></DialogTitle>
                    <span className="truncate text-[11px] leading-[14px] text-[var(--afd-mute)]">{typeLabel(lookItem.file)}{lookItem.file.size ? ` · ${lookItem.file.size}` : ''}</span>
                  </span>
                  <DialogPrimitive.Close asChild>
                    <Button data-afd-close="" variant="ghost" aria-label="Close Quick Look" className={navBtn}><X strokeWidth={2} /></Button>
                  </DialogPrimitive.Close>
                </div>
                <div aria-label="Tool call" className="grid min-h-0 gap-3.5 overflow-auto p-3.5">
                  {lookItem.file.request !== undefined && (
                    <section>
                      <p className="mb-1.5 text-[11px] leading-4 font-semibold text-[var(--afd-mute)]">Request</p>
                      <pre dir="auto" className="rounded-[8px] bg-[var(--afd-pre)] px-3 py-2.5 font-mono text-[11.5px] leading-[17px] whitespace-pre-wrap text-[var(--afd-ink)]">{lookItem.file.request}</pre>
                    </section>
                  )}
                  {lookItem.file.response !== undefined && (
                    <section>
                      <p className="mb-1.5 text-[11px] leading-4 font-semibold text-[var(--afd-mute)]">{lookItem.file.failed ? 'Error' : 'Response'}</p>
                      <pre dir="auto" className="rounded-[8px] bg-[var(--afd-pre)] px-3 py-2.5 font-mono text-[11.5px] leading-[17px] whitespace-pre-wrap text-[var(--afd-ink)]">{lookItem.file.response}</pre>
                    </section>
                  )}
                </div>
                <div className="flex h-9 shrink-0 items-center gap-2 px-3.5 text-[12px] leading-4 text-[var(--afd-sub)] shadow-[inset_0_0.5px_0_0_var(--afd-line)]">
                  <LogoBox logo={lookItem.file.logo} />
                  {lookItem.file.tool && <span className="truncate">{lookItem.file.tool}</span>}
                  {lookItem.file.duration && <span className="shrink-0 text-[var(--afd-mute)]">{lookItem.file.duration}</span>}
                  <span className="ml-auto flex shrink-0 items-center gap-[5px]"><Tag color={lookItem.file.failed ? 'var(--afd-red)' : 'var(--afd-green)'} />{lookItem.file.failed ? 'Failed' : 'Succeeded'}</span>
                </div>
              </DialogPrimitive.Content>
            )}
          </DialogPortal>
        </Dialog>
      </div>

      {/* Right-click menu, anchored where it was asked for */}
      <DropdownMenu open={!!menuItem} onOpenChange={(o) => { if (!o) setMenu(null); }}>
        <DropdownMenuTrigger asChild>
          <span aria-hidden="true" tabIndex={-1} className="pointer-events-none absolute size-0" style={{ left: menu?.x ?? 0, top: menu?.y ?? 0 }} />
        </DropdownMenuTrigger>
        {menuItem && (
          <DropdownMenuContent
            align="start"
            side="bottom"
            sideOffset={0}
            aria-label={menuItem.kind === 'agent' ? menuItem.agent.name : menuItem.file.name}
            className={cn(layerClass, 'afd-menu grid w-[196px] min-w-0 gap-px rounded-[12px] border-0 bg-[var(--afd-card)] p-1 text-[var(--afd-ink)] shadow-[var(--afd-pop-shadow)]')}
            onCloseAutoFocus={(e) => { e.preventDefault(); focusItem(menuItem.id); }}
          >
            {entries(menuItem).map((en, i) => en === 'sep'
              ? <DropdownMenuSeparator key={`s${i}`} className="mx-1.5 my-1 h-[0.5px] bg-[var(--afd-line)]" />
              : (
                <DropdownMenuItem
                  key={en.action + en.label}
                  onSelect={() => act(en.action, menuItem)}
                  className={cn(
                    'h-[30px] gap-[9px] rounded-[8px] px-2.5 py-0 text-[13px] leading-[18px] transition-[background-color,color] duration-[120ms] [&_svg]:size-4',
                    en.danger
                      ? 'text-[var(--afd-fail)] focus:bg-[var(--afd-fill)] focus:text-[var(--afd-fail)] [&_svg]:text-[var(--afd-fail)]!'
                      : 'text-[var(--afd-sub)] focus:bg-[var(--afd-fill)] focus:text-[var(--afd-ink)] [&_svg]:text-[var(--afd-mute)]! focus:[&_svg]:text-[var(--afd-ink)]!',
                  )}
                >
                  <span className="grid size-4 shrink-0 place-items-center [&_svg]:stroke-[1.6]">{en.icon}</span>
                  <span className="min-w-0 flex-1 truncate">{en.label}</span>
                  {en.kbd && <DropdownMenuShortcut className="text-[12px] leading-[18px] tracking-normal text-[var(--afd-mute)]">{en.kbd}</DropdownMenuShortcut>}
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        )}
      </DropdownMenu>

      {/* Get Info as a sheet when the window is too narrow for the preview */}
      {!wide && (
        <Sheet open={sheet} onOpenChange={setSheet}>
          <SheetContent side="right" aria-describedby={undefined} className={cn(layerClass, 'w-[280px] gap-0.5 border-0 bg-[var(--afd-card)] px-4 pt-8 pb-4 text-[var(--afd-ink)] [&>*]:self-center')}>
            <SheetTitle className="sr-only">Get Info</SheetTitle>
            <div className="flex flex-col items-center gap-0.5">{preview(sel)}</div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

function InfoHead({ children }: { children: ReactNode }) {
  return <p className="mt-3.5 w-full pb-1.5 text-[12px] leading-4 font-semibold text-[var(--afd-ink)] shadow-[inset_0_-0.5px_0_0_var(--afd-line)]">{children}</p>;
}

function InfoRow({ k, children, fail }: { k: string; children: ReactNode; fail?: boolean }) {
  return (
    <div className="flex h-[26px] items-center justify-between gap-2.5 shadow-[inset_0_-0.5px_0_0_var(--afd-line-2)]">
      <dt className="shrink-0 text-[12px] leading-4 text-[var(--afd-mute)]">{k}</dt>
      <dd className={cn('flex min-w-0 items-center justify-end gap-[5px] text-[12px] leading-4 tabular-nums', fail ? 'text-[var(--afd-fail)]' : 'text-[var(--afd-ink)]')}>{children}</dd>
    </div>
  );
}
