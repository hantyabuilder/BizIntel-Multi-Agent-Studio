import { useState } from 'react';
import {
  Copy,
  Check,
  Download,
  Printer,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  AlertCircle,
  FileText,
  ArrowRight,
  Code2,
  Eye,
} from 'lucide-react';
import {
  AGENTS,
  REPORT_STYLE_LABELS,
  countWords,
  createSafeFilename,
  formatDuration,
} from '../constants/agents.ts';
import type {
  ActiveWorkspaceTab,
  AgentId,
  AgentState,
  ReportStyle,
} from '../types/pipeline.ts';
import { MarkdownViewer } from './MarkdownViewer.tsx';

interface ReportWorkspaceProps {
  topic: string;
  reportStyle: ReportStyle;
  activeTab: ActiveWorkspaceTab;
  onTabChange: (tab: ActiveWorkspaceTab) => void;
  agents: Record<AgentId, AgentState>;
  finalReport: string;
  qualityAudit: string;
  isRunning: boolean;
  totalDurationMs: number | null;
  reportCreatedAt: string | null;
  onTrySample: () => void;
}

export function ReportWorkspace({
  topic,
  reportStyle,
  activeTab,
  onTabChange,
  agents,
  finalReport,
  qualityAudit,
  isRunning,
  totalDurationMs,
  reportCreatedAt,
  onTrySample,
}: ReportWorkspaceProps) {
  const [copied, setCopied] = useState(false);
  const [auditOpen, setAuditOpen] = useState(true);
  const [rawViewMode, setRawViewMode] = useState<Record<string, 'formatted' | 'raw'>>({});

  const exportText = finalReport || '';
  const hasExportableReport = exportText.trim().length > 0;
  const wordCount = hasExportableReport ? countWords(exportText) : 0;

  const formattedDate = reportCreatedAt
    ? new Date(reportCreatedAt).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

  const handleCopyMarkdown = async () => {
    if (!hasExportableReport) return;
    const bundle = qualityAudit
      ? `${finalReport}\n\n---\n\n## Catatan Audit Kualitas\n\n${qualityAudit}`
      : finalReport;
    try {
      await navigator.clipboard.writeText(bundle);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = bundle;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = (ext: 'md' | 'txt') => {
    if (!hasExportableReport) return;
    const content = qualityAudit
      ? `${finalReport}\n\n---\n\n${ext === 'md' ? '## ' : ''}Catatan Audit Kualitas\n\n${qualityAudit}`
      : finalReport;
    const blob = new Blob([content], {
      type: ext === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = createSafeFilename(topic || 'laporan-bizintel', ext);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    if (!hasExportableReport) return;
    if (activeTab !== 'final') {
      onTabChange('final');
      window.setTimeout(() => window.print(), 120);
      return;
    }
    window.print();
  };

  const workingAgent = AGENTS.find((a) => agents[a.id].status === 'working');
  const anyStarted = AGENTS.some((a) => agents[a.id].status !== 'idle');

  const selectedAgentId: AgentId | null = activeTab.startsWith('agent-')
    ? (Number(activeTab.replace('agent-', '')) as AgentId)
    : null;
  const selectedAgentMeta = selectedAgentId
    ? AGENTS.find((a) => a.id === selectedAgentId) ?? null
    : null;
  const selectedAgentState = selectedAgentId ? agents[selectedAgentId] : null;

  const activeViewMode =
    selectedAgentId && rawViewMode[String(selectedAgentId)]
      ? rawViewMode[String(selectedAgentId)]
      : 'formatted';

  return (
    <div className="mt-6">
      {/* Workspace Tab Bar & Export Controls */}
      <div className="no-print flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-0">
        <div
          role="tablist"
          aria-label="Tampilan hasil kerja agen"
          className="flex items-center gap-5 overflow-x-auto pb-0 -mb-px"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'final'}
            onClick={() => onTabChange('final')}
            className={`relative pb-3 text-sm font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeTab === 'final'
                ? 'border-blue-700 dark:border-blue-500 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Laporan Akhir
          </button>

          {AGENTS.map((meta) => {
            const tabKey = `agent-${meta.id}` as ActiveWorkspaceTab;
            const isSelected = activeTab === tabKey;
            const state = agents[meta.id];
            return (
              <button
                key={meta.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onTabChange(tabKey)}
                className={`inline-flex items-center gap-1.5 pb-3 text-sm font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  isSelected
                    ? 'border-blue-700 dark:border-blue-500 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <span>Agen {meta.id}</span>
                {state.status === 'working' && (
                  <Loader2
                    className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 animate-spin"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Export Actions */}
        <div className="flex flex-wrap items-center gap-2 pb-3 xl:pb-2.5">
          <button
            type="button"
            disabled={!hasExportableReport}
            onClick={handleCopyMarkdown}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Salin Markdown
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!hasExportableReport}
            onClick={() => handleDownload('md')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh .md
          </button>

          <button
            type="button"
            disabled={!hasExportableReport}
            onClick={() => handleDownload('txt')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh .txt
          </button>

          <button
            type="button"
            disabled={!hasExportableReport}
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Cetak / PDF
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'final' ? (
          hasExportableReport ? (
            <article className="print-sheet rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 lg:p-12">
              {/* Executive Report Document Metadata */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pb-6 mb-7 border-b border-slate-100 dark:border-slate-800">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  BizIntel Multi-Agent Studio
                </span>
                <span aria-hidden="true">·</span>
                <span>{REPORT_STYLE_LABELS[reportStyle]}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{wordCount.toLocaleString('id-ID')} kata</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formattedDate}</span>
                {totalDurationMs !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Selesai dalam {formatDuration(totalDurationMs)}
                    </span>
                  </>
                )}
              </div>

              <MarkdownViewer content={finalReport} />

              {/* Quality Audit Section from Agent 4 */}
              {qualityAudit && (
                <section className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setAuditOpen((prev) => !prev)}
                    aria-expanded={auditOpen}
                    className="w-full flex items-center justify-between gap-4 text-left group"
                  >
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Catatan Audit Kualitas
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Evaluasi logika, bahasa, dan asumsi yang perlu diverifikasi oleh Agen 4.
                      </p>
                    </div>
                    <span className="no-print inline-flex items-center gap-1 text-xs font-medium text-slate-500 group-hover:text-slate-900 dark:text-slate-400 dark:group-hover:text-slate-100 whitespace-nowrap shrink-0">
                      {auditOpen ? (
                        <>
                          Tutup
                          <ChevronUp className="w-4 h-4" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Buka
                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        </>
                      )}
                    </span>
                  </button>

                  {auditOpen && (
                    <div className="mt-5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
                      <MarkdownViewer content={qualityAudit} compact />
                    </div>
                  )}
                </section>
              )}

              {/* Sources from Agent 1 if Google Search Grounding was used */}
              {agents[1].sources.length > 0 && (
                <section className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                    Referensi Web yang Dirujuk
                  </h3>
                  <ul className="space-y-1.5 text-xs">
                    {agents[1].sources.map((src) => (
                      <li key={src.url} className="flex items-start gap-2">
                        <ExternalLink
                          className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-700 dark:text-blue-400 hover:underline break-all"
                        >
                          {src.title || src.url}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </article>
          ) : isRunning && workingAgent ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-12">
              <div className="max-w-lg">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-400 mb-3">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Menjalankan Tahap {workingAgent.code} dari 04
                </div>
                <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                  {workingAgent.roleTitle} sedang menyusun hasil kerja
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {workingAgent.summary} Laporan akhir yang sudah dipoles akan otomatis
                  ditampilkan di sini setelah Agen 4 menyelesaikan audit kualitas.
                </p>
                <button
                  type="button"
                  onClick={() => onTabChange(`agent-${workingAgent.id}` as ActiveWorkspaceTab)}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline"
                >
                  Pantau keluaran langsung Agen {workingAgent.id}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : anyStarted && !isRunning ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-12">
              <div className="max-w-lg">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                  <AlertCircle className="w-4 h-4" aria-hidden="true" />
                  Laporan akhir belum terbentuk
                </div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Proses terhenti sebelum tahap penyusunan akhir
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Anda dapat meninjau hasil parsial pada tab masing-masing agen atau
                  menjalankan kembali alur kerja dari panel kiri.
                </p>
              </div>
            </div>
          ) : (
            /* Editorial Empty State */
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 lg:p-12">
              <div className="max-w-2xl">
                <FileText
                  className="w-6 h-6 text-blue-700 dark:text-blue-400 mb-4"
                  aria-hidden="true"
                />
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                  Susun laporan bisnis eksekutif melalui empat tahap spesialis
                </h2>
                <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                  Masukkan topik riset dan catatan internal opsional pada panel kiri.
                  Keempat agen akan bekerja secara berurutan mulai dari pengumpulan fakta,
                  analisis strategis, penulisan naskah formal, hingga audit kualitas.
                </p>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={onTrySample}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-4 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 transition-colors whitespace-nowrap"
                  >
                    Muat contoh studi kasus
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-10 pt-8 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
                {AGENTS.map((meta) => (
                  <div key={meta.id}>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {meta.code} · {meta.englishSubtitle}
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {meta.shortTitle}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {meta.summary}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )
        ) : selectedAgentMeta && selectedAgentState ? (
          /* Individual Agent Raw Inspection View */
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 mb-6 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                  <span className="font-mono tabular-nums">
                    Tahap {selectedAgentMeta.code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedAgentMeta.englishSubtitle}</span>
                  {selectedAgentState.durationMs !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDuration(selectedAgentState.durationMs)}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {selectedAgentMeta.roleTitle}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {selectedAgentMeta.summary}
                </p>
              </div>

              {selectedAgentState.output && (
                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950/60 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setRawViewMode((prev) => ({
                        ...prev,
                        [String(selectedAgentMeta.id)]: 'formatted',
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      activeViewMode === 'formatted'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Terformat
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRawViewMode((prev) => ({
                        ...prev,
                        [String(selectedAgentMeta.id)]: 'raw',
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      activeViewMode === 'raw'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Markdown
                  </button>
                </div>
              )}
            </div>

            {selectedAgentState.status === 'error' && selectedAgentState.errorMessage && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{selectedAgentState.errorMessage}</span>
              </div>
            )}

            {selectedAgentState.output ? (
              activeViewMode === 'raw' ? (
                <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-5 overflow-x-auto">
                  {selectedAgentState.output}
                </pre>
              ) : (
                <MarkdownViewer content={selectedAgentState.output} compact />
              )
            ) : selectedAgentState.status === 'working' ? (
              <div className="flex items-center gap-2.5 py-10 text-sm text-slate-600 dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-blue-700 dark:text-blue-400" aria-hidden="true" />
                <span>Agen sedang menganalisis dan menyusun respons pertama...</span>
              </div>
            ) : (
              <div className="py-10 text-sm text-slate-500 dark:text-slate-400">
                Belum ada keluaran untuk {selectedAgentMeta.roleTitle}. Jalankan tim agen AI
                untuk memulai tahap ini.
              </div>
            )}

            {selectedAgentState.status === 'working' && selectedAgentState.output && (
              <div className="mt-5 inline-flex items-center gap-2 text-xs text-blue-700 dark:text-blue-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Menulis keluaran secara langsung...
              </div>
            )}

            {selectedAgentState.sources.length > 0 && (
              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-3">
                  Sumber Pencarian Web ({selectedAgentState.sources.length})
                </h3>
                <ul className="space-y-1.5 text-xs">
                  {selectedAgentState.sources.map((src) => (
                    <li key={src.url} className="flex items-start gap-2">
                      <ExternalLink
                        className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-700 dark:text-blue-400 hover:underline break-all"
                      >
                        {src.title || src.url}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}
