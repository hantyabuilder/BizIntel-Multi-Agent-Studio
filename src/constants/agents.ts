import type { AgentId, AgentMeta, AgentState, ReportStyle } from '../types/pipeline.ts';

export const AGENTS: AgentMeta[] = [
  {
    id: 1,
    code: '01',
    shortTitle: 'Pengumpul Data',
    roleTitle: 'Agen 1 · Pengumpul Data',
    englishSubtitle: 'Research & Data Collector',
    summary:
      'Mengumpulkan fakta kunci, konteks pasar, tren industri, dan data internal yang relevan.',
  },
  {
    id: 2,
    code: '02',
    shortTitle: 'Analis Bisnis',
    roleTitle: 'Agen 2 · Analis Bisnis',
    englishSubtitle: 'Business Analyst',
    summary:
      'Menganalisis pola, peluang, risiko, matriks SWOT, serta merumuskan wawasan strategis.',
  },
  {
    id: 3,
    code: '03',
    shortTitle: 'Penulis Laporan',
    roleTitle: 'Agen 3 · Penulis Laporan',
    englishSubtitle: 'Executive Report Writer',
    summary:
      'Menyusun draf laporan bisnis formal bergaya eksekutif dalam format Markdown terstruktur.',
  },
  {
    id: 4,
    code: '04',
    shortTitle: 'Pemeriksa Kualitas',
    roleTitle: 'Agen 4 · Pemeriksa Kualitas',
    englishSubtitle: 'Quality & Fact Reviewer',
    summary:
      'Mengaudit konsistensi logika, memperhalus bahasa, dan menandai asumsi yang perlu diverifikasi.',
  },
];

export interface ReportStyleOption {
  value: ReportStyle;
  label: string;
  description: string;
}

export const REPORT_STYLE_OPTIONS: ReportStyleOption[] = [
  {
    value: 'ringkas_eksekutif',
    label: 'Ringkas Eksekutif',
    description: 'Padat untuk Direksi (700–1.000 kata)',
  },
  {
    value: 'analisis_mendalam',
    label: 'Analisis Mendalam',
    description: 'Kajian lengkap & SWOT (1.400–2.000 kata)',
  },
  {
    value: 'proposal_investasi',
    label: 'Proposal Investasi',
    description: 'Tesis kelayakan, risiko & KPI',
  },
];

export const REPORT_STYLE_LABELS: Record<ReportStyle, string> = {
  ringkas_eksekutif: 'Ringkas Eksekutif',
  analisis_mendalam: 'Analisis Mendalam',
  proposal_investasi: 'Proposal Investasi',
};

export interface TopicPreset {
  id: string;
  label: string;
  topic: string;
  rawData: string;
  style: ReportStyle;
}

export const TOPIC_PRESETS: TopicPreset[] = [
  {
    id: 'coffee-chain',
    label: 'Ekspansi kopi susu lokal ke kota tier-2',
    topic:
      'Analisis kelayakan ekspansi jaringan gerai kopi susu specialty lokal dari Jabodetabek ke 5 kota tier-2 di Pulau Jawa pada 2027',
    rawData: `Data internal kuartal terakhir:
- 18 gerai aktif di Jabodetabek, rata-rata penjualan harian 240 cup/gerai
- Average Order Value (AOV): Rp27.500
- Gross margin minuman: 64%, biaya sewa & SDM: 31% dari omzet
- Estimasi capex pembukaan 1 gerai format grab-and-go (25 m2): Rp320 juta
- Target payback period maksimal: 16 bulan`,
    style: 'proposal_investasi',
  },
  {
    id: 'saas-umkm',
    label: 'Strategi produk SaaS B2B untuk UMKM',
    topic:
      'Strategi penetrasi pasar dan model harga aplikasi SaaS akuntansi serta kasir terintegrasi untuk UMKM kuliner di Indonesia',
    rawData: `Catatan wawancara awal (n = 32 pemilik usaha kuliner):
- 68% masih mencatat pembukuan harian dengan spreadsheet atau buku tulis
- Keluhan utama: waktu tutup buku lama, stok bahan baku sering selisih, dan biaya langganan kompetitor terasa mahal untuk 1 cabang
- Kesediaan membayar (willingness to pay) rata-rata: Rp120.000–Rp250.000/bulan/outlet`,
    style: 'analisis_mendalam',
  },
  {
    id: 'ev-logistics',
    label: 'Adopsi armada motor listrik logistik',
    topic:
      'Ringkasan eksekutif kelayakan transisi 30% armada kurir last-mile menuju motor listrik berbasis sewa baterai di wilayah metropolitan',
    rawData: `Profil armada saat ini:
- 450 unit motor BBM, rata-rata jarak tempuh 110 km/hari/kurir
- Biaya BBM rata-rata Rp38.000/hari/unit, biaya servis rutin Rp320.000/bulan/unit
- Penawaran vendor motor listrik: skema sewa baterai Rp45.000/hari sudah termasuk perawatan ringan`,
    style: 'ringkas_eksekutif',
  },
];

export function createInitialAgentsState(): Record<AgentId, AgentState> {
  return {
    1: {
      id: 1,
      status: 'idle',
      output: '',
      startedAt: null,
      durationMs: null,
      errorMessage: null,
      sources: [],
    },
    2: {
      id: 2,
      status: 'idle',
      output: '',
      startedAt: null,
      durationMs: null,
      errorMessage: null,
      sources: [],
    },
    3: {
      id: 3,
      status: 'idle',
      output: '',
      startedAt: null,
      durationMs: null,
      errorMessage: null,
      sources: [],
    },
    4: {
      id: 4,
      status: 'idle',
      output: '',
      startedAt: null,
      durationMs: null,
      errorMessage: null,
      sources: [],
    },
  };
}

export function splitQualityOutput(raw: string): {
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
    return {
      finalReport: reportPart.trim(),
      qualityAudit: raw.slice(auditIdx + auditMarker.length).trim(),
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

export function countWords(markdown: string): number {
  const stripped = markdown
    .replace(/[#*_`>|~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return 0;
  return stripped.split(' ').length;
}

export function formatDuration(ms: number | null): string {
  if (ms === null || Number.isNaN(ms)) return '—';
  const seconds = ms / 1000;
  if (seconds < 60) {
    return `${seconds.toFixed(1)} dtk`;
  }
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return `${mins} m ${rem} dtk`;
}

export function createSafeFilename(topic: string, ext: 'md' | 'txt'): string {
  const slug = topic
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 48);
  const date = new Date().toISOString().slice(0, 10);
  return `bizintel-${slug || 'laporan'}-${date}.${ext}`;
}
