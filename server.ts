import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const REPORT_STYLE_GUIDES = {
  ringkas_eksekutif: {
    label: 'Ringkas Eksekutif',
    instruction:
      'Gunakan gaya Ringkas Eksekutif (C-Level Brief): padat, langsung ke inti keputusan, bebas jargon berlebihan, target panjang sekitar 700–1.000 kata. Wajib memuat: Ringkasan Eksekutif, Latar Belakang & Konteks Pasar, Analisis Utama (temuan kunci & tabel ringkas), Rekomendasi Strategis Terprioritas, dan Langkah Selanjutnya (30–60–90 hari).',
  },
  analisis_mendalam: {
    label: 'Analisis Mendalam',
    instruction:
      'Gunakan gaya Analisis Mendalam (Comprehensive Market Study): komprehensif, berbasis kerangka kerja strategis (SWOT, dinamika kompetitif, risiko & mitigasi), target panjang sekitar 1.400–2.000 kata. Wajib memuat: Ringkasan Eksekutif, Latar Belakang & Metodologi, Temuan Pasar & Tren Industri, Analisis Utama (SWOT, Peluang, Risiko, Implikasi Strategis), serta Rekomendasi & Peta Jalan Implementasi.',
  },
  proposal_investasi: {
    label: 'Proposal Investasi',
    instruction:
      'Gunakan gaya Proposal Investasi (Investment Memo): berorientasi kelayakan bisnis, tesis investasi, alokasi sumber daya, risiko penurunan (downside), dan metrik keberhasilan (KPI), target panjang sekitar 1.100–1.600 kata. Wajib memuat: Ringkasan Eksekutif & Tesis Investasi, Latar Belakang & Ukuran Peluang Pasar, Analisis Utama (Keunggulan Kompetitif, Risiko & Mitigasi), Struktur Rekomendasi & Tahapan Eksekusi, serta Kriteria Keputusan & Indikator Kinerja.',
  },
} as const;

type ReportStyleKey = keyof typeof REPORT_STYLE_GUIDES;

interface SourceCitation {
  url: string;
  title?: string;
}

function isValidReportStyle(value: unknown): value is ReportStyleKey {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(REPORT_STYLE_GUIDES, value)
  );
}

function extractIndonesianError(err: unknown): string {
  const message =
    err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const lower = message.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('api key')
  ) {
    return 'Konfigurasi kunci API Gemini belum valid atau tidak memiliki izin. Periksa panel Settings > Secrets.';
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return 'Kuota API Gemini sedang penuh (rate limit tercapai). Tunggu beberapa saat lalu coba jalankan kembali.';
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return 'Model AI yang diminta tidak ditemukan. Hubungi pengelola aplikasi.';
  }
  if (lower.includes('missing') && lower.includes('gemini')) {
    return 'Kunci API Gemini belum tersedia di lingkungan server. Periksa panel Settings > Secrets.';
  }
  return message
    ? `Terjadi kendala saat memproses permintaan ke Gemini API: ${message}`
    : 'Terjadi kendala jaringan atau layanan AI saat memproses tahap ini. Silakan coba lagi.';
}

function collectCitationsFromSteps(steps: unknown, target: Map<string, SourceCitation>): void {
  if (!Array.isArray(steps)) return;
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const stepObj = step as { type?: unknown; content?: unknown };
    if (stepObj.type !== 'model_output' || !Array.isArray(stepObj.content)) continue;
    for (const block of stepObj.content) {
      if (!block || typeof block !== 'object') continue;
      const blockObj = block as { type?: unknown; annotations?: unknown };
      if (blockObj.type !== 'text' || !Array.isArray(blockObj.annotations)) continue;
      for (const ann of blockObj.annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const annObj = ann as { type?: unknown; url?: unknown; title?: unknown };
        if (annObj.type === 'url_citation' && typeof annObj.url === 'string' && annObj.url.startsWith('http')) {
          if (!target.has(annObj.url)) {
            target.set(annObj.url, {
              url: annObj.url,
              title: typeof annObj.title === 'string' ? annObj.title : undefined,
            });
          }
        }
      }
    }
  }
}

