import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Edit2,
  FileSpreadsheet,
  FileUp,
  HardDrive,
  History,
  Loader2,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  ASSET_CATEGORIES,
  ASSET_CONDITIONS,
  DEPARTMENT_GROUPS,
  OTHER_REQUESTER_UNITS,
  matchesDepartmentFilter,
} from '../constants/itReference';
import { fetchTasksByAsset } from '../services/taskService';
import type { AssetCondition, ITAsset } from '../types/asset';
import type { ITTask } from '../types/task';
import type { PhotoPreviewItem } from './PhotoPreviewModal';

interface AssetsViewProps {
  assets: ITAsset[];
  tasks: ITTask[];
  onAddAsset: () => void;
  onEditAsset: (asset: ITAsset) => void;
  onDeleteAsset: (asset: ITAsset) => void;
  onOpenImport: () => void;
  onExportAssets: (filtered: ITAsset[]) => Promise<void>;
  onViewPhoto: (item: PhotoPreviewItem) => void;
}

const CONDITION_STYLE: Record<AssetCondition, string> = {
  Baik: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Perlu Perawatan': 'bg-ugm-gold-soft text-amber-950 border-ugm-gold-dark/50',
  Rusak: 'bg-red-50 text-red-800 border-red-200',
  'Servis Vendor': 'bg-ugm-blue-soft text-ugm-blue border-ugm-blue/25',
  Retired: 'bg-black/10 text-black/70 border-black/20',
};

