import Compose from './compose';
import SourceCitations from './evidence';
import History from './history';
import CodingAgent from './index';
import TripPlanner from './itinerary';
import CopyReview from './minimal';
import AgentOperations from './operations';
import EditablePlan from './plan';
import StructuredQuestion from './question';
import RequestQueue from './queue';
import DeepResearch from './research';
import VersionCheckpoints from './revisions';
import BackgroundTasks from './tasks';
import Tools from './tools';

export default [
  {
    name: 'Coding agent',
    render: CodingAgent,
    prompt:
      'Use AgentPlan, AgentQuestion and AgentQueue for editable plans, structured questions and follow-ups during execution. Share AgentTasks and RevisionHistory across background work and version review. Compose AgentWorkspace, SessionNavigation, SubagentGroup, ChangeSummary, AgentTranscript, ToolCall, CommandOutput, FileDiff, Approval and AgentComposer from @kit/agentic into a coding workspace. Use @kit/agentic/model to consume ordered provider events, recover gaps and stop a run. Keep drafts, files and history scoped by workspace and session. Support @ file references, slash commands and a read-only planning mode. Require approval for writes and verify the request, actor and current file revision on the server before applying selected hunks. Render output as plain text.',
  },
  {
    name: 'Deep research',
    render: DeepResearch,
    prompt:
      'Compose an evidence-backed research workspace with AgentPlan, SourceContext, SubagentGroup, Citation, EvidencePanel and RevisionHistory from @kit/agentic. Pin the authorized source versions used in every run. Allow inspecting passages, changing the evidence set, comparing reports and restoring previous conclusions. Keep evidence retrieval, generation and storage in my app. Detect missing or stale citations and require explicit confirmation before restoring a revision.',
  },
  {
    name: 'Agent operations',
    render: AgentOperations,
    prompt:
      'Build a background operations console with AgentTasks, AgentQuestion and Approval from @kit/agentic. Show independent progress and tasks needing human input. Let operators pause, resume, stop, retry and inspect a job without blocking the other jobs. Scope every job to the current actor and organization. Recheck the job attempt and resource revision before mutations and reconcile ambiguous receipts before retrying.',
  },
  {
    name: 'Trip planner',
    render: TripPlanner,
    prompt:
      'Embed a day planner in an existing itinerary using AgentQuestion with custom timing, walking and ticket preferences. Keep bookings fixed, cite alternate stops with Citation and EvidencePanel, compare options with RevisionComparison and use Approval and CheckpointAction to save or undo a revision. Use public exports from @kit/agentic. Keep ranking and storage in my app. Recheck access, availability, budget and trip revision before saving.',
  },
  {
    name: 'Editable plan',
    render: EditablePlan,
    prompt:
      'Use AgentPlan from @kit/agentic to edit an opening checklist. Preserve prerequisites and locked steps, block approval during edits and freeze the approved revision before execution.',
  },
  {
    name: 'Structured question',
    render: StructuredQuestion,
    prompt:
      'Use AgentQuestion from @kit/agentic to choose workshop sessions within a seat budget. Use onSkip and customText for optional replies. Preserve the selected sessions when switching to text. A custom request never schedules a workshop. Scope draft answers to a request and recheck capacity and availability on submission.',
  },
  {
    name: 'Request queue',
    render: RequestQueue,
    prompt:
      'Use AgentQueue from @kit/agentic to edit, prioritize and run requests for a photo desk. Pause dispatch during editing and verify the original request before saving.',
  },
  {
    name: 'Background tasks',
    render: BackgroundTasks,
    prompt:
      'Compose AgentTasks from @kit/agentic to monitor media exports. Filter by attention and pause or retry individual jobs while other exports continue. Keep attempt IDs, permissions and progress in my app.',
  },
  {
    name: 'Source citations',
    render: SourceCitations,
    prompt:
      'Use SourceContext, Citation and EvidencePanel from @kit/agentic to inspect a policy answer. Let me choose sources, review the quoted passages and flag text that changed. Authorize each source and quotation before rendering it.',
  },
  {
    name: 'Version checkpoints',
    render: VersionCheckpoints,
    prompt:
      'Combine RevisionHistory, RevisionComparison and CheckpointAction from @kit/agentic to compare invitation designs. Confirm a restore against the current revision and preserve previous versions. Keep the document model and write logic in my app.',
  },
  {
    name: 'Session navigation',
    render: History,
    prompt:
      'Use SessionNavigation from @kit/agentic with a searchable team history. Keep stable session IDs as users move handoffs into their pinned group. Authorize search results on the server.',
  },
  {
    name: 'Prompt composer',
    render: Compose,
    prompt:
      'Use AgentComposer, ComposerAttachments and ComposerSelect from @kit/agentic to draft research requests. Keep the model, selected source IDs, prompt history and draft in app state. Resolve and authorize source IDs at submission.',
  },
  {
    name: 'Tool activity',
    render: Tools,
    prompt:
      'Use SubagentGroup, ToolCall, CommandOutput and ChangeSummary from @kit/agentic for a documentation build. Group independent checks, show a short command tail and review individual file diffs. Only display authorized, redacted output.',
  },
  {
    name: 'Newsletter edits',
    render: CopyReview,
    prompt:
      'Use FileDiff and Approval from @kit/agentic to review proposed edits to a newsletter. Keep the draft in app state. Allow applying individual hunks with @kit/agentic/model, reject stale selections and reauthorize the current draft revision on the server before saving.',
  },
];
