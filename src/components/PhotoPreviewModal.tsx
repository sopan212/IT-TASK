import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { getMediaDataUrl } from '../services/mediaService';

export interface PhotoPreviewItem {
  code: string;
  dateOrMeta: string;
  title: string;
  location: string;
  statusLabel: string;
  photoUrl: string;
  photoId?: string;
}

interface PhotoPreviewModalProps {
  item: PhotoPreviewItem | null;
  onClose: () => void;
}

export function PhotoPreviewModal({ item, onClose }: PhotoPreviewModalProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!item) {
      setResolvedUrl('');
      setLoading(false);
      return;
    }

    setResolvedUrl(item.photoUrl);
    if (item.photoId) {
      setLoading(true);
      getMediaDataUrl(item.photoId)
        .then((fullUrl) => {
          if (active && fullUrl) {
            setResolvedUrl(fullUrl);
          }
        })
        .catch(() => {
          // Keep thumbnail fallback
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [item]);

  if (!item || (!item.photoUrl && !item.photoId)) return null;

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

        <div className="bg-black relative flex items-center justify-center min-h-[220px] max-h-[75dvh] overflow-hidden">
          {resolvedUrl && (
            <img
              src={resolvedUrl}
              alt={`Foto ${item.code}`}
              className="max-h-[75dvh] w-auto object-contain"
            />
          )}
          {loading && (
            <div className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/75 text-white text-[11px]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Memuat resolusi penuh...</span>
            </div>
          )}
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
