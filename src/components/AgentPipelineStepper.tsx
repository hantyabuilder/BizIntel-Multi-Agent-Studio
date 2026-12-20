import { useEffect, useState } from 'react';
import { CheckCircle2, Circle, AlertCircle, Loader2 } from 'lucide-react';
import { AGENTS, formatDuration } from '../constants/agents.ts';
import type {
  ActiveWorkspaceTab,
  AgentId,
  AgentState,
} from '../types/pipeline.ts';

interface AgentPipelineStepperProps {
  agents: Record<AgentId, AgentState>;
  activeTab: ActiveWorkspaceTab;
  onSelectAgent: (agentId: AgentId) => void;
  isRunning: boolean;
  totalDurationMs: number | null;
}

export function AgentPipelineStepper({
  agents,
  activeTab,
  onSelectAgent,
  isRunning,
  totalDurationMs,
}: AgentPipelineStepperProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const completedCount = AGENTS.filter(
    (a) => agents[a.id].status === 'completed'
  ).length;
  const activeWorking = AGENTS.some((a) => agents[a.id].status === 'working');
  const progressPct = Math.min(
    100,
    completedCount * 25 + (activeWorking ? 12.5 : 0)
  );

  return (
    <section
      aria-label="Alur Kerja 4 Agen AI"
      className="no-print border-b border-slate-200 dark:border-slate-800 pb-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Alur Kerja Agen
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {completedCount}/4 tahap selesai
            {totalDurationMs !== null && completedCount === 4
              ? ` · Total ${formatDuration(totalDurationMs)}`
              : ''}
          </span>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Klik tahap untuk meninjau keluaran mentah
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {AGENTS.map((meta) => {
          const state = agents[meta.id];
          const isSelected = activeTab === `agent-${meta.id}`;
          const elapsed =
            state.status === 'working' && state.startedAt
              ? Math.max(0, now - state.startedAt)
              : state.durationMs;

          let statusLabel = 'Menunggu';
          let statusTextClass = 'text-slate-500 dark:text-slate-400';
          let StatusIcon = Circle;
          let iconClass = 'w-3.5 h-3.5 text-slate-400 dark:text-slate-500';

          if (state.status === 'working') {
            statusLabel = 'Sedang Bekerja';
            statusTextClass = 'text-blue-700 dark:text-blue-400 font-medium';
            StatusIcon = Loader2;
            iconClass = 'w-3.5 h-3.5 text-blue-700 dark:text-blue-400 animate-spin';
          } else if (state.status === 'completed') {
            statusLabel = 'Selesai';
            statusTextClass = 'text-emerald-700 dark:text-emerald-400 font-medium';
            StatusIcon = CheckCircle2;
            iconClass = 'w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400';
          } else if (state.status === 'error') {
            statusLabel = 'Gagal';
            statusTextClass = 'text-rose-700 dark:text-rose-400 font-medium';
            StatusIcon = AlertCircle;
            iconClass = 'w-3.5 h-3.5 text-rose-700 dark:text-rose-400';
          }

          const cardBorderClass = isSelected
            ? 'border-blue-600 dark:border-blue-500 bg-white dark:bg-slate-900'
            : state.status === 'working'
              ? 'border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-900'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700';

          return (
            <button
              key={meta.id}
              type="button"
              onClick={() => onSelectAgent(meta.id)}
              className={`group text-left rounded-lg border p-3.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-500 ${cardBorderClass}`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {meta.code}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap shrink-0 ${statusTextClass}`}
                >
                  <StatusIcon className={iconClass} aria-hidden="true" />
                  {statusLabel}
                </span>
              </div>

              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug truncate">
                {meta.shortTitle}
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="truncate">{meta.englishSubtitle}</span>
                {elapsed !== null && (
                  <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
                    {formatDuration(elapsed)}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Linear pipeline progress indicator */}
      <div
        className="mt-3.5 h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(progressPct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Kemajuan alur kerja agen"
      >
        <div
          className="h-full bg-blue-700 dark:bg-blue-500 transition-transform duration-300 ease-out origin-left"
          style={{ transform: `scaleX(${progressPct / 100})` }}
        />
      </div>
    </section>
  );
}
