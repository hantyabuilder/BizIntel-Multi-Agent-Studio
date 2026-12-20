import { useCallback, useEffect, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import {
  TOPIC_PRESETS,
  countWords,
  createInitialAgentsState,
  splitQualityOutput,
} from './constants/agents.ts';
import type {
  ActiveWorkspaceTab,
  AgentId,
  AgentState,
  ReportStyle,
  SavedReportRecord,
  SourceCitation,
  TopView,
} from './types/pipeline.ts';
import { InputPanel } from './components/InputPanel.tsx';
import { AgentPipelineStepper } from './components/AgentPipelineStepper.tsx';
import { ReportWorkspace } from './components/ReportWorkspace.tsx';
import { HistoryView } from './components/HistoryView.tsx';

const THEME_STORAGE_KEY = 'bizintel_theme';
const HISTORY_STORAGE_KEY = 'bizintel_reports_v1';
const MAX_SAVED_REPORTS = 25;

function loadSavedReports(): SavedReportRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });

  const [topView, setTopView] = useState<TopView>('studio');
  const [topic, setTopic] = useState('');
  const [rawData, setRawData] = useState('');
  const [reportStyle, setReportStyle] = useState<ReportStyle>('ringkas_eksekutif');
  const [useWebSearch, setUseWebSearch] = useState<boolean>(true);

  const [agents, setAgents] = useState<Record<AgentId, AgentState>>(() =>
    createInitialAgentsState()
  );
  const [activeTab, setActiveTab] = useState<ActiveWorkspaceTab>('final');
  const [finalReport, setFinalReport] = useState('');
  const [qualityAudit, setQualityAudit] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [totalDurationMs, setTotalDurationMs] = useState<number | null>(null);
  const [reportCreatedAt, setReportCreatedAt] = useState<string | null>(null);
  const [savedReports, setSavedReports] = useState<SavedReportRecord[]>(() =>
    loadSavedReports()
  );

  const abortRef = useRef<AbortController | null>(null);
  const autoFollowRef = useRef<boolean>(true);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(savedReports));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedReports]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleToggleTheme = () => {
    setIsDark((prev) => !prev);
  };

  const handleUserTabChange = useCallback((tab: ActiveWorkspaceTab) => {
    autoFollowRef.current = false;
    setActiveTab(tab);
  }, []);

  const handleSelectAgentFromStepper = useCallback((agentId: AgentId) => {
    autoFollowRef.current = false;
    setActiveTab(`agent-${agentId}` as ActiveWorkspaceTab);
  }, []);

  const handleApplyPreset = useCallback(
    (presetTopic: string, presetRawData: string, presetStyle: ReportStyle) => {
      setTopic(presetTopic);
      setRawData(presetRawData);
      setReportStyle(presetStyle);
      setErrorMessage(null);
    },
    []
  );

  const handleTrySample = useCallback(() => {
    const sample = TOPIC_PRESETS[0];
    setTopic(sample.topic);
    setRawData(sample.rawData);
    setReportStyle(sample.style);
    setErrorMessage(null);
  }, []);

  const handleResetForm = useCallback(() => {
    if (isRunning) return;
    setTopic('');
    setRawData('');
    setErrorMessage(null);
  }, [isRunning]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setAgents((prev) => {
      const next = { ...prev };
      ([1, 2, 3, 4] as AgentId[]).forEach((id) => {
        if (next[id].status === 'working') {
          next[id] = {
            ...next[id],
            status: 'idle',
            durationMs: next[id].startedAt ? Date.now() - next[id].startedAt : null,
          };
        }
      });
      return next;
    });
    setErrorMessage('Proses dihentikan oleh pengguna.');
  }, []);

  const handleRunPipeline = useCallback(async () => {
    const cleanTopic = topic.trim();
    if (cleanTopic.length < 5) {
      setErrorMessage('Mohon isi topik riset minimal 5 karakter terlebih dahulu.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    autoFollowRef.current = true;
    setTopView('studio');
    setErrorMessage(null);
    setIsRunning(true);
    setFinalReport('');
    setQualityAudit('');
    setTotalDurationMs(null);
    setReportCreatedAt(null);
    setAgents(createInitialAgentsState());
    setActiveTab('agent-1');

    // Mutable snapshot to store cleanly into localStorage when completed
    const agentSnapshot: Record<
      AgentId,
      { output: string; durationMs: number | null; sources: SourceCitation[] }
    > = {
      1: { output: '', durationMs: null, sources: [] },
      2: { output: '', durationMs: null, sources: [] },
      3: { output: '', durationMs: null, sources: [] },
      4: { output: '', durationMs: null, sources: [] },
    };

    try {
      const response = await fetch('/api/pipeline/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: cleanTopic,
          rawData: rawData.trim(),
          reportStyle,
          useWebSearch,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let serverMsg = 'Gagal memulai alur kerja agen AI.';
        try {
          const data = await response.json();
          if (typeof data?.error === 'string' && data.error) {
            serverMsg = data.error;
          }
        } catch {
          // keep default message
        }
        throw new Error(serverMsg);
      }

      if (!response.body) {
        throw new Error('Aliran respons dari server tidak tersedia.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const chunk of events) {
          const line = chunk
            .split('\n')
            .find((l) => l.startsWith('data:'));
          if (!line) continue;

          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          let evt: Record<string, unknown>;
          try {
            evt = JSON.parse(jsonStr);
          } catch {
            continue;
          }

          const type = evt.type;
          const agentId = evt.agentId as AgentId | undefined;

          if (type === 'agent_start' && agentId) {
            const ts = typeof evt.timestamp === 'number' ? evt.timestamp : Date.now();
            setAgents((prev) => ({
              ...prev,
              [agentId]: {
                ...prev[agentId],
                status: 'working',
                startedAt: ts,
                errorMessage: null,
              },
            }));
            if (autoFollowRef.current) {
              setActiveTab(`agent-${agentId}` as ActiveWorkspaceTab);
            }
          } else if (type === 'agent_delta' && agentId && typeof evt.text === 'string') {
            const textChunk = evt.text;
            agentSnapshot[agentId].output += textChunk;
            setAgents((prev) => ({
              ...prev,
              [agentId]: {
                ...prev[agentId],
                output: prev[agentId].output + textChunk,
              },
            }));

            if (agentId === 4) {
              const parsed = splitQualityOutput(agentSnapshot[4].output);
              if (parsed.finalReport) {
                setFinalReport(parsed.finalReport);
              }
              if (parsed.qualityAudit) {
                setQualityAudit(parsed.qualityAudit);
              }
            }
          } else if (type === 'agent_sources' && agentId && Array.isArray(evt.sources)) {
            const sources = evt.sources as SourceCitation[];
            agentSnapshot[agentId].sources = sources;
            setAgents((prev) => ({
              ...prev,
              [agentId]: {
                ...prev[agentId],
                sources,
              },
            }));
          } else if (type === 'agent_complete' && agentId) {
            const durationMs =
              typeof evt.durationMs === 'number' ? evt.durationMs : null;
            const fullOutput =
              typeof evt.output === 'string'
                ? evt.output
                : agentSnapshot[agentId].output;
            agentSnapshot[agentId].output = fullOutput;
            agentSnapshot[agentId].durationMs = durationMs;

            setAgents((prev) => ({
              ...prev,
              [agentId]: {
                ...prev[agentId],
                status: 'completed',
                output: fullOutput,
                durationMs,
              },
            }));
          } else if (type === 'agent_error' && agentId) {
            const msg =
              typeof evt.message === 'string'
                ? evt.message
                : 'Tahap agen mengalami kendala.';
            setAgents((prev) => ({
              ...prev,
              [agentId]: {
                ...prev[agentId],
                status: 'error',
                errorMessage: msg,
                durationMs: prev[agentId].startedAt
                  ? Date.now() - prev[agentId].startedAt
                  : null,
              },
            }));
          } else if (type === 'pipeline_complete') {
            const finalText =
              typeof evt.finalReport === 'string' ? evt.finalReport : '';
            const auditText =
              typeof evt.qualityAudit === 'string' ? evt.qualityAudit : '';
            const totalMs =
              typeof evt.totalDurationMs === 'number' ? evt.totalDurationMs : 0;
            const createdIso = new Date().toISOString();

            setFinalReport(finalText);
            setQualityAudit(auditText);
            setTotalDurationMs(totalMs);
            setReportCreatedAt(createdIso);
            setActiveTab('final');

            const newRecord: SavedReportRecord = {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              createdAt: createdIso,
              topic: cleanTopic,
              rawData: rawData.trim(),
              reportStyle,
              useWebSearch,
              finalReport: finalText,
              qualityAudit: auditText,
              totalDurationMs: totalMs,
              wordCount: countWords(finalText),
              agents: {
                1: { ...agentSnapshot[1] },
                2: { ...agentSnapshot[2] },
                3: { ...agentSnapshot[3] },
                4: { ...agentSnapshot[4] },
              },
            };

            setSavedReports((prev) => [newRecord, ...prev].slice(0, MAX_SAVED_REPORTS));
          } else if (type === 'pipeline_error') {
            const msg =
              typeof evt.message === 'string'
                ? evt.message
                : 'Alur kerja gagal diselesaikan.';
            setErrorMessage(msg);
          }
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Terjadi gangguan koneksi ke server. Silakan coba kembali.';
      setErrorMessage(message);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsRunning(false);
      }
    }
  }, [topic, rawData, reportStyle, useWebSearch]);

  const handleOpenSavedReport = useCallback((record: SavedReportRecord) => {
    abortRef.current?.abort();
    setIsRunning(false);
    setErrorMessage(null);
    setTopic(record.topic);
    setRawData(record.rawData);
    setReportStyle(record.reportStyle);
    setUseWebSearch(record.useWebSearch);
    setFinalReport(record.finalReport);
    setQualityAudit(record.qualityAudit);
    setTotalDurationMs(record.totalDurationMs);
    setReportCreatedAt(record.createdAt);

    const restoredAgents = createInitialAgentsState();
    ([1, 2, 3, 4] as AgentId[]).forEach((id) => {
      const savedAgent = record.agents?.[id];
      restoredAgents[id] = {
        id,
        status: savedAgent?.output ? 'completed' : 'idle',
        output: savedAgent?.output ?? '',
        startedAt: null,
        durationMs: savedAgent?.durationMs ?? null,
        errorMessage: null,
        sources: savedAgent?.sources ?? [],
      };
    });
    setAgents(restoredAgents);
    setActiveTab('final');
    setTopView('studio');
  }, []);

  const handleDeleteSavedReport = useCallback((id: string) => {
    setSavedReports((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar */}
      <header className="no-print h-16 px-5 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => setTopView('studio')}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          BizIntel Multi-Agent Studio
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Navigasi utama" className="hidden sm:flex items-center gap-6">
          <button
            type="button"
            onClick={() => setTopView('studio')}
            className={`text-sm font-medium pb-0.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              topView === 'studio'
                ? 'border-blue-700 dark:border-blue-500 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Studio
          </button>
          <button
            type="button"
            onClick={() => setTopView('history')}
            className={`text-sm font-medium pb-0.5 border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              topView === 'history'
                ? 'border-blue-700 dark:border-blue-500 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Arsip ({savedReports.length})
          </button>
        </nav>

        {/* Zone 3: Theme toggle action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={isDark ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Terang</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Gelap</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Navigasi seluler"
        className="no-print sm:hidden flex items-center gap-6 px-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
      >
        <button
          type="button"
          onClick={() => setTopView('studio')}
          className={`text-sm font-medium py-2.5 border-b-2 whitespace-nowrap ${
            topView === 'studio'
              ? 'border-blue-700 dark:border-blue-500 text-slate-900 dark:text-slate-100'
              : 'border-transparent text-slate-500 dark:text-slate-400'
          }`}
        >
          Studio
        </button>
        <button
          type="button"
          onClick={() => setTopView('history')}
          className={`text-sm font-medium py-2.5 border-b-2 whitespace-nowrap tabular-nums ${
            topView === 'history'
              ? 'border-blue-700 dark:border-blue-500 text-slate-900 dark:text-slate-100'
              : 'border-transparent text-slate-500 dark:text-slate-400'
          }`}
        >
          Arsip ({savedReports.length})
        </button>
      </nav>

      {/* Main Content */}
      {topView === 'studio' ? (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          <InputPanel
            topic={topic}
            onTopicChange={setTopic}
            rawData={rawData}
            onRawDataChange={setRawData}
            reportStyle={reportStyle}
            onReportStyleChange={setReportStyle}
            useWebSearch={useWebSearch}
            onUseWebSearchChange={setUseWebSearch}
            isRunning={isRunning}
            onRun={handleRunPipeline}
            onStop={handleStop}
            errorMessage={errorMessage}
            onApplyPreset={handleApplyPreset}
            onResetForm={handleResetForm}
          />

          <main className="flex-1 min-w-0 p-5 sm:p-7 lg:p-8 xl:p-10">
            <div className="max-w-5xl mx-auto">
              <AgentPipelineStepper
                agents={agents}
                activeTab={activeTab}
                onSelectAgent={handleSelectAgentFromStepper}
                isRunning={isRunning}
                totalDurationMs={totalDurationMs}
              />

              <ReportWorkspace
                topic={topic}
                reportStyle={reportStyle}
                activeTab={activeTab}
                onTabChange={handleUserTabChange}
                agents={agents}
                finalReport={finalReport}
                qualityAudit={qualityAudit}
                isRunning={isRunning}
                totalDurationMs={totalDurationMs}
                reportCreatedAt={reportCreatedAt}
                onTrySample={handleTrySample}
              />
            </div>
          </main>
        </div>
      ) : (
        <main className="flex-1 min-w-0">
          <HistoryView
            records={savedReports}
            onOpenRecord={handleOpenSavedReport}
            onDeleteRecord={handleDeleteSavedReport}
            onBackToStudio={() => setTopView('studio')}
          />
        </main>
      )}
    </div>
  );
}
