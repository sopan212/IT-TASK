import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Edit2,
  MapPin,
  RotateCcw,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import {
  ACTIVITY_TYPES,
  DEPARTMENT_GROUPS,
  OTHER_REQUESTER_UNITS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TECHNICAL_CATEGORIES,
} from '../constants/itReference';
import type { ITTask, TaskPriority, TaskStatus } from '../types/task';

interface TaskTableProps {
  tasks: ITTask[];
  periodKey: string;
  searchQuery: string;
  onSearchChange: (v: string) => void;
  statusFilter: string;
  onStatusFilterChange: (v: string) => void;
  categoryFilter: string;
  onCategoryFilterChange: (v: string) => void;
  activityFilter: string;
  onActivityFilterChange: (v: string) => void;
  departmentFilter: string;
  onDepartmentFilterChange: (v: string) => void;
  onEdit: (task: ITTask) => void;
  onDuplicate: (task: ITTask) => void;
  onDelete: (task: ITTask) => void;
  onQuickStatusChange: (id: string, status: TaskStatus) => void;
  onViewPhoto: (task: ITTask) => void;
  onResetFilters: () => void;
}

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  Critical: 'bg-red-100 text-red-900 border-red-300',
  High: 'bg-ugm-gold-soft text-black border-ugm-gold-dark/60',
  Medium: 'bg-ugm-blue-soft text-ugm-blue border-ugm-blue/25',
  Low: 'bg-black/5 text-black/75 border-black/15',
};

const STATUS_STYLE: Record<TaskStatus, string> = {
  Open: 'bg-red-50 text-red-800 border-red-200',
  'In Progress': 'bg-ugm-blue-soft text-ugm-blue border-ugm-blue/25',
  Pending: 'bg-ugm-gold-soft text-amber-950 border-ugm-gold-dark/50',
  Resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Closed: 'bg-black text-white border-black',
};

