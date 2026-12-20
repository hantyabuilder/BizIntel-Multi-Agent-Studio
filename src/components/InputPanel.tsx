import { Play, Square, Globe, AlertCircle, RotateCcw } from 'lucide-react';
import { REPORT_STYLE_OPTIONS, TOPIC_PRESETS } from '../constants/agents.ts';
import type { ReportStyle } from '../types/pipeline.ts';

interface InputPanelProps {
  topic: string;
  onTopicChange: (value: string) => void;
  rawData: string;
  onRawDataChange: (value: string) => void;
  reportStyle: ReportStyle;
  onReportStyleChange: (value: ReportStyle) => void;
  useWebSearch: boolean;
  onUseWebSearchChange: (value: boolean) => void;
  isRunning: boolean;
  onRun: () => void;
  onStop: () => void;
  errorMessage: string | null;
  onApplyPreset: (topic: string, rawData: string, style: ReportStyle) => void;
  onResetForm: () => void;
}

export function InputPanel({
  topic,
  onTopicChange,
  rawData,
  onRawDataChange,
  reportStyle,
  onReportStyleChange,
  useWebSearch,
  onUseWebSearchChange,
  isRunning,
  onRun,
  onStop,
  errorMessage,
  onApplyPreset,
  onResetForm,
}: InputPanelProps) {
  const canSubmit = topic.trim().length >= 5 && !isRunning;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isRunning) {
      onStop();
      return;
    }
    onRun();
  };

  return (
    <aside className="no-print w-full lg:w-[340px] xl:w-[376px] shrink-0 lg:border-r lg:border-slate-200 dark:lg:border-slate-800 bg-white dark:bg-slate-900">
      <div className="p-5 sm:p-6 lg:sticky lg:top-0">
        <div className="flex items-baseline justify-between gap-2 mb-5">
          <div>
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Konfigurasi Riset
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tentukan topik dan konteks untuk tim 4 agen AI.
            </p>
          </div>
          {(topic || rawData) && !isRunning && (
            <button
              type="button"
              onClick={onResetForm}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
              title="Kosongkan formulir"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="topic-input"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Topik Riset / Tujuan Laporan
            </label>
            <textarea
              id="topic-input"
              rows={3}
              value={topic}
              onChange={(e) => onTopicChange(e.target.value)}
              disabled={isRunning}
              placeholder="Contoh: Analisis kelayakan ekspansi gerai kopi susu specialty ke 5 kota tier-2 di Pulau Jawa pada 2027"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 dark:focus:border-blue-500 dark:focus:ring-blue-500/20 disabled:opacity-60 resize-y"
              maxLength={600}
              required
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span>Minimal 5 karakter</span>
              <span>{topic.length}/600</span>
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <label
                htmlFor="raw-data-input"
                className="text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                Data Mentah / Catatan Internal
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Opsional
              </span>
            </div>
            <textarea
              id="raw-data-input"
              rows={5}
              value={rawData}
              onChange={(e) => onRawDataChange(e.target.value)}
              disabled={isRunning}
              placeholder="Tempelkan angka penjualan, metrik biaya, hasil survei, kutipan kompetitor, atau catatan rapat internal..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2.5 text-xs font-mono leading-relaxed text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 dark:focus:border-blue-500 dark:focus:ring-blue-500/20 disabled:opacity-60 resize-y"
              maxLength={35000}
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
              Gaya Laporan
            </span>
            <div
              role="radiogroup"
              aria-label="Pilih gaya laporan"
              className="space-y-2"
            >
              {REPORT_STYLE_OPTIONS.map((opt) => {
                const active = reportStyle === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={isRunning}
                    onClick={() => onReportStyleChange(opt.value)}
                    className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 ${
                      active
                        ? 'border-blue-700 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div
                      className={`text-sm font-medium ${
                        active
                          ? 'text-blue-800 dark:text-blue-300'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {opt.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
            <label className="flex items-start gap-3 cursor-pointer select-none pt-3">
              <input
                type="checkbox"
                checked={useWebSearch}
                onChange={(e) => onUseWebSearchChange(e.target.checked)}
                disabled={isRunning}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-blue-700 focus:ring-blue-600 accent-blue-700"
              />
              <span className="text-xs leading-relaxed">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                  <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  Grounding Pencarian Web
                </span>
                <span className="block text-slate-500 dark:text-slate-400 mt-0.5">
                  Izinkan Agen 1 merujuk fakta terbaru beserta tautan sumber.
                </span>
              </span>
            </label>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-xs text-rose-800 dark:text-rose-200"
            >
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}

          {!isRunning ? (
            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white font-semibold text-sm py-2.5 px-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 whitespace-nowrap"
            >
              <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
              Jalankan Tim Agen AI
            </button>
          ) : (
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-sm py-2.5 px-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true" />
              Hentikan Proses
            </button>
          )}
        </form>

        {/* Sample Topic Presets */}
        <div className="mt-7 pt-5 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
            Contoh Topik Siap Pakai
          </h2>
          <div className="space-y-1.5">
            {TOPIC_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isRunning}
                onClick={() =>
                  onApplyPreset(preset.topic, preset.rawData, preset.style)
                }
                className="w-full text-left py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 transition-colors underline-offset-4 hover:underline disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
