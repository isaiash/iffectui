import { useEffect, useRef, useState } from 'react';
import type { Theme } from '../../types';
import { AgentWorkbench, type WorkbenchFile, type WorkbenchStep, type WorkbenchTool } from './agent-workbench';

/* Brand marks. Gmail and Google Calendar: Google's multicolour product marks; Google Drive: Simple Icons (CC0). */
function GmailLogo() {
  return (
    <svg viewBox="52 42 88 66" aria-hidden="true">
      <path fill="#4285f4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" />
      <path fill="#34a853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" />
      <path fill="#fbbc04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" />
      <path fill="#ea4335" d="M72 74V48l24 18 24-18v26L96 92" />
      <path fill="#c5221f" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" />
    </svg>
  );
}
function CalendarLogo() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <g transform="translate(3.75 3.75)">
        <path fill="#fff" d="M148.882 43.618l-47.368-5.263-57.895 5.263-5.264 52.632 5.263 52.632 52.632 6.579 52.632-6.579 5.263-53.947z" />
        <path fill="#1a73e8" d="M65.211 125.276c-3.934-2.658-6.658-6.539-8.145-11.671l9.132-3.763c.829 3.158 2.276 5.605 4.342 7.342 2.053 1.737 4.553 2.592 7.474 2.592 2.987 0 5.553-.908 7.697-2.724s3.224-4.132 3.224-6.934c0-2.868-1.132-5.211-3.395-7.026s-5.105-2.724-8.5-2.724h-5.276v-9.039H76.5c2.921 0 5.382-.789 7.382-2.368 2-1.579 3-3.737 3-6.487 0-2.447-.895-4.395-2.684-5.855s-4.053-2.197-6.803-2.197c-2.684 0-4.816.711-6.395 2.145s-2.724 3.197-3.447 5.276l-9.039-3.763c1.197-3.395 3.395-6.395 6.618-8.987 3.224-2.592 7.342-3.895 12.342-3.895 3.697 0 7.026.711 9.974 2.145 2.947 1.434 5.263 3.421 6.934 5.947 1.671 2.539 2.5 5.382 2.5 8.539 0 3.224-.776 5.947-2.329 8.184-1.553 2.237-3.461 3.947-5.724 5.145v.539c2.987 1.25 5.421 3.158 7.342 5.724 1.908 2.566 2.868 5.632 2.868 9.211s-.908 6.776-2.724 9.579c-1.816 2.803-4.329 5.013-7.513 6.618-3.197 1.605-6.789 2.421-10.776 2.421-4.618.013-8.881-1.316-12.815-3.974z" />
        <path fill="#1a73e8" d="M121.25 79.961l-9.974 7.25-5.013-7.605 17.987-12.974h6.895v61.197h-9.895z" />
        <path fill="#ea4335" d="M148.882 196.25l47.368-47.368-23.684-10.526-23.684 10.526-10.526 23.684z" />
        <path fill="#34a853" d="M33.092 172.566l10.526 23.684h105.263v-47.368H43.618z" />
        <path fill="#4285f4" d="M12.039-3.75C3.316-3.75-3.75 3.316-3.75 12.039v136.842l23.684 10.526 23.684-10.526V43.618h105.263l10.526-23.684L148.882-3.75z" />
        <path fill="#188038" d="M-3.75 148.882v31.579c0 8.724 7.066 15.789 15.789 15.789h31.579v-47.368z" />
        <path fill="#fbbc04" d="M148.882 43.618v105.263h47.368V43.618l-23.684-10.526z" />
        <path fill="#1967d2" d="M196.25 43.618V12.039c0-8.724-7.066-15.789-15.789-15.789h-31.579v47.368z" />
      </g>
    </svg>
  );
}
function DriveLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="#1fa463" aria-hidden="true">
      <path d="M12.01 1.485c-2.082 0-3.754.02-3.743.047.01.02 1.708 3.001 3.774 6.62l3.76 6.574h3.76c2.081 0 3.753-.02 3.742-.047-.005-.02-1.708-3.001-3.775-6.62l-3.76-6.574zm-4.76 1.73a789.828 789.861 0 0 0-3.63 6.319L0 15.868l1.89 3.298 1.885 3.297 3.62-6.335 3.618-6.33-1.88-3.287C8.1 4.704 7.255 3.22 7.25 3.214zm2.259 12.653-.203.348c-.114.198-.96 1.672-1.88 3.287a423.93 423.948 0 0 1-1.698 2.97c-.01.026 3.24.042 7.222.042h7.244l1.796-3.157c.992-1.734 1.85-3.23 1.906-3.323l.104-.167h-7.249z" />
    </svg>
  );
}
/* File-type marks drawn for this demo (Office-style sheet and document, a PDF page). */
function ExcelIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path fill="#185c37" d="M5.5 8.3h9v5.3a.9.9 0 0 1-.9.9H6.4a.9.9 0 0 1-.9-.9Z" />
      <path fill="#21a366" d="M6.4 1.5h7.2a.9.9 0 0 1 .9.9v3.2h-9V2.4a.9.9 0 0 1 .9-.9Z" />
      <path fill="#107c41" d="M5.5 5.6H10v2.7H5.5Z" />
      <path fill="#33c481" d="M10 1.5h3.6a.9.9 0 0 1 .9.9v3.2H10Z" />
      <path fill="#107c41" d="M10 8.3h4.5V11H10Z" />
      <rect x="1.5" y="4.5" width="7.5" height="7.5" rx="0.9" fill="#107c41" />
      <path fill="#fff" d="M3.3 6.2h1.1l.9 1.6.9-1.6h1.1L5.9 8.25l1.4 2.05H6.2l-.9-1.55-.9 1.55H3.3l1.4-2.05Z" />
    </svg>
  );
}
function WordIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path fill="#41a5ee" d="M6.4 1.5h7.2a.9.9 0 0 1 .9.9v2.3h-9V2.4a.9.9 0 0 1 .9-.9Z" />
      <path fill="#2b7cd3" d="M5.5 4.7h9v3.3h-9Z" />
      <path fill="#185abd" d="M5.5 8h9v3.3h-9Z" />
      <path fill="#103f91" d="M5.5 11.3h9v2.3a.9.9 0 0 1-.9.9H6.4a.9.9 0 0 1-.9-.9Z" />
      <rect x="1.5" y="4.5" width="7.5" height="7.5" rx="0.9" fill="#185abd" />
      <path fill="#fff" d="M2.8 6.3h1l.6 2.6.7-2.6h.8l.7 2.6.6-2.6h1L7.1 10.2h-.9l-.75-2.6-.75 2.6h-.9Z" />
    </svg>
  );
}
function PdfIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" fill="#b30b00" />
      <path fill="none" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" d="M6.5 17.2c1.6-1 3.4-4.4 4.6-8 .5-1.6.4-3-.4-3-.9 0-1 1.5-.4 3.1.9 2.5 3.2 5.1 6 5.6 1.4.2 1.8-.9.7-1.3-2.2-.8-6.6.3-9 1.9-1.6 1.1-2.1 2.1-1.5 1.7Z" />
    </svg>
  );
}
/** A simple drawn portrait, so the person reads as a person without shipping a photo. */
function RyanPortrait() {
  return (
    <svg viewBox="0 0 40 40" className="size-full" aria-hidden="true">
      <rect width="40" height="40" fill="#b3c0cd" />
      <path d="M5 40c1.2-7 7.4-10 15-10s13.8 3 15 10Z" fill="#2f343b" />
      <rect x="16.5" y="23" width="7" height="8" rx="3" fill="#d9ab8d" />
      <ellipse cx="20" cy="18.8" rx="6.8" ry="8.2" fill="#e4b99c" />
      <path d="M12.9 17.6c-.6-5.8 2.4-9.4 7.3-9.4 4.8 0 7.6 3.1 7 9.1-.7-2.8-2-4.4-3.6-5-2.8 1-6.8.9-8.8-.1-1.2 1.4-1.7 3.2-1.9 5.4Z" fill="#2a1f19" />
    </svg>
  );
}