export function TaskTable({
  tasks,
  periodKey,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  activityFilter,
  onActivityFilterChange,
  departmentFilter,
  onDepartmentFilterChange,
  onEdit,
  onDuplicate,
  onDelete,
  onQuickStatusChange,
  onViewPhoto,
  onResetFilters,
}: TaskTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10); // 0 means show all

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    activityFilter !== 'ALL' ||
    departmentFilter !== 'ALL';

  useEffect(() => {
    setCurrentPage(1);
  }, [
    periodKey,
    searchQuery,
    statusFilter,
    categoryFilter,
    activityFilter,
    departmentFilter,
    pageSize,
  ]);

  const totalItems = tasks.length;
  const effectivePageSize = pageSize === 0 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectivePageSize));
  const safePage = Math.min(currentPage, totalPages);

  const startIndex = (safePage - 1) * effectivePageSize;
  const endIndex = Math.min(startIndex + effectivePageSize, totalItems);

  const paginatedTasks = useMemo(
    () => (pageSize === 0 ? tasks : tasks.slice(startIndex, endIndex)),
    [tasks, pageSize, startIndex, endIndex]
  );

  return (
    <div className="bg-white border border-black/12 rounded-xl shadow-2xs overflow-hidden">
      {/* Filter Toolbar */}
      <div className="p-4 border-b border-black/10 bg-[#FAFBFD] flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-black/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari ID log, judul tugas, ruangan, pelapor, atau solusi..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-black/20 rounded-lg focus:outline-none focus:border-ugm-blue"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="px-2.5 py-2 text-xs bg-white border border-black/20 rounded-lg focus:outline-none focus:border-ugm-blue"
          >
            <option value="ALL">Semua Status</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
            className="px-2.5 py-2 text-xs bg-white border border-black/20 rounded-lg focus:outline-none focus:border-ugm-blue"
          >
            <option value="ALL">Semua Kategori</option>
            {TECHNICAL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={activityFilter}
            onChange={(e) => onActivityFilterChange(e.target.value)}
            className="px-2.5 py-2 text-xs bg-white border border-black/20 rounded-lg focus:outline-none focus:border-ugm-blue"
          >
            <option value="ALL">Semua Aktivitas</option>
            {ACTIVITY_TYPES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.value}
              </option>
            ))}
          </select>

          <select
            value={departmentFilter}
            onChange={(e) => onDepartmentFilterChange(e.target.value)}
            className="px-2.5 py-2 text-xs bg-white border border-black/20 rounded-lg focus:outline-none focus:border-ugm-blue"
          >
            <option value="ALL">Semua Bagian / Dept</option>
            <optgroup label="Bagian / Departemen">
              {DEPARTMENT_GROUPS.map((g) => (
                <option key={g.name} value={g.name}>
                  {g.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Sub-Bagian">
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

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-black/20 bg-white hover:bg-ugm-blue-soft text-xs font-semibold text-ugm-blue cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Empty State */}
      {tasks.length === 0 ? (
        <div className="p-8 sm:p-12 text-center space-y-2.5">
          <p className="text-sm font-semibold text-black">
            Belum ada catatan tugas untuk filter / periode ini.
          </p>
          <p className="text-xs text-black/60">
            Ketuk tombol <strong>+ Catat</strong> untuk mencatat pekerjaan IT
            Support harian Anda.
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ugm-blue-soft text-ugm-blue text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Semua Filter</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile-First Card List (< md) */}
          <div className="md:hidden divide-y divide-black/10">
            {paginatedTasks.map((task) => {
              const priorityLabel =
                TASK_PRIORITIES.find((p) => p.value === task.priority)?.value ??
                task.priority;

              return (
                <article key={task.id} className="p-4 space-y-3 bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-ugm-blue">
                        {task.ticketCode}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${PRIORITY_STYLE[task.priority]}`}
                      >
                        {priorityLabel}
                      </span>
                    </div>
                    <span className="text-[11px] text-black/65 tabular-nums shrink-0">
                      {task.taskDate} • {task.durationMinutes}m
                    </span>
                  </div>

                  <div>
                    <h3 className="font-semibold text-sm text-black leading-snug">
                      {task.title}
                    </h3>
                    {task.description && (
                      <p className="text-xs text-black/70 mt-1 line-clamp-2">
                        {task.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-ugm-blue-soft text-ugm-blue font-semibold">
                      {task.category}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-black/5 text-black/75 font-medium">
                      {task.activityType}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-black/80">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-ugm-blue shrink-0" />
                      <span className="truncate">{task.location || '-'}</span>
                    </div>
                    {(task.requesterName || task.requesterUnit) && (
                      <div className="flex items-center gap-1.5 text-black/70">
                        <User className="w-3.5 h-3.5 text-black/50 shrink-0" />
                        <span className="truncate">
                          {task.requesterName || '-'}
                          {task.requesterUnit ? ` (${task.requesterUnit})` : ''}
                        </span>
                      </div>
                    )}
                  </div>

                  {task.resolutionNotes && (
                    <p className="text-xs bg-emerald-50/80 border border-emerald-200 text-emerald-950 rounded-lg px-2.5 py-2">
                      <strong>Solusi:</strong> {task.resolutionNotes}
                    </p>
                  )}

                  {(task.photoThumb || task.completionPhoto) && (
                    <button
                      type="button"
                      onClick={() => onViewPhoto(task)}
                      className="w-full relative rounded-lg overflow-hidden border border-black/15 cursor-pointer group block"
                    >
                      <img
                        src={task.photoThumb || task.completionPhoto}
                        alt={`Foto ${task.ticketCode}`}
                        className="w-full h-36 object-cover"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/75 text-white text-[11px] font-medium">
                        <Camera className="w-3 h-3" />
                        <span>Lihat Foto</span>
                      </span>
                    </button>
                  )}

                  <div className="pt-1 flex items-center justify-between gap-2">
                    <select
                      value={task.status}
                      onChange={(e) =>
                        onQuickStatusChange(
                          task.id,
                          e.target.value as TaskStatus
                        )
                      }
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer focus:outline-none ${STATUS_STYLE[task.status]}`}
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onDuplicate(task)}
                        className="min-h-[38px] min-w-[38px] p-2 rounded-lg border border-black/15 text-black/75 hover:bg-black/5 inline-flex items-center justify-center cursor-pointer"
                        title="Duplikat tugas"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(task)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-black/15 text-ugm-blue hover:bg-ugm-blue hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(task)}
                        className="min-h-[38px] min-w-[38px] p-2 rounded-lg border border-black/15 text-red-700 hover:bg-red-600 hover:text-white inline-flex items-center justify-center cursor-pointer"
                        title="Hapus log"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-ugm-blue text-white text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">ID &amp; Waktu</th>
                  <th className="py-3 px-4 font-semibold">Tugas &amp; Solusi</th>
                  <th className="py-3 px-4 font-semibold">Klasifikasi</th>
                  <th className="py-3 px-4 font-semibold">Lokasi &amp; Pelapor</th>
                  <th className="py-3 px-4 font-semibold">Foto</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10 text-xs">
                {paginatedTasks.map((task) => {
                  const priorityLabel =
                    TASK_PRIORITIES.find((p) => p.value === task.priority)
                      ?.value ?? task.priority;

                  return (
                    <tr
                      key={task.id}
                      className="hover:bg-ugm-blue-soft/35 transition-colors align-top"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-ugm-blue">
                          {task.ticketCode}
                        </div>
                        <div className="text-black/75 mt-0.5 tabular-nums">
                          {task.taskDate}
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-black/55 mt-0.5 tabular-nums">
                          <Clock className="w-3 h-3" />
                          <span>
                            {task.startTime}–{task.endTime} ({task.durationMinutes}m)
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 min-w-[240px] max-w-md">
                        <div className="font-semibold text-sm text-black">
                          {task.title}
                        </div>
                        {task.description && (
                          <p className="text-black/70 mt-1 line-clamp-2">
                            {task.description}
                          </p>
                        )}
                        {task.resolutionNotes && (
                          <p className="mt-1.5 text-[11px] bg-emerald-50/70 border border-emerald-200/80 text-emerald-950 rounded px-2 py-1">
                            <strong>Solusi:</strong> {task.resolutionNotes}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap space-y-1.5">
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded bg-ugm-blue-soft text-ugm-blue font-semibold text-[11px]">
                            {task.category}
                          </span>
                        </div>
                        <div className="text-[11px] text-black/75 font-medium">
                          {task.activityType}
                        </div>
                        <div>
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${PRIORITY_STYLE[task.priority]}`}
                          >
                            {priorityLabel}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 min-w-[170px] space-y-1">
                        <div className="flex items-start gap-1.5 text-black/85">
                          <MapPin className="w-3.5 h-3.5 text-ugm-blue shrink-0 mt-0.5" />
                          <span>{task.location || '-'}</span>
                        </div>
                        {(task.requesterName || task.requesterUnit) && (
                          <div className="flex items-start gap-1.5 text-black/70">
                            <User className="w-3.5 h-3.5 text-black/50 shrink-0 mt-0.5" />
                            <span>
                              {task.requesterName || '-'}
                              {task.requesterUnit ? ` (${task.requesterUnit})` : ''}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {(task.photoThumb || task.completionPhoto) ? (
                          <button
                            type="button"
                            onClick={() => onViewPhoto(task)}
                            className="w-14 h-10 rounded-md overflow-hidden border border-black/20 hover:ring-2 hover:ring-ugm-blue cursor-pointer block"
                            title="Lihat foto bukti"
                          >
                            <img
                              src={task.photoThumb || task.completionPhoto}
                              alt={`Foto ${task.ticketCode}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ) : (
                          <span className="text-black/35 text-[11px]">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          value={task.status}
                          onChange={(e) =>
                            onQuickStatusChange(
                              task.id,
                              e.target.value as TaskStatus
                            )
                          }
                          className={`px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer focus:outline-none ${STATUS_STYLE[task.status]}`}
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onDuplicate(task)}
                            className="p-1.5 rounded-lg border border-black/15 text-black/75 hover:bg-black/5 transition-colors cursor-pointer"
                            title="Duplikat log"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(task)}
                            className="p-1.5 rounded-lg border border-black/15 text-ugm-blue hover:bg-ugm-blue hover:text-white transition-colors cursor-pointer"
                            title="Edit log"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(task)}
                            className="p-1.5 rounded-lg border border-black/15 text-red-700 hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
                            title="Hapus log"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-4 py-3 border-t border-black/10 bg-[#FAFBFD] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 text-black/75">
              <span className="tabular-nums">
                Menampilkan{' '}
                <strong>
                  {startIndex + 1}–{endIndex}
                </strong>{' '}
                dari <strong>{totalItems}</strong> tugas
              </span>

              <label className="inline-flex items-center gap-1.5 text-black/70">
                <span>Per halaman:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="px-2 py-1 bg-white border border-black/20 rounded-md text-xs font-semibold text-black focus:outline-none focus:border-ugm-blue"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={0}>Semua</option>
                </select>
              </label>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-black/20 bg-white hover:bg-ugm-blue-soft disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-black cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Sebelumnya</span>
                </button>

                <span className="tabular-nums font-semibold text-ugm-blue px-2">
                  Hal {safePage} / {totalPages}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={safePage >= totalPages}
                  className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-black/20 bg-white hover:bg-ugm-blue-soft disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-black cursor-pointer"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
