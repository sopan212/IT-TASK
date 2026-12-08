import { useState } from 'react';
import {
  Check,
  Copy,
  FileSpreadsheet,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  generateMonthlyReportSummaryWithAI,
  type MonthlyAISummary,
} from '../services/aiService';
import type { ITAsset } from '../types/asset';
import type { ITTask } from '../types/task';

interface AISummaryModalProps {
  isOpen: boolean;
  tasks: ITTask[];
  assets: ITAsset[];
  monthKey: string;
  onClose: () => void;
  onExportWithSummary: (summary: MonthlyAISummary) => Promise<void>;
}

function formatMonthLabel(monthKey: string): string {
  if (monthKey === 'ALL') return 'Semua Periode';
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, 1));
}

export function AISummaryModal({
  isOpen,
  tasks,
  assets,
  monthKey,
  onClose,
  onExportWithSummary,
}: AISummaryModalProps) {
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [summary, setSummary] = useState<MonthlyAISummary | null>(null);

  if (!isOpen) return null;

  const periodLabel = formatMonthLabel(monthKey);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await generateMonthlyReportSummaryWithAI(
        tasks,
        assets,
        periodLabel
      );
      setSummary(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal membuat ringkasan AI.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!summary) return;
    const text = [
      `RINGKASAN BULANAN IT SUPPORT — MBA UGM JAKARTA (${periodLabel})`,
      '',
      summary.executiveSummary,
      '',
      'SOROTAN UTAMA:',
      ...summary.keyHighlights.map((h) => `- ${h}`),
      '',
      'REKOMENDASI TINDAK LANJUT:',
      ...summary.recommendations.map((r) => `- ${r}`),
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExport = async () => {
    if (!summary) return;
    setExporting(true);
    try {
      await onExportWithSummary(summary);
      onClose();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-t-2xl sm:rounded-xl border border-black/15 shadow-xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-ugm-blue px-4 sm:px-6 py-4 flex items-center justify-between border-b-4 border-ugm-gold text-white shrink-0">
          <div>
            <div className="flex items-center gap-1.5 text-ugm-gold text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Firebase AI Logic • Gemini</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              Ringkasan Eksekutif Bulanan ({periodLabel})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/15 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 text-xs">
          <div className="bg-ugm-blue-soft/60 border border-ugm-blue/20 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-black/80">
              AI akan membaca statistik &amp; <strong>{tasks.length} log tugas</strong>{' '}
              periode <strong>{periodLabel}</strong> (tanpa foto/data rahasia)
              untuk menyusun ringkasan siap laporan manajemen.
            </div>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || tasks.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-ugm-blue hover:bg-ugm-blue-dark disabled:opacity-50 text-white font-bold text-xs cursor-pointer shrink-0"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-ugm-gold" />
              )}
              <span>
                {loading
                  ? 'Menyusun...'
                  : summary
                    ? 'Buat Ulang Ringkasan'
                    : 'Buat Ringkasan AI'}
              </span>
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3 leading-relaxed">
              {error}
            </div>
          )}

          {summary && (
            <div className="space-y-4">
              <div>
                <label className="block font-bold text-ugm-blue mb-1">
                  Ringkasan Eksekutif (Dapat Diedit Sebelum Export)
                </label>
                <textarea
                  rows={5}
                  value={summary.executiveSummary}
                  onChange={(e) =>
                    setSummary({ ...summary, executiveSummary: e.target.value })
                  }
                  className="w-full rounded-lg border border-black/20 p-3 text-xs leading-relaxed focus:outline-none focus:border-ugm-blue"
                />
              </div>

              <div>
                <label className="block font-bold text-ugm-blue mb-1">
                  Sorotan Utama (1 poin per baris)
                </label>
                <textarea
                  rows={4}
                  value={summary.keyHighlights.join('\n')}
                  onChange={(e) =>
                    setSummary({
                      ...summary,
                      keyHighlights: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full rounded-lg border border-black/20 p-3 text-xs leading-relaxed focus:outline-none focus:border-ugm-blue"
                />
              </div>

              <div>
                <label className="block font-bold text-ugm-blue mb-1">
                  Rekomendasi Tindak Lanjut &amp; Aset (1 poin per baris)
                </label>
                <textarea
                  rows={4}
                  value={summary.recommendations.join('\n')}
                  onChange={(e) =>
                    setSummary({
                      ...summary,
                      recommendations: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full rounded-lg border border-black/20 p-3 text-xs leading-relaxed focus:outline-none focus:border-ugm-blue"
                />
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-black/10 flex flex-wrap items-center justify-between gap-2 bg-white shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!summary}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-black/20 text-xs font-semibold text-black hover:bg-black/5 disabled:opacity-40 cursor-pointer"
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>{copied ? 'Tersalin' : 'Salin Teks'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-black/20 text-xs font-semibold text-black hover:bg-black/5 cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={!summary || exporting}
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-ugm-gold hover:bg-ugm-gold-dark disabled:opacity-50 text-black text-xs font-bold cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>
                {exporting
                  ? 'Menyiapkan Excel...'
                  : 'Export Excel + Ringkasan AI'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
