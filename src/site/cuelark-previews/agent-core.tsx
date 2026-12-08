import { InboxPreview } from './agent-core/inbox';
import { TreePreview } from './agent-core/tree';
import { HandoffPreview } from './agent-core/handoff';
import { TracePreview } from './agent-core/trace';
import './agent-core/layout.css';

export default {
  'agent-inbox': InboxPreview,
  'agent-tree': TreePreview,
  'agent-handoff': HandoffPreview,
  'trace-waterfall': TracePreview,
};
