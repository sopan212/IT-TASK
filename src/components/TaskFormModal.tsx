import { useEffect, useState } from 'react';
import { Camera, ImagePlus, Loader2, Sparkles, Trash2, Wand2, X } from 'lucide-react';
import {
  ACTIVITY_TYPES,
  DEPARTMENT_GROUPS,
  MBA_UGM_LOCATIONS,
  OTHER_REQUESTER_UNITS,
  REQUESTER_UNITS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TEMPLATES,
  TECHNICAL_CATEGORIES,
} from '../constants/itReference';
import type { ITTask, ITTaskInput } from '../types/task';
import type { ITAsset } from '../types/asset';
import { compressImageToDataUrl } from '../utils/imageCompress';
import { createMediaId, deleteMedia, saveMedia } from '../services/mediaService';
import { parseQuickLogWithAI } from '../services/aiService';

interface TaskFormModalProps {
  isOpen: boolean;
  editingTask: ITTask | null;
  duplicatingTask?: ITTask | null;
  existingTasks: ITTask[];
  defaultMonthKey: string;
  userEmail: string;
  assets: ITAsset[];
  onClose: () => void;
  onSubmit: (data: ITTaskInput, editingId?: string) => Promise<void>;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeMinutesBetween(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if (
    Number.isNaN(sh) ||
    Number.isNaN(sm) ||
    Number.isNaN(eh) ||
    Number.isNaN(em)
  ) {
    return 0;
  }
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff > 0 ? diff : 0;
}

function computeNextSequence(tasks: ITTask[], dateStr: string): number {
  const ym = dateStr.slice(0, 7).replace('-', '') || '202612';
  const prefix = `IT-${ym}-`;
  let maxSeq = 0;
  for (const t of tasks) {
    if (t.ticketCode.startsWith(prefix)) {
      const n = Number(t.ticketCode.slice(prefix.length));
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return maxSeq + 1;
}

function generateTicketCode(dateStr: string, seqNumber: number): string {
  const ym = dateStr.slice(0, 7).replace('-', '') || '202612';
  return `IT-${ym}-${String(seqNumber).padStart(3, '0')}`;
}

export function TaskFormModal({
  isOpen,
  editingTask,
  duplicatingTask,
  existingTasks,
  defaultMonthKey,
  userEmail,
  assets,
  onClose,
  onSubmit,
}: TaskFormModalProps) {
  const [saving, setSaving] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoSizeKb, setPhotoSizeKb] = useState<number | null>(null);
  const [pendingFullPhoto, setPendingFullPhoto] = useState<string | null>(null);
  const [removedPhoto, setRemovedPhoto] = useState(false);
  const [aiQuickNote, setAiQuickNote] = useState('');
  const [aiParsing, setAiParsing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [form, setForm] = useState<ITTaskInput>({
    ticketCode: '',
    taskDate: getTodayDateString(),
    monthKey: '',
    startTime: '08:30',
    endTime: '09:00',
    durationMinutes: 30,
    title: '',
    description: '',
    activityType: 'Incident',
    category: 'Classroom & AV',
    location: MBA_UGM_LOCATIONS[0],
    requesterName: '',
    requesterUnit: REQUESTER_UNITS[0],
    priority: 'Medium',
    status: 'Resolved',
    resolutionNotes: '',
    rootCause: '',
    assetTag: '',
    assetId: '',
    vendorNotes: '',
    completionPhoto: '',
    completionPhotoName: '',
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
    setAiQuickNote('');
    setAiError(null);

    if (editingTask) {
      setForm({
        ticketCode: editingTask.ticketCode,
        taskDate: editingTask.taskDate,
        monthKey: editingTask.monthKey,
        startTime: editingTask.startTime,
        endTime: editingTask.endTime,
        durationMinutes: editingTask.durationMinutes,
        title: editingTask.title,
        description: editingTask.description,
        activityType: editingTask.activityType,
        category: editingTask.category,
        location: editingTask.location,
        requesterName: editingTask.requesterName,
        requesterUnit: editingTask.requesterUnit,
        priority: editingTask.priority,
        status: editingTask.status,
        resolutionNotes: editingTask.resolutionNotes,
        rootCause: editingTask.rootCause,
        assetTag: editingTask.assetTag,
        assetId: editingTask.assetId || '',
        vendorNotes: editingTask.vendorNotes,
        completionPhoto: editingTask.completionPhoto || '',
        completionPhotoName: editingTask.completionPhotoName || '',
        photoId: editingTask.photoId || '',
        photoThumb: editingTask.photoThumb || '',
        createdByEmail: editingTask.createdByEmail || userEmail,
      });
    } else if (duplicatingTask) {
      const today = getTodayDateString();
      const targetDate =
        defaultMonthKey !== 'ALL' && !today.startsWith(defaultMonthKey)
          ? `${defaultMonthKey}-01`
          : today;
      setForm({
        ticketCode: generateTicketCode(
          targetDate,
          computeNextSequence(existingTasks, targetDate)
        ),
        taskDate: targetDate,
        monthKey: targetDate.slice(0, 7),
        startTime: duplicatingTask.startTime,
        endTime: duplicatingTask.endTime,
        durationMinutes: duplicatingTask.durationMinutes,
        title: duplicatingTask.title,
        description: duplicatingTask.description,
        activityType: duplicatingTask.activityType,
        category: duplicatingTask.category,
        location: duplicatingTask.location,
        requesterName: duplicatingTask.requesterName,
        requesterUnit: duplicatingTask.requesterUnit,
        priority: duplicatingTask.priority,
        status: 'Open',
        resolutionNotes: '',
        rootCause: '',
        assetTag: duplicatingTask.assetTag,
        assetId: duplicatingTask.assetId || '',
        vendorNotes: '',
        completionPhoto: '',
        completionPhotoName: '',
        photoId: '',
        photoThumb: '',
        createdByEmail: userEmail,
      });
    } else {
      const today = getTodayDateString();
      const targetDate =
        defaultMonthKey !== 'ALL' && !today.startsWith(defaultMonthKey)
          ? `${defaultMonthKey}-01`
          : today;
      setForm({
        ticketCode: generateTicketCode(
          targetDate,
          computeNextSequence(existingTasks, targetDate)
        ),
        taskDate: targetDate,
        monthKey: targetDate.slice(0, 7),
        startTime: '08:30',
        endTime: '09:00',
        durationMinutes: 30,
        title: '',
        description: '',
        activityType: 'Incident',
        category: 'Classroom & AV',
        location: MBA_UGM_LOCATIONS[0],
        requesterName: '',
        requesterUnit: REQUESTER_UNITS[0],
        priority: 'Medium',
        status: 'Resolved',
        resolutionNotes: '',
        rootCause: '',
        assetTag: '',
        assetId: '',
        vendorNotes: '',
        completionPhoto: '',
        completionPhotoName: '',
        photoId: '',
        photoThumb: '',
        createdByEmail: userEmail,
      });
    }
  }, [
    isOpen,
    editingTask,
    duplicatingTask,
    existingTasks,
    defaultMonthKey,
    userEmail,
  ]);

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
        completionPhoto: '',
        completionPhotoName: file.name,
      }));
      setPhotoSizeKb(Math.max(1, Math.round(sizeBytes / 1024)));
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Gagal memproses foto.'
      );
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleTimeChange = (field: 'startTime' | 'endTime', value: string) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      const computed = computeMinutesBetween(next.startTime, next.endTime);
      return {
        ...next,
        durationMinutes: computed > 0 ? computed : prev.durationMinutes,
      };
    });
  };

  const applyTemplate = (templateId: string) => {
    const tpl = TASK_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setForm((prev) => ({
      ...prev,
      title: tpl.title,
      activityType: tpl.activityType,
      category: tpl.category,
      priority: tpl.priority,
      durationMinutes: tpl.defaultDuration,
      location: tpl.location,
      description: tpl.description,
      resolutionNotes: tpl.resolutionNotes,
    }));
  };

  const handleAIParse = async () => {
    if (!aiQuickNote.trim()) return;
    setAiParsing(true);
    setAiError(null);
    try {
      const parsed = await parseQuickLogWithAI(aiQuickNote.trim(), assets);
      const matchedAsset = parsed.matchedAssetCode
        ? assets.find(
            (a) =>
              a.assetCode.toLowerCase() ===
              parsed.matchedAssetCode.trim().toLowerCase()
          )
        : undefined;

      setForm((prev) => ({
        ...prev,
        title: parsed.title || prev.title,
        description: parsed.description || prev.description,
        activityType: parsed.activityType || prev.activityType,
        category: parsed.category || prev.category,
        priority: parsed.priority || prev.priority,
        status: parsed.status || prev.status,
        location: parsed.location || prev.location,
        requesterName: parsed.requesterName || prev.requesterName,
        requesterUnit: parsed.requesterUnit || prev.requesterUnit,
        durationMinutes: parsed.durationMinutes || prev.durationMinutes,
        resolutionNotes: parsed.resolutionNotes || prev.resolutionNotes,
        rootCause: parsed.rootCause || prev.rootCause,
        assetTag: matchedAsset?.assetCode || parsed.matchedAssetCode || prev.assetTag,
        assetId: matchedAsset?.id || prev.assetId,
      }));
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Gagal mengisi form dengan AI.'
      );
    } finally {
      setAiParsing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const monthKey = form.taskDate.slice(0, 7);
      let nextPhotoId = form.photoId || '';

      if (pendingFullPhoto) {
        nextPhotoId = nextPhotoId || createMediaId('task');
        await saveMedia(nextPhotoId, 'task', pendingFullPhoto, userEmail);
      } else if (removedPhoto && editingTask?.photoId) {
        await deleteMedia(editingTask.photoId);
        nextPhotoId = '';
      }

      await onSubmit(
        {
          ...form,
          monthKey,
          photoId: nextPhotoId,
          createdByEmail: userEmail,
        },
        editingTask?.id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white rounded-t-2xl sm:rounded-xl border border-black/15 shadow-xl overflow-hidden sm:my-6 flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="bg-ugm-blue px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between border-b-4 border-ugm-gold text-white shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              {editingTask ? `Edit Log ${editingTask.ticketCode}` : 'Catat Tugas IT Support'}
            </h2>
            <p className="text-[11px] sm:text-xs text-white/80">
              Dokumentasi pekerjaan &amp; foto bukti selesai tugas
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

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1">
          {/* AI Smart Quick-Log (only on create) */}
          {!editingTask && (
            <div className="bg-ugm-gold-soft/75 border border-ugm-gold-dark/45 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-black">
                  <Wand2 className="w-3.5 h-3.5 text-ugm-blue" />
                  <span>Smart Quick-Log (Isi Otomatis dengan AI)</span>
                </div>
                <span className="text-[10px] font-semibold text-ugm-blue bg-white px-2 py-0.5 rounded border border-ugm-blue/20">
                  Opsional
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={aiQuickNote}
                  onChange={(e) => setAiQuickNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAIParse();
                    }
                  }}
                  placeholder="Contoh: Mic wireless R.401 mati sebelum kelas Pak Budi, ganti baterai 15 menit selesai"
                  className="flex-1 rounded-lg border border-black/20 bg-white px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
                />
                <button
                  type="button"
                  onClick={handleAIParse}
                  disabled={aiParsing || !aiQuickNote.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-ugm-blue hover:bg-ugm-blue-dark disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  {aiParsing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-ugm-gold" />
                  )}
                  <span>{aiParsing ? 'Memproses...' : 'Isi Form'}</span>
                </button>
              </div>
              {aiError && (
                <p className="text-[11px] text-red-800 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5">
                  {aiError}
                </p>
              )}
            </div>
          )}

          {/* Quick Templates (only on create) */}
          {!editingTask && (
            <div className="bg-ugm-blue-soft/70 border border-ugm-blue/15 rounded-lg p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-ugm-blue">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Template Cepat MBA UGM Jakarta</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TASK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl.id)}
                    className="px-2.5 py-1 rounded-md text-xs font-medium bg-white border border-ugm-blue/25 text-ugm-blue hover:bg-ugm-blue hover:text-white transition-colors cursor-pointer"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Row 1: ID, Date, Times, Duration */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold text-black mb-1">
                ID Log
              </label>
              <input
                type="text"
                value={form.ticketCode}
                onChange={(e) =>
                  setForm({ ...form, ticketCode: e.target.value })
                }
                required
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs font-mono bg-black/3 focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Tanggal
              </label>
              <input
                type="date"
                value={form.taskDate}
                onChange={(e) =>
                  setForm({
                    ...form,
                    taskDate: e.target.value,
                    monthKey: e.target.value.slice(0, 7),
                  })
                }
                required
                className="w-full rounded-lg border border-black/20 px-2.5 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Mulai
              </label>
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => handleTimeChange('startTime', e.target.value)}
                required
                className="w-full rounded-lg border border-black/20 px-2.5 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Selesai
              </label>
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => handleTimeChange('endTime', e.target.value)}
                required
                className="w-full rounded-lg border border-black/20 px-2.5 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Durasi (Menit)
              </label>
              <input
                type="number"
                min={0}
                value={form.durationMinutes}
                onChange={(e) =>
                  setForm({
                    ...form,
                    durationMinutes: Math.max(0, Number(e.target.value)),
                  })
                }
                required
                className="w-full rounded-lg border border-black/20 px-2.5 py-2 text-xs tabular-nums focus:outline-none focus:border-ugm-blue"
              />
            </div>
          </div>

          {/* Row 2: Title */}
          <div>
            <label className="block text-xs font-semibold text-black mb-1">
              Judul Tugas / Pekerjaan *
            </label>
            <input
              type="text"
              placeholder="Contoh: Perbaikan audio mic wireless Ruang Kuliah 302 sebelum kelas Executive"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              className="w-full rounded-lg border border-black/20 px-3 py-2 text-sm focus:outline-none focus:border-ugm-blue"
            />
          </div>

          {/* Row 3: Classification */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Jenis Aktivitas
              </label>
              <select
                value={form.activityType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    activityType: e.target.value as ITTaskInput['activityType'],
                  })
                }
                className="w-full rounded-lg border border-black/20 px-2.5 py-2 text-xs bg-white focus:outline-none focus:border-ugm-blue"
              >
                {ACTIVITY_TYPES.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Kategori Teknis
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as ITTaskInput['category'],
                  })
                }
                className="w-full rounded-lg border border-black/20 px-2.5 py-2 text-xs bg-white focus:outline-none focus:border-ugm-blue"
              >
                {TECHNICAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Prioritas
              </label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priority: e.target.value as ITTaskInput['priority'],
                  })
                }
                className="w-full rounded-lg border border-black/20 px-2.5 py-2 text-xs bg-white focus:outline-none focus:border-ugm-blue"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as ITTaskInput['status'],
                  })
                }
                className="w-full rounded-lg border border-black/20 px-2.5 py-2 text-xs bg-white focus:outline-none focus:border-ugm-blue"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 4: Location & Requester */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Lokasi / Ruangan
              </label>
              <input
                type="text"
                list="mba-ugm-locations"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Pilih atau ketik ruangan"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
              <datalist id="mba-ugm-locations">
                {MBA_UGM_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Nama Pelapor / Pemohon
              </label>
              <input
                type="text"
                value={form.requesterName}
                onChange={(e) =>
                  setForm({ ...form, requesterName: e.target.value })
                }
                placeholder="Nama dosen / staf / mahasiswa"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Bagian / Departemen
              </label>
              <select
                value={form.requesterUnit}
                onChange={(e) =>
                  setForm({ ...form, requesterUnit: e.target.value })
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

          {/* Row 5: Description & Resolution */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Deskripsi Masalah / Kebutuhan
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Detail kendala atau permintaan layanan..."
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Tindakan / Solusi (Resolution Notes)
              </label>
              <textarea
                rows={3}
                value={form.resolutionNotes}
                onChange={(e) =>
                  setForm({ ...form, resolutionNotes: e.target.value })
                }
                placeholder="Langkah perbaikan atau hasil penanganan..."
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>
          </div>

          {/* Row 6: Optional Audit / Vendor Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Akar Masalah (Opsional)
              </label>
              <input
                type="text"
                value={form.rootCause}
                onChange={(e) =>
                  setForm({ ...form, rootCause: e.target.value })
                }
                placeholder="Mis. Kabel HDMI longgar / DHCP penuh"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Tag Aset / Pilih Aset IT (Opsional)
              </label>
              {assets.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    const selected = assets.find((a) => a.id === e.target.value);
                    if (!selected) return;
                    setForm((prev) => ({
                      ...prev,
                      assetTag: selected.assetCode,
                      assetId: selected.id,
                      location: selected.location || prev.location,
                      requesterUnit: selected.department || prev.requesterUnit,
                    }));
                  }}
                  className="w-full mb-1.5 rounded-lg border border-ugm-blue/30 bg-ugm-blue-soft/40 px-2.5 py-1.5 text-[11px] font-medium text-ugm-blue focus:outline-none"
                >
                  <option value="">
                    -- Pilih dari Data Aset IT ({assets.length}) --
                  </option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetCode} — {a.deviceName} ({a.location || '-'})
                    </option>
                  ))}
                </select>
              )}
              <input
                type="text"
                value={form.assetTag}
                onChange={(e) => setForm({ ...form, assetTag: e.target.value })}
                placeholder="Mis. MBA-JKT-IT-001"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black mb-1">
                Catatan Vendor / Eskalasi (Opsional)
              </label>
              <input
                type="text"
                value={form.vendorNotes}
                onChange={(e) =>
                  setForm({ ...form, vendorNotes: e.target.value })
                }
                placeholder="Mis. Eskalasi ke DTI / vendor printer"
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-xs focus:outline-none focus:border-ugm-blue"
              />
            </div>
          </div>

          {/* Row 7: Foto Bukti Selesai Tugas */}
          <div className="border border-black/15 rounded-xl p-3.5 sm:p-4 bg-[#FAFBFD] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-ugm-blue">
                  Foto Setelah Selesai Tugas (Opsional)
                </div>
                <p className="text-[11px] text-black/60">
                  Otomatis dikompres agar ringan tersimpan &amp; ikut masuk ke
                  lampiran Excel.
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

            {(pendingFullPhoto || form.photoThumb || form.completionPhoto) && (
              <div className="relative rounded-lg overflow-hidden border border-black/15 bg-black/5">
                <img
                  src={pendingFullPhoto || form.photoThumb || form.completionPhoto}
                  alt="Preview foto selesai tugas"
                  className="w-full max-h-52 object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPendingFullPhoto(null);
                    setRemovedPhoto(true);
                    setForm((prev) => ({
                      ...prev,
                      completionPhoto: '',
                      completionPhotoName: '',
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
            )}
          </div>

          {/* Footer actions */}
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
                : editingTask
                  ? 'Simpan Perubahan'
                  : 'Simpan Log Tugas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
