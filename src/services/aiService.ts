import { app } from '../lib/firebase';
import {
  ACTIVITY_TYPES,
  ASSET_CATEGORIES,
  DEPARTMENT_GROUPS,
  MBA_UGM_LOCATIONS,
  OTHER_REQUESTER_UNITS,
  TASK_STATUSES,
  TECHNICAL_CATEGORIES,
} from '../constants/itReference';
import type { AssetCategory, ITAsset } from '../types/asset';
import type {
  ActivityType,
  ITTask,
  TaskPriority,
  TaskStatus,
  TechnicalCategory,
} from '../types/task';

const AI_MODEL_NAME = 'gemini-3.8-flash';

export interface QuickLogAIResult {
  title: string;
  description: string;
  activityType: ActivityType;
  category: TechnicalCategory;
  priority: TaskPriority;
  status: TaskStatus;
  location: string;
  requesterName: string;
  requesterUnit: string;
  durationMinutes: number;
  resolutionNotes: string;
  rootCause: string;
  matchedAssetCode: string;
}

export interface MonthlyAISummary {
  executiveSummary: string;
  keyHighlights: string[];
  recommendations: string[];
}

export interface AssetScanAIResult {
  assetCode: string;
  serialNumber: string;
  deviceName: string;
  brandModel: string;
  category: AssetCategory;
  specsNotes: string;
}

function formatAIError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err);
  if (
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API has not been used') ||
    raw.includes('forbidden') ||
    raw.includes('403')
  ) {
    return new Error(
      'Layanan Firebase AI Logic belum diaktifkan di project it-ticket-7bf8a. Buka Firebase Console > Build > AI Logic > Get Started (Gemini Developer API).'
    );
  }
  return new Error(`Gagal memanggil AI: ${raw}`);
}

export async function parseQuickLogWithAI(
  rawNote: string,
  assets: ITAsset[]
): Promise<QuickLogAIResult> {
  try {
    const { getAI, getGenerativeModel, GoogleAIBackend, Schema } = await import(
      'firebase/ai'
    );
    const ai = getAI(app, { backend: new GoogleAIBackend() });

    const departmentChoices = [
      ...DEPARTMENT_GROUPS.map((g) => g.name),
      ...DEPARTMENT_GROUPS.flatMap((g) => g.subUnits),
      ...OTHER_REQUESTER_UNITS,
    ];

    const model = getGenerativeModel(ai, {
      model: AI_MODEL_NAME,
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: Schema.object({
          properties: {
            title: Schema.string({
              description: 'Judul singkat pekerjaan IT Support dalam Bahasa Indonesia',
            }),
            description: Schema.string({
              description: 'Deskripsi masalah atau permintaan layanan secara profesional',
            }),
            activityType: Schema.enumString({
              enum: ACTIVITY_TYPES.map((a) => a.value),
            }),
            category: Schema.enumString({
              enum: TECHNICAL_CATEGORIES,
            }),
            priority: Schema.enumString({
              enum: ['Critical', 'High', 'Medium', 'Low'],
            }),
            status: Schema.enumString({
              enum: TASK_STATUSES,
            }),
            location: Schema.string({
              description: `Lokasi atau ruangan di kampus MBA UGM Jakarta (contoh: ${MBA_UGM_LOCATIONS.slice(0, 5).join(', ')})`,
            }),
            requesterName: Schema.string({
              description: 'Nama pelapor atau pemohon jika disebutkan, atau string kosong',
            }),
            requesterUnit: Schema.enumString({
              enum: departmentChoices,
            }),
            durationMinutes: Schema.integer({
              minimum: 5,
              maximum: 480,
              description: 'Estimasi durasi penanganan dalam menit',
            }),
            resolutionNotes: Schema.string({
              description: 'Tindakan perbaikan atau solusi yang dilakukan',
            }),
            rootCause: Schema.string({
              description: 'Akar masalah teknis jika terlihat dari catatan, atau string kosong',
            }),
            matchedAssetCode: Schema.string({
              description: 'Kode aset yang cocok dari daftar jika relevan, atau string kosong',
            }),
          },
        }),
      },
    });

    const assetHints = assets
      .slice(0, 40)
      .map((a) => `${a.assetCode}:${a.deviceName}(${a.location || '-'})`)
      .join('; ');

    const prompt = `Kamu adalah asisten IT Support di MBA FEB UGM Kampus Jakarta.
Ubah catatan singkat lapangan berikut menjadi data log pekerjaan IT Support yang rapi dan profesional dalam Bahasa Indonesia.
Catatan lapangan: "${rawNote}"
Daftar aset referensi (opsional): ${assetHints || 'Tidak ada'}`;

    const result = await model.generateContent(prompt);
    const parsed = JSON.parse(result.response.text()) as QuickLogAIResult;
    return parsed;
  } catch (err) {
    throw formatAIError(err);
  }
}