export function AssetsView({
  assets,
  tasks,
  onAddAsset,
  onEditAsset,
  onDeleteAsset,
  onOpenImport,
  onExportAssets,
  onViewPhoto,
}: AssetsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [conditionFilter, setConditionFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [historyAsset, setHistoryAsset] = useState<ITAsset | null>(null);
  const [historyTasks, setHistoryTasks] = useState<ITTask[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    categoryFilter !== 'ALL' ||
    conditionFilter !== 'ALL' ||
    departmentFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setConditionFilter('ALL');
    setDepartmentFilter('ALL');
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, conditionFilter, departmentFilter, pageSize]);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assets.filter((a) => {
      if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
      if (conditionFilter !== 'ALL' && a.condition !== conditionFilter)
        return false;
      if (!matchesDepartmentFilter(a.department, departmentFilter)) return false;
      if (!q) return true;
      const hay = [
        a.assetCode,
        a.deviceName,
        a.brandModel,
        a.serialNumber,
        a.location,
        a.department,
        a.assignedTo,
        a.specsNotes,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [assets, searchQuery, categoryFilter, conditionFilter, departmentFilter]);

  const totalItems = filteredAssets.length;
  const effectivePageSize = pageSize === 0 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectivePageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * effectivePageSize;
  const endIndex = Math.min(startIndex + effectivePageSize, totalItems);

  const paginatedAssets = useMemo(
    () =>
      pageSize === 0
        ? filteredAssets
        : filteredAssets.slice(startIndex, endIndex),
    [filteredAssets, pageSize, startIndex, endIndex]
  );

  const getLinkedTasks = (asset: ITAsset) => {
    const code = asset.assetCode.trim().toLowerCase();
    const sn = asset.serialNumber.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.assetId && t.assetId === asset.id) return true;
      const tag = (t.assetTag || '').trim().toLowerCase();
      if (!tag) return false;
      return (
        (code && tag.includes(code)) || (sn && sn.length >= 4 && tag.includes(sn))
      );
    });
  };

  const openHistoryModal = async (asset: ITAsset) => {
    setHistoryAsset(asset);
    const localMatches = getLinkedTasks(asset);
    setHistoryTasks(localMatches);
    setHistoryLoading(true);
    try {
      const remoteMatches = await fetchTasksByAsset(asset.assetCode, asset.id);
      const merged = new Map<string, ITTask>();
      remoteMatches.forEach((t) => merged.set(t.id, t));
      localMatches.forEach((t) => {
        if (!merged.has(t.id)) merged.set(t.id, t);
      });
      const list = Array.from(merged.values()).sort((a, b) => {
        if (a.taskDate !== b.taskDate) return b.taskDate.localeCompare(a.taskDate);
        return b.startTime.localeCompare(a.startTime);
      });
      setHistoryTasks(list);
    } catch {
      // Keep local matches if offline/query fails
    } finally {
      setHistoryLoading(false);
    }
  };

  const countOk = assets.filter((a) => a.condition === 'Baik').length;
  const countWarn = assets.filter(
    (a) => a.condition === 'Perlu Perawatan' || a.condition === 'Rusak'
  ).length;
  const countVendor = assets.filter(
    (a) => a.condition === 'Servis Vendor'
  ).length;

  const handleExport = async () => {
    setExporting(true);
    try {
      await onExportAssets(filteredAssets);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-black/12 rounded-xl p-3.5 sm:p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-black/60">
            Total Aset IT
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-black">
            {assets.length}
          </div>
        </div>
        <div className="bg-white border border-black/12 rounded-xl p-3.5 sm:p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            Kondisi Baik
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700">
            {countOk}
          </div>
        </div>
        <div className="bg-white border border-black/12 rounded-xl p-3.5 sm:p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
            Perlu Rawat / Rusak
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-amber-800">
            {countWarn}
          </div>
        </div>
        <div className="bg-white border border-black/12 rounded-xl p-3.5 sm:p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ugm-blue">
            Servis Vendor
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-ugm-blue">
            {countVendor}
          </div>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="bg-white border border-black/12 rounded-xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <HardDrive className="w-5 h-5 text-ugm-blue shrink-0" />
          <div>
            <h2 className="text-sm sm:text-base font-bold text-ugm-blue">
              Inventaris Data Aset IT
            </h2>
            <p className="text-[11px] text-black/60">
              Terhubung dengan Log Pekerjaan &amp; Import Google Form (.csv / .xlsx)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={onOpenImport}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-ugm-blue text-ugm-blue hover:bg-ugm-blue-soft text-xs font-bold cursor-pointer"
          >
            <FileUp className="w-4 h-4" />
            <span>Import CSV / Excel</span>
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={exporting || filteredAssets.length === 0}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-ugm-gold hover:bg-ugm-gold-dark disabled:opacity-50 text-black text-xs font-bold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{exporting ? 'Menyiapkan...' : 'Export Aset'}</span>
          </button>

          <button
            type="button"
            onClick={onAddAsset}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-ugm-blue hover:bg-ugm-blue-dark text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Aset</span>
          </button>
        </div>
      </div>

      {/* Filter & List Container */}
      <div className="bg-white border border-black/12 rounded-xl shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-black/10 bg-[#FAFBFD] flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-black/45 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode aset, nama perangkat, merk, serial number, ruangan, PIC..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-black/20 rounded-lg focus:outline-none focus:border-ugm-blue"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-2 text-xs bg-white border border-black/20 rounded-lg focus:outline-none focus:border-ugm-blue"
            >
              <option value="ALL">Semua Kategori</option>
              {ASSET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value)}
              className="px-2.5 py-2 text-xs bg-white border border-black/20 rounded-lg focus:outline-none focus:border-ugm-blue"
            >
              <option value="ALL">Semua Kondisi</option>
              {ASSET_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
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
              onClick={resetFilters}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-black/20 bg-white hover:bg-ugm-blue-soft text-xs font-semibold text-ugm-blue cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {filteredAssets.length === 0 ? (
          <div className="p-8 sm:p-12 text-center space-y-2.5">
            <p className="text-sm font-semibold text-black">
              Belum ada data aset IT untuk filter ini.
            </p>
            <p className="text-xs text-black/60">
              Klik <strong>Import CSV / Excel</strong> untuk mengimpor hasil
              Google Form, atau klik <strong>+ Tambah Aset</strong> untuk input
              manual.
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ugm-blue-soft text-ugm-blue text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Semua Filter</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card List (< md) */}
            <div className="md:hidden divide-y divide-black/10">
              {paginatedAssets.map((asset) => {
                const linked = getLinkedTasks(asset);
                return (
                  <article key={asset.id} className="p-4 space-y-2.5 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-ugm-blue">
                        {asset.assetCode}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${CONDITION_STYLE[asset.condition]}`}
                      >
                        {asset.condition}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-semibold text-sm text-black">
                        {asset.deviceName}
                      </h3>
                      {asset.brandModel && (
                        <div className="text-xs text-black/70">
                          {asset.brandModel}
                          {asset.serialNumber ? ` • S/N: ${asset.serialNumber}` : ''}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-ugm-blue-soft text-ugm-blue font-semibold">
                        {asset.category}
                      </span>
                      {asset.purchaseDate && (
                        <span className="px-2 py-0.5 rounded bg-black/5 text-black/70">
                          Pengadaan: {asset.purchaseDate}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 text-xs text-black/80">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-ugm-blue shrink-0" />
                        <span>
                          {asset.location || '-'}
                          {asset.department ? ` • ${asset.department}` : ''}
                        </span>
                      </div>
                      {asset.assignedTo && (
                        <div className="flex items-center gap-1.5 text-black/70">
                          <User className="w-3.5 h-3.5 text-black/50 shrink-0" />
                          <span>PIC: {asset.assignedTo}</span>
                        </div>
                      )}
                    </div>

                    {(asset.photoThumb || asset.assetPhoto) && (
                      <button
                        type="button"
                        onClick={() =>
                          onViewPhoto({
                            code: asset.assetCode,
                            dateOrMeta: asset.category,
                            title: asset.deviceName,
                            location: asset.location,
                            statusLabel: asset.condition,
                            photoUrl: asset.photoThumb || asset.assetPhoto || '',
                            photoId: asset.photoId,
                          })
                        }
                        className="w-full relative rounded-lg overflow-hidden border border-black/15 cursor-pointer block"
                      >
                        <img
                          src={asset.photoThumb || asset.assetPhoto}
                          alt={asset.deviceName}
                          className="w-full h-36 object-cover"
                        />
                        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded bg-black/75 text-white text-[11px]">
                          <Camera className="w-3 h-3" />
                          <span>Lihat Foto</span>
                        </span>
                      </button>
                    )}

                    <div className="pt-1 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openHistoryModal(asset)}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/5 hover:bg-ugm-blue-soft text-xs font-semibold text-ugm-blue cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>Riwayat ({linked.length})</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEditAsset(asset)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-black/15 text-ugm-blue hover:bg-ugm-blue hover:text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAsset(asset)}
                          className="min-h-[38px] min-w-[38px] p-2 rounded-lg border border-black/15 text-red-700 hover:bg-red-600 hover:text-white inline-flex items-center justify-center cursor-pointer"
                          title="Hapus aset"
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
                    <th className="py-3 px-4 font-semibold">Kode &amp; S/N</th>
                    <th className="py-3 px-4 font-semibold">Perangkat &amp; Spek</th>
                    <th className="py-3 px-4 font-semibold">Lokasi &amp; Bagian</th>
                    <th className="py-3 px-4 font-semibold">Kondisi</th>
                    <th className="py-3 px-4 font-semibold">Foto</th>
                    <th className="py-3 px-4 font-semibold">Riwayat</th>
                    <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10 text-xs">
                  {paginatedAssets.map((asset) => {
                    const linked = getLinkedTasks(asset);
                    return (
                      <tr
                        key={asset.id}
                        className="hover:bg-ugm-blue-soft/35 transition-colors align-top"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono font-bold text-ugm-blue">
                            {asset.assetCode}
                          </div>
                          {asset.serialNumber && (
                            <div className="text-[11px] text-black/65 font-mono mt-0.5">
                              S/N: {asset.serialNumber}
                            </div>
                          )}
                          {asset.purchaseDate && (
                            <div className="text-[11px] text-black/55 mt-0.5">
                              Pengadaan: {asset.purchaseDate}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 min-w-[220px] max-w-md">
                          <div className="font-semibold text-sm text-black">
                            {asset.deviceName}
                          </div>
                          <div className="text-black/75 mt-0.5">
                            {asset.brandModel || '-'}{' '}
                            <span className="inline-block ml-1 px-1.5 py-0.5 rounded bg-ugm-blue-soft text-ugm-blue text-[10px] font-semibold">
                              {asset.category}
                            </span>
                          </div>
                          {asset.specsNotes && (
                            <p className="text-[11px] text-black/65 mt-1 line-clamp-2">
                              {asset.specsNotes}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 min-w-[180px] space-y-1">
                          <div className="flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-ugm-blue shrink-0 mt-0.5" />
                            <span>{asset.location || '-'}</span>
                          </div>
                          <div className="text-[11px] text-black/70">
                            {asset.department || '-'}
                            {asset.assignedTo ? ` • PIC: ${asset.assignedTo}` : ''}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[11px] font-bold ${CONDITION_STYLE[asset.condition]}`}
                          >
                            {asset.condition}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {(asset.photoThumb || asset.assetPhoto) ? (
                            <button
                              type="button"
                              onClick={() =>
                                onViewPhoto({
                                  code: asset.assetCode,
                                  dateOrMeta: asset.category,
                                  title: asset.deviceName,
                                  location: asset.location,
                                  statusLabel: asset.condition,
                                  photoUrl:
                                    asset.photoThumb || asset.assetPhoto || '',
                                  photoId: asset.photoId,
                                })
                              }
                              className="w-14 h-10 rounded-md overflow-hidden border border-black/20 hover:ring-2 hover:ring-ugm-blue cursor-pointer block"
                            >
                              <img
                                src={asset.photoThumb || asset.assetPhoto}
                                alt={asset.deviceName}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ) : (
                            <span className="text-black/35 text-[11px]">—</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openHistoryModal(asset)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/5 hover:bg-ugm-blue-soft text-ugm-blue font-semibold text-[11px] cursor-pointer"
                          >
                            <History className="w-3.5 h-3.5" />
                            <span>{linked.length} log</span>
                          </button>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditAsset(asset)}
                              className="p-1.5 rounded-lg border border-black/15 text-ugm-blue hover:bg-ugm-blue hover:text-white cursor-pointer"
                              title="Edit aset"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteAsset(asset)}
                              className="p-1.5 rounded-lg border border-black/15 text-red-700 hover:bg-red-600 hover:text-white cursor-pointer"
                              title="Hapus aset"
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
                  dari <strong>{totalItems}</strong> aset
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

      {/* Asset Maintenance History Modal */}
      {historyAsset && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4"
          onClick={() => setHistoryAsset(null)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-t-2xl sm:rounded-xl overflow-hidden shadow-xl max-h-[85dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-ugm-blue text-white px-4 py-3.5 flex items-center justify-between border-b-4 border-ugm-gold">
              <div>
                <div className="text-[11px] font-mono text-ugm-gold font-bold">
                  {historyAsset.assetCode}
                </div>
                <div className="text-sm font-bold">
                  Riwayat Perbaikan: {historyAsset.deviceName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryAsset(null)}
                className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5 text-xs">
              {historyLoading && (
                <div className="flex items-center gap-2 text-ugm-blue text-[11px] font-semibold">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Mengambil riwayat lintas seluruh bulan...</span>
                </div>
              )}
              {!historyLoading && historyTasks.length === 0 ? (
                <p className="text-black/65 py-6 text-center">
                  Belum ada catatan tugas yang menautkan kode aset{' '}
                  <strong>{historyAsset.assetCode}</strong>.
                </p>
              ) : (
                historyTasks.map((t) => (
                  <div
                    key={t.id}
                    className="border border-black/12 rounded-lg p-3 bg-[#FAFBFD] space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-ugm-blue">
                        {t.ticketCode} • {t.taskDate}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-black/5 font-semibold">
                        {t.status}
                      </span>
                    </div>
                    <div className="font-semibold text-black">{t.title}</div>
                    {t.resolutionNotes && (
                      <div className="text-emerald-900">
                        Solusi: {t.resolutionNotes}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