const TOOLS: WorkbenchTool[] = [
  { id: 'gmail', name: 'Gmail', logo: <GmailLogo />, scope: 'Read & send · ryan@lumen.co', last: 'Sent the weekly digest', when: '2h ago',
    details: [{ label: 'May', value: 'Read, draft, send' }, { label: 'Account', value: 'ryan@lumen.co' }, { label: 'Connected', value: 'Mar 4' }] },
  { id: 'calendar', name: 'Google Calendar', logo: <CalendarLogo />, scope: 'Read & book · Work', last: 'Moved the design review', when: 'Yesterday',
    details: [{ label: 'May', value: 'Read, book, move' }, { label: 'Calendar', value: 'Work' }, { label: 'Connected', value: 'Feb 12' }] },
  { id: 'drive', name: 'Google Drive', logo: <DriveLogo />, scope: 'Read & share · Finance', last: 'Found the Q3 report', when: 'Mon',
    details: [{ label: 'May', value: 'Read, share' }, { label: 'Folder', value: 'Finance' }, { label: 'Connected', value: 'Jan 30' }] },
];

const FILES: WorkbenchFile[] = [
  { id: 'budget', name: 'budget-q4.xlsx', logo: <ExcelIcon />, meta: '48 KB',
    details: [{ label: 'Type', value: 'Excel spreadsheet' }, { label: 'Sheets', value: '3' }, { label: 'Added by', value: 'Ryan Brooks' }, { label: 'Added', value: 'Today, 9:40' }] },
  { id: 'brief', name: 'kickoff-brief.docx', logo: <WordIcon />, meta: '6 pages',
    details: [{ label: 'Type', value: 'Word document' }, { label: 'Size', value: '214 KB' }, { label: 'Added by', value: 'Ryan Brooks' }, { label: 'Added', value: 'Yesterday' }] },
  { id: 'contract', name: 'vendor-contract.pdf', logo: <PdfIcon />, meta: '12 pages',
    details: [{ label: 'Type', value: 'PDF' }, { label: 'Size', value: '1.2 MB' }, { label: 'Added by', value: 'Ryan Brooks' }, { label: 'Added', value: 'Mon' }] },
];

