import { X } from 'lucide-react';

export interface PhotoPreviewItem {
  code: string;
  dateOrMeta: string;
  title: string;
  location: string;
  statusLabel: string;
  photoUrl: string;
}

interface PhotoPreviewModalProps {
  item: PhotoPreviewItem | null;
  onClose: () => void;
}

export function PhotoPreviewModal({ item, onClose }: PhotoPreviewModalProps) {
  if (!item || !item.photoUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-xl overflow-hidden shadow-2xl border border-white/15"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-ugm-blue text-white px-4 py-3 flex items-center justify-between border-b-2 border-ugm-gold">
          <div className="min-w-0 pr-3">
            <div className="text-[11px] font-mono text-ugm-gold font-bold">
              {item.code} • {item.dateOrMeta}
            </div>
            <div className="text-sm font-semibold truncate">{item.title}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/15 text-white cursor-pointer shrink-0"
            aria-label="Tutup foto"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-black flex items-center justify-center max-h-[75dvh] overflow-hidden">
          <img
            src={item.photoUrl}
            alt={`Foto ${item.code}`}
            className="max-h-[75dvh] w-auto object-contain"
          />
        </div>

        <div className="px-4 py-2.5 bg-[#F8FAFC] text-xs text-black/75 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Lokasi:</strong> {item.location || '-'}
          </span>
          <span>
            <strong>Status / Kondisi:</strong> {item.statusLabel}
          </span>
        </div>
      </div>
    </div>
  );
}
