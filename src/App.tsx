import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  HardDrive,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALLOWED_ADMIN_EMAIL,
  auth,
  googleProvider,
  isAuthorizedUserEmail,
} from './lib/firebase';
import {
  createTask,
  deleteTask,
  subscribeMonthlyTasks,
  updateTask,
  updateTaskStatus,
} from './services/taskService';
import {
  createAsset,
  createAssetsBatch,
  deleteAsset,
  subscribeAssets,
  updateAsset,
} from './services/assetService';
import type { ITTask, ITTaskInput, TaskStatus } from './types/task';
import type { ITAsset, ITAssetInput } from './types/asset';
import type { MonthlyAISummary } from './services/aiService';
import { matchesDepartmentFilter } from './constants/itReference';
import { LoginView } from './components/LoginView';
import {
  DashboardDistributionPanels,
  DashboardKpiRow,
  DashboardSummary,
} from './components/DashboardSummary';
import { TaskTable } from './components/TaskTable';
import {
  PhotoPreviewModal,
  type PhotoPreviewItem,
} from './components/PhotoPreviewModal';

const AISummaryModal = lazy(() =>
  import('./components/AISummaryModal').then((m) => ({
    default: m.AISummaryModal,
  }))
);

const TaskFormModal = lazy(() =>
  import('./components/TaskFormModal').then((m) => ({
    default: m.TaskFormModal,
  }))
);
const AssetFormModal = lazy(() =>
  import('./components/AssetFormModal').then((m) => ({
    default: m.AssetFormModal,
  }))
);
const AssetImportModal = lazy(() =>
  import('./components/AssetImportModal').then((m) => ({
    default: m.AssetImportModal,
  }))
);
const AssetsView = lazy(() =>
  import('./components/AssetsView').then((m) => ({ default: m.AssetsView }))
);
const ReferenceView = lazy(() =>
  import('./components/ReferenceView').then((m) => ({
    default: m.ReferenceView,
  }))
);