function parseQualityReviewOutput(raw: string): {
  finalReport: string;
  qualityAudit: string;
} {
  const reportMarker = '===LAPORAN_AKHIR===';
  const auditMarker = '===CATATAN_AUDIT===';

  const auditIdx = raw.indexOf(auditMarker);
  if (auditIdx !== -1) {
    let reportPart = raw.slice(0, auditIdx);
    const reportIdx = reportPart.indexOf(reportMarker);
    if (reportIdx !== -1) {
      reportPart = reportPart.slice(reportIdx + reportMarker.length);
    }
    const auditPart = raw.slice(auditIdx + auditMarker.length);
    return {
      finalReport: reportPart.trim(),
      qualityAudit: auditPart.trim(),
    };
  }

  const reportIdx = raw.indexOf(reportMarker);
  if (reportIdx !== -1) {
    return {
      finalReport: raw.slice(reportIdx + reportMarker.length).trim(),
      qualityAudit: '',
    };
  }

  return {
    finalReport: raw.trim(),
    qualityAudit: '',
  };
}

function isRetryableError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return (
    status === 429 ||
    status === 500 ||
    status === 503 ||
    message.includes('503') ||
    message.includes('UNAVAILABLE') ||
    message.includes('overloaded')
  );
}

interface StreamAgentOptions {
  systemInstruction: string;
  input: string;
  thinkingLevel: 'low' | 'medium' | 'high';
  useWebSearch?: boolean;
  onDelta: (chunk: string) => void;
  onCitations?: (sources: SourceCitation[]) => void;
  isAborted: () => boolean;
}

