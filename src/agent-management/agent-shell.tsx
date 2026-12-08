import React, { type ReactNode } from 'react';
import './agent-screens.css';

export function AgentShell({ screen, inbox = 5, children }: { screen: 'Tasks' | 'Activity'; inbox?: number; children: ReactNode }) {
  return <div className="ag-screen" data-screen={screen.toLowerCase()}>
    <nav className="ag-side" aria-label="Workspace">
      <a href="/" className="ag-brand">▣ Fieldwork</a>
      <span className="ag-search-decoration ag-desktop">⌕ Search…</span>
      <span className="ag-desktop">▤ Thread</span><span className="ag-desktop">▣ Inbox <small>{inbox}</small></span>
      <a href="/agents/agent-tasks" aria-current={screen === 'Tasks' ? 'page' : undefined}>☷ Tasks</a>
      <span className="ag-desktop">◫ Memory</span><small className="ag-desktop">Workspace</small>
      {screen === 'Activity' && <span className="ag-desktop">◷ Schedules</span>}
      <a href="/agents/agent-activity" aria-current={screen === 'Activity' ? 'page' : undefined}>≋ Activity</a>
      {screen === 'Activity' && <><span className="ag-desktop">⌁ Usage</span><span className="ag-desktop">♢ Permissions</span></>}
      <span className="ag-desktop">⚙ Settings</span><span className="ag-account ag-desktop">◉ Alex Morgan</span>
    </nav>
    <main className="ag-work">{children}</main>
  </div>;
}

export function moveTab(event: React.KeyboardEvent, index: number, count: number, select: (index: number) => void) {
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : event.key === 'ArrowRight' ? (index + 1) % count : event.key === 'ArrowLeft' ? (index - 1 + count) % count : undefined;
  if (next === undefined) return;
  event.preventDefault(); select(next);
  const buttons = event.currentTarget.closest('[role=tablist]')?.querySelectorAll<HTMLElement>('[role=tab]');
  buttons?.[next]?.focus();
}

export function editing(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || !!target.closest('input,textarea,select,[role=menu]'));
}

export function mobileSheet() { return matchMedia('(max-width: 760px)').matches; }
