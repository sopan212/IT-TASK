import { BookOpen, CheckSquare, FileSpreadsheet, Type } from 'lucide-react';
import {
  ACTIVITY_TYPES,
  DAILY_CHECKLIST_ITEMS,
  TASK_PRIORITIES,
} from '../constants/itReference';

export function ReferenceView() {
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-ugm-blue text-white rounded-xl p-6 border-b-4 border-ugm-gold">
        <div className="flex items-center gap-2 text-ugm-gold text-xs font-semibold uppercase tracking-widest mb-1.5">
          <BookOpen className="w-4 h-4" />
          <span>Referensi Operasional IT Support</span>
        </div>
        <h2 className="text-xl font-bold text-white">
          Standar Pencatatan Tugas &amp; Checklist Harian — MBA UGM Jakarta
        </h2>
        <p className="text-sm text-white/85 mt-1 max-w-3xl">
          Panduan klasifikasi berbasis ITSM/ITIL agar dokumentasi harian
          konsisten, mudah diaudit, dan siap dilaporkan setiap akhir bulan dalam
          format Excel.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Daily Checklist */}
        <div className="bg-white border border-black/12 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-ugm-blue">
            <CheckSquare className="w-5 h-5" />
            <h3 className="font-bold text-base">
              Checklist Inspeksi Harian Kampus
            </h3>
          </div>
          <div className="space-y-4">
            {DAILY_CHECKLIST_ITEMS.map((group) => (
              <div
                key={group.area}
                className="border border-black/10 rounded-lg p-3.5 bg-[#F9FBFD]"
              >
                <div className="font-semibold text-sm text-ugm-blue mb-2">
                  {group.area}
                </div>
                <ul className="space-y-1.5 text-xs text-black/80 list-disc pl-4">
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* ITSM & SLA Matrix */}
        <div className="space-y-5">
          <div className="bg-white border border-black/12 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-ugm-blue">
              <FileSpreadsheet className="w-5 h-5" />
              <h3 className="font-bold text-base">
                Referensi Jenis Aktivitas (ITSM)
              </h3>
            </div>
            <div className="divide-y divide-black/10">
              {ACTIVITY_TYPES.map((act) => (
                <div key={act.value} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="text-xs font-bold text-black">
                    {act.label}
                  </div>
                  <div className="text-xs text-black/70 mt-0.5">
                    {act.description}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-black/12 rounded-xl p-5 space-y-3">
            <h3 className="font-bold text-base text-ugm-blue">
              Standar Prioritas &amp; Target SLA
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TASK_PRIORITIES.map((p) => (
                <div
                  key={p.value}
                  className="border border-black/10 rounded-lg p-3 bg-[#F9FBFD]"
                >
                  <div className="text-xs font-bold text-black">{p.label}</div>
                  <div className="text-xs text-ugm-blue font-medium mt-0.5">
                    {p.slaTarget}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Typography & Palette Note */}
      <div className="bg-white border border-black/12 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-ugm-blue">
          <Type className="w-5 h-5" />
          <h3 className="font-bold text-base">
            Identitas Visual UGM (Palet Warna &amp; Font Gama Sans / Gama Serif)
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="flex items-center gap-3 p-3 rounded-lg border border-black/10">
            <div className="w-9 h-9 rounded-md bg-ugm-blue shrink-0" />
            <div>
              <div className="font-bold">Biru UGM (#004266)</div>
              <div className="text-black/65">C100 M035 Y000 K060</div>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg border border-black/10">
            <div className="w-9 h-9 rounded-md bg-ugm-gold border border-black/15 shrink-0" />
            <div>
              <div className="font-bold">Kuning Emas UGM (#FFD100)</div>
              <div className="text-black/65">C000 M018 Y100 K000</div>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg border border-black/10">
            <div className="w-9 h-9 rounded-md bg-black shrink-0" />
            <div>
              <div className="font-bold">Hitam (#000000)</div>
              <div className="text-black/65">C000 M000 Y000 K100</div>
            </div>
          </div>
        </div>
        <p className="text-xs text-black/75 leading-relaxed">
          CSS aplikasi sudah dikonfigurasi dengan{' '}
          <code className="bg-black/5 px-1 rounded">@font-face</code> untuk{' '}
          <strong>Gama Sans</strong> dan <strong>Gama Serif</strong>. Jika Anda
          memiliki file font resmi dari Humas UGM (<code className="bg-black/5 px-1 rounded">brand.ugm.ac.id</code>),
          cukup salin ke folder{' '}
          <code className="bg-black/5 px-1 rounded">public/fonts/</code> dengan
          nama{' '}
          <code className="bg-black/5 px-1 rounded">
            GamaSans-Regular.woff2/.ttf
          </code>
          ,{' '}
          <code className="bg-black/5 px-1 rounded">
            GamaSans-Bold.woff2/.ttf
          </code>
          ,{' '}
          <code className="bg-black/5 px-1 rounded">
            GamaSerif-Regular.woff2/.ttf
          </code>
          , dan{' '}
          <code className="bg-black/5 px-1 rounded">
            GamaSerif-Bold.woff2/.ttf
          </code>
          .
        </p>
      </div>
    </div>
  );
}
