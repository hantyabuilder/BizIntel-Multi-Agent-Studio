export type AgentId = 1 | 2 | 3 | 4;

export type AgentStatus = 'idle' | 'working' | 'completed' | 'error';

export type ReportStyle =
  | 'ringkas_eksekutif'
  | 'analisis_mendalam'
  | 'proposal_investasi';

export interface SourceCitation {
  url: string;
  title?: string;
}

export interface AgentMeta {
  id: AgentId;
  code: string;
  shortTitle: string;
  roleTitle: string;
  englishSubtitle: string;
  summary: string;
}

export interface AgentState {
  id: AgentId;
  status: AgentStatus;
  output: string;
  startedAt: number | null;
  durationMs: number | null;
  errorMessage: string | null;
  sources: SourceCitation[];
}

export interface SavedReportRecord {
  id: string;
  createdAt: string;
  topic: string;
  rawData: string;
  reportStyle: ReportStyle;
  useWebSearch: boolean;
  finalReport: string;
  qualityAudit: string;
  totalDurationMs: number;
  wordCount: number;
  agents: Record<AgentId, { output: string; durationMs: number | null; sources: SourceCitation[] }>;
}

export type ActiveWorkspaceTab = 'final' | 'agent-1' | 'agent-2' | 'agent-3' | 'agent-4';
export type TopView = 'studio' | 'history';
