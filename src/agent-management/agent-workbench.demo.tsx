import { useState } from 'react';
import { AgentWorkbench, type WorkbenchStep, type WorkbenchFile, type WorkbenchTool } from './agent-workbench';

const user = { name: 'Ryan Brooks', message: 'Find 30 minutes with Marc next week and send him the Q4 budget before we meet.' };
const agent = { id: 'assistant', name: 'Assistant', subtitle: 'Works in your Google account', details: [{ label: 'Account', value: 'ryan@lumen.co' }] };
const tools: WorkbenchTool[] = [
  { id: 'gmail', name: 'Gmail', logo: <span style={{ color: '#e35448' }}>✉</span>, scope: 'Read & send · ryan@lumen.co', last: 'Sent the weekly digest', when: '2h ago', details: [{ label: 'May', value: 'Read, draft, send' }, { label: 'Account', value: 'ryan@lumen.co' }] },
  { id: 'calendar', name: 'Google Calendar', logo: '🗓', scope: 'Read & book · Work', last: 'Moved the design review', when: 'Yesterday', details: [{ label: 'Calendar', value: 'Work' }] },
  { id: 'drive', name: 'Google Drive', logo: <span style={{ color: '#229a63' }}>△</span>, scope: 'Read & share · Finance', last: 'Found the Q3 report', when: 'Mon' },
];
const files: WorkbenchFile[] = [
  { id: 'budget', name: 'budget-q4.xlsx', meta: '48 KB', logo: <span style={{ color: '#229a63' }}>▤</span>, details: [{ label: 'Type', value: 'Spreadsheet' }] },
  { id: 'brief', name: 'kickoff-brief.docx', meta: '6 pages', logo: <span style={{ color: '#3989eb' }}>▤</span> },
  { id: 'contract', name: 'vendor-contract.pdf', meta: '12 pages', logo: <span style={{ color: '#e35448' }}>▤</span> },
];
const steps: WorkbenchStep[] = [
  { id: 's1', text: 'Reading Ryan’s request', at: 'user' },
  { id: 's2', text: 'Reading budget-q4.xlsx', at: 'files' },
  { id: 's3', text: 'Checking Marc’s calendar next week', at: 'calendar' },
  { id: 's4', text: 'Sending Marc the Q4 budget', at: 'gmail' },
];
export default function WorkbenchDemo() {
  const [frame, setFrame] = useState(0);
  const [dark, setDark] = useState(false);
  return <main data-theme={dark ? 'dark' : 'light'}>
    <a href="/">Gallery</a><h1>Agent Workbench</h1>
    <label><input type="checkbox" checked={dark} onChange={event => setDark(event.target.checked)} /> Dark</label>
    <div className="ifw-demo-stage"><AgentWorkbench user={user} agent={agent} tools={tools} files={files} steps={steps.slice(0, frame + 1).map((s, index) => ({ ...s, running: frame === index }))} reading={frame === 1 ? 'budget' : undefined} done={frame >= steps.length} />
      <div className="ifw-demo-actions"><button type="button" disabled={frame >= steps.length} onClick={() => setFrame(frame + 1)}>Next activity</button><button type="button" onClick={() => setFrame(0)}>Reset run</button></div>
    </div>
  </main>;
}
