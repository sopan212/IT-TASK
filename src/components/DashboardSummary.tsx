import {
  CheckCircle2,
  ClipboardList,
  Clock,
  AlertCircle,
  Timer,
} from 'lucide-react';
import type { ITTask } from '../types/task';
import {
  ACTIVITY_TYPES,
  DEPARTMENT_GROUPS,
  OTHER_REQUESTER_UNITS,
  TECHNICAL_CATEGORIES,
  normalizeDepartmentGroup,
} from '../constants/itReference';

interface DashboardSummaryProps {
  tasks: ITTask[];
  onQuickFilterStatus: (status: string) => void;
  onQuickFilterDepartment?: (dept: string) => void;
  compactOnMobile?: boolean;
}

export function DashboardSummary({
  tasks,
  onQuickFilterStatus,
  onQuickFilterDepartment,
  compactOnMobile = false,
}: DashboardSummaryProps) {
  const total = tasks.length;
  const resolved = tasks.filter(
    (t) => t.status === 'Resolved' || t.status === 'Closed'
  ).length;
  const active = tasks.filter(
    (t) => t.status === 'Open' || t.status === 'In Progress'
  ).length;
  const pending = tasks.filter((t) => t.status === 'Pending').length;

  const totalMinutes = tasks.reduce((sum, t) => sum + (t.durationMinutes || 0), 0);
  const avgMinutes = total > 0 ? Math.round(totalMinutes / total) : 0;
  const completionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
  const totalHours = (totalMinutes / 60).toFixed(1);

  const categoryCounts = TECHNICAL_CATEGORIES.map((cat) => {
    const count = tasks.filter((t) => t.category === cat).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return { cat, count, pct };
  }).sort((a, b) => b.count - a.count);

  const activityCounts = ACTIVITY_TYPES.map((act) => {
    const count = tasks.filter((t) => t.activityType === act.value).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return { ...act, count, pct };
  });

  const knownDepts = [
    ...DEPARTMENT_GROUPS.map((g) => g.name),
    ...OTHER_REQUESTER_UNITS,
  ];
  const deptCounts = knownDepts
    .map((dept) => {
      const count = tasks.filter(
        (t) => normalizeDepartmentGroup(t.requesterUnit) === dept
      ).length;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return { dept, count, pct };
    })
    .filter((d) => DEPARTMENT_GROUPS.some((g) => g.name === d.dept) || d.count > 0)
    .sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* KPI Cards: 2x2 on mobile, 4-col on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-black/12 rounded-xl p-3.5 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-black/60">
              Total Tugas
            </span>
            <span className="p-1.5 sm:p-2 rounded-lg bg-ugm-blue-soft text-ugm-blue shrink-0">
              <ClipboardList className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="mt-2 sm:mt-3 text-2xl sm:text-3xl font-bold tabular-nums text-black">
            {total}
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-center gap-1.5 text-[11px] sm:text-xs text-black/65">
            <button
              type="button"
              onClick={() => onQuickFilterStatus('Open')}
              className="hover:underline text-ugm-blue font-medium cursor-pointer"
            >
              {active} aktif
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => onQuickFilterStatus('Pending')}
              className="hover:underline text-amber-700 font-medium cursor-pointer"
            >
              {pending} pending
            </button>
          </div>
        </div>

        <div className="bg-white border border-black/12 rounded-xl p-3.5 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-black/60">
              Penyelesaian
            </span>
            <span className="p-1.5 sm:p-2 rounded-lg bg-emerald-50 text-emerald-700 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="mt-2 sm:mt-3 text-2xl sm:text-3xl font-bold tabular-nums text-black">
            {completionRate}%
          </div>
          <div className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs text-black/65 truncate">
            {resolved} / {total} selesai
          </div>
        </div>

        <div className="bg-white border border-black/12 rounded-xl p-3.5 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-black/60">
              Rata-Rata MTTR
            </span>
            <span className="p-1.5 sm:p-2 rounded-lg bg-ugm-gold-soft text-black shrink-0">
              <Timer className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="mt-2 sm:mt-3 text-2xl sm:text-3xl font-bold tabular-nums text-black">
            {avgMinutes} <span className="text-sm sm:text-base font-medium">mnt</span>
          </div>
          <div className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs text-black/65 truncate">
            Per penanganan tugas
          </div>
        </div>

        <div className="bg-white border border-black/12 rounded-xl p-3.5 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-black/60">
              Total Jam Kerja
            </span>
            <span className="p-1.5 sm:p-2 rounded-lg bg-black text-ugm-gold shrink-0">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </span>
          </div>
          <div className="mt-2 sm:mt-3 text-2xl sm:text-3xl font-bold tabular-nums text-black">
            {totalHours} <span className="text-sm sm:text-base font-medium">jam</span>
          </div>
          <div className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs text-black/65 truncate">
            {totalMinutes} menit tercatat
          </div>
        </div>
      </div>

      {/* Distribution Panels (hidden on mobile in Logbook tab; full view in KPI tab) */}
      <div
        className={`grid-cols-1 lg:grid-cols-3 gap-4 ${
          compactOnMobile ? 'hidden sm:grid' : 'grid'
        }`}
      >
        {/* Technical Category Breakdown */}
        <div className="bg-white border border-black/12 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-ugm-blue">
              Distribusi Kategori Teknis
            </h2>
            <span className="text-xs text-black/55">Periode aktif</span>
          </div>
          <div className="space-y-3">
            {categoryCounts.map(({ cat, count, pct }) => (
              <div key={cat} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-black">{cat}</span>
                  <span className="tabular-nums text-black/70">
                    {count} tugas ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-black/8 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-ugm-blue rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ITSM Activity Breakdown */}
        <div className="bg-white border border-black/12 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-ugm-blue">
              Klasifikasi Aktivitas (ITSM)
            </h2>
            <span className="text-xs text-black/55">Standar Laporan</span>
          </div>
          <div className="space-y-3">
            {activityCounts.map(({ value, label, count, pct }) => (
              <div key={value} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-black">{label}</span>
                  <span className="tabular-nums text-black/70">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-black/8 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-ugm-gold rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {active + pending > 0 && (
            <div className="mt-4 pt-3 border-t border-black/10 flex items-center gap-2 text-xs text-black/75">
              <AlertCircle className="w-4 h-4 text-ugm-blue shrink-0" />
              <span>
                Terdapat <strong>{active + pending} tugas</strong> belum selesai
                yang akan masuk ke sheet <em>Tindak Lanjut &amp; Pending</em> saat
                export Excel.
              </span>
            </div>
          )}
        </div>

        {/* Department / Bagian Breakdown */}
        <div className="bg-white border border-black/12 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-ugm-blue">
              Distribusi Bagian / Departemen
            </h2>
            <span className="text-xs text-black/55">MBA UGM Jakarta</span>
          </div>
          <div className="space-y-3">
            {deptCounts.map(({ dept, count, pct }) => (
              <button
                key={dept}
                type="button"
                onClick={() => onQuickFilterDepartment?.(dept)}
                className="w-full text-left space-y-1 group cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-black group-hover:text-ugm-blue truncate pr-2">
                    {dept}
                  </span>
                  <span className="tabular-nums text-black/70 shrink-0">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-black/8 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-black rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