const RUN: (WorkbenchStep & { reads?: string })[] = [
  { id: 's1', at: 'user', text: "Reading Ryan's request" },
  { id: 's2', at: 'files', text: 'Reading budget-q4.xlsx', reads: 'budget' },
  { id: 's3', at: 'calendar', text: "Checking Marc's calendar next week" },
  { id: 's4', at: 'calendar', text: 'Booking Tue 10:30 – 11:00' },
  { id: 's5', at: 'drive', text: 'Sharing budget-q4.xlsx with Marc' },
  { id: 's6', at: 'gmail', text: 'Sending the invite to Marc' },
];
/* What each tool reports once its part is done (shown from the step after its last one). */
const AFTER: Record<string, { from: number; last: string }> = {
  calendar: { from: 5, last: 'Booked Tue 10:30 – 11:00' },
  drive: { from: 6, last: 'Shared budget-q4.xlsx with Marc' },
  gmail: { from: 7, last: 'Sent the invite to Marc' },
};

/* When each step starts (ms after a loop starts), measured on the original; the 7th entry finishes the run. */
const AT = [600, 2200, 4200, 6400, 8000, 9800, 11800];
const FADE_OUT_AT = 15400;
const LOOP = 15800;
const FADE_MS = 400;

export default function Demo({ theme: _theme }: { theme: Theme }) {
  const [count, setCount] = useState(0); // steps started; RUN.length + 1 = done
  const [loop, setLoop] = useState(0);
  const [hidden, setHidden] = useState(false);
  const auto = useRef(true); // replays until someone opens an info card

  useEffect(() => {
    const timers = AT.map((ms, i) => window.setTimeout(() => setCount(i + 1), ms));
    timers.push(window.setTimeout(() => { if (auto.current) setHidden(true); }, FADE_OUT_AT));
    timers.push(window.setTimeout(() => {
      if (!auto.current) return;
      setCount(0);
      setHidden(false);
      setLoop((n) => n + 1);
    }, LOOP));
    return () => timers.forEach(clearTimeout);
  }, [loop]);

  const done = count > RUN.length;
  const steps = RUN.slice(0, count).map(({ reads: _r, ...s }, i) => ({ ...s, running: !done && i === count - 1 }));
  const current = !done && count > 0 ? RUN[count - 1] : undefined;
  const tools = TOOLS.map((t) => (AFTER[t.id] && count >= AFTER[t.id].from ? { ...t, last: AFTER[t.id].last, when: 'Just now' } : t));

  return (
    <div className="-my-[11px] w-full pb-[240px]" style={{ opacity: hidden ? 0 : 1, transition: `opacity ${FADE_MS}ms ease` }}>
      <AgentWorkbench
        user={{ name: 'Ryan Brooks', message: 'Find 30 minutes with Marc next week and send him the Q4 budget before we meet.', avatar: <RyanPortrait /> }}
        agent={{ id: 'assistant', name: 'Assistant', subtitle: 'Works in your Google account',
          details: [{ label: 'Model', value: 'Claude Sonnet 4.5' }, { label: 'Asks first', value: 'Before it sends mail' }, { label: 'Started', value: '9:41 AM' }] }}
        tools={tools}
        files={FILES}
        steps={steps}
        reading={current?.reads}
        done={done}
        onOpenChange={(id) => { if (id) auto.current = false; }}
      />
    </div>
  );
}
