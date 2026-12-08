import { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  BookOpen,
  Calendar,
  FileSpreadsheet,
  HardDrive,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Plus,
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
import { matchesDepartmentFilter } from './constants/itReference';
import { LoginView } from './components/LoginView';
import { DashboardSummary } from './components/DashboardSummary';
import { TaskTable } from './components/TaskTable';
import { TaskFormModal } from './components/TaskFormModal';
import { ReferenceView } from './components/ReferenceView';
import {
  PhotoPreviewModal,
  type PhotoPreviewItem,
} from './components/PhotoPreviewModal';
import { AssetsView } from './components/AssetsView';
import { AssetFormModal } from './components/AssetFormModal';
import { AssetImportModal } from './components/AssetImportModal';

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
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<ITAsset | null>(null);
  const [assetImportOpen, setAssetImportOpen] = useState(false);
  const [previewPhotoItem, setPreviewPhotoItem] =
    useState<PhotoPreviewItem | null>(null);
  const [exporting, setExporting] = useState(false);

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
    } else {
      await createTask(data);
    }
  };

  const handleDeleteTask = async (task: ITTask) => {
    const confirmed = window.confirm(
      `Hapus catatan ${task.ticketCode} ("${task.title}")?`
    );
    if (!confirmed) return;
    await deleteTask(task.id);
  };

  const handleQuickStatusChange = async (id: string, status: TaskStatus) => {
    await updateTaskStatus(id, status);
  };

  const handleExportExcel = async () => {
    if (!user) return;
    setExporting(true);
    try {
      const { exportMonthlyReportToExcel } = await import('./utils/exportExcel');
      await exportMonthlyReportToExcel(
        filteredTasks,
        monthKey,
        user.displayName || 'IT Support MBA UGM Jakarta',
        user.email || ''
      );
    } finally {
      setExporting(false);
    }
  };

  const handleSaveAsset = async (data: ITAssetInput, editingId?: string) => {
    if (editingId) {
      await updateAsset(editingId, data);
    } else {
      await createAsset(data);
    }
  };

  const handleDeleteAsset = async (asset: ITAsset) => {
    const confirmed = window.confirm(
      `Hapus data aset ${asset.assetCode} ("${asset.deviceName}")?`
    );
    if (!confirmed) return;
    await deleteAsset(asset.id);
  };

  const handleImportAssetsBatch = async (items: ITAssetInput[]) => {
    await createAssetsBatch(items);
  };

  const handleExportAssetsExcel = async (filteredAssets: ITAsset[]) => {
    if (!user) return;
    const { exportAssetsToExcel } = await import('./utils/assetExcel');
    await exportAssetsToExcel(
      filteredAssets,
      user.displayName || 'IT Support MBA UGM Jakarta',
      user.email || ''
    );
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

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-black flex flex-col">
      {/* Top Institutional Header */}
      <header className="bg-ugm-blue text-white border-b-4 border-ugm-gold sticky top-0 z-30 shadow-xs">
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
              onClick={handleExportExcel}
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

        {/* Navigation & Period Bar */}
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 pt-4 pb-24 sm:py-6 space-y-4 sm:space-y-5">
        {dbError && (
          <div className="bg-red-50 border border-red-300 text-red-900 rounded-xl p-4 text-xs">
            {dbError}
          </div>
        )}

        {activeTab === 'logbook' && (
          <>
            <DashboardSummary
              tasks={tasks}
              compactOnMobile
              onQuickFilterStatus={(st) => {
                setStatusFilter(st);
              }}
              onQuickFilterDepartment={(dept) => {
                setDepartmentFilter((prev) => (prev === dept ? 'ALL' : dept));
              }}
            />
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
                setEditingTask(task);
                setModalOpen(true);
              }}
              onDelete={handleDeleteTask}
              onQuickStatusChange={handleQuickStatusChange}
              onViewPhoto={(task) =>
                setPreviewPhotoItem({
                  code: task.ticketCode,
                  dateOrMeta: task.taskDate,
                  title: task.title,
                  location: task.location,
                  statusLabel: task.status,
                  photoUrl: task.completionPhoto || '',
                })
              }
            />
          </>
        )}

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
      </main>

      <TaskFormModal
        isOpen={modalOpen}
        editingTask={editingTask}
        existingCountForMonth={tasks.length}
        defaultMonthKey={monthKey}
        userEmail={user.email || ''}
        assets={assets}
        onClose={() => {
          setModalOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleSaveTask}
      />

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

      <AssetImportModal
        isOpen={assetImportOpen}
        existingCount={assets.length}
        existingAssetCodes={assets.map((a) => a.assetCode)}
        userEmail={user.email || ''}
        onClose={() => setAssetImportOpen(false)}
        onImportBatch={handleImportAssetsBatch}
      />

      <PhotoPreviewModal
        item={previewPhotoItem}
        onClose={() => setPreviewPhotoItem(null)}
      />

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
