import { useState } from 'react';
import { CheckCircle2, FileUp, Upload, X } from 'lucide-react';
import {
  guessAssetColumnMapping,
  normalizeImportedCategory,
  normalizeImportedCondition,
  parseAssetSpreadsheet,
  type AssetColumnMapping,
  type AssetMappingKey,
  type ParsedSpreadsheet,
} from '../utils/assetExcel';
import { extractPicAndDepartment } from '../constants/itReference';
import type { ITAssetInput } from '../types/asset';

interface AssetImportModalProps {
  isOpen: boolean;
  existingCount: number;
  existingAssetCodes: string[];
  userEmail: string;
  onClose: () => void;
  onImportBatch: (items: ITAssetInput[]) => Promise<void>;
}

const MAPPING_FIELDS: { key: AssetMappingKey; label: string }[] = [
  { key: 'assetCode', label: 'Kode / Tag Aset' },
  { key: 'deviceName', label: 'Nama Perangkat *' },
  { key: 'brandModel', label: 'Merk / Model' },
  { key: 'serialNumber', label: 'Serial Number (S/N)' },
  { key: 'category', label: 'Kategori' },
  { key: 'location', label: 'Lokasi / Ruangan' },
  { key: 'department', label: 'Bagian / Departemen' },
  { key: 'assignedTo', label: 'PIC / Pengguna' },
  { key: 'condition', label: 'Kondisi' },
  { key: 'purchaseDate', label: 'Tgl / Tahun Pengadaan' },
  { key: 'warrantyEnd', label: 'Akhir Garansi' },
  { key: 'specsNotes', label: 'Spesifikasi / Catatan' },
];