export async function generateMonthlyReportSummaryWithAI(
  tasks: ITTask[],
  assets: ITAsset[],
  periodLabel: string
): Promise<MonthlyAISummary> {
  try {
    const { getAI, getGenerativeModel, GoogleAIBackend, Schema } = await import(
      'firebase/ai'
    );
    const ai = getAI(app, { backend: new GoogleAIBackend() });

    const model = getGenerativeModel(ai, {
      model: AI_MODEL_NAME,
      generationConfig: {
        temperature: 0.35,
        responseMimeType: 'application/json',
        responseSchema: Schema.object({
          properties: {
            executiveSummary: Schema.string({
              description:
                'Ringkasan eksekutif formal 1-2 paragraf dalam Bahasa Indonesia untuk laporan bulanan manajemen MBA UGM Jakarta.',
            }),
            keyHighlights: Schema.array({
              items: Schema.string(),
              description: '3 sampai 5 poin pencapaian/temuan utama bulan ini',
            }),
            recommendations: Schema.array({
              items: Schema.string(),
              description:
                '3 sampai 5 rekomendasi tindak lanjut atau peremajaan perangkat/SOP untuk bulan berikutnya',
            }),
          },
        }),
      },
    });

    const total = tasks.length;
    const resolved = tasks.filter(
      (t) => t.status === 'Resolved' || t.status === 'Closed'
    ).length;
    const totalMinutes = tasks.reduce((s, t) => s + (t.durationMinutes || 0), 0);

    const compactTasks = tasks.slice(0, 60).map((t) => ({
      kode: t.ticketCode,
      tgl: t.taskDate,
      jenis: t.activityType,
      kat: t.category,
      bagian: t.requesterUnit,
      lokasi: t.location,
      status: t.status,
      mnt: t.durationMinutes,
      judul: t.title,
      solusi: t.resolutionNotes.slice(0, 120),
    }));

    const attentionAssets = assets
      .filter(
        (a) =>
          a.condition !== 'Baik' ||
          (a.purchaseDate && a.purchaseDate.slice(0, 4) <= '2019')
      )
      .slice(0, 25)
      .map((a) => `${a.assetCode} ${a.deviceName} (${a.condition}, beli ${a.purchaseDate || '-'})`);

    const prompt = `Kamu adalah IT Support Lead di MBA FEB UGM Kampus Jakarta.
Susun Ringkasan Eksekutif Laporan Bulanan untuk periode: ${periodLabel}.
Statistik: Total tugas=${total}, Selesai=${resolved}, Total jam=${(totalMinutes / 60).toFixed(1)} jam.
Sampel Log Pekerjaan (maks 60): ${JSON.stringify(compactTasks)}
Aset yang rusak/perlu rawat/pengadaan lama (<=2019): ${attentionAssets.join('; ') || 'Tidak ada'}`;

    const result = await model.generateContent(prompt);
    return JSON.parse(result.response.text()) as MonthlyAISummary;
  } catch (err) {
    throw formatAIError(err);
  }
}

export async function scanAssetPhotoWithAI(
  dataUrl: string
): Promise<AssetScanAIResult> {
  try {
    const match = dataUrl.match(
      /^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i
    );
    if (!match) {
      throw new Error('Format foto tidak valid untuk dipindai.');
    }

    const { getAI, getGenerativeModel, GoogleAIBackend, Schema } = await import(
      'firebase/ai'
    );
    const ai = getAI(app, { backend: new GoogleAIBackend() });

    const model = getGenerativeModel(ai, {
      model: AI_MODEL_NAME,
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: Schema.object({
          properties: {
            assetCode: Schema.string({
              description: 'Kode barang/inventaris UGM jika terbaca di stiker, atau string kosong',
            }),
            serialNumber: Schema.string({
              description: 'Serial Number (S/N) perangkat jika terbaca di label, atau string kosong',
            }),
            deviceName: Schema.string({
              description: 'Nama jenis perangkat (mis. Laptop, Proyektor, Access Point, Printer)',
            }),
            brandModel: Schema.string({
              description: 'Merk dan model perangkat jika terlihat',
            }),
            category: Schema.enumString({
              enum: ASSET_CATEGORIES,
            }),
            specsNotes: Schema.string({
              description: 'Info teknis atau teks relevan tambahan dari label foto',
            }),
          },
        }),
      },
    });

    const result = await model.generateContent([
      'Baca label inventaris, stiker kode barang UGM, atau stiker Serial Number pada foto perangkat IT ini. Isi field JSON seakurat mungkin; kosongkan string jika tidak terbaca.',
      {
        inlineData: {
          mimeType: match[1],
          data: match[2],
        },
      },
    ]);

    return JSON.parse(result.response.text()) as AssetScanAIResult;
  } catch (err) {
    throw formatAIError(err);
  }
}