type ActiveTab = 'logbook' | 'assets' | 'dashboard' | 'reference';

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('logbook');
  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthKey());
  const [tasks, setTasks] = useState<ITTask[]>([]);
  const [assets, setAssets] = useState<ITAsset[]>([]);
  const [dbError, setDbError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [activityFilter, setActivityFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ITTask | null>(null);
  const [duplicatingTask, setDuplicatingTask] = useState<ITTask | null>(null);
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<ITAsset | null>(null);
  const [assetImportOpen, setAssetImportOpen] = useState(false);
  const [aiSummaryOpen, setAiSummaryOpen] = useState(false);
  const [previewPhotoItem, setPreviewPhotoItem] =
    useState<PhotoPreviewItem | null>(null);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        if (isAuthorizedUserEmail(firebaseUser.email)) {
          setUser(firebaseUser);
          setAuthError(null);
        } else {
          await signOut(auth);
          setUser(null);
          setAuthError(
            `Akses ditolak untuk ${firebaseUser.email || 'akun ini'}. Aplikasi ini dikunci hanya untuk akun ${ALLOWED_ADMIN_EMAIL || 'administrator terdaftar'}.`
          );
        }
      } else {
        setUser(null);
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setTasks([]);
      return;
    }

    setDbError(null);
    const unsub = subscribeMonthlyTasks(
      monthKey,
      (loaded) => setTasks(loaded),
      (err) => {
        setDbError(
          `Gagal memuat data Firestore: ${err.message}. Pastikan Firestore Rules dan akun login sudah sesuai.`
        );
      }
    );
    return () => unsub();
  }, [user, monthKey]);

  useEffect(() => {
    if (!user) {
      setAssets([]);
      return;
    }

    const unsub = subscribeAssets(
      (loaded) => setAssets(loaded),
      (err) => {
        setDbError(
          `Gagal memuat Data Aset IT: ${err.message}. Pastikan Firestore Rules sudah diperbarui.`
        );
      }
    );
    return () => unsub();
  }, [user]);

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (!isAuthorizedUserEmail(result.user.email)) {
        await signOut(auth);
        setAuthError(
          `Akses ditolak untuk ${result.user.email}. Hanya akun ${ALLOWED_ADMIN_EMAIL} yang diizinkan masuk.`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal login Google';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
      if (activityFilter !== 'ALL' && t.activityType !== activityFilter)
        return false;
      if (!matchesDepartmentFilter(t.requesterUnit, departmentFilter))
        return false;
      if (!q) return true;
      const haystack = [
        t.ticketCode,
        t.title,
        t.description,
        t.location,
        t.requesterName,
        t.requesterUnit,
        t.resolutionNotes,
        t.assetTag,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [
    tasks,
    searchQuery,
    statusFilter,
    categoryFilter,
    activityFilter,
    departmentFilter,
  ]);

  const handleSaveTask = async (data: ITTaskInput, editingId?: string) => {
    if (editingId) {
      await updateTask(editingId, data);
      showToast(`Log ${data.ticketCode} berhasil diperbarui.`);
    } else {
      await createTask(data);
      showToast(`Log ${data.ticketCode} berhasil disimpan.`);
    }
  };

  const handleDeleteTask = (task: ITTask) => {
    setConfirmDialog({
      title: `Hapus Log ${task.ticketCode}?`,
      message: `Catatan tugas "${task.title}" akan dihapus permanen dari database.`,
      onConfirm: async () => {
        await deleteTask(task.id, task.photoId);
        showToast(`Log ${task.ticketCode} dihapus.`);
      },
    });
  };

  const handleQuickStatusChange = async (id: string, status: TaskStatus) => {
    await updateTaskStatus(id, status);
    showToast(`Status diperbarui ke ${status}.`);
  };

  const handleExportExcel = async (aiSummary?: MonthlyAISummary | null) => {
    if (!user) return;
    setExporting(true);
    try {
      const { exportMonthlyReportToExcel } = await import('./utils/exportExcel');
      await exportMonthlyReportToExcel(
        filteredTasks,
        monthKey,
        user.displayName || 'IT Support MBA UGM Jakarta',
        user.email || '',
        aiSummary
      );
      showToast(
        aiSummary
          ? 'Laporan bulanan Excel dengan Ringkasan AI berhasil diunduh.'
          : 'Laporan bulanan Excel berhasil diunduh.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleSaveAsset = async (data: ITAssetInput, editingId?: string) => {
    if (editingId) {
      await updateAsset(editingId, data);
      showToast(`Aset ${data.assetCode} berhasil diperbarui.`);
    } else {
      await createAsset(data);
      showToast(`Aset ${data.assetCode} berhasil ditambahkan.`);
    }
  };

  const handleDeleteAsset = (asset: ITAsset) => {
    setConfirmDialog({
      title: `Hapus Aset ${asset.assetCode}?`,
      message: `Data aset "${asset.deviceName}" akan dihapus permanen.`,
      onConfirm: async () => {
        await deleteAsset(asset.id, asset.photoId);
        showToast(`Aset ${asset.assetCode} dihapus.`);
      },
    });
  };

  const handleImportAssetsBatch = async (items: ITAssetInput[]) => {
    await createAssetsBatch(items);
    showToast(`${items.length} data aset berhasil diimpor ke Firebase.`);
  };

  const handleExportAssetsExcel = async (filteredAssets: ITAsset[]) => {
    if (!user) return;
    const { exportAssetsToExcel } = await import('./utils/assetExcel');
    await exportAssetsToExcel(
      filteredAssets,
      user.displayName || 'IT Support MBA UGM Jakarta',
      user.email || ''
    );
    showToast('File Excel inventaris aset berhasil diunduh.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FA] text-ugm-blue text-sm font-medium">
        Memuat sesi IT Support Logbook...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        onLogin={handleGoogleLogin}
        loading={authLoading}
        errorMessage={authError}
      />
    );
  }

  const sectionMeta: Record<ActiveTab, { title: string; subtitle: string }> = {
    logbook: {
      title: 'Dashboard & Log Pekerjaan',
      subtitle: 'Pantau KPI harian, antrean tugas, dan dokumentasi IT Support',
    },
    assets: {
      title: 'Inventaris Data Aset IT',
      subtitle: 'Kelola perangkat kampus, riwayat perbaikan, dan impor Google Form',
    },
    dashboard: {
      title: 'Ringkasan Analitik & KPI',
      subtitle: 'Distribusi kategori teknis, aktivitas ITSM, dan beban departemen',
    },
    reference: {
      title: 'Referensi IT & SOP Harian',
      subtitle: 'Checklist inspeksi kelas, standar SLA, dan panduan identitas UGM',
    },
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-black flex flex-col lg:pl-64">
      {/* Widescreen Left Sidebar (>= lg) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 bg-ugm-blue text-white border-r border-black/15 z-30">
        <div className="px-5 py-5 border-b-4 border-ugm-gold">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-ugm-gold shrink-0" />
            <span className="text-[11px] font-semibold uppercase tracking-widest text-ugm-gold">
              MBA FEB UGM • Jakarta
            </span>
          </div>
          <h1 className="text-lg font-bold tracking-tight text-white mt-1 leading-snug">
            IT Support Logbook
          </h1>
          <p className="text-[11px] text-white/75 mt-0.5">
            Workspace Operasional &amp; Aset
          </p>
        </div>

        <div className="p-4 border-b border-white/10">
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'assets') {
                setEditingAsset(null);
                setAssetModalOpen(true);
              } else {
                setEditingTask(null);
                setDuplicatingTask(null);
                setModalOpen(true);
              }
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-ugm-gold hover:bg-ugm-gold-dark text-black font-bold text-xs transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>
              {activeTab === 'assets' ? 'Tambah Data Aset' : 'Catat Tugas Baru'}
            </span>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Menu Utama">
          <button
            type="button"
            onClick={() => setActiveTab('logbook')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'logbook'
                ? 'bg-white text-ugm-blue shadow-2xs'
                : 'text-white/85 hover:bg-white/10'
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <ListChecks className="w-4 h-4" />
              <span>Dashboard &amp; Log</span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                activeTab === 'logbook'
                  ? 'bg-ugm-blue-soft text-ugm-blue'
                  : 'bg-white/15 text-white'
              }`}
            >
              {filteredTasks.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('assets')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'assets'
                ? 'bg-white text-ugm-blue shadow-2xs'
                : 'text-white/85 hover:bg-white/10'
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <HardDrive className="w-4 h-4" />
              <span>Data Aset IT</span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                activeTab === 'assets'
                  ? 'bg-ugm-blue-soft text-ugm-blue'
                  : 'bg-white/15 text-white'
              }`}
            >
              {assets.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-white text-ugm-blue shadow-2xs'
                : 'text-white/85 hover:bg-white/10'
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <LayoutDashboard className="w-4 h-4" />
              <span>Analitik &amp; KPI</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reference')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'reference'
                ? 'bg-white text-ugm-blue shadow-2xs'
                : 'text-white/85 hover:bg-white/10'
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <BookOpen className="w-4 h-4" />
              <span>Referensi IT &amp; SOP</span>
            </span>
          </button>
        </nav>

        {/* Bottom Profile & Logout */}
        <div className="p-4 border-t border-white/15 bg-ugm-blue-dark/70 space-y-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">
              {user.displayName || 'IT Support'}
            </div>
            <div className="text-[11px] text-white/70 truncate">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Sesi</span>
          </button>
        </div>
      </aside>

      {/* Desktop Widescreen Top Utility Bar (>= lg) */}
      <div className="hidden lg:flex items-center justify-between gap-4 bg-white border-b border-black/10 px-6 xl:px-8 py-3.5 sticky top-0 z-20">
        <div>
          <h2 className="text-lg font-bold text-ugm-blue leading-tight">
            {sectionMeta[activeTab].title}
          </h2>
          <p className="text-xs text-black/65">
            {sectionMeta[activeTab].subtitle}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-[#F6F8FA] border border-black/12 rounded-lg px-3 py-1.5 text-xs">
            <Calendar className="w-3.5 h-3.5 text-ugm-blue shrink-0" />
            <span className="text-black/70 font-medium">Periode:</span>
            <input
              type="month"
              value={monthKey === 'ALL' ? '' : monthKey}
              onChange={(e) =>
                setMonthKey(e.target.value || getCurrentMonthKey())
              }
              className="bg-white border border-black/15 text-black font-semibold px-2 py-1 rounded text-xs focus:outline-none focus:border-ugm-blue"
            />
            <button
              type="button"
              onClick={() =>
                setMonthKey(monthKey === 'ALL' ? getCurrentMonthKey() : 'ALL')
              }
              className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                monthKey === 'ALL'
                  ? 'bg-ugm-blue text-white border-ugm-blue'
                  : 'bg-white border-black/20 text-black hover:bg-ugm-blue-soft'
              }`}
            >
              {monthKey === 'ALL' ? 'Semua ✓' : 'Semua'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAiSummaryOpen(true)}
            disabled={filteredTasks.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-ugm-blue/25 bg-white hover:bg-ugm-blue-soft disabled:opacity-50 disabled:cursor-not-allowed text-ugm-blue font-semibold text-xs transition-colors cursor-pointer shadow-2xs"
            title="Buat ringkasan eksekutif bulanan dengan AI"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ringkasan AI</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportExcel()}
            disabled={exporting || filteredTasks.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ugm-gold hover:bg-ugm-gold-dark disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold text-xs transition-colors cursor-pointer shadow-2xs"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{exporting ? 'Menyiapkan...' : 'Export Excel (.xlsx)'}</span>
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Institutional Header (< lg) */}
      <header className="lg:hidden bg-ugm-blue text-white border-b-4 border-ugm-gold sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-2 h-2 rounded-full bg-ugm-gold shrink-0" />
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest text-ugm-gold truncate">
                MBA FEB UGM • Jakarta
              </span>
            </div>
            <h1 className="text-base sm:text-xl font-bold tracking-tight text-white leading-tight truncate">
              IT Support Logbook
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:flex flex-col items-end text-right mr-1">
              <span className="text-xs font-semibold text-white">
                {user.displayName || 'IT Support'}
              </span>
              <span className="text-[11px] text-white/75">{user.email}</span>
            </div>

            <button
              type="button"
              onClick={() => setAiSummaryOpen(true)}
              disabled={filteredTasks.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs transition-colors cursor-pointer"
              title="Ringkasan Eksekutif AI"
            >
              <Sparkles className="w-3.5 h-3.5 text-ugm-gold" />
              <span className="hidden sm:inline">AI</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={exporting || filteredTasks.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg bg-ugm-gold hover:bg-ugm-gold-dark disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold text-xs transition-colors cursor-pointer"
              title="Export Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span className="hidden xs:inline sm:inline">
                {exporting ? 'Menyiapkan...' : 'Excel'}
              </span>
              <span className="hidden md:inline">(.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setDuplicatingTask(null);
                setModalOpen(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-ugm-blue hover:bg-ugm-blue-soft font-bold text-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Tugas</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs cursor-pointer"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tablet Navigation & Mobile Period Bar */}
        <div className="bg-ugm-blue-dark/90 border-t border-white/10">
          <div className="max-w-7xl mx-auto px-3.5 sm:px-6 flex flex-wrap items-center justify-between gap-2 py-2">
            <nav className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('logbook')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'logbook'
                    ? 'bg-ugm-gold text-black'
                    : 'text-white/85 hover:bg-white/10'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span>Log Pekerjaan ({filteredTasks.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('assets')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'assets'
                    ? 'bg-ugm-gold text-black'
                    : 'text-white/85 hover:bg-white/10'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>Aset IT ({assets.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'dashboard'
                    ? 'bg-ugm-gold text-black'
                    : 'text-white/85 hover:bg-white/10'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Ringkasan &amp; KPI</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('reference')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'reference'
                    ? 'bg-ugm-gold text-black'
                    : 'text-white/85 hover:bg-white/10'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Referensi IT &amp; SOP</span>
              </button>
            </nav>

            <div className="flex items-center justify-between sm:justify-end gap-2 text-xs w-full sm:w-auto">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-ugm-gold shrink-0" />
                <span className="text-white/80">Periode:</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="month"
                  value={monthKey === 'ALL' ? '' : monthKey}
                  onChange={(e) =>
                    setMonthKey(e.target.value || getCurrentMonthKey())
                  }
                  className="bg-white text-black font-semibold px-2 py-1 rounded text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    setMonthKey(
                      monthKey === 'ALL' ? getCurrentMonthKey() : 'ALL'
                    )
                  }
                  className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                    monthKey === 'ALL'
                      ? 'bg-ugm-gold text-black border-ugm-gold'
                      : 'border-white/30 text-white hover:bg-white/10'
                  }`}
                >
                  {monthKey === 'ALL' ? 'Semua ✓' : 'Semua'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1680px] w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 pb-24 sm:py-6 space-y-4 sm:space-y-5">
        {dbError && (
          <div className="bg-red-50 border border-red-300 text-red-900 rounded-xl p-4 text-xs">
            {dbError}
          </div>
        )}

        {activeTab === 'logbook' && (
          <>
            <DashboardKpiRow
              tasks={tasks}
              onQuickFilterStatus={(st) => {
                setStatusFilter(st);
              }}
            />

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-9 min-w-0">
                <TaskTable
                  tasks={filteredTasks}
                  periodKey={monthKey}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                  categoryFilter={categoryFilter}
                  onCategoryFilterChange={setCategoryFilter}
                  activityFilter={activityFilter}
                  onActivityFilterChange={setActivityFilter}
                  departmentFilter={departmentFilter}
                  onDepartmentFilterChange={setDepartmentFilter}
                  onEdit={(task) => {
                    setDuplicatingTask(null);
                    setEditingTask(task);
                    setModalOpen(true);
                  }}
                  onDuplicate={(task) => {
                    setEditingTask(null);
                    setDuplicatingTask(task);
                    setModalOpen(true);
                  }}
                  onDelete={handleDeleteTask}
                  onQuickStatusChange={handleQuickStatusChange}
                  onResetFilters={() => {
                    setSearchQuery('');
                    setStatusFilter('ALL');
                    setCategoryFilter('ALL');
                    setActivityFilter('ALL');
                    setDepartmentFilter('ALL');
                  }}
                  onViewPhoto={(task) =>
                    setPreviewPhotoItem({
                      code: task.ticketCode,
                      dateOrMeta: task.taskDate,
                      title: task.title,
                      location: task.location,
                      statusLabel: task.status,
                      photoUrl: task.photoThumb || task.completionPhoto || '',
                      photoId: task.photoId,
                    })
                  }
                />
              </div>

              <aside className="hidden sm:block xl:col-span-3">
                <DashboardDistributionPanels
                  tasks={tasks}
                  verticalOnWidescreen
                  onQuickFilterDepartment={(dept) => {
                    setDepartmentFilter((prev) => (prev === dept ? 'ALL' : dept));
                  }}
                />
              </aside>
            </div>
          </>
        )}

        <Suspense
          fallback={
            <div className="p-8 text-center text-xs text-ugm-blue font-semibold">
              Memuat halaman...
            </div>
          }
        >
          {activeTab === 'assets' && (
            <AssetsView
              assets={assets}
              tasks={tasks}
              onAddAsset={() => {
                setEditingAsset(null);
                setAssetModalOpen(true);
              }}
              onEditAsset={(asset) => {
                setEditingAsset(asset);
                setAssetModalOpen(true);
              }}
              onDeleteAsset={handleDeleteAsset}
              onOpenImport={() => setAssetImportOpen(true)}
              onExportAssets={handleExportAssetsExcel}
              onViewPhoto={(item) => setPreviewPhotoItem(item)}
            />
          )}

          {activeTab === 'dashboard' && (
            <DashboardSummary
              tasks={tasks}
              onQuickFilterStatus={(st) => {
                setStatusFilter(st);
                setActiveTab('logbook');
              }}
              onQuickFilterDepartment={(dept) => {
                setDepartmentFilter(dept);
                setActiveTab('logbook');
              }}
            />
          )}

          {activeTab === 'reference' && <ReferenceView />}
        </Suspense>
      </main>

      <Suspense fallback={null}>
        {modalOpen && (
          <TaskFormModal
            isOpen={modalOpen}
            editingTask={editingTask}
            duplicatingTask={duplicatingTask}
            existingTasks={tasks}
            defaultMonthKey={monthKey}
            userEmail={user.email || ''}
            assets={assets}
            onClose={() => {
              setModalOpen(false);
              setEditingTask(null);
              setDuplicatingTask(null);
            }}
            onSubmit={handleSaveTask}
          />
        )}

        {assetModalOpen && (
          <AssetFormModal
            isOpen={assetModalOpen}
            editingAsset={editingAsset}
            existingCount={assets.length}
            userEmail={user.email || ''}
            onClose={() => {
              setAssetModalOpen(false);
              setEditingAsset(null);
            }}
            onSubmit={handleSaveAsset}
          />
        )}

        {assetImportOpen && (
          <AssetImportModal
            isOpen={assetImportOpen}
            existingCount={assets.length}
            existingAssetCodes={assets.map((a) => a.assetCode)}
            userEmail={user.email || ''}
            onClose={() => setAssetImportOpen(false)}
            onImportBatch={handleImportAssetsBatch}
          />
        )}

        {aiSummaryOpen && (
          <AISummaryModal
            isOpen={aiSummaryOpen}
            tasks={filteredTasks}
            assets={assets}
            monthKey={monthKey}
            onClose={() => setAiSummaryOpen(false)}
            onExportWithSummary={async (summary) => {
              await handleExportExcel(summary);
              setAiSummaryOpen(false);
            }}
          />
        )}
      </Suspense>

      <PhotoPreviewModal
        item={previewPhotoItem}
        onClose={() => setPreviewPhotoItem(null)}
      />

      {/* Confirm Delete Modal */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !confirmLoading && setConfirmDialog(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-xl border border-black/15 shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-black">
              {confirmDialog.title}
            </h3>
            <p className="text-xs text-black/75 leading-relaxed">
              {confirmDialog.message}
            </p>
            <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2">
              <button
                type="button"
                disabled={confirmLoading}
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2.5 sm:py-2 rounded-lg border border-black/20 text-xs font-semibold text-black hover:bg-black/5 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={confirmLoading}
                onClick={async () => {
                  setConfirmLoading(true);
                  try {
                    await confirmDialog.onConfirm();
                    setConfirmDialog(null);
                  } finally {
                    setConfirmLoading(false);
                  }
                }}
                className="px-4 py-2.5 sm:py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {confirmLoading ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 sm:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-50 flex items-center justify-between gap-3 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold ${
            toast.type === 'error'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-ugm-blue text-white border-ugm-gold'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-ugm-gold shrink-0" />
            <span className="truncate">{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-1 rounded hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Mobile"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-black/15 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 gap-1 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('logbook')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
              activeTab === 'logbook'
                ? 'text-ugm-blue bg-ugm-blue-soft'
                : 'text-black/65'
            }`}
          >
            <ListChecks className="w-5 h-5 mb-0.5" />
            <span>Log ({filteredTasks.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('assets')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
              activeTab === 'assets'
                ? 'text-ugm-blue bg-ugm-blue-soft'
                : 'text-black/65'
            }`}
          >
            <HardDrive className="w-5 h-5 mb-0.5" />
            <span>Aset ({assets.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (activeTab === 'assets') {
                setEditingAsset(null);
                setAssetModalOpen(true);
              } else {
                setEditingTask(null);
                setModalOpen(true);
              }
            }}
            className="flex flex-col items-center justify-center py-1.5 rounded-xl bg-ugm-blue text-ugm-gold text-[10px] font-bold shadow-xs cursor-pointer"
          >
            <Plus className="w-5 h-5 mb-0.5" />
            <span>{activeTab === 'assets' ? '+ Aset' : 'Catat'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
              activeTab === 'dashboard'
                ? 'text-ugm-blue bg-ugm-blue-soft'
                : 'text-black/65'
            }`}
          >
            <LayoutDashboard className="w-5 h-5 mb-0.5" />
            <span>KPI</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reference')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
              activeTab === 'reference'
                ? 'text-ugm-blue bg-ugm-blue-soft'
                : 'text-black/65'
            }`}
          >
            <BookOpen className="w-5 h-5 mb-0.5" />
            <span>SOP</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export default App;
