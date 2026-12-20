import { useMemo, useState } from 'react';
import { Search, Trash2, ArrowUpRight, FolderOpen } from 'lucide-react';
import { REPORT_STYLE_LABELS, formatDuration } from '../constants/agents.ts';
import type { SavedReportRecord } from '../types/pipeline.ts';

interface HistoryViewProps {
  records: SavedReportRecord[];
  onOpenRecord: (record: SavedReportRecord) => void;
  onDeleteRecord: (id: string) => void;
  onBackToStudio: () => void;
}

export function HistoryView({
  records,
  onOpenRecord,
  onDeleteRecord,
  onBackToStudio,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.topic.toLowerCase().includes(q) ||
        REPORT_STYLE_LABELS[r.reportStyle].toLowerCase().includes(q)
    );
  }, [records, query]);

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Arsip Laporan
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Riwayat laporan yang tersimpan secara lokal di peramban ini.
          </p>
        </div>

        {records.length > 0 && (
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari topik atau gaya laporan..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
        )}
      </div>

      {records.length === 0 ? (
        <div className="py-16 text-center">
          <FolderOpen
            className="w-7 h-7 text-slate-400 dark:text-slate-500 mx-auto mb-3"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Belum ada laporan tersimpan
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Setiap laporan yang selesai diproses oleh keempat agen AI akan otomatis
            tersimpan di sini agar dapat dibuka atau diekspor kembali kapan saja.
          </p>
          <button
            type="button"
            onClick={onBackToStudio}
            className="mt-5 inline-flex items-center justify-center rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-medium px-4 py-2 transition-colors"
          >
            Buat laporan pertama
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
          Tidak ditemukan laporan yang cocok dengan pencarian &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {filtered.map((record) => {
            const dateStr = new Date(record.createdAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            const isConfirming = pendingDeleteId === record.id;

            return (
              <div
                key={record.id}
                className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onOpenRecord(record)}
                    className="text-left text-base font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-blue-400 transition-colors leading-snug"
                  >
                    {record.topic}
                  </button>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{REPORT_STYLE_LABELS[record.reportStyle]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{record.wordCount.toLocaleString('id-ID')} kata</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDuration(record.totalDurationMs)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dateStr}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenRecord(record)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
                  >
                    Buka
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  {isConfirming ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRecord(record.id);
                          setPendingDeleteId(null);
                        }}
                        className="rounded-md bg-rose-700 hover:bg-rose-800 text-white px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap"
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(record.id)}
                      aria-label="Hapus laporan"
                      className="inline-flex items-center justify-center rounded-md border border-transparent hover:border-slate-200 dark:hover:border-slate-700 p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