async function runStreamingAgent(options: StreamAgentOptions): Promise<string> {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    if (options.isAborted()) return '';
    let collected = '';
    const citationMap = new Map<string, SourceCitation>();

    try {
      const requestBody: Record<string, unknown> = {
        model: MODEL_NAME,
        input: options.input,
        system_instruction: options.systemInstruction,
        generation_config: {
          thinking_level: options.thinkingLevel,
        },
        stream: true,
        store: false,
      };

      if (options.useWebSearch) {
        requestBody.tools = [{ type: 'google_search' }];
      }

      const stream = (await ai.interactions.create(
        requestBody as unknown as Parameters<typeof ai.interactions.create>[0]
      )) as unknown as AsyncIterable<Record<string, unknown>>;

      for await (const event of stream) {
        if (options.isAborted()) break;
        const eventType = event.event_type;

        if (eventType === 'step.delta') {
          const delta = event.delta as {
            type?: string;
            text?: string;
            annotations?: unknown;
          } | undefined;
          if (delta?.type === 'text' && typeof delta.text === 'string' && delta.text.length > 0) {
            collected += delta.text;
            options.onDelta(delta.text);
          }
          if (Array.isArray(delta?.annotations)) {
            for (const ann of delta.annotations) {
              if (!ann || typeof ann !== 'object') continue;
              const annObj = ann as { type?: unknown; url?: unknown; title?: unknown };
              if (
                annObj.type === 'url_citation' &&
                typeof annObj.url === 'string' &&
                annObj.url.startsWith('http') &&
                !citationMap.has(annObj.url)
              ) {
                citationMap.set(annObj.url, {
                  url: annObj.url,
                  title: typeof annObj.title === 'string' ? annObj.title : undefined,
                });
              }
            }
          }
        } else if (eventType === 'step.stop' && options.useWebSearch) {
          const step = event.step as unknown;
          if (step) {
            collectCitationsFromSteps([step], citationMap);
          }
        } else if (eventType === 'interaction.completed' && options.useWebSearch) {
          const interaction = event.interaction as { steps?: unknown } | undefined;
          if (interaction?.steps) {
            collectCitationsFromSteps(interaction.steps, citationMap);
          }
        }
      }

      if (options.onCitations && citationMap.size > 0) {
        options.onCitations(Array.from(citationMap.values()));
      }

      if (!options.isAborted() && collected.trim().length === 0) {
        throw new Error('Agen AI tidak menghasilkan keluaran teks.');
      }

      return collected;
    } catch (err) {
      lastError = err;
      if (attempt === 0 && collected.length === 0 && isRetryableError(err) && !options.isAborted()) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        continue;
      }
      throw err;
    }
  }

  throw lastError ?? new Error('Gagal menjalankan agen AI.');
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/pipeline/run', async (req, res) => {
  const { topic, rawData, reportStyle, useWebSearch } = req.body ?? {};

  const cleanTopic = typeof topic === 'string' ? topic.trim() : '';
  const cleanRawData = typeof rawData === 'string' ? rawData.trim() : '';
  const enableSearch = Boolean(useWebSearch);

  if (!cleanTopic || cleanTopic.length < 5) {
    res.status(400).json({
      error: 'Topik riset wajib diisi (minimal 5 karakter).',
    });
    return;
  }
  if (cleanTopic.length > 600) {
    res.status(400).json({
      error: 'Topik riset terlalu panjang (maksimal 600 karakter).',
    });
    return;
  }
  if (cleanRawData.length > 35000) {
    res.status(400).json({
      error: 'Data mentah melebihi batas 35.000 karakter.',
    });
    return;
  }
  if (!isValidReportStyle(reportStyle)) {
    res.status(400).json({
      error: 'Pilihan gaya laporan tidak valid.',
    });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: 'Kunci API Gemini belum tersedia di lingkungan server. Periksa panel Settings > Secrets.',
    });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  res.on('close', () => {
    clientClosed = true;
  });

  const sendEvent = (payload: Record<string, unknown>) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const styleConfig = REPORT_STYLE_GUIDES[reportStyle];
  const pipelineStart = Date.now();
  let currentAgentId = 1;

  const rawDataSection = cleanRawData
    ? `\n\nData Mentah / Catatan Internal Pengguna:\n"""\n${cleanRawData}\n"""`
    : '\n\n(Tidak ada data mentah internal yang dilampirkan pengguna; gunakan fakta konteks pasar yang terpercaya dan tandai asumsi estimasi secara eksplisit.)';

  try {
    // ---------------------------------------------------------
    // AGEN 1: Research & Data Collector (Pengumpul Data)
    // ---------------------------------------------------------
    currentAgentId = 1;
    const a1Start = Date.now();
    sendEvent({ type: 'agent_start', agentId: 1, timestamp: a1Start });

    const agent1Output = await runStreamingAgent({
      systemInstruction: `Anda adalah Agen 1: Research & Data Collector (Pengumpul Data) dalam tim riset bisnis profesional BizIntel.
Tugas utama Anda:
- Mengumpulkan fakta kunci, konteks pasar, tren industri, perilaku pelanggan, lanskap kompetitor, regulasi/faktor makro, serta poin data kuantitatif/kualitatif yang relevan.
- Bila pengguna menyediakan Data Mentah / Catatan Internal, ekstrak dan prioritaskan seluruh angka, fakta, serta indikator penting dari data tersebut.
- Pisahkan dengan tegas antara fakta yang terverifikasi (atau bersumber dari data internal/pencarian web) dan estimasi/konteks umum yang masih memerlukan verifikasi.
- Jangan mengarang angka spesifik palsu. Jika angka pasti tidak tersedia, nyatakan keterbatasan data secara jujur.
Format keluaran: Bahasa Indonesia formal, terstruktur rapi dalam Markdown dengan poin-poin padat fakta:
1. Ringkasan Cakupan Riset
2. Fakta Kunci & Konteks Pasar
3. Tren Industri & Pendorong Utama
4. Lanskap Kompetitif & Benchmark
5. Ekstraksi Data Internal (jika tersedia) atau Celah Data yang Perlu Diverifikasi`,
      input: `Topik Riset / Tujuan Laporan:\n${cleanTopic}\n\nTarget Gaya Laporan Akhir: ${styleConfig.label}${rawDataSection}`,
      thinkingLevel: 'medium',
      useWebSearch: enableSearch,
      isAborted: () => clientClosed,
      onDelta: (text) => sendEvent({ type: 'agent_delta', agentId: 1, text }),
      onCitations: (sources) => sendEvent({ type: 'agent_sources', agentId: 1, sources }),
    });

    if (clientClosed) return;
    sendEvent({
      type: 'agent_complete',
      agentId: 1,
      durationMs: Date.now() - a1Start,
      output: agent1Output,
    });

    // ---------------------------------------------------------
    // AGEN 2: Business Analyst (Analis Bisnis)
    // ---------------------------------------------------------
    currentAgentId = 2;
    const a2Start = Date.now();
    sendEvent({ type: 'agent_start', agentId: 2, timestamp: a2Start });

    const agent2Output = await runStreamingAgent({
      systemInstruction: `Anda adalah Agen 2: Business Analyst (Analis Bisnis Senior) dalam tim BizIntel.
Tugas utama Anda:
- Menganalisis secara kritis seluruh temuan dari Agen 1 (Pengumpul Data) dan konteks pengguna.
- Mengidentifikasi pola utama, akar masalah/dinamika pasar, peluang strategis, risiko utama beserta tingkat dampaknya, dan wawasan strategis (insight) yang dapat ditindaklanjuti.
- Menyusun analisis SWOT terstruktur (Kekuatan, Kelemahan, Peluang, Ancaman) yang spesifik terhadap topik—bukan pernyataan generik.
- Merumuskan rekomendasi tindakan yang realistis, terprioritas (dampak vs usaha), dan terukur.
Format keluaran: Bahasa Indonesia profesional dalam Markdown:
1. Sintesis Pola & Insight Strategis Utama
2. Analisis SWOT (gunakan tabel atau daftar terstruktur)
3. Pemetaan Peluang Pertumbuhan & Keunggulan Kompetitif
4. Matriks Risiko Utama & Strategi Mitigasi (gunakan tabel Markdown)
5. Rekomendasi Tindakan Terprioritas (Jangka Pendek, Menengah, Panjang)`,
      input: `Topik Riset / Tujuan Laporan:\n${cleanTopic}\n\nGaya Laporan Akhir: ${styleConfig.label}${rawDataSection}\n\nHasil Temuan Agen 1 (Research & Data Collector):\n${agent1Output}`,
      thinkingLevel: 'medium',
      isAborted: () => clientClosed,
      onDelta: (text) => sendEvent({ type: 'agent_delta', agentId: 2, text }),
    });

    if (clientClosed) return;
    sendEvent({
      type: 'agent_complete',
      agentId: 2,
      durationMs: Date.now() - a2Start,
      output: agent2Output,
    });

    // ---------------------------------------------------------
    // AGEN 3: Executive Report Writer (Penulis Laporan)
    // ---------------------------------------------------------
    currentAgentId = 3;
    const a3Start = Date.now();
    sendEvent({ type: 'agent_start', agentId: 3, timestamp: a3Start });

    const agent3Output = await runStreamingAgent({
      systemInstruction: `Anda adalah Agen 3: Executive Report Writer (Penulis Laporan Eksekutif) dalam tim BizIntel.
Tugas utama Anda:
- Mengintegrasikan temuan fakta dari Agen 1 dan analisis strategis dari Agen 2 menjadi satu draf laporan bisnis formal bergaya konsultan manajemen tingkat atas dalam Bahasa Indonesia yang jernih, elegan, dan persuasif.
- ${styleConfig.instruction}
- Gunakan struktur Markdown yang bersih: judul utama (#), subjudul (## dan ###), paragraf yang ringkas (maksimal 3-4 kalimat per paragraf), bullet point bernilai tinggi, dan tabel Markdown untuk perbandingan atau rencana aksi.
- Jangan menampilkan catatan meta seperti "Menurut Agen 1" atau "Berdasarkan analisis Agen 2". Tulis seolah-olah ini dokumen resmi siap diserahkan ke Direksi/Investor.
- Jangan menambahkan angka fiktif baru yang tidak ada di temuan Agen 1 atau data internal pengguna.`,
      input: `Topik Riset / Tujuan Laporan:\n${cleanTopic}\n\nGaya Laporan yang Dipilih: ${styleConfig.label}${rawDataSection}\n\n=== TEMUAN AGEN 1 (DATA & RISET) ===\n${agent1Output}\n\n=== ANALISIS AGEN 2 (STRATEGI & SWOT) ===\n${agent2Output}`,
      thinkingLevel: 'medium',
      isAborted: () => clientClosed,
      onDelta: (text) => sendEvent({ type: 'agent_delta', agentId: 3, text }),
    });

    if (clientClosed) return;
    sendEvent({
      type: 'agent_complete',
      agentId: 3,
      durationMs: Date.now() - a3Start,
      output: agent3Output,
    });

    // ---------------------------------------------------------
    // AGEN 4: Quality & Fact Reviewer (Pemeriksa Kualitas)
    // ---------------------------------------------------------
    currentAgentId = 4;
    const a4Start = Date.now();
    sendEvent({ type: 'agent_start', agentId: 4, timestamp: a4Start });

    const agent4Output = await runStreamingAgent({
      systemInstruction: `Anda adalah Agen 4: Quality & Fact Reviewer (Pemeriksa Kualitas & Fakta) dalam tim BizIntel.
Tugas utama Anda:
1. Mengaudit draf laporan dari Agen 3 terhadap fakta di Agen 1 serta data internal pengguna untuk memeriksa:
   - Konsistensi logika antara data, analisis, dan rekomendasi.
   - Kejelasan bahasa Indonesia baku eksekutif (memperbaiki kalimat bertele-tele, repetisi, atau ejaan kurang rapi).
   - Ketepatan struktur sesuai gaya laporan "${styleConfig.label}".
   - Klaim kuantitatif atau asumsi yang belum terverifikasi sumber primer.
2. Memoles draf laporan menjadi versi FINAL yang lebih tajam, kohesif, dan siap dipresentasikan ke pemangku kepentingan.
3. Menyusun Catatan Audit Kualitas singkat yang objektif dan praktis, terutama menandai asumsi/angka yang perlu diverifikasi sebelum presentasi.

ATURAN FORMAT WAJIB (gunakan penanda persis berikut tanpa teks pengantar di luar penanda):
===LAPORAN_AKHIR===
[Tulis laporan bisnis final yang telah dipoles secara utuh dalam format Markdown bersih, tanpa menyebut proses antar-agen]
===CATATAN_AUDIT===
[Tulis catatan singkat hasil audit kualitas dalam format Markdown:
- **Evaluasi Konsistensi & Struktur**: ...
- **Penyempurnaan Utama yang Dilakukan**: ...
- **Asumsi & Fakta yang Perlu Diverifikasi**: daftar poin spesifik sebelum dipresentasikan
- **Rekomendasi Persiapan Presentasi**: 1-2 poin praktis]`,
      input: `Topik Riset / Tujuan Laporan:\n${cleanTopic}\n\nGaya Laporan: ${styleConfig.label}${rawDataSection}\n\n=== RINGKASAN TEMUAN AGEN 1 ===\n${agent1Output}\n\n=== DRAF LAPORAN AGEN 3 (UNTUK DIAUDIT & DIPOLES) ===\n${agent3Output}`,
      thinkingLevel: 'medium',
      isAborted: () => clientClosed,
      onDelta: (text) => sendEvent({ type: 'agent_delta', agentId: 4, text }),
    });

    if (clientClosed) return;
    sendEvent({
      type: 'agent_complete',
      agentId: 4,
      durationMs: Date.now() - a4Start,
      output: agent4Output,
    });

    const { finalReport, qualityAudit } = parseQualityReviewOutput(agent4Output);

    sendEvent({
      type: 'pipeline_complete',
      finalReport,
      qualityAudit,
      totalDurationMs: Date.now() - pipelineStart,
    });
    res.end();
  } catch (err) {
    if (clientClosed) return;
    const message = extractIndonesianError(err);
    sendEvent({ type: 'agent_error', agentId: currentAgentId, message });
    sendEvent({ type: 'pipeline_error', message });
    res.end();
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BizIntel server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
