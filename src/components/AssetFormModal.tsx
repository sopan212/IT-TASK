import { useEffect, useState } from 'react';
import { Camera, ImagePlus, Loader2, Sparkles, Trash2, X } from 'lucide-react';
import {
  ASSET_CATEGORIES,
  ASSET_CONDITIONS,
  DEPARTMENT_GROUPS,
  MBA_UGM_LOCATIONS,
  OTHER_REQUESTER_UNITS,
} from '../constants/itReference';
import type { ITAsset, ITAssetInput } from '../types/asset';
import { compressImageToDataUrl } from '../utils/imageCompress';
import { createMediaId, deleteMedia, saveMedia } from '../services/mediaService';
import { scanAssetPhotoWithAI } from '../services/aiService';

interface AssetFormModalProps {
  isOpen: boolean;
  editingAsset: ITAsset | null;
  existingCount: number;
  userEmail: string;
  onClose: () => void;
  onSubmit: (data: ITAssetInput, editingId?: string) => Promise<void>;
}

function generateAssetCode(seq: number): string {
  return `MBA-JKT-IT-${String(seq).padStart(3, '0')}`;
}

export function AssetFormModal({
  isOpen,
  editingAsset,
  existingCount,
  userEmail,
  onClose,
  onSubmit,
}: AssetFormModalProps) {
  const [saving, setSaving] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoSizeKb, setPhotoSizeKb] = useState<number | null>(null);
  const [pendingFullPhoto, setPendingFullPhoto] = useState<string | null>(null);
  const [removedPhoto, setRemovedPhoto] = useState(false);
  const [aiScanning, setAiScanning] = useState(false);
  const [aiScanError, setAiScanError] = useState<string | null>(null);

  const [form, setForm] = useState<ITAssetInput>({
    assetCode: '',
    serialNumber: '',
    deviceName: '',
    brandModel: '',
    category: 'Komputer & Laptop',
    location: MBA_UGM_LOCATIONS[0],
    department: DEPARTMENT_GROUPS[0].name,
    assignedTo: '',
    condition: 'Baik',
    purchaseDate: '',
    warrantyEnd: '',
    specsNotes: '',
    assetPhoto: '',
    assetPhotoName: '',
    photoId: '',
    photoThumb: '',
    createdByEmail: userEmail,
  });

  useEffect(() => {
    if (!isOpen) return;
    setPhotoError(null);
    setPhotoSizeKb(null);
    setPendingFullPhoto(null);
    setRemovedPhoto(false);
    setAiScanError(null);

    if (editingAsset) {
      setForm({
        assetCode: editingAsset.assetCode,
        serialNumber: editingAsset.serialNumber,
        deviceName: editingAsset.deviceName,
        brandModel: editingAsset.brandModel,
        category: editingAsset.category,
        location: editingAsset.location,
        department: editingAsset.department,
        assignedTo: editingAsset.assignedTo,
        condition: editingAsset.condition,
        purchaseDate: editingAsset.purchaseDate,
        warrantyEnd: editingAsset.warrantyEnd,
        specsNotes: editingAsset.specsNotes,
        assetPhoto: editingAsset.assetPhoto || '',
        assetPhotoName: editingAsset.assetPhotoName || '',
        photoId: editingAsset.photoId || '',
        photoThumb: editingAsset.photoThumb || '',
        createdByEmail: editingAsset.createdByEmail || userEmail,
      });
    } else {
      setForm({
        assetCode: generateAssetCode(existingCount + 1),
        serialNumber: '',
        deviceName: '',
        brandModel: '',
        category: 'Komputer & Laptop',
        location: MBA_UGM_LOCATIONS[0],
        department: DEPARTMENT_GROUPS[0].name,
        assignedTo: '',
        condition: 'Baik',
        purchaseDate: '',
        warrantyEnd: '',
        specsNotes: '',
        assetPhoto: '',
        assetPhotoName: '',
        photoId: '',
        photoThumb: '',
        createdByEmail: userEmail,
      });
    }
  }, [isOpen, editingAsset, existingCount, userEmail]);

  if (!isOpen) return null;

  const handlePhotoSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoLoading(true);
    setPhotoError(null);
    try {
      const { dataUrl, thumbDataUrl, sizeBytes } =
        await compressImageToDataUrl(file);
      setPendingFullPhoto(dataUrl);
      setRemovedPhoto(false);
      setForm((prev) => ({
        ...prev,
        photoThumb: thumbDataUrl,
        assetPhoto: '',
        assetPhotoName: file.name,
      }));
      setPhotoSizeKb(Math.max(1, Math.round(sizeBytes / 1024)));
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Gagal memproses foto aset.'
      );
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleAIScanPhoto = async () => {
    const imgSource = pendingFullPhoto || form.assetPhoto || form.photoThumb;
    if (!imgSource) return;
    setAiScanning(true);
    setAiScanError(null);
    try {
      const scanned = await scanAssetPhotoWithAI(imgSource);
      setForm((prev) => ({
        ...prev,
        assetCode: scanned.assetCode || prev.assetCode,
        serialNumber: scanned.serialNumber || prev.serialNumber,
        deviceName: scanned.deviceName || prev.deviceName,
        brandModel: scanned.brandModel || prev.brandModel,
        category: scanned.category || prev.category,
        specsNotes: scanned.specsNotes
          ? [prev.specsNotes, scanned.specsNotes].filter(Boolean).join(' | ')
          : prev.specsNotes,
      }));
    } catch (err) {
      setAiScanError(
        err instanceof Error ? err.message : 'Gagal membaca label dengan AI.'
      );
    } finally {
      setAiScanning(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.assetCode.trim() || !form.deviceName.trim()) return;
    setSaving(true);
    try {
      let nextPhotoId = form.photoId || '';
      if (pendingFullPhoto) {
        nextPhotoId = nextPhotoId || createMediaId('asset');
        await saveMedia(nextPhotoId, 'asset', pendingFullPhoto, userEmail);
      } else if (removedPhoto && editingAsset?.photoId) {
        await deleteMedia(editingAsset.photoId);
        nextPhotoId = '';
      }

      await onSubmit(
        {
          ...form,
          photoId: nextPhotoId,
          createdByEmail: userEmail,
        },
        editingAsset?.id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white rounded-t-2xl sm:rounded-xl border border-black/15 shadow-xl overflow-hidden sm:my-6 flex flex-col max-h-[92dvh]">
        <div className="bg-ugm-blue px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between border-b-4 border-ugm-gold text-white shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              {editingAsset
                ? `Edit Aset ${editingAsset.assetCode}`
                : 'Tambah Data Aset IT'}
            </h2>
            <p className="text-[11px] sm:text-xs text-white/80">
              Inventaris perangkat &amp; foto kondisi/label inventaris (opsional)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/15 text-white cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Kode / Tag Aset *
              </label>
              <input
                type="text"
                required
                value={form.assetCode}
                onChange={(e) =>
                  setForm({ ...form, assetCode: e.target.value })
                }
                placeholder="MBA-JKT-IT-001"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs font-mono focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Serial Number (S/N)
              </label>
              <input
                type="text"
                value={form.serialNumber}
                onChange={(e) =>
                  setForm({ ...form, serialNumber: e.target.value })
                }
                placeholder="Nomor seri pabrikan"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs font-mono focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Kondisi Aset
              </label>
              <select
                value={form.condition}
                onChange={(e) =>
                  setForm({
                    ...form,
                    condition: e.target.value as ITAssetInput['condition'],
                  })
                }
                className="w-full rounded-lg border border-black/20 px-2.5 py-2 text-xs bg-white focus:outline-none focus:border-ugm-blue"
              >
                {ASSET_CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Nama Perangkat *
              </label>
              <input
                type="text"
                required
                value={form.deviceName}
                onChange={(e) =>
                  setForm({ ...form, deviceName: e.target.value })
                }
                placeholder="Mis. Proyektor Kelas / Laptop Staf / Access Point"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-sm focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Merk &amp; Model / Tipe
              </label>
              <input
                type="text"
                value={form.brandModel}
                onChange={(e) =>
                  setForm({ ...form, brandModel: e.target.value })
                }
                placeholder="Mis. Epson EB-L520U / Lenovo ThinkPad L14"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-sm focus:outline-none focus:border-ugm-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Kategori Aset
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as ITAssetInput['category'],
                  })
                }
                className="w-full rounded-lg border border-black/20 px-2.5 py-2 text-xs bg-white focus:outline-none focus:border-ugm-blue"
              >
                {ASSET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Lokasi / Ruangan
              </label>
              <input
                type="text"
                list="asset-locations"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Pilih atau ketik ruangan"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
              <datalist id="asset-locations">
                {MBA_UGM_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Bagian / Departemen
              </label>
              <select
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value })
                }
                className="w-full rounded-lg border border-black/20 px-2.5 py-2 text-xs bg-white focus:outline-none focus:border-ugm-blue"
              >
                <optgroup label="Bagian / Departemen Utama">
                  {DEPARTMENT_GROUPS.map((g) => (
                    <option key={g.name} value={g.name}>
                      {g.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Sub-Bagian Spesifik">
                  {DEPARTMENT_GROUPS.flatMap((g) => g.subUnits).map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Sivitas &amp; Lainnya">
                  {OTHER_REQUESTER_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                PIC / Pemegang Aset
              </label>
              <input
                type="text"
                value={form.assignedTo}
                onChange={(e) =>
                  setForm({ ...form, assignedTo: e.target.value })
                }
                placeholder="Nama staf / dosen / ruangan"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Tgl / Tahun Pengadaan
              </label>
              <input
                type="text"
                value={form.purchaseDate}
                onChange={(e) =>
                  setForm({ ...form, purchaseDate: e.target.value })
                }
                placeholder="Mis. 2024 atau 2024-08-15"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Akhir Garansi (Opsional)
              </label>
              <input
                type="text"
                value={form.warrantyEnd}
                onChange={(e) =>
                  setForm({ ...form, warrantyEnd: e.target.value })
                }
                placeholder="Mis. 2027-08-15"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-black mb-1">
              Spesifikasi &amp; Catatan Tambahan
            </label>
            <textarea
              rows={2}
              value={form.specsNotes}
              onChange={(e) => setForm({ ...form, specsNotes: e.target.value })}
              placeholder="Mis. Core i5 / 16GB RAM / 512GB SSD / IP 10.x.x.x / catatan kondisi..."
              className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
            />
          </div>

          {/* Foto Aset Opsional */}
          <div className="border border-black/15 rounded-xl p-3.5 bg-[#FAFBFD] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-ugm-blue">
                  Foto Aset / Stiker Serial (Opsional)
                </div>
                <p className="text-[11px] text-black/60">
                  Kompresi otomatis agar ringan tersimpan &amp; muncul di Excel.
                </p>
              </div>
              {photoSizeKb !== null && (
                <span className="text-[11px] font-mono bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded">
                  ~{photoSizeKb} KB
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-ugm-blue text-white text-xs font-semibold cursor-pointer hover:bg-ugm-blue-dark transition-colors min-h-[42px]">
                <Camera className="w-4 h-4 shrink-0" />
                <span>{photoLoading ? 'Memproses...' : 'Ambil Foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoSelected}
                  disabled={photoLoading}
                  className="hidden"
                />
              </label>

              <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white border border-black/20 text-black text-xs font-semibold cursor-pointer hover:bg-black/5 transition-colors min-h-[42px]">
                <ImagePlus className="w-4 h-4 shrink-0 text-ugm-blue" />
                <span>Pilih Galeri</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelected}
                  disabled={photoLoading}
                  className="hidden"
                />
              </label>
            </div>

            {photoError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {photoError}
              </p>
            )}

            {(pendingFullPhoto || form.photoThumb || form.assetPhoto) && (
              <div className="space-y-2">
                <div className="relative rounded-lg overflow-hidden border border-black/15 bg-black/5">
                  <img
                    src={pendingFullPhoto || form.photoThumb || form.assetPhoto}
                    alt="Preview foto aset"
                    className="w-full max-h-48 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPendingFullPhoto(null);
                      setRemovedPhoto(true);
                      setForm((prev) => ({
                        ...prev,
                        assetPhoto: '',
                        assetPhotoName: '',
                        photoThumb: '',
                      }));
                      setPhotoSizeKb(null);
                    }}
                    className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black/80 hover:bg-red-600 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Foto</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAIScanPhoto}
                  disabled={aiScanning}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-ugm-gold-soft border border-ugm-gold-dark/50 hover:bg-ugm-gold text-black text-xs font-bold cursor-pointer"
                >
                  {aiScanning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-ugm-blue" />
                  )}
                  <span>
                    {aiScanning
                      ? 'Membaca Label / Serial Number...'
                      : 'Baca Label / S/N dari Foto dengan AI'}
                  </span>
                </button>

                {aiScanError && (
                  <p className="text-[11px] text-red-800 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5">
                    {aiScanError}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-black/10 grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 sticky bottom-0 bg-white pb-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 sm:py-2 rounded-lg border border-black/20 text-xs font-semibold text-black hover:bg-black/5 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || photoLoading}
              className="px-5 py-2.5 sm:py-2 rounded-lg bg-ugm-blue hover:bg-ugm-blue-dark disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shadow-xs"
            >
              {saving
                ? 'Menyimpan...'
                : editingAsset
                  ? 'Simpan Perubahan'
                  : 'Simpan Data Aset'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