export function AssetImportModal({
  isOpen,
  existingCount,
  existingAssetCodes,
  userEmail,
  onClose,
  onImportBatch,
}: AssetImportModalProps) {
  const [parsed, setParsed] = useState<ParsedSpreadsheet | null>(null);
  const [fileName, setFileName] = useState('');
  const [mapping, setMapping] = useState<AssetColumnMapping | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    try {
      const data = await parseAssetSpreadsheet(file);
      setParsed(data);
      setFileName(file.name);
      setMapping(guessAssetColumnMapping(data.headers));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file.');
      setParsed(null);
      setMapping(null);
    }
  };

  const existingSet = new Set(
    existingAssetCodes.map((c) => c.trim().toLowerCase()).filter(Boolean)
  );

  const buildAssetsFromParsed = (): {
    items: ITAssetInput[];
    skippedDupCount: number;
  } => {
    if (!parsed || !mapping) return { items: [], skippedDupCount: 0 };
    const mappedCols = new Set(Object.values(mapping).filter(Boolean));
    const items: ITAssetInput[] = [];
    let skippedDupCount = 0;

    parsed.rows.forEach((row, idx) => {
      const getVal = (k: AssetMappingKey) => {
        const col = mapping[k];
        return col ? (row[col] || '').trim() : '';
      };

      const rawCode = getVal('assetCode');
      const code =
        rawCode ||
        `MBA-JKT-IT-${String(existingCount + idx + 1).padStart(3, '0')}`;

      if (skipDuplicates && existingSet.has(code.toLowerCase())) {
        skippedDupCount++;
        return;
      }

      const rawDevice = getVal('deviceName');
      const rawBrand = getVal('brandModel');
      const rawLocation = getVal('location');
      const rawDept = getVal('department');
      const rawAssigned = getVal('assignedTo');

      const extracted = extractPicAndDepartment(
        rawDevice,
        rawLocation,
        rawDept
      );

      // Preserve extra SIMAK / Google Form columns (skip NO & Timestamp) inside specsNotes
      const extraCols = parsed.headers
        .filter(
          (h) =>
            !mappedCols.has(h) &&
            !['no', 'timestamp'].includes(h.trim().toLowerCase()) &&
            (row[h] || '').trim() !== ''
        )
        .map((h) => `${h}: ${row[h].trim()}`);

      if (rawDept && extracted.department !== rawDept) {
        extraCols.unshift(`Unit PJ: ${rawDept}`);
      }

      const rawSpecs = getVal('specsNotes');
      const combinedSpecs = [rawSpecs, ...extraCols]
        .filter(Boolean)
        .join(' | ')
        .slice(0, 1900);

      const device = rawDevice || rawBrand || `Perangkat IT #${idx + 1}`;
      const categorySource = [
        getVal('category'),
        rawDevice,
        rawBrand,
      ]
        .filter(Boolean)
        .join(' ');

      items.push({
        assetCode: code.slice(0, 60),
        deviceName: device.slice(0, 200),
        brandModel: rawBrand.slice(0, 200),
        serialNumber: getVal('serialNumber').slice(0, 120),
        category: normalizeImportedCategory(categorySource),
        location: rawLocation.slice(0, 200),
        department: (extracted.department || rawDept).slice(0, 200),
        assignedTo: (rawAssigned || extracted.assignedTo).slice(0, 200),
        condition: normalizeImportedCondition(getVal('condition')),
        purchaseDate: getVal('purchaseDate').slice(0, 40),
        warrantyEnd: getVal('warrantyEnd').slice(0, 40),
        specsNotes: combinedSpecs,
        assetPhoto: '',
        assetPhotoName: '',
        createdByEmail: userEmail,
      });
    });

    return { items, skippedDupCount };
  };

  const handleConfirmImport = async () => {
    if (!parsed || !mapping) return;
    setImporting(true);
    setError(null);
    try {
      const { items } = buildAssetsFromParsed();
      if (items.length === 0) {
        setError(
          'Semua baris pada file sudah terdaftar (duplikat dilewati). Nonaktifkan centang lewati duplikat jika ingin tetap mengimpor.'
        );
        setImporting(false);
        return;
      }

      await onImportBatch(items);
      setParsed(null);
      setMapping(null);
      setFileName('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mengimpor data aset.'
      );
    } finally {
      setImporting(false);
    }
  };

  const previewResult = parsed && mapping ? buildAssetsFromParsed() : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white rounded-t-2xl sm:rounded-xl border border-black/15 shadow-xl overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="bg-ugm-blue px-4 sm:px-6 py-4 flex items-center justify-between border-b-4 border-ugm-gold text-white shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              Import Data Aset dari Google Form (.csv / .xlsx)
            </h2>
            <p className="text-[11px] sm:text-xs text-white/80">
              Unduh respons Google Form / Google Sheets sebagai CSV atau Excel,
              lalu unggah di sini.
            </p>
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
          <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-ugm-blue/35 bg-ugm-blue-soft/40 hover:bg-ugm-blue-soft/70 rounded-xl p-6 cursor-pointer transition-colors text-center">
            <FileUp className="w-8 h-8 text-ugm-blue" />
            <div>
              <span className="font-bold text-ugm-blue">
                {fileName || 'Pilih file .csv atau .xlsx dari Google Form'}
              </span>
              <p className="text-[11px] text-black/60 mt-0.5">
                Kolom ekstra dari Google Form otomatis disimpan ke kolom Catatan
                agar tidak ada data yang terbuang.
              </p>
            </div>
            <input
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3">
              {error}
            </div>
          )}

          {parsed && mapping && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 font-semibold">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Terbaca {parsed.rows.length} baris aset valid ({parsed.headers.length} kolom) dari {fileName}.
                    {previewResult && previewResult.skippedDupCount > 0
                      ? ` (${previewResult.skippedDupCount} kode duplikat dilewati)`
                      : ''}
                  </span>
                </div>
                <label className="inline-flex items-center gap-1.5 text-black font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded border-black/30"
                  />
                  <span>Lewati kode aset yang sudah ada</span>
                </label>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-ugm-blue">
                  Cocokkan Kolom Google Form ke Field Aplikasi:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {MAPPING_FIELDS.map(({ key, label }) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-2 bg-[#FAFBFD] border border-black/10 rounded-lg p-2"
                    >
                      <span className="font-semibold text-black shrink-0">
                        {label}
                      </span>
                      <select
                        value={mapping[key]}
                        onChange={(e) =>
                          setMapping({ ...mapping, [key]: e.target.value })
                        }
                        className="max-w-[180px] rounded border border-black/20 px-2 py-1 text-xs bg-white focus:outline-none focus:border-ugm-blue"
                      >
                        <option value="">(Tidak dipetakan)</option>
                        {parsed.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-bold text-ugm-blue">
                  Preview Hasil Pemetaan (3 Baris Pertama):
                </div>
                <div className="overflow-x-auto border border-black/15 rounded-lg">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-ugm-blue text-white">
                        <th className="py-2 px-2.5">Kode</th>
                        <th className="py-2 px-2.5">Perangkat &amp; Merk</th>
                        <th className="py-2 px-2.5">PIC</th>
                        <th className="py-2 px-2.5">Bagian</th>
                        <th className="py-2 px-2.5">Kategori</th>
                        <th className="py-2 px-2.5">Kondisi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/10">
                      {(previewResult?.items || []).slice(0, 3).map((item, i) => (
                        <tr key={i}>
                          <td className="py-2 px-2.5 font-mono">
                            {item.assetCode}
                          </td>
                          <td className="py-2 px-2.5">
                            <div className="font-semibold">{item.deviceName}</div>
                            <div className="text-black/60">{item.brandModel || '-'}</div>
                          </td>
                          <td className="py-2 px-2.5">{item.assignedTo || '-'}</td>
                          <td className="py-2 px-2.5">{item.department || '-'}</td>
                          <td className="py-2 px-2.5">{item.category}</td>
                          <td className="py-2 px-2.5">{item.condition}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="p-4 border-t border-black/10 grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 bg-white shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 sm:py-2 rounded-lg border border-black/20 text-xs font-semibold text-black hover:bg-black/5 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!parsed || !mapping || importing || (previewResult?.items.length ?? 0) === 0}
            onClick={handleConfirmImport}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-lg bg-ugm-blue hover:bg-ugm-blue-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>
              {importing
                ? 'Mengimpor ke Firebase...'
                : `Impor ${previewResult ? previewResult.items.length : 0} Aset`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
